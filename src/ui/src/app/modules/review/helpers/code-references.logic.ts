import type { CodeReference } from '../../../core/models/contract';
import type { ColoredDiffLine } from './diff-context.logic';

/** Where an identifier of a line refers to another node (columns count characters). */
export interface LineReference {
  column: number;
  length: number;
  target: string;
}

const TOKEN = /(<[^>]*>)/;
const UNIT = /&#?\w+;|[\s\S]/gu;

function escapeAttribute(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** Escapes a plain text line so that it can go through `linkReferences`. */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Wraps the referenced identifiers of a highlighted line (highlight.js HTML) in links
 * `<a class="code-ref" data-target>`, one per text run so that the highlight tags stay balanced.
 * An HTML entity counts as one character.
 *
 * Safety: the input is trusted HTML (it goes through `trustHtml`). Its text never holds a raw `<`
 * (highlight.js escapes the code, `escapeHtml` does it for plain lines), so splitting on `<...>`
 * only meets real tags; the only text added here is the link tag, whose `data-target` is escaped.
 */
export function linkReferences(lineHtml: string, references: readonly LineReference[]): string {
  if (references.length === 0) return lineHtml;
  const sorted = [...references]
    .filter((r) => r.length > 0)
    .sort((a, b) => a.column - b.column || b.length - a.length);
  let position = 0;
  let out = '';
  for (const part of lineHtml.split(TOKEN)) {
    if (part.startsWith('<') && part.endsWith('>')) {
      out += part;
      continue;
    }
    let run = '';
    let runTarget: string | null = null;
    const flush = (): void => {
      if (run === '') return;
      out +=
        runTarget === null
          ? run
          : `<a class="code-ref" data-testid="code-ref" data-target="${escapeAttribute(runTarget)}">${run}</a>`;
      run = '';
    };
    for (const unit of part.match(UNIT) ?? []) {
      const found = sorted.find((r) => position >= r.column && position < r.column + r.length);
      const target = found?.target ?? null;
      if (target !== runTarget) {
        flush();
        runTarget = target;
      }
      run += unit;
      position++;
    }
    flush();
  }
  return out;
}

/** The references of one line, from the list of a file. */
export function referencesOfLine(references: readonly CodeReference[], line: number) {
  return references
    .filter((r) => r.line === line)
    .map((r) => ({ column: r.column, length: r.length, target: r.target }));
}

/** Links the identifiers of diff lines: a removed line reads the base references, the others the head ones. */
export function linkDiffLines(
  lines: ColoredDiffLine[],
  base: readonly CodeReference[],
  head: readonly CodeReference[],
): ColoredDiffLine[] {
  if (base.length === 0 && head.length === 0) return lines;
  return lines.map((line) => {
    const [refs, number] =
      line.kind === 'removed' ? ([base, line.oldLine] as const) : ([head, line.newLine] as const);
    if (number === null) return line;
    const here = referencesOfLine(refs, number);
    if (here.length === 0) return line;
    return { ...line, html: linkReferences(line.html ?? escapeHtml(line.text), here) };
  });
}

/** The target of a click on a link of a code line, with whether `Ctrl` (or `Cmd`) was held. */
export function clickedReference(event: {
  target: EventTarget | null;
  ctrlKey: boolean;
  metaKey: boolean;
}): { target: string; keepReading: boolean } | null {
  const element = event.target as Element | null;
  const link = element?.closest?.('a.code-ref') ?? null;
  const target = link?.getAttribute('data-target');
  return target ? { target, keepReading: event.ctrlKey || event.metaKey } : null;
}
