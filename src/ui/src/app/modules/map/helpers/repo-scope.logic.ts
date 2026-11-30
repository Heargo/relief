import type { EdgeKind, GraphDiff, GraphSnapshot } from '../../../core/models/contract';
import { isWorkspaceRepo, splitRepoId } from './repo-level.logic';

/** Which repositories the map shows in review: the touched ones, + the linked ones, or all. */
export type RepoScope = 'touched' | 'linked' | 'all';

export const REPO_SCOPES: readonly RepoScope[] = ['touched', 'linked', 'all'];
export const DEFAULT_REPO_SCOPE: RepoScope = 'linked';

/** A repository face to the change: touched, linked to a touched one by an edge, or unlinked. */
export type RepoState = 'touched' | 'linked' | 'unlinked';

/** Why a repository is linked: an edge of this kind with a touched repository, and its symbols. */
export interface RepoLink {
  kind: EdgeKind;
  repo: string;
  symbols: string[];
}

export interface RepoStatus {
  id: string;
  name: string;
  branch: string | null;
  labels: string[];
  state: RepoState;
  files: number;
  linesAdded: number;
  linesRemoved: number;
  links: RepoLink[];
}

const SYMBOL_SEPARATOR = '::sym:';

function isFile(id: string): boolean {
  return id.includes('::file:') && !id.includes(SYMBOL_SEPARATOR);
}

function symbolName(id: string): string | null {
  const at = id.lastIndexOf(SYMBOL_SEPARATOR);
  return at < 0 ? null : id.slice(at + SYMBOL_SEPARATOR.length);
}

/** The state of each repository of a workspace, in snapshot order; none on a single repository. */
export function repoStatuses(graph: GraphSnapshot, diff: GraphDiff | null): RepoStatus[] {
  const repos = graph.nodes.filter(isWorkspaceRepo);
  const stats = new Map<string, { files: number; added: number; removed: number }>();
  for (const change of diff?.nodes ?? []) {
    const name = splitRepoId(change.id).repo;
    if (name === null || !isFile(change.id)) continue;
    const stat = stats.get(name) ?? { files: 0, added: 0, removed: 0 };
    stat.files += 1;
    stat.added += change.linesAdded;
    stat.removed += change.linesRemoved;
    stats.set(name, stat);
  }
  const touchedNames = new Set(
    (diff?.nodes ?? [])
      .map((change) => splitRepoId(change.id).repo)
      .filter((name): name is string => name !== null),
  );
  return repos.map((repo) => {
    const name = splitRepoId(repo.id).repo ?? repo.id;
    const touched = touchedNames.has(name);
    const links = touched ? [] : linksOf(graph, name, touchedNames);
    const stat = stats.get(name);
    return {
      id: repo.id,
      name,
      branch: repo.branch ?? null,
      labels: repo.labels ?? [],
      state: touched ? 'touched' : links.length > 0 ? 'linked' : 'unlinked',
      files: stat?.files ?? 0,
      linesAdded: stat?.added ?? 0,
      linesRemoved: stat?.removed ?? 0,
      links,
    };
  });
}

/** The edges between `name` and the touched repositories, grouped by kind and touched repository. */
function linksOf(graph: GraphSnapshot, name: string, touched: ReadonlySet<string>): RepoLink[] {
  const links: RepoLink[] = [];
  for (const edge of graph.edges) {
    const from = splitRepoId(edge.from).repo;
    const to = splitRepoId(edge.to).repo;
    let other: { repo: string; end: string } | null = null;
    if (from === name && to !== null && touched.has(to)) other = { repo: to, end: edge.to };
    else if (to === name && from !== null && touched.has(from))
      other = { repo: from, end: edge.from };
    if (!other) continue;
    let link = links.find((l) => l.kind === edge.kind && l.repo === other.repo);
    if (!link) {
      link = { kind: edge.kind, repo: other.repo, symbols: [] };
      links.push(link);
    }
    const symbol = symbolName(other.end);
    if (symbol !== null && !link.symbols.includes(symbol)) link.symbols.push(symbol);
  }
  return links;
}

export interface RepoScopeOptions {
  scope: RepoScope;
  /** The labels chosen in the display filter; none means every repository. */
  labels: readonly string[];
  /** In review the scope applies; exploring shows every repository. */
  review: boolean;
}

/** The ids of the repositories the map shows for a scope and a label filter. */
export function visibleRepoIds(
  statuses: readonly RepoStatus[],
  options: RepoScopeOptions,
): Set<string> {
  const scope: RepoScope = options.review ? options.scope : 'all';
  return new Set(
    statuses
      .filter(
        (s) =>
          scope === 'all' || s.state === 'touched' || (scope === 'linked' && s.state === 'linked'),
      )
      .filter(
        (s) => options.labels.length === 0 || s.labels.some((l) => options.labels.includes(l)),
      )
      .map((s) => s.id),
  );
}

/** The graph without the repositories that are not in `visible`, nor the edges that touch them. */
export function filterReposByIds(
  graph: GraphSnapshot,
  visible: ReadonlySet<string>,
): GraphSnapshot {
  const hidden = new Set(
    graph.nodes
      .filter(isWorkspaceRepo)
      .filter((r) => !visible.has(r.id))
      .map((r) => splitRepoId(r.id).repo),
  );
  if (hidden.size === 0) return graph;
  const nodes = graph.nodes.filter((n) => !hidden.has(splitRepoId(n.id).repo));
  const ids = new Set(nodes.map((n) => n.id));
  return { ...graph, nodes, edges: graph.edges.filter((e) => ids.has(e.from) && ids.has(e.to)) };
}

const KEY_PREFIX = 'relief.repoScope.';

export function readRepoScope(storage: Storage, workspace: string): RepoScope {
  try {
    const value = storage.getItem(KEY_PREFIX + workspace);
    return REPO_SCOPES.find((s) => s === value) ?? DEFAULT_REPO_SCOPE;
  } catch {
    return DEFAULT_REPO_SCOPE;
  }
}

export function writeRepoScope(storage: Storage, workspace: string, scope: RepoScope): void {
  try {
    storage.setItem(KEY_PREFIX + workspace, scope);
  } catch {
    // The choice is just not remembered.
  }
}
