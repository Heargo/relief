import { describe, expect, it } from 'vitest';

import { splitHighlightedLines } from '../../map/helpers/node-panel.logic';
import {
  ALL_LINES,
  colorDiffLines,
  extendContext,
  mergeTouchingBlocks,
  sideBySideRows,
} from './diff-context.logic';
import type { DiffLine } from './line-diff.logic';

const ctx = (text: string, oldLine: number, newLine: number): DiffLine => ({
  kind: 'context',
  text,
  oldLine,
  newLine,
});
const rem = (text: string, oldLine: number): DiffLine => ({
  kind: 'removed',
  text,
  oldLine,
  newLine: null,
});
const add = (text: string, newLine: number): DiffLine => ({
  kind: 'added',
  text,
  oldLine: null,
  newLine,
});

describe('colorDiffLines', () => {
  it('takes the colored text of the base for a removed line and of the head for the others', () => {
    const lines = [ctx('a', 1, 1), rem('b', 2), add('B', 2)];
    const colored = colorDiffLines(
      lines,
      { html: ['<span class="k">a</span>', '<span class="k">b</span>'], start: 1 },
      { html: ['<span class="k">a</span>', '<span class="s">B</span>'], start: 1 },
    );
    expect(colored.map((l) => l.html)).toEqual([
      '<span class="k">a</span>',
      '<span class="k">b</span>',
      '<span class="s">B</span>',
    ]);
    expect(colored.map((l) => l.kind)).toEqual(['context', 'removed', 'added']);
  });

  it('reads the colored text from the first line number of each side', () => {
    const colored = colorDiffLines(
      [ctx('x', 15, 17)],
      { html: ['old14', 'old15'], start: 14 },
      { html: ['new16', 'new17'], start: 16 },
    );
    expect(colored[0].html).toBe('new17');
  });

  it('leaves a line plain (null) when no colored text covers it', () => {
    const colored = colorDiffLines([add('x', 9)], null, { html: ['only'], start: 1 });
    expect(colored[0].html).toBeNull();
  });

  it('keeps balanced tags on every line of a token that spans several lines', () => {
    const html = splitHighlightedLines('<span class="c">/* a\nb\nc */</span>\nx');
    const colored = colorDiffLines(
      [ctx('/* a', 1, 1), ctx('b', 2, 2), ctx('c */', 3, 3), ctx('x', 4, 4)],
      { html, start: 1 },
      { html, start: 1 },
    );
    expect(colored.map((l) => l.html)).toEqual([
      '<span class="c">/* a</span>',
      '<span class="c">b</span>',
      '<span class="c">c */</span>',
      'x',
    ]);
  });
});

describe('extendContext', () => {
  const FILE = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9', 'l10'].join('\n');
  const symbol = [ctx('l4', 4, 4), rem('old5', 5), add('l5', 5), ctx('l6', 6, 6)];

  it('returns the lines unchanged when nothing is added', () => {
    expect(extendContext(symbol, FILE, { above: 0, below: 0 })).toEqual(symbol);
  });

  it('adds context lines above and below, numbered on both sides', () => {
    expect(extendContext(symbol, FILE, { above: 2, below: 1 })).toEqual([
      ctx('l2', 2, 2),
      ctx('l3', 3, 3),
      ...symbol,
      ctx('l7', 7, 7),
    ]);
  });

  it('shifts the base numbers by the offset between the two sides', () => {
    // The head has two more lines before the symbol, and one fewer after the change.
    const shifted = [ctx('l6', 4, 6), rem('old7', 5), add('l7', 7), ctx('l8', 6, 8)];
    const out = extendContext(shifted, FILE, { above: 1, below: 1 });
    expect(out[0]).toEqual(ctx('l5', 3, 5));
    expect(out[out.length - 1]).toEqual(ctx('l9', 7, 9));
  });

  it('stops at the first and last line of the file', () => {
    const out = extendContext(symbol, FILE, { above: 50, below: 50 });
    expect(out[0]).toEqual(ctx('l1', 1, 1));
    expect(out[out.length - 1]).toEqual(ctx('l10', 10, 10));
    expect(out).toHaveLength(10 + 1);
  });

  it('shows the whole file for ALL_LINES', () => {
    const out = extendContext(symbol, FILE, { above: ALL_LINES, below: ALL_LINES });
    expect(out.filter((l) => l.newLine !== null).map((l) => l.newLine)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
  });
});

describe('mergeTouchingBlocks', () => {
  it('keeps blocks that stay apart', () => {
    const a = [ctx('l1', 1, 1), ctx('l2', 2, 2)];
    const b = [ctx('l5', 5, 5)];
    expect(mergeTouchingBlocks([a, b])).toEqual([a, b]);
  });

  it('joins two blocks that overlap, without repeating a line', () => {
    const a = [ctx('l3', 3, 3), ctx('l4', 4, 4), ctx('l5', 5, 5)];
    const b = [ctx('l5', 5, 5), ctx('l6', 6, 6)];
    expect(mergeTouchingBlocks([a, b])).toEqual([
      [ctx('l3', 3, 3), ctx('l4', 4, 4), ctx('l5', 5, 5), ctx('l6', 6, 6)],
    ]);
  });

  it('joins two blocks that touch (no hidden line between them)', () => {
    const a = [ctx('l3', 3, 3), ctx('l4', 4, 4)];
    const b = [add('l5', 5)];
    expect(mergeTouchingBlocks([a, b])).toEqual([[...a, ...b]]);
  });

  it('joins a chain of blocks into one', () => {
    const a = [ctx('l1', 1, 1), ctx('l2', 2, 2)];
    const b = [ctx('l2', 2, 2), ctx('l3', 3, 3)];
    const c = [ctx('l3', 3, 3), ctx('l4', 4, 4)];
    expect(mergeTouchingBlocks([a, b, c])).toHaveLength(1);
    expect(mergeTouchingBlocks([a, b, c])[0].map((l) => l.newLine)).toEqual([1, 2, 3, 4]);
  });
});

describe('sideBySideRows', () => {
  it('puts a context line on both sides', () => {
    const line = ctx('a', 1, 1);
    expect(sideBySideRows([line])).toEqual([{ left: line, right: line }]);
  });

  it('pairs a removed line with the added line that replaces it', () => {
    const r = rem('b', 2);
    const a = add('B', 2);
    expect(sideBySideRows([r, a])).toEqual([{ left: r, right: a }]);
  });

  it('leaves the other side empty for a lone removed or added line', () => {
    const r = rem('x', 2);
    const a = add('y', 2);
    expect(sideBySideRows([r, ctx('c', 3, 2), a])).toEqual([
      { left: r, right: null },
      { left: ctx('c', 3, 2), right: ctx('c', 3, 2) },
      { left: null, right: a },
    ]);
  });

  it('pairs runs in order and pads the shorter side', () => {
    const [r1, r2, r3] = [rem('1', 1), rem('2', 2), rem('3', 3)];
    const [a1, a2] = [add('A', 1), add('B', 2)];
    expect(sideBySideRows([r1, r2, r3, a1, a2])).toEqual([
      { left: r1, right: a1 },
      { left: r2, right: a2 },
      { left: r3, right: null },
    ]);
  });
});
