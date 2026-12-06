import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { describe, expect, it, vi } from 'vitest';

import type { Annotation, DiffResponse } from '../../../../core/models/contract';
import { ReliefApiService } from '../../../../core/services/relief-api.service';
import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { DiffPanelComponent } from './diff-panel.component';

// R24, diff. An annotation with `lines` is inserted as `diff-annotation` under the last of its
// lines, on the source (new) side; when that line is not in the displayed block, at the top of the
// block. Signed "<source> · annotation <type> · l. x" (`diff-annotation-sign`).

const FILE = 'pkg:tools::file:tools/total.rs';
const TEXTS: Record<string, string> = {
  [`${FILE}|base`]: 'fn total() -> u32 {\n    1 + 1\n}',
  [`${FILE}|head`]: 'fn total() -> u32 {\n    1 * 1\n}',
};
const diff = {
  diff: {
    base: 'a'.repeat(40),
    head: 'b'.repeat(40),
    files: [{ path: 'tools/total.rs', linesAdded: 1, linesRemoved: 1 }],
    nodes: [],
    edges: [],
  },
  formatOnly: { files: 0, linesAdded: 0, linesRemoved: 0 },
  renames: [],
} as unknown as DiffResponse;

const annotation = (index: number, over: Partial<Annotation>): Annotation => ({
  done: false,
  index,
  kind: 'question',
  source: 'claude-code',
  target: { type: 'node', id: FILE, at: 'tools/total.rs' },
  text: `annotation ${index}`,
  ...over,
});

async function render(annotations: Annotation[]) {
  const api = { code: vi.fn(async (node: string, side: string) => TEXTS[`${node}|${side}`]) };
  TestBed.configureTestingModule({
    imports: [DiffPanelComponent],
    providers: [...TEST_PROVIDERS, { provide: ReliefApiService, useValue: api }],
  });
  await TestBed.inject(TranslateService).use('fr').toPromise();
  const fixture = TestBed.createComponent(DiffPanelComponent);
  fixture.componentRef.setInput('diff', diff);
  fixture.componentRef.setInput('nodeId', FILE);
  fixture.componentRef.setInput('range', 'main...feat/promo-codes');
  fixture.componentRef.setInput('annotations', annotations);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  // The block in reading order: diff lines and annotations.
  const sequence = () =>
    Array.from(
      el.querySelectorAll<HTMLElement>(
        '[data-testid="diff-line"], [data-testid="diff-annotation"]',
      ),
    ).map((e) =>
      e.dataset['testid'] === 'diff-annotation'
        ? `annotation ${e.dataset['index']}`
        : `${e.dataset['kind']} ${e.dataset['newLine'] ?? '-'}`,
    );
  return { el, sequence };
}

describe('DiffPanelComponent annotations', () => {
  it('inserts an annotation under the last of its lines', async () => {
    const { sequence } = await render([annotation(1, { lines: [1, 2] })]);
    expect(sequence()).toEqual(['context 1', 'removed -', 'added 2', 'annotation 1', 'context 3']);
  });

  it('puts an annotation whose line is not in the block at the top of the block', async () => {
    const { sequence } = await render([annotation(1, { lines: [40, 41] })]);
    expect(sequence()).toEqual(['annotation 1', 'context 1', 'removed -', 'added 2', 'context 3']);
  });

  it('signs it with the source, the type and the lines, and shows its glyph and text', async () => {
    const { el } = await render([annotation(1, { kind: 'warning', lines: [1, 2] })]);
    const note = el.querySelector('[data-testid="diff-annotation"]')!;
    expect(note.getAttribute('data-kind')).toBe('warning');
    expect(note.querySelector('[data-testid="annotation-glyph"]')?.textContent?.trim()).toBe('!');
    expect(note.textContent).toContain('annotation 1');
    expect(note.querySelector('[data-testid="diff-annotation-sign"]')?.textContent?.trim()).toBe(
      'claude-code · annotation attention · l. 1–2',
    );
  });

  it('inserts nothing for an annotation without lines', async () => {
    const { sequence } = await render([annotation(1, { lines: null })]);
    expect(sequence().some((s) => s.startsWith('annotation'))).toBe(false);
  });

  it('inserts nothing without annotations', async () => {
    const { el } = await render([]);
    expect(el.querySelector('[data-testid="diff-annotation"]')).toBeNull();
  });
});
