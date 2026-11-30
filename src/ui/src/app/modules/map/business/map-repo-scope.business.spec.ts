import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  DiffResponse,
  MetaResponse,
  Node,
  NodeKind,
  SnapshotResponse,
} from '../../../core/models/contract';
import { ReliefApiService } from '../../../core/services/relief-api.service';
import { MapBusiness } from './map.business';

// K18, business seam: in review the map shows the touched and the linked repositories by default,
// the scope is remembered per workspace, exploring shows every repository, and picking a hidden
// repository in the left panel switches the scope to All, then frames it.

const META: MetaResponse = {
  repo: 'shop',
  range: null,
  branches: ['main'],
  tags: [],
  workspace: {
    repos: [
      { name: 'web', labels: ['front'] },
      { name: 'api', labels: ['back'] },
      { name: 'docs', labels: [] },
    ],
  },
};

function node(id: string, kind: NodeKind, parent: string | null, extra: Partial<Node> = {}): Node {
  return { id, kind, subkind: 'x', parent, visibility: 'public', contentHash: 'h', ...extra };
}

const WEB = 'repo:web/pkg:w';
const API = 'repo:api/pkg:a';
const DOCS = 'repo:docs/pkg:d';

const SNAPSHOT: SnapshotResponse = {
  graph: {
    commit: '0123456789abcdef0123456789abcdef01234567',
    edges: [
      {
        from: `${WEB}::file:a.ts`,
        to: `${API}::file:b.ts`,
        kind: 'imports',
        precision: 'resolved',
      },
    ],
    nodes: [
      node('repo:web', 'repo', null, { branch: 'feat/x', labels: ['front'] }),
      node(WEB, 'package', 'repo:web'),
      node(`${WEB}::file:a.ts`, 'file', WEB),
      node('repo:api', 'repo', null, { branch: 'main', labels: ['back'] }),
      node(API, 'package', 'repo:api'),
      node(`${API}::file:b.ts`, 'file', API),
      node('repo:docs', 'repo', null, { branch: 'main', labels: [] }),
      node(DOCS, 'package', 'repo:docs'),
      node(`${DOCS}::file:c.md`, 'file', DOCS),
    ],
  },
  meta: {
    adapters: ['ts'],
    cachedFiles: 0,
    commit: '0123456789abcdef0123456789abcdef01234567',
    date: '2026-01-01T00:00:00Z',
    detector: 'workspace',
    ignoredFiles: 0,
    parsedFiles: 3,
    warnings: [],
  },
};

const DIFF: DiffResponse = {
  diff: {
    base: 'a'.repeat(40),
    head: 'b'.repeat(40),
    files: [],
    edges: [],
    nodes: [
      { id: `${WEB}::file:a.ts`, status: 'modified', body: true, linesAdded: 2, linesRemoved: 1 },
    ],
  },
  formatOnly: { files: 0, linesAdded: 0, linesRemoved: 0 },
  renames: [],
};

async function loaded(review = true): Promise<MapBusiness> {
  TestBed.configureTestingModule({
    providers: [
      MapBusiness,
      {
        provide: ReliefApiService,
        useValue: {
          meta: vi.fn().mockResolvedValue(META),
          snapshot: vi.fn().mockResolvedValue(SNAPSHOT),
        },
      },
    ],
  });
  const business = TestBed.inject(MapBusiness);
  business.setViewport(1000, 600);
  business.setRepoName('shop');
  business.setReviewMode(review);
  business.setDiff(review ? DIFF : null);
  await business.load();
  business.setLevel(0);
  vi.advanceTimersByTime(1000);
  return business;
}

const repos = (map: MapBusiness) =>
  map
    .visibleNodes()
    .filter((n) => n.kind === 'repo')
    .map((n) => n.id)
    .sort();

describe('MapBusiness, repository scope in review', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  });

  afterEach(() => vi.useRealTimers());

  it('shows the touched and the linked repositories by default, not the unlinked one', async () => {
    const map = await loaded();
    expect(map.repoScope()).toBe('linked');
    expect(repos(map)).toEqual(['repo:api', 'repo:web']);
  });

  it('lists every repository with its state for the left panel', async () => {
    const map = await loaded();
    expect(map.repoStatuses().map((r) => [r.name, r.state])).toEqual([
      ['web', 'touched'],
      ['api', 'linked'],
      ['docs', 'unlinked'],
    ]);
  });

  it('narrows the map to the touched repositories, and widens it to all', async () => {
    const map = await loaded();
    map.setRepoScope('touched');
    vi.advanceTimersByTime(1000);
    expect(repos(map)).toEqual(['repo:web']);
    map.setRepoScope('all');
    vi.advanceTimersByTime(1000);
    expect(repos(map)).toEqual(['repo:api', 'repo:docs', 'repo:web']);
  });

  it('remembers the scope of the workspace for the next time it is opened', async () => {
    const first = await loaded();
    first.setRepoScope('touched');
    TestBed.resetTestingModule();
    const second = await loaded();
    expect(second.repoScope()).toBe('touched');
    expect(repos(second)).toEqual(['repo:web']);
  });

  it('keeps the scope of another workspace apart', async () => {
    const first = await loaded();
    first.setRepoScope('all');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        MapBusiness,
        {
          provide: ReliefApiService,
          useValue: {
            meta: vi.fn().mockResolvedValue(META),
            snapshot: vi.fn().mockResolvedValue(SNAPSHOT),
          },
        },
      ],
    });
    const other = TestBed.inject(MapBusiness);
    other.setRepoName('platform');
    expect(other.repoScope()).toBe('linked');
  });

  it('combines the scope with the label filter', async () => {
    const map = await loaded();
    map.setRepoScope('all');
    map.setLabelFilter(['back']);
    vi.advanceTimersByTime(1000);
    expect(repos(map)).toEqual(['repo:api']);
  });

  it('picking a hidden repository switches the scope to All and frames it', async () => {
    const map = await loaded();
    expect(repos(map)).not.toContain('repo:docs');
    map.focusRepo('repo:docs');
    vi.advanceTimersByTime(2000);
    expect(map.repoScope()).toBe('all');
    const node = map.visibleNodes().find((n) => n.id === 'repo:docs');
    expect(node).toBeDefined();
    // Nodes are in world coordinates: the rect on screen goes through the camera.
    const { scale, tx, ty } = map.camera();
    const x = node!.x * scale + tx;
    const y = node!.y * scale + ty;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + node!.w * scale).toBeLessThanOrEqual(1000);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y + node!.h * scale).toBeLessThanOrEqual(600);
  });

  it('picking a shown repository keeps the scope', async () => {
    const map = await loaded();
    map.focusRepo('repo:api');
    vi.advanceTimersByTime(2000);
    expect(map.repoScope()).toBe('linked');
  });
});

describe('MapBusiness, repository scope when exploring', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  });

  afterEach(() => vi.useRealTimers());

  it('shows every repository, whatever the chosen scope', async () => {
    const map = await loaded(false);
    map.setRepoScope('touched');
    vi.advanceTimersByTime(1000);
    expect(repos(map)).toEqual(['repo:api', 'repo:docs', 'repo:web']);
  });
});
