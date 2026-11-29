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

// U26, business seam: the statuses of the changed files and symbols for the dots of the minimap,
// and the remembered choice to show it.

const META: MetaResponse = { repo: 'shop', range: null, branches: ['main'], tags: [] };

function node(id: string, kind: NodeKind, parent: string | null): Node {
  return { id, kind, subkind: 'x', parent, visibility: 'public', contentHash: 'h' };
}

const PKG = 'pkg:@acme/api';
const MOD = `${PKG}::mod:src`;
const CHANGED = `${PKG}::file:src/a.ts`;
const CALM = `${PKG}::file:src/b.ts`;
const SYM = `${CHANGED}::sym:run`;

const SNAPSHOT: SnapshotResponse = {
  graph: {
    commit: '0123456789abcdef0123456789abcdef01234567',
    edges: [],
    nodes: [
      node(PKG, 'package', null),
      node(MOD, 'module', PKG),
      node(CHANGED, 'file', MOD),
      node(CALM, 'file', MOD),
      node(SYM, 'symbol', CHANGED),
    ],
  },
  meta: {
    adapters: ['ts'],
    cachedFiles: 0,
    commit: '0123456789abcdef0123456789abcdef01234567',
    date: '2026-01-01T00:00:00Z',
    detector: 'workspace',
    ignoredFiles: 0,
    parsedFiles: 2,
    warnings: [],
  },
};

const DIFF: DiffResponse = {
  diff: {
    base: 'main',
    head: 'feat/x',
    files: [],
    nodes: [
      { id: CHANGED, status: 'added', linesAdded: 4, linesRemoved: 0 },
      { id: SYM, status: 'added', linesAdded: 4, linesRemoved: 0 },
    ],
    edges: [],
  },
  formatOnly: { files: 0, linesAdded: 0, linesRemoved: 0 },
  renames: [],
};

describe('MapBusiness, minimap', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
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
  });
  afterEach(() => vi.useRealTimers());

  it('lists the changed files and symbols, not the containers nor the unchanged ones', async () => {
    const map = TestBed.inject(MapBusiness);
    map.setViewport(1000, 600);
    await map.load();
    expect(map.changedStatuses().size).toBe(0);
    map.setDiff(DIFF);
    expect(map.changedStatuses().get(CHANGED)).toBe('added');
    expect(map.changedStatuses().get(SYM)).toBe('added');
    expect(map.changedStatuses().has(CALM)).toBe(false);
    expect(map.changedStatuses().has(MOD)).toBe(false);
    expect(map.changedStatuses().has(PKG)).toBe(false);
  });

  it('is shown by default, and remembers the choice to hide it', () => {
    const map = TestBed.inject(MapBusiness);
    expect(map.minimapShown()).toBe(true);
    map.toggleMinimap();
    expect(map.minimapShown()).toBe(false);
    expect(localStorage.getItem('relief.minimap')).toBe('0');
    map.toggleMinimap();
    expect(localStorage.getItem('relief.minimap')).toBe('1');
  });

  it('starts hidden when the choice was kept', () => {
    localStorage.setItem('relief.minimap', '0');
    expect(TestBed.inject(MapBusiness).minimapShown()).toBe(false);
  });
});
