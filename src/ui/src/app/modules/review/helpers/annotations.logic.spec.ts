import { describe, expect, it } from 'vitest';

import type { Annotation, Node } from '../../../core/models/contract';
import {
  annotationBadgeCount,
  annotationLines,
  annotationsOfNode,
  annotationTarget,
  foldAnnotations,
  placeAnnotations,
} from './annotations.logic';

// R24: annotations come from the launch (`LaunchBrief`, contract of C07), never computed by relief.
// Expected values are literals from the ticket and the mockup (`annTarget`, `annBadge`, `annsIn`,
// `annHTML`, `codeHTML`).

const BILLING = 'pkg:@acme/api/billing';
const DISCOUNT = `${BILLING}::file:apps/api/billing/discount.ts`;
const AUTH = 'pkg:@acme/api/auth';
const SESSION = `${AUTH}::file:apps/api/auth/session.ts`;
const REFRESH = `${SESSION}::sym:SessionStore.refresh`;
const INPUT = 'pkg:@acme/web/components::file:apps/web/components/PromoCodeInput.tsx';

const PARENTS: Record<string, string | null> = {
  [REFRESH]: SESSION,
  [SESSION]: AUTH,
  [AUTH]: null,
  [DISCOUNT]: BILLING,
  [BILLING]: null,
  [INPUT]: null,
};
const parentOf = (id: string) => PARENTS[id] ?? null;

function annotation(over: Partial<Annotation> = {}): Annotation {
  return {
    done: false,
    index: 1,
    kind: 'review',
    source: 'claude-code',
    target: { type: 'pr' },
    text: 'text',
    ...over,
  };
}
const on = (id: string, at: string, over: Partial<Annotation> = {}) =>
  annotation({ target: { type: 'node', id, at }, ...over });

describe('annotationLines', () => {
  it('writes a range with an en dash and a single line alone', () => {
    expect(annotationLines([4, 6])).toBe('l. 4–6');
    expect(annotationLines([1, 1])).toBe('l. 1');
  });
});

describe('annotationTarget', () => {
  it('reads a symbol as file › symbol with its lines', () => {
    const a = on(REFRESH, 'apps/api/auth/session.ts#SessionStore.refresh', { lines: [4, 6] });
    expect(annotationTarget(a)).toEqual({
      type: 'node',
      id: REFRESH,
      text: 'session.ts › SessionStore.refresh · l. 4–6',
    });
  });

  it('reads a file by its name, with a single line', () => {
    const a = on(INPUT, 'apps/web/components/PromoCodeInput.tsx', { lines: [1, 1] });
    expect(annotationTarget(a)).toEqual({
      type: 'node',
      id: INPUT,
      text: 'PromoCodeInput.tsx · l. 1',
    });
  });

  it('reads a file without lines as its bare name', () => {
    expect(annotationTarget(on(SESSION, 'apps/api/auth/session.ts'))).toEqual({
      type: 'node',
      id: SESSION,
      text: 'session.ts',
    });
  });

  it('reads a folder by its path, without the trailing slash', () => {
    expect(annotationTarget(on(BILLING, 'apps/api/billing/'))).toEqual({
      type: 'node',
      id: BILLING,
      text: 'apps/api/billing',
    });
  });

  it('puts the repository first in a workspace', () => {
    const id = `repo:acme-api/${DISCOUNT}::sym:applyDiscount`;
    const a = on(id, 'acme-api:apps/api/billing/discount.ts#applyDiscount', { lines: [3, 3] });
    expect(annotationTarget(a)).toEqual({
      type: 'node',
      id,
      text: 'acme-api : discount.ts › applyDiscount · l. 3',
    });
  });

  it('keeps the whole-PR and not-found targets apart', () => {
    expect(annotationTarget(annotation())).toEqual({ type: 'pr' });
    const lost = annotation({ target: { type: 'unresolved', at: 'apps/web/hooks/usePromo.ts' } });
    expect(annotationTarget(lost)).toEqual({
      type: 'unresolved',
      at: 'apps/web/hooks/usePromo.ts',
    });
  });
});

