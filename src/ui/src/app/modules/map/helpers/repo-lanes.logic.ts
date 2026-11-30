import type { RepoBox } from './repo-level.logic';

/** The vertical lanes of the Repos level, left to right (external dependencies come after). */
export type LaneId = 'front' | 'shared' | 'back' | 'ops' | 'others';

const LANE_ORDER: readonly LaneId[] = ['front', 'shared', 'back', 'ops', 'others'];

/** Under this width on screen (px) the header of a repository box keeps only its name. */
export const REPO_COMPACT_WIDTH = 200;

const LABEL_LANE: Record<string, LaneId> = {
  front: 'front',
  back: 'back',
  ops: 'ops',
  tools: 'ops',
};

/** The lane of a repository from its labels: several lanes at once make it shared. */
export function laneOf(labels: readonly string[]): LaneId {
  if (labels.length === 0) return 'others';
  const lanes = new Set(labels.map((label) => LABEL_LANE[label] ?? 'others'));
  if (lanes.size > 1) return 'shared';
  return [...lanes][0];
}

export interface RepoLane {
  id: LaneId;
  /** The repositories shown in the lane, in order. */
  repoIds: string[];
  shown: number;
  /** All the repositories of the lane, the hidden ones included. */
  total: number;
}

export interface RepoLanesOptions {
  /** The repositories shown; absent means all. */
  visible?: ReadonlySet<string>;
  /** The order chosen by hand: it applies inside each lane. */
  manualOrder?: readonly string[];
}

/** The repositories grouped in their lanes, in lane order; a lane without a shown repo is left out. */
export function repoLanes(repos: readonly RepoBox[], options: RepoLanesOptions = {}): RepoLane[] {
  const manual = options.manualOrder ?? [];
  const at = (id: string) => {
    const i = manual.indexOf(id);
    return i < 0 ? manual.length : i;
  };
  const lanes: RepoLane[] = [];
  for (const id of LANE_ORDER) {
    const inLane = repos.filter((r) => laneOf(r.labels) === id);
    const shown = inLane
      .filter((r) => !options.visible || options.visible.has(r.id))
      .map((r, i) => ({ id: r.id, i }))
      .sort((a, b) => at(a.id) - at(b.id) || a.i - b.i)
      .map((r) => r.id);
    if (shown.length > 0)
      lanes.push({ id, repoIds: shown, shown: shown.length, total: inLane.length });
  }
  return lanes;
}

/** The count under a lane title: a translation key and its parameters. */
export function laneCount(lane: RepoLane): { key: string; params: Record<string, number> } {
  return lane.shown === lane.total
    ? { key: 'map.lanes.count', params: { count: lane.shown } }
    : { key: 'map.lanes.countOf', params: { shown: lane.shown, total: lane.total } };
}

export interface Size {
  width: number;
  height: number;
}

export interface PlacedLane {
  id: LaneId;
  x: number;
  width: number;
  height: number;
  /** Positions inside the lane. */
  repos: { id: string; x: number; y: number }[];
}

export interface PlacedLanes {
  lanes: PlacedLane[];
  /** Where the column of the external dependencies starts. */
  externalX: number;
}

/**
 * Lanes left to right, the repositories of a lane stacked downwards. `box` is the size of every
 * box, or of each one by id.
 */
export function placeRepoLanes(
  lanes: readonly RepoLane[],
  box: Size | ((id: string) => Size),
  spacing: { gap: number; laneGap: number },
): PlacedLanes {
  const sizeOf = typeof box === 'function' ? box : () => box;
  let x = 0;
  const placed = lanes.map((lane): PlacedLane => {
    let y = 0;
    let width = 0;
    const repos = lane.repoIds.map((id) => {
      const size = sizeOf(id);
      const at = { id, x: 0, y };
      y += size.height + spacing.gap;
      width = Math.max(width, size.width);
      return at;
    });
    const out = { id: lane.id, x, width, height: Math.max(0, y - spacing.gap), repos };
    x += width + spacing.laneGap;
    return out;
  });
  return { lanes: placed, externalX: x };
}

export interface RepoHeader {
  name: string;
  labels: string[];
  branch: string | null;
  compact: boolean;
}

/** What the header of a repository box says at `widthPx` on screen: only the name when small. */
export function repoHeader(repo: RepoBox, widthPx: number): RepoHeader {
  if (widthPx < REPO_COMPACT_WIDTH)
    return { name: repo.name, labels: [], branch: null, compact: true };
  return { name: repo.name, labels: repo.labels, branch: repo.branch, compact: false };
}
