import type { DiffLine } from './line-diff.logic';

/** Pass as `above` / `below` to show every line of the file on that side. */
export const ALL_LINES = Number.POSITIVE_INFINITY;

/** A diff line with the highlighted HTML of its text, null when no colored text covers it. */
export interface ColoredDiffLine extends DiffLine {
  html: string | null;
}

/** Colored lines of one side: `html[i]` is the line number `start + i`. */
export interface ColoredSide {
  html: string[];
  start: number;
}

/** Adds the colored text to each line: a removed line reads the base, the others the head. */
export function colorDiffLines(
  lines: DiffLine[],
  base: ColoredSide | null,
  head: ColoredSide | null,
): ColoredDiffLine[] {
  return lines.map((line) => {
    const [side, number] = line.kind === 'removed' ? [base, line.oldLine] : [head, line.newLine];
    const html = side && number !== null ? (side.html[number - side.start] ?? null) : null;
    return { ...line, html };
  });
}

function splitFile(text: string): string[] {
  return (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n');
}

function numbers(lines: DiffLine[], key: 'oldLine' | 'newLine'): number[] {
  return lines.map((l) => l[key]).filter((n): n is number => n !== null);
}

/** Adds context lines (read in the head file) above and below a block, numbered on both sides. */
export function extendContext(
  lines: DiffLine[],
  headFileText: string,
  extra: { above: number; below: number },
): DiffLine[] {
  const news = numbers(lines, 'newLine');
  if (news.length === 0 || (extra.above <= 0 && extra.below <= 0)) return lines;
  const olds = numbers(lines, 'oldLine');
  const file = splitFile(headFileText);
  const newTop = Math.min(...news);
  const newBottom = Math.max(...news);
  // Without any old line, the two sides stay aligned.
  const oldTop = olds.length > 0 ? Math.min(...olds) : newTop;
  const oldBottom = olds.length > 0 ? Math.max(...olds) : newBottom;
  const above = Math.min(extra.above, newTop - 1);
  const below = Math.min(extra.below, file.length - newBottom);
  const context = (newLine: number, oldLine: number): DiffLine => ({
    kind: 'context',
    text: file[newLine - 1],
    oldLine,
    newLine,
  });
  const before: DiffLine[] = [];
  for (let i = Math.max(above, 0); i >= 1; i--) {
    before.push(context(newTop - i, oldTop - i));
  }
  const after: DiffLine[] = [];
  for (let i = 1; i <= below; i++) after.push(context(newBottom + i, oldBottom + i));
  return [...before, ...lines, ...after];
}

/** Joins the blocks that overlap or touch (no hidden line between them), without repeating a line. */
export function mergeTouchingBlocks<T extends DiffLine>(blocks: T[][]): T[][] {
  const out: T[][] = [];
  for (const block of blocks) {
    const last = out[out.length - 1];
    const first = numbers(block, 'newLine')[0];
    const lastNew = last ? Math.max(...numbers(last, 'newLine')) : undefined;
    if (!last || first === undefined || lastNew === undefined || first > lastNew + 1) {
      out.push([...block]);
      continue;
    }
    const lastOld = Math.max(0, ...numbers(last, 'oldLine'));
    for (const line of block) {
      const seen =
        line.newLine !== null
          ? line.newLine <= lastNew
          : line.oldLine !== null && line.oldLine <= lastOld;
      if (!seen) last.push(line);
    }
  }
  return out;
}

export interface SideBySideRow<T extends DiffLine = DiffLine> {
  left: T | null;
  right: T | null;
}

/** Rows of the side-by-side view: a removed run faces the added run that replaces it. */
export function sideBySideRows<T extends DiffLine>(lines: T[]): SideBySideRow<T>[] {
  const rows: SideBySideRow<T>[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === 'context') {
      rows.push({ left: line, right: line });
      i++;
      continue;
    }
    const removed: T[] = [];
    const added: T[] = [];
    while (i < lines.length && lines[i].kind === 'removed') removed.push(lines[i++]);
    while (i < lines.length && lines[i].kind === 'added') added.push(lines[i++]);
    for (let k = 0; k < Math.max(removed.length, added.length); k++) {
      rows.push({ left: removed[k] ?? null, right: added[k] ?? null });
    }
  }
  return rows;
}

/** The lines of one block: its diff, the context asked for (read in the head file), then colored. */
export function buildDiffLines(input: {
  plain: DiffLine[];
  headFileText: string | undefined;
  extra: { above: number; below: number } | undefined;
  base: ColoredSide | null;
  head: ColoredSide | null;
}): ColoredDiffLine[] {
  const { plain, headFileText, extra } = input;
  const extended =
    headFileText !== undefined && extra ? extendContext(plain, headFileText, extra) : plain;
  return colorDiffLines(extended, input.base, input.head);
}