describe('annotationBadgeCount', () => {
  const list = [
    on(REFRESH, 'a', { index: 1 }),
    on(SESSION, 'b', { index: 2 }),
    on(REFRESH, 'c', { index: 3, done: true }),
    on(INPUT, 'd', { index: 4 }),
    annotation({ index: 5 }),
    annotation({ index: 6, target: { type: 'unresolved', at: 'x' } }),
  ];

  it('on a closed box, counts the untreated annotations of the node and of everything below', () => {
    expect(annotationBadgeCount(list, AUTH, parentOf, false)).toBe(2);
    expect(annotationBadgeCount(list, SESSION, parentOf, false)).toBe(2);
  });

  it('on a leaf, counts its own untreated annotations', () => {
    expect(annotationBadgeCount(list, REFRESH, parentOf, false)).toBe(1);
  });

  it('on an open box, counts only the annotations aimed at the box itself', () => {
    expect(annotationBadgeCount(list, AUTH, parentOf, true)).toBe(0);
    expect(annotationBadgeCount(list, SESSION, parentOf, true)).toBe(1);
  });

  it('ignores whole-PR, not-found and treated annotations, and other nodes', () => {
    expect(annotationBadgeCount(list, INPUT, parentOf, false)).toBe(1);
    expect(annotationBadgeCount(list, DISCOUNT, parentOf, false)).toBe(0);
  });
});

describe('annotationsOfNode', () => {
  const list = [
    on(REFRESH, 'a', { index: 1 }),
    on(SESSION, 'b', { index: 2 }),
    on(INPUT, 'c', { index: 3 }),
    annotation({ index: 4 }),
  ];
  const node = (id: string, kind: Node['kind']) => ({ id, kind });

  it('gives a symbol only its own annotations', () => {
    expect(annotationsOfNode(list, node(REFRESH, 'symbol'), parentOf).map((a) => a.index)).toEqual([
      1,
    ]);
  });

  it('gives a file its own annotations and those of its symbols, in the order of the file', () => {
    expect(annotationsOfNode(list, node(SESSION, 'file'), parentOf).map((a) => a.index)).toEqual([
      1, 2,
    ]);
  });

  it('gives a container those of its whole content, and never the whole-PR ones', () => {
    expect(annotationsOfNode(list, node(AUTH, 'package'), parentOf).map((a) => a.index)).toEqual([
      1, 2,
    ]);
  });
});

describe('foldAnnotations', () => {
  const six = Array.from({ length: 6 }, (_, i) => annotation({ index: i + 1 }));

  it('shows the first four and counts the others', () => {
    const { shown, more } = foldAnnotations(six, false);
    expect(shown.map((a) => a.index)).toEqual([1, 2, 3, 4]);
    expect(more).toBe(2);
  });

  it('shows all of them once expanded, still telling how many were folded', () => {
    const { shown, more } = foldAnnotations(six, true);
    expect(shown).toHaveLength(6);
    expect(more).toBe(2);
  });

  it('folds nothing up to four', () => {
    expect(foldAnnotations(six.slice(0, 4), false)).toEqual({ shown: six.slice(0, 4), more: 0 });
  });
});

describe('placeAnnotations', () => {
  // The new-side line number of each row of the block, null for a removed line.
  const rows = [1, null, 2, 3, null, 4];

  it('inserts an annotation under its last line', () => {
    const a = annotation({ index: 1, lines: [2, 3] });
    const { top, after } = placeAnnotations([a], rows);
    expect(top).toEqual([]);
    expect([...after.entries()]).toEqual([[3, [a]]]);
  });

  it('puts an annotation whose line is not in the block at the top of the block', () => {
    const a = annotation({ index: 1, lines: [40, 42] });
    expect(placeAnnotations([a], rows)).toEqual({ top: [a], after: new Map() });
  });

  it('keeps several annotations of one line in the order of the file', () => {
    const a = annotation({ index: 1, lines: [1, 1] });
    const b = annotation({ index: 2, lines: [1, 1] });
    expect(placeAnnotations([a, b], rows).after.get(0)).toEqual([a, b]);
  });

  it('leaves out an annotation without lines', () => {
    expect(placeAnnotations([annotation({ lines: null })], rows)).toEqual({
      top: [],
      after: new Map(),
    });
  });
});
