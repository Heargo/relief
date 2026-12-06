import { Injectable } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { availableMonitors } from '@tauri-apps/api/window';
import { open } from '@tauri-apps/plugin-dialog';

import type {
  ApiError,
  CommitReadingResponse,
  LaunchBrief,
  DiffResponse,
  CodeReference,
  EdgeUsagesResponse,
  ImpactResponse,
  PathResponse,
  LogResponse,
  MetaResponse,
  RepoComparison,
  CoChangeResponse,
  MetricsResponse,
  ReadingOrderResponse,
  NewReviewNote,
  ReviewNote,
  ReviewState,
  ViewState,
  Settings,
  ReviewSummary,
  RulesResponse,
  SearchResponse,
  SnapshotResponse,
} from '../models/contract';

/** An error of the API: its message, and its `code` (`no_session`, `not_a_repository`…). */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly code: string | null,
  ) {
    super(message);
  }
}

/** The panels that can live in their own window. */
export type PanelId = 'journey' | 'inspector';

/** What the main window keeps of the UI and shows to the detached panels (event `ui-state`). */
export interface UiState {
  selection: string | null;
  range: string | null;
  layers: string[];
  cursor: string | null;
}

/** What a detached panel asks of the main window (event `ui-intent`). */
export type UiIntent =
  | { kind: 'select'; node: string }
  | { kind: 'mark-seen'; node: string }
  /** The checkbox of the list: seen becomes unseen and the other way round. */
  | { kind: 'toggle-seen'; node: string }
  | { kind: 'next' }
  | { kind: 'ready' };

/** Where a window is, in logical pixels. */
export interface WindowGeometry {
  x?: number;
  y?: number;
  width: number;
  height: number;
}

/** A screen, in logical pixels. */
export interface Screen {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A repository or workspace opened before. */
export interface RecentEntry {
  kind: 'repo' | 'workspace';
  path: string;
  name: string;
}

/**
 * The only place that calls the relief API: the Tauri commands of the desktop app.
 * Rejects with an `Error` carrying the API message.
 */
@Injectable({ providedIn: 'root' })
export class ReliefApiService {
  meta(): Promise<MetaResponse> {
    return this.command<MetaResponse>('meta');
  }

  /**
   * The graph of a ref. With a `budget`, at most that many nodes: the containers below are closed
   * (`childCount`) except those listed in `expand`, whose children are added.
   */
  snapshot(ref: string, budget?: number, expand?: readonly string[]): Promise<SnapshotResponse> {
    return this.command<SnapshotResponse>('snapshot', { rev: ref, budget, expand });
  }

  /**
   * Diff of a range (`A...B`); without one, the range the app was opened with. With a `budget`,
   * the response also carries `graph`, the review subgraph of the head (at most that many nodes).
   */
  diff(range: string | null, budget?: number, expand?: readonly string[]): Promise<DiffResponse> {
    return this.command<DiffResponse>('diff', { range, budget, expand });
  }

  /** The nodes of the head of a range (the opening one by default) matching a name, best first. */
  search(query: string, limit: number, range: string | null = null): Promise<SearchResponse> {
    return this.command<SearchResponse>('search', { range, query, limit });
  }

  /** Structural overview of a range (`A...B`); without one, the range the app was opened with. */
  reviewSummary(range: string | null): Promise<ReviewSummary> {
    return this.command<ReviewSummary>('review_summary', { range });
  }

  /** The architecture rules of the head of a range, with the text of relief.config.yaml. */
  rules(range: string): Promise<RulesResponse> {
    return this.command<RulesResponse>('rules', { range });
  }

  /** Symbols reached from `seeds` in the head of a range; without a range, the opening one. */
  impact(
    seeds: string[],
    direction: 'callers' | 'dependencies',
    maxDepth: number,
    followHttp: boolean,
    range: string | null = null,
  ): Promise<ImpactResponse> {
    return this.command<ImpactResponse>('impact', {
      seeds,
      direction,
      maxDepth,
      followHttp,
      range,
    });
  }

  /** Shortest dependency path between two nodes in the head of a range. */
  path(
    from: string,
    to: string,
    followHttp: boolean,
    range: string | null = null,
  ): Promise<PathResponse> {
    return this.command<PathResponse>('path', { from, to, followHttp, range });
  }

  /** Churn, complexity, owner and tests of the files and symbols of a ref, over a window of days. */
  metrics(rev: string, sinceDays: number | null = null): Promise<MetricsResponse> {
    return this.command<MetricsResponse>('metrics', { rev, sinceDays });
  }

  /** Pairs of files changed together in the history before a ref. */
  coChange(
    rev: string,
    sinceDays: number | null = null,
    minCommits: number | null = null,
  ): Promise<CoChangeResponse> {
    return this.command<CoChangeResponse>('co_change', { rev, sinceDays, minCommits });
  }

  /** Changed files or symbols of a range, in reading order. */
  readingOrder(
    granularity: 'file' | 'symbol',
    range: string | null = null,
  ): Promise<ReadingOrderResponse> {
    return this.command<ReadingOrderResponse>('reading_order', { granularity, range });
  }

