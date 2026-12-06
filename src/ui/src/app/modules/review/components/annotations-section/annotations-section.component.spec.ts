import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { describe, expect, it, vi } from 'vitest';

import type { Annotation, LaunchBrief } from '../../../../core/models/contract';
import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { AnnotationsSectionComponent } from './annotations-section.component';

// R24, left panel. Contract: the section is `annotations-section`; its header carries the source
// chip `annotations-source` (title = tooltip), the counter `annotations-count`; below, the subtitle
// `annotations-subtitle` with the link `annotations-help-link`, the context box `annotations-context`
// (`aria-expanded`), then one `annotation-row` per annotation (`data-index`, `data-kind`,
// `data-done`, `data-lost`, `data-selected`) with `annotation-check`, `annotation-glyph`,
// `annotation-text`, `annotation-kind`, `annotation-target`, and the button `annotations-more`.
// Labels are those of the mockup (French).

const SESSION = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts';
const REFRESH = `${SESSION}::sym:SessionStore.refresh`;
const INPUT = 'pkg:@acme/web/components::file:apps/web/components/PromoCodeInput.tsx';

function annotation(index: number, over: Partial<Annotation> = {}): Annotation {
  return {
    done: false,
    index,
    kind: 'review',
    source: 'claude-code',
    target: { type: 'pr' },
    text: `text ${index}`,
    ...over,
  };
}

const ALL: Annotation[] = [
  annotation(1, {
    kind: 'warning',
    text: 'refresh renvoie null',
    target: { type: 'node', id: REFRESH, at: 'apps/api/auth/session.ts#SessionStore.refresh' },
    lines: [4, 6],
  }),
  annotation(2, {
    kind: 'question',
    text: 'Import direct de @acme/db ?',
    target: { type: 'node', id: INPUT, at: 'apps/web/components/PromoCodeInput.tsx' },
  }),
  annotation(3, { kind: 'review', text: 'Arrondi de la remise', done: true }),
  annotation(4, { kind: 'note', text: 'Migration à part' }),
  annotation(5, {
    kind: 'note',
    text: 'Hook supprimé',
    target: { type: 'unresolved', at: 'apps/web/hooks/usePromo.ts' },
  }),
  annotation(6, { kind: 'warning', text: 'Tests e2e non lancés' }),
];

function brief(over: Partial<LaunchBrief> = {}): LaunchBrief {
  return {
    annotations: ALL,
    origin: 'stdin',
    receivedAt: '2026-12-06T14:02:00Z',
    source: 'claude-code',
    summary: 'Remplace le coupon WELCOME10 par des codes promo en base.',
    ...over,
  };
}

async function render(over: Partial<LaunchBrief> = {}, selected: string | null = null) {
  TestBed.configureTestingModule({
    imports: [AnnotationsSectionComponent],
    providers: TEST_PROVIDERS,
  });
  await TestBed.inject(TranslateService).use('fr').toPromise();
  const fixture = TestBed.createComponent(AnnotationsSectionComponent);
  fixture.componentRef.setInput('brief', brief(over));
  fixture.componentRef.setInput('selected', selected);
  const picked = vi.fn();
  const toggled = vi.fn();
  const help = vi.fn();
  fixture.componentInstance.annotationSelect.subscribe(picked);
  fixture.componentInstance.doneChange.subscribe(toggled);
  fixture.componentInstance.helpOpen.subscribe(help);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const rows = () => Array.from(el.querySelectorAll<HTMLElement>('[data-testid="annotation-row"]'));
  const row = (index: number) => rows().find((r) => r.dataset['index'] === String(index))!;
  const inRow = (index: number, id: string) =>
    row(index).querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { fixture, el, q, rows, row, inRow, picked, toggled, help, settle };
}

