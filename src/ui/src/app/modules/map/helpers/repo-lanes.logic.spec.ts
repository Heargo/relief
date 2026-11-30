import { describe, expect, it } from 'vitest';

import type { RepoBox } from './repo-level.logic';
import {
  REPO_COMPACT_WIDTH,
  laneCount,
  laneOf,
  placeRepoLanes,
  repoHeader,
  repoLanes,
} from './repo-lanes.logic';

// K17, UI logic seam. At the Repos level, repositories sit in vertical lanes by label:
// front | shared (several labels) | back | ops · tools | others (no label), external dependencies
// to the right of everything.

function repo(name: string, labels: string[], branch: string | null = 'main'): RepoBox {
  return { id: `repo:${name}`, name, branch, labels, systems: [] };
}

describe('laneOf', () => {
  it('puts a front repository in the front lane', () => {
    expect(laneOf(['front'])).toBe('front');
  });

  it('puts a back repository in the back lane', () => {
    expect(laneOf(['back'])).toBe('back');
  });

  it('puts ops and tools in the same lane', () => {
    expect(laneOf(['ops'])).toBe('ops');
    expect(laneOf(['tools'])).toBe('ops');
    expect(laneOf(['ops', 'tools'])).toBe('ops');
  });

  it('puts a repository with several labels in the shared lane', () => {
    expect(laneOf(['front', 'back'])).toBe('shared');
    expect(laneOf(['back', 'ops'])).toBe('shared');
  });

  it('puts a repository without label in the others lane', () => {
    expect(laneOf([])).toBe('others');
  });
});

describe('repoLanes', () => {
  const REPOS = [
    repo('infra', ['ops']),
    repo('api', ['back']),
    repo('web', ['front']),
    repo('docs', []),
    repo('sdk', ['front', 'back']),
    repo('admin', ['front']),
  ];

  it('orders the lanes front, shared, back, ops, others', () => {
    expect(repoLanes(REPOS).map((l) => l.id)).toEqual(['front', 'shared', 'back', 'ops', 'others']);
  });

  it('keeps the repositories of a lane in the order given', () => {
    const lanes = repoLanes(REPOS);
    expect(lanes[0].repoIds).toEqual(['repo:web', 'repo:admin']);
    expect(lanes[1].repoIds).toEqual(['repo:sdk']);
  });

  it('leaves out the lanes that hold no repository', () => {
    expect(repoLanes([repo('web', ['front']), repo('api', ['back'])]).map((l) => l.id)).toEqual([
      'front',
      'back',
    ]);
  });

  it('counts the hidden repositories apart from the total', () => {
    const lanes = repoLanes(REPOS, { visible: new Set(['repo:web', 'repo:api']) });
    expect(lanes.map((l) => l.id)).toEqual(['front', 'back']);
    expect(lanes[0]).toMatchObject({ repoIds: ['repo:web'], shown: 1, total: 2 });
    expect(lanes[1]).toMatchObject({ shown: 1, total: 1 });
  });

  it('applies the manual order inside a lane, the others following', () => {
    const lanes = repoLanes(REPOS, { manualOrder: ['repo:admin', 'repo:web'] });
    expect(lanes[0].repoIds).toEqual(['repo:admin', 'repo:web']);
  });

  it('ignores a manual order that crosses lanes', () => {
    const lanes = repoLanes(REPOS, { manualOrder: ['repo:api', 'repo:admin'] });
    expect(lanes.map((l) => l.repoIds)).toEqual([
      ['repo:admin', 'repo:web'],
      ['repo:sdk'],
      ['repo:api'],
      ['repo:infra'],
      ['repo:docs'],
    ]);
  });
});

describe('laneCount', () => {
  it('says "N repos" when all are shown', () => {
    const lane = repoLanes([repo('a', ['front']), repo('b', ['front']), repo('c', ['front'])])[0];
    expect(laneCount(lane)).toEqual({ key: 'map.lanes.count', params: { count: 3 } });
  });

  it('says "N of M repos" when some are hidden', () => {
    const lane = repoLanes([repo('a', ['front']), repo('b', ['front'])], {
      visible: new Set(['repo:a']),
    })[0];
    expect(laneCount(lane)).toEqual({ key: 'map.lanes.countOf', params: { shown: 1, total: 2 } });
  });
});

describe('placeRepoLanes', () => {
  const BOX = { width: 100, height: 40 };
  const lanes = repoLanes([
    repo('web', ['front']),
    repo('admin', ['front']),
    repo('api', ['back']),
  ]);

  it('places lanes left to right, with front left of back', () => {
    const placed = placeRepoLanes(lanes, BOX, { gap: 10, laneGap: 30 });
    expect(placed.lanes.map((l) => [l.id, l.x])).toEqual([
      ['front', 0],
      ['back', 130],
    ]);
  });

  it('stacks the repositories of a lane downwards', () => {
    const placed = placeRepoLanes(lanes, BOX, { gap: 10, laneGap: 30 });
    expect(placed.lanes[0].repos).toEqual([
      { id: 'repo:web', x: 0, y: 0 },
      { id: 'repo:admin', x: 0, y: 50 },
    ]);
    expect(placed.lanes[0]).toMatchObject({ width: 100, height: 90 });
  });

  it('puts the external dependencies to the right of every lane', () => {
    const placed = placeRepoLanes(lanes, BOX, { gap: 10, laneGap: 30 });
    expect(placed.externalX).toBe(260);
  });
});

describe('repoHeader', () => {
  const box = repo('api', ['back'], 'feat/order-total');

  it('shows name, labels and branch on a box wide enough', () => {
    expect(repoHeader(box, 320)).toEqual({
      name: 'api',
      labels: ['back'],
      branch: 'feat/order-total',
      compact: false,
    });
  });

  it('keeps only the name, smaller, under 200 px on screen', () => {
    expect(REPO_COMPACT_WIDTH).toBe(200);
    expect(repoHeader(box, 199)).toEqual({ name: 'api', labels: [], branch: null, compact: true });
  });

  it('is not compact at exactly 200 px', () => {
    expect(repoHeader(box, 200).compact).toBe(false);
  });
});