  /** The commits of a range, oldest first, with the files to read in each. */
  commitReading(range: string | null = null): Promise<CommitReadingResponse> {
    return this.command<CommitReadingResponse>('commit_reading', { range });
  }

  /** The first-parent history of a revision, newest first, narrowed by a query on SHA and subject. */
  log(rev: string, limit: number, query: string | null = null): Promise<LogResponse> {
    return this.command<LogResponse>('log', { rev, limit, query });
  }

  /** The annotations provided at launch (`--annotations`), null without. */
  launchBrief(): Promise<LaunchBrief | null> {
    return this.command<LaunchBrief | null>('launch_brief');
  }

  /** Marks an annotation of the launch handled, or not; the core keeps it. */
  setAnnotationDone(index: number, done: boolean): Promise<void> {
    return this.command<void>('set_annotation_done', { index, done });
  }

  /** The review notes of a range, in creation order. */
  reviewNotes(range: string): Promise<ReviewNote[]> {
    return this.command<ReviewNote[]>('review_notes', { range });
  }

  /** The Markdown of the review of a range; the resolved notes only when asked for. */
  reviewMarkdown(range: string, includeResolved = false): Promise<string> {
    return this.command<string>('review_markdown', { range, includeResolved });
  }

  /**
   * Copies a text to the clipboard.
   *
   * E2E ONLY: tauri-driver cannot read the clipboard, so when `window.__reliefE2eCopies` is an
   * array, the text is pushed into it instead. Only the e2e specs set it; inert in normal use.
   */
  async copyText(text: string): Promise<void> {
    const sink = (window as unknown as { __reliefE2eCopies?: unknown }).__reliefE2eCopies;
    if (Array.isArray(sink)) {
      sink.push(text);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch (error) {
      throw new Error(messageOf(error));
    }
  }

  addReviewNote(range: string, note: NewReviewNote): Promise<ReviewNote> {
    return this.command<ReviewNote>('add_review_note', { range, note });
  }

  updateReviewNote(range: string, note: ReviewNote): Promise<void> {
    return this.command<void>('update_review_note', { range, note });
  }

  deleteReviewNote(range: string, id: number): Promise<void> {
    return this.command<void>('delete_review_note', { range, id });
  }

  /** What was marked seen in a range (empty when never saved). */
  reviewState(range: string): Promise<ReviewState> {
    return this.command<ReviewState>('review_state', { range });
  }

  /** Saves what is marked seen in a range. */
  setReviewState(range: string, state: ReviewState): Promise<void> {
    return this.command<void>('set_review_state', { range, state });
  }

  /** The nodes hidden from the map, whatever the range (nothing hidden when never saved). */
  viewState(): Promise<ViewState> {
    return this.command<ViewState>('view_state');
  }

  /** Saves the nodes hidden from the map. */
  setViewState(state: ViewState): Promise<void> {
    return this.command<void>('set_view_state', { state });
  }

  /** The comparison to open with: the opening range, else the saved defaults, else the working tree against main. */
  settings(): Promise<Settings> {
    return this.command<Settings>('settings');
  }

  /** Saves the default comparison. */
  setSettings(settings: Settings): Promise<void> {
    return this.command<void>('set_settings', { settings });
  }

  /** Source text of a file or symbol on one side of a range; without one, the range the app was opened with. */
  code(node: string, side: 'base' | 'head', range: string | null = null): Promise<string> {
    return this.command<string>('code', { node, side, range });
  }

  /** The identifiers of a file or symbol that refer to other nodes of the graph, on one side. */
  codeReferences(
    node: string,
    side: 'base' | 'head',
    range: string | null = null,
  ): Promise<CodeReference[]> {
    return this.command<CodeReference[]>('code_references', { node, side, range });
  }

  /** Where the source files of an edge use what they import from its target, on one side. */
  edgeUsages(
    from: string,
    to: string,
    side: 'base' | 'head',
    range: string | null = null,
  ): Promise<EdgeUsagesResponse> {
    return this.command<EdgeUsagesResponse>('edge_usages', { from, to, side, range });
  }

  /** Opens the embedded user docs (second window) in `fr` or `en`. */
  openDocs(lang: 'en' | 'fr'): Promise<void> {
    return this.command<void>('open_docs', { lang });
  }

  /** Opens a panel in its own window (`geometry`: where it was; null on the main screen). */
  openPanelWindow(panel: PanelId, title: string, geometry: WindowGeometry | null): Promise<void> {
    return this.command<void>('open_panel_window', { panel, title, geometry });
  }

  /** Closes the window of a panel. */
  closePanelWindow(panel: PanelId): Promise<void> {
    return this.command<void>('close_panel_window', { panel });
  }

  /** Brings the window of a panel to the front. */
  focusPanelWindow(panel: PanelId): Promise<void> {
    return this.command<void>('focus_panel_window', { panel });
  }

  /** The screens, in logical pixels. */
  async screens(): Promise<Screen[]> {
    try {
      const monitors = await availableMonitors();
      return monitors.map((m) => {
        const position = m.position.toLogical(m.scaleFactor);
        const size = m.size.toLogical(m.scaleFactor);
        return { x: position.x, y: position.y, width: size.width, height: size.height };
      });
    } catch {
      return [];
    }
  }

  /** The main window shares its UI state with the detached panels. */
  emitUiState(state: UiState): Promise<void> {
    return emit('ui-state', state);
  }

  onUiState(handler: (state: UiState) => void): Promise<() => void> {
    return listen<UiState>('ui-state', (event) => handler(event.payload));
  }

  /** A detached panel asks the main window to change something. */
  emitUiIntent(intent: UiIntent): Promise<void> {
    return emit('ui-intent', intent);
  }

  onUiIntent(handler: (intent: UiIntent) => void): Promise<() => void> {
    return listen<UiIntent>('ui-intent', (event) => handler(event.payload));
  }

  /** A detached panel window was closed (by the user or by the main window). */
  onPanelWindowClosed(handler: (panel: PanelId) => void): Promise<() => void> {
    return listen<PanelId>('panel-window-closed', (event) => handler(event.payload));
  }

  /** A detached panel window moved or was resized. */
  onPanelWindowGeometry(
    handler: (panel: PanelId, geometry: WindowGeometry) => void,
  ): Promise<() => void> {
    return listen<WindowGeometry & { panel: PanelId }>('panel-window-geometry', (event) => {
      const { panel, ...geometry } = event.payload;
      handler(panel, geometry);
    });
  }

  /** The repositories and workspaces opened before, most recent first. */
  recents(): Promise<RecentEntry[]> {
    return this.command<RecentEntry[]>('recents');
  }

  /** Starts the session on a repository (welcome screen); answers its meta. */
  openRepo(path: string): Promise<MetaResponse> {
    return this.command<MetaResponse>('open_repo', { path });
  }

  /** Starts the session on a workspace (its `.relief.json` file or its folder); answers its meta. */
  openWorkspace(path: string): Promise<MetaResponse> {
    return this.command<MetaResponse>('open_workspace', { path });
  }

  /** Creates an empty workspace `<dir>/<name>.relief.json` (and `<dir>/.relief/`) and opens it. */
  createWorkspace(dir: string, name: string): Promise<MetaResponse> {
    return this.command<MetaResponse>('create_workspace', { dir, name });
  }

  /** Makes a workspace named after a repository in `dir` and opens it; answers its meta. */
  openRepoAsWorkspace(repo: string, dir: string): Promise<MetaResponse> {
    return this.command<MetaResponse>('open_repo_as_workspace', { repo, dir });
  }

  /** Adds a repository (with labels) to the open workspace; answers the meta of the workspace. */
  addWorkspaceRepo(repo: string, labels: string[]): Promise<MetaResponse> {
    return this.command<MetaResponse>('add_workspace_repo', { repo, labels });
  }

  /** The labels a repository of the open workspace can carry. */
  workspaceLabels(): Promise<string[]> {
    return this.command<string[]>('workspace_labels');
  }

  /** Replaces the labels of a repository of the open workspace; answers its meta. */
  setRepoLabels(name: string, labels: string[]): Promise<MetaResponse> {
    return this.command<MetaResponse>('set_workspace_repo_labels', { name, labels });
  }

  /** The comparison of each repository of the open workspace. */
  workspaceComparisons(): Promise<RepoComparison[]> {
    return this.command<RepoComparison[]>('workspace_comparisons');
  }

  /**
   * Changes the comparison of one repository of the open workspace for the session and, with
   * `save`, in the workspace file; answers the comparisons of the workspace.
   */
  setRepoComparison(
    name: string,
    source: string,
    destination: string,
    save: boolean,
  ): Promise<RepoComparison[]> {
    return this.command<RepoComparison[]>('set_workspace_repo_comparison', {
      name,
      source,
      destination,
      save,
    });
  }

  /**
   * The native folder picker; null when cancelled.
   *
   * E2E ONLY: the native dialog cannot be driven by WebdriverIO, so when `window.__reliefE2ePicks`
   * is a non-empty string array, its first entry is answered instead (and removed), without any
   * dialog. Only the e2e specs set it (through `browser.execute`); nothing in the app does, so it
   * is inert in normal use.
   */
  async pickRepoFolder(): Promise<string | null> {
    const queued = (window as unknown as { __reliefE2ePicks?: unknown }).__reliefE2ePicks;
    if (Array.isArray(queued) && queued.length > 0) {
      const next: unknown = queued.shift();
      if (typeof next === 'string') return next;
    }
    try {
      const chosen = await open({ directory: true, multiple: false });
      return typeof chosen === 'string' ? chosen : null;
    } catch (error) {
      throw new Error(messageOf(error));
    }
  }

  private async command<T>(name: string, args?: Record<string, unknown>): Promise<T> {
    try {
      return await invoke<T>(name, args);
    } catch (error) {
      throw new ApiRequestError(messageOf(error), codeOf(error));
    }
  }
}

function codeOf(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const { code } = error as Partial<ApiError>;
    if (typeof code === 'string') return code;
  }
  return null;
}

function messageOf(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error as Partial<ApiError>;
    if (typeof message === 'string') return message;
  }
  return error instanceof Error ? error.message : String(error);
}