describe('AnnotationsSectionComponent', () => {
  it('titles the section, with the source chip and the number of annotations handled', async () => {
    const { el, q } = await render();
    expect(el.querySelector('h3')?.textContent).toContain('Annotations');
    expect(q('annotations-source')?.textContent?.trim()).toBe('claude-code');
    expect(q('annotations-count')?.textContent?.trim()).toBe('1/6 traitées');
  });

  it('explains in the chip tooltip where the annotations come from and that relief did not check them', async () => {
    const { q } = await render();
    const tip = q('annotations-source')!.getAttribute('title')!;
    expect(tip).toContain('claude-code');
    expect(tip).toContain('stdin');
    expect(tip).toContain('relief ne les calcule pas et ne les vérifie pas');
  });

  it('says they were provided at launch and not checked, with a link that opens the help', async () => {
    const { q, help } = await render();
    expect(q('annotations-subtitle')?.textContent).toContain(
      "Fournies au lancement, non vérifiées par relief · comment c'est fourni",
    );
    q('annotations-help-link')!.click();
    expect(help).toHaveBeenCalledTimes(1);
  });

  it('folds the context to two lines and unfolds it on a click', async () => {
    const { q, settle } = await render();
    const ctx = q('annotations-context')!;
    expect(ctx.textContent).toContain('Contexte · claude-code');
    expect(ctx.textContent).toContain('Remplace le coupon WELCOME10 par des codes promo en base.');
    expect(ctx.getAttribute('aria-expanded')).toBe('false');
    ctx.click();
    await settle();
    expect(q('annotations-context')!.getAttribute('aria-expanded')).toBe('true');
    q('annotations-context')!.click();
    await settle();
    expect(q('annotations-context')!.getAttribute('aria-expanded')).toBe('false');
  });

  it('has no context box without a summary', async () => {
    const { q } = await render({ summary: null });
    expect(q('annotations-context')).toBeNull();
  });

  it('lists the first four in the order of the file, then "+ 2 autres"', async () => {
    const { rows, q } = await render();
    expect(rows().map((r) => r.dataset['index'])).toEqual(['1', '2', '3', '4']);
    expect(q('annotations-more')?.textContent?.trim()).toBe('+ 2 autres');
  });

  it('shows all of them on "+ 2 autres" and folds back on "Réduire"', async () => {
    const { rows, q, settle } = await render();
    q('annotations-more')!.click();
    await settle();
    expect(rows().map((r) => r.dataset['index'])).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(q('annotations-more')?.textContent?.trim()).toBe('Réduire');
    q('annotations-more')!.click();
    await settle();
    expect(rows()).toHaveLength(4);
  });

  it('has no "more" button up to four annotations', async () => {
    const { q, rows } = await render({ annotations: ALL.slice(0, 4) });
    expect(rows()).toHaveLength(4);
    expect(q('annotations-more')).toBeNull();
  });

  it('shows the glyph and the type of each kind', async () => {
    const { row, inRow, q, settle } = await render();
    q('annotations-more')!.click();
    await settle();
    const expected: [number, string, string, string][] = [
      [1, 'warning', '!', 'attention'],
      [2, 'question', '?', 'question'],
      [3, 'review', '◎', 'à relire'],
      [4, 'note', 'i', 'note'],
    ];
    for (const [index, kind, glyph, label] of expected) {
      expect(inRow(index, 'annotation-glyph').textContent?.trim()).toBe(glyph);
      expect(inRow(index, 'annotation-kind').textContent?.trim()).toBe(label);
      expect(row(index).dataset['kind']).toBe(kind);
    }
  });

  it('writes the resolved target as file › symbol · lines', async () => {
    const { inRow } = await render();
    expect(inRow(1, 'annotation-target').textContent?.trim()).toBe(
      'session.ts › SessionStore.refresh · l. 4–6',
    );
    expect(inRow(2, 'annotation-target').textContent?.trim()).toBe('PromoCodeInput.tsx');
  });

  it('writes "toute la PR" for a whole-PR annotation', async () => {
    const { inRow } = await render();
    expect(inRow(3, 'annotation-target').textContent?.trim()).toBe('toute la PR');
  });

  it('marks a target that was not found, with the path', async () => {
    const { row, inRow, q, settle } = await render();
    q('annotations-more')!.click();
    await settle();
    expect(row(5).dataset['lost']).toBe('true');
    expect(inRow(5, 'annotation-target').textContent?.trim()).toBe(
      '⚠ introuvable · apps/web/hooks/usePromo.ts',
    );
    expect(row(1).dataset['lost']).not.toBe('true');
  });

  it('shows a handled annotation checked, and the others not', async () => {
    const { row, inRow } = await render();
    expect(row(3).dataset['done']).toBe('true');
    expect(row(1).dataset['done']).not.toBe('true');
    expect(inRow(3, 'annotation-check').getAttribute('aria-pressed')).toBe('true');
    expect(inRow(1, 'annotation-check').getAttribute('aria-pressed')).toBe('false');
  });

  it('sets the full text as the tooltip of the row', async () => {
    const { row } = await render();
    expect(row(1).getAttribute('title')).toBe('refresh renvoie null');
  });

  it('emits the change of "traitée" from the check, without selecting the target', async () => {
    const { inRow, toggled, picked } = await render();
    inRow(1, 'annotation-check').click();
    inRow(3, 'annotation-check').click();
    expect(toggled.mock.calls).toEqual([[{ index: 1, done: true }], [{ index: 3, done: false }]]);
    expect(picked).not.toHaveBeenCalled();
  });

  it('emits the annotation on a click on the row, whatever its target', async () => {
    const { row, picked, q, settle } = await render();
    q('annotations-more')!.click();
    await settle();
    for (const index of [1, 3, 5]) row(index).click();
    expect(picked.mock.calls.map(([a]) => (a as Annotation).index)).toEqual([1, 3, 5]);
  });

  it('highlights the row whose target is the selected node', async () => {
    const { rows } = await render({}, REFRESH);
    expect(
      rows()
        .filter((r) => r.dataset['selected'] === 'true')
        .map((r) => r.dataset['index']),
    ).toEqual(['1']);
  });
});
