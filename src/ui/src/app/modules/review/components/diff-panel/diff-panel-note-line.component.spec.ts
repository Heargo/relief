import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { describe, expect, it, vi } from 'vitest';

import type { DiffResponse } from '../../../../core/models/contract';
import { ReliefApiService } from '../../../../core/services/relief-api.service';
import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { DiffPanelComponent } from './diff-panel.component';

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

describe('DiffPanelComponent notes on a line', () => {
  it('asks for a note with the new-file line of the node, none on a removed line', async () => {
    const api = { code: vi.fn(async (node: string, side: string) => TEXTS[`${node}|${side}`]) };
    TestBed.configureTestingModule({
      imports: [DiffPanelComponent],
      providers: [...TEST_PROVIDERS, { provide: ReliefApiService, useValue: api }],
    });
    await TestBed.inject(TranslateService).use('en').toPromise();
    const fixture = TestBed.createComponent(DiffPanelComponent);
    fixture.componentRef.setInput('diff', diff);
    fixture.componentRef.setInput('nodeId', FILE);
    fixture.componentRef.setInput('range', 'main...feat/promo-codes');
    const asked = vi.fn();
    const hovered = vi.fn();
    fixture.componentInstance.noteLine.subscribe(asked);
    fixture.componentInstance.lineHover.subscribe(hovered);
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const rows = Array.from(el.querySelectorAll<HTMLElement>('[data-testid="diff-line"]'));
    const buttons = el.querySelectorAll('[data-testid="diff-line-add-note"]');
    // Context, removed, added, context: the removed line has no new-file number.
    expect(rows).toHaveLength(4);
    expect(buttons).toHaveLength(3);
    (rows[2].querySelector('[data-testid="diff-line-add-note"]') as HTMLElement).click();
    expect(asked).toHaveBeenCalledWith({ node: FILE, line: 2 });
    rows[2].dispatchEvent(new MouseEvent('mouseenter'));
    expect(hovered).toHaveBeenCalledWith({ node: FILE, line: 2 });
    rows[2].dispatchEvent(new MouseEvent('mouseleave'));
    expect(hovered).toHaveBeenLastCalledWith(null);
  });
});
