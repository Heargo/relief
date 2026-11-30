import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { describe, expect, it } from 'vitest';

import type { ReadingItem } from '../../../../core/models/contract';
import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import type { ReadingMode } from '../../business/reading-order.business';
import { ReadingOrderSectionComponent } from './reading-order-section.component';

const FILE = 'pkg:@acme/api/billing::file:apps/api/billing/invoice.ts';
const ITEMS = [{ id: FILE, reasons: [{ kind: 'lines', added: 3, removed: 1 }] }] as ReadingItem[];

async function render(
  options: { mode?: ReadingMode; selected?: string | null; selectedCommit?: string | null } = {},
) {
  TestBed.configureTestingModule({
    imports: [ReadingOrderSectionComponent],
    providers: TEST_PROVIDERS,
  });
  await TestBed.inject(TranslateService).use('en');
  const fixture = TestBed.createComponent(ReadingOrderSectionComponent);
  const ref = fixture.componentRef;
  ref.setInput('items', ITEMS);
  ref.setInput('progress', { seen: 0, total: 1 });
  ref.setInput('mode', options.mode ?? 'file');
  ref.setInput('selected', options.selected ?? null);
  ref.setInput('selectedCommit', options.selectedCommit ?? null);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const byId = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement;
  return { el, byId, fixture };
}

describe('ReadingOrderSectionComponent controls', () => {
  it('renders the reading mode as a mini segmented control, the active one on and pressed', async () => {
    const { byId } = await render({ mode: 'symbol' });
    const seg = byId('reading-mode-symbol').closest('.mini-seg');
    expect(seg, 'a .mini-seg around the mode buttons').not.toBeNull();
    expect(seg?.contains(byId('reading-mode-file'))).toBe(true);
    expect(seg?.contains(byId('reading-mode-commit'))).toBe(true);
    expect(byId('reading-mode-symbol').classList.contains('on')).toBe(true);
    expect(byId('reading-mode-symbol').getAttribute('aria-pressed')).toBe('true');
    expect(byId('reading-mode-file').classList.contains('on')).toBe(false);
    expect(byId('reading-mode-file').getAttribute('aria-pressed')).toBe('false');
  });

  it('has no "Mark seen", "Seen, next" or progress line any more: the sticky bar and the PR card carry them', async () => {
    const { byId } = await render({ selected: FILE });
    for (const id of ['reading-mark', 'reading-mark-next', 'reading-progress']) {
      expect(byId(id), id).toBeNull();
    }
  });

  it('"Step by step" is a checkbox in the section header, and a change emits stepChange', async () => {
    const { byId, fixture } = await render();
    const toggle = byId('toggle-step-by-step') as HTMLInputElement;
    expect(toggle.tagName).toBe('INPUT');
    expect(toggle.type).toBe('checkbox');
    expect(toggle.closest('h3'), 'in the h3').not.toBeNull();
    expect(toggle.checked).toBe(false);
    const emitted: boolean[] = [];
    fixture.componentInstance.stepChange.subscribe((v: boolean) => emitted.push(v));
    toggle.click();
    expect(emitted).toEqual([true]);
  });

  it('shows the modes in a mini segment: file, symbol, commit', async () => {
    const { el, byId } = await render();
    const seg = byId('reading-mode-file').closest('.mini-seg');
    expect(seg, 'a .mini-seg around the mode buttons').not.toBeNull();
    const ids = [...el.querySelectorAll('[data-testid^="reading-mode-"]')].map((b) =>
      b.getAttribute('data-testid'),
    );
    expect(ids).toEqual(['reading-mode-file', 'reading-mode-symbol', 'reading-mode-commit']);
  });

  it('groups the file rows by system: the group line comes before its rows', async () => {
    const { el } = await render();
    const lines = [
      ...el.querySelectorAll('[data-testid="reading-group"], [data-testid="reading-row"]'),
    ].map((n) => n.getAttribute('data-testid'));
    expect(lines).toEqual(['reading-group', 'reading-row']);
    expect(el.querySelector('[data-testid="reading-group"]')?.textContent?.trim()).toBe('apps/api');
  });

  it('a file row shows the status dot, the file name alone, the folder below and the full path as title', async () => {
    const { el } = await render();
    const row = el.querySelector('[data-testid="reading-row"]') as HTMLElement;
    const name = row.querySelector('[data-testid="reading-row-name"]') as HTMLElement;
    expect(name.textContent?.trim()).toBe('invoice.ts');
    expect(row.querySelector('[data-testid="reading-row-dir"]')?.textContent?.trim()).toBe(
      'billing',
    );
    expect(row.querySelector('[data-testid="reading-row-status"]')).not.toBeNull();
    expect(row.getAttribute('title')).toBe('apps/api/billing/invoice.ts');
    expect(row.textContent).not.toContain('apps/api/billing/invoice.ts');
    expect(row.querySelector('[data-testid="reading-pill-lines"]')?.textContent?.trim()).toBe(
      '+3 −1',
    );
  });

  it('"Show all" is an .iconbtn button', async () => {
    const { byId } = await render({ mode: 'commit', selectedCommit: 'abc1234' });
    expect(byId('commit-show-all').classList.contains('iconbtn')).toBe(true);
  });
});
