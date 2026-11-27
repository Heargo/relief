import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { DiffResponse } from '../../../../core/models/contract';
import { ReliefApiService } from '../../../../core/services/relief-api.service';
import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { DiffPanelComponent } from './diff-panel.component';

const FILE = 'pkg:api::file:src/session.ts';
const SYM = `${FILE}::sym:refresh`;
const BASE_FILE = [
  '// one',
  '// two',
  '// three',
  'function refresh() {',
  '  return 1;',
  '}',
  '// after',
];
const HEAD_FILE = [
  '// one',
  '// two',
  '// three',
  'function refresh() {',
  '  return 2;',
  '}',
  '// after',
];
const TEXTS: Record<string, string> = {
  [`${SYM}|base`]: 'function refresh() {\n  return 1;\n}',
  [`${SYM}|head`]: 'function refresh() {\n  return 2;\n}',
  [`${FILE}|base`]: BASE_FILE.join('\n'),
  [`${FILE}|head`]: HEAD_FILE.join('\n'),
};
const RESPONSE: DiffResponse = {
  diff: {
    base: 'a'.repeat(40),
    head: 'b'.repeat(40),
    files: [{ path: 'src/session.ts', linesAdded: 1, linesRemoved: 1 }],
    nodes: [{ id: SYM, status: 'modified', body: true, linesAdded: 1, linesRemoved: 1 }],
    edges: [],
  },
  formatOnly: { files: 0, linesAdded: 0, linesRemoved: 0 },
  formatOnlyPaths: [],
  renames: [],
};
const graph = (start: number) =>
  ({
    nodes: [{ id: SYM, kind: 'symbol', span: { startLine: start, endLine: start + 2 } }],
    edges: [],
  }) as never;

async function mount() {
  const api = {
    code: vi.fn((id: string, side: string) => Promise.resolve(TEXTS[`${id}|${side}`])),
  };
  TestBed.configureTestingModule({
    imports: [DiffPanelComponent],
    providers: [...TEST_PROVIDERS, { provide: ReliefApiService, useValue: api }],
  });
  await TestBed.inject(TranslateService).use('en').toPromise();
  const fixture = TestBed.createComponent(DiffPanelComponent);
  fixture.componentRef.setInput('diff', RESPONSE);
  fixture.componentRef.setInput('nodeId', SYM);
  fixture.componentRef.setInput('range', 'main...feat/x');
  fixture.componentRef.setInput('baseGraph', graph(4));
  fixture.componentRef.setInput('headGraph', graph(4));
  fixture.componentRef.setInput('wide', true);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const lines = () => el.querySelectorAll('[data-testid="diff-line"]').length;
  return { api, fixture, el, q, lines };
}

describe('DiffPanelComponent, context and colors', () => {
  beforeEach(() => localStorage.clear());

  it('shows more lines above the block, read from the whole file, when asked', async () => {
    const { api, fixture, q, lines } = await mount();
    expect(lines()).toBe(4);
    q('diff-more-above')!.click();
    await fixture.whenStable();
    expect(api.code).toHaveBeenCalledWith(FILE, 'head', 'main...feat/x');
    expect(lines()).toBeGreaterThan(4);
    expect(fixture.nativeElement.textContent).toContain('// three');
  });

  it('shows more lines below the block', async () => {
    const { fixture, q, el, lines } = await mount();
    q('diff-more-below')!.click();
    await fixture.whenStable();
    expect(lines()).toBeGreaterThan(4);
    expect(el.textContent).toContain('// after');
  });

  it('shows the whole file at once', async () => {
    const { fixture, q, lines } = await mount();
    q('diff-all')!.click();
    await fixture.whenStable();
    // 7 lines of the file plus the removed line.
    expect(lines()).toBe(8);
  });

  it('colors the tokens of the lines', async () => {
    const { el } = await mount();
    await vi.waitFor(() =>
      expect(
        el.querySelectorAll('[data-testid="diff-line-text"] [class^="hljs-"]').length,
      ).toBeGreaterThan(0),
    );
  });

  it('keeps the added and removed marks on colored lines', async () => {
    const { el } = await mount();
    await vi.waitFor(() =>
      expect(
        el.querySelectorAll('[data-testid="diff-line"][data-kind="added"] [class^="hljs-"]').length,
      ).toBeGreaterThan(0),
    );
    expect(el.querySelectorAll('[data-testid="diff-line"][data-kind="removed"]').length).toBe(1);
  });

  it('shows the unified view by default and the side-by-side view when chosen', async () => {
    const { fixture, q, el } = await mount();
    expect(q('diff-view-toggle')!.dataset['view']).toBe('unified');
    expect(el.querySelectorAll('[data-testid="diff-row"]').length).toBe(0);
    q('diff-view-toggle')!.click();
    await fixture.whenStable();
    expect(q('diff-view-toggle')!.dataset['view']).toBe('split');
    // 2 context + 1 paired change row + 1 context.
    expect(el.querySelectorAll('[data-testid="diff-row"]').length).toBe(3);
  });

  it('remembers the chosen view for the next panel', async () => {
    const first = await mount();
    first.q('diff-view-toggle')!.click();
    await first.fixture.whenStable();
    TestBed.resetTestingModule();
    const second = await mount();
    expect(second.q('diff-view-toggle')!.dataset['view']).toBe('split');
  });
});
