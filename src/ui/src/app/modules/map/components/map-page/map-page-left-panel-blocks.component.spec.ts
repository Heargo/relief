import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MetaResponse, SnapshotResponse } from '../../../../core/models/contract';
import { ReliefApiService } from '../../../../core/services/relief-api.service';
import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { MapPageComponent } from './map-page.component';

const META: MetaResponse = {
  repo: 'acme-shop',
  range: 'main...feat/promo-codes',
  branches: ['main', 'feat/promo-codes'],
  tags: [],
};
const PKG = 'pkg:@acme/api';
const FILE = `${PKG}::file:src/checkout.ts`;
const ROUTE = `${FILE}::sym:postCheckout`;

function node(id: string, kind: string, parent: string | null, extra: object = {}) {
  return { id, kind, subkind: 'ts', parent, visibility: 'public', contentHash: 'h', ...extra };
}

const SNAPSHOT = {
  graph: {
    commit: '0123456789abcdef0123456789abcdef01234567',
    nodes: [
      node(PKG, 'package', null),
      node(FILE, 'file', PKG),
      node(ROUTE, 'symbol', FILE, { entry: true, entryType: 'route', route: 'POST /checkout' }),
    ],
    edges: [],
  },
  meta: { adapters: ['ts'], detector: 'workspace', warnings: [] },
} as unknown as SnapshotResponse;

const api = {
  meta: vi.fn(),
  snapshot: vi.fn(),
  diff: vi.fn(),
  impact: vi.fn(),
  rules: vi.fn(),
  reviewSummary: vi.fn(),
  readingOrder: vi.fn(),
  commitReading: vi.fn(),
  reviewState: vi.fn(),
  setReviewState: vi.fn(),
  metrics: vi.fn(),
  openDocs: vi.fn(),
};

const byId = (el: HTMLElement, id: string) =>
  el.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** The test ids found under `root`, in document order, among `ids`. */
function order(root: HTMLElement, ids: string[]): string[] {
  const wanted = ids.map((id) => `[data-testid="${id}"]`).join(',');
  return [...root.querySelectorAll<HTMLElement>(wanted)].map(
    (e) => e.getAttribute('data-testid') ?? '',
  );
}

async function render(lang: 'en' | 'fr' = 'en') {
  TestBed.configureTestingModule({
    imports: [MapPageComponent],
    providers: [...TEST_PROVIDERS, { provide: ReliefApiService, useValue: api }],
  });
  await TestBed.inject(TranslateService).use(lang).toPromise();
  const fixture = TestBed.createComponent(MapPageComponent);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

async function explore(fixture: { whenStable(): Promise<unknown> }, el: HTMLElement) {
  byId(el, 'explore-toggle')!.click();
  await fixture.whenStable();
}

/** Opens the Layers menu of the top bar (closed by any click outside it) and returns its panel. */
async function layersMenu(
  fixture: { whenStable(): Promise<unknown> },
  el: HTMLElement,
): Promise<HTMLElement> {
  if (byId(el, 'menu-trigger-layers')?.getAttribute('aria-expanded') !== 'true') {
    byId(el, 'menu-trigger-layers')!.click();
    await fixture.whenStable();
  }
  return byId(el, 'layers-panel')!;
}

describe('MapPageComponent, left panel: mode tools, then display', () => {
  beforeEach(() => {
    localStorage.clear();
    api.meta.mockReset().mockResolvedValue(META);
    api.snapshot.mockReset().mockResolvedValue(SNAPSHOT);
    api.diff.mockReset().mockResolvedValue({
      diff: { base: 'a'.repeat(40), head: 'b'.repeat(40), files: [], nodes: [], edges: [] },
      formatOnly: { files: 0, linesAdded: 0, linesRemoved: 0 },
      renames: [],
    });
    api.rules.mockReset().mockResolvedValue({
      rules: [{ id: 'no-web-to-api', from: 'apps/web/**', deny: 'apps/api/**' }],
      source: 'rules: []',
    });
    api.reviewSummary.mockReset().mockResolvedValue({
      addedFiles: [],
      couplingsAdded: [],
      couplingsRemoved: [],
      formatOnlyFiles: [],
      movedFiles: [],
      outOfDiff: [],
      removedFiles: [],
      signatures: [],
      violations: [],
    });
    api.readingOrder.mockReset().mockResolvedValue({ items: [{ id: FILE, reasons: [] }] });
    api.commitReading.mockReset().mockRejectedValue(new Error('no commits'));
    api.reviewState.mockReset().mockResolvedValue({ seen: [] });
    api.setReviewState.mockReset().mockResolvedValue(undefined);
    api.metrics.mockReset().mockRejectedValue(new Error('no metrics'));
    api.impact.mockReset().mockResolvedValue({ reached: [] });
    api.openDocs.mockReset().mockResolvedValue(undefined);
  });

  it('in PR mode, stacks the head, the mode switch, the PR card, "Look at first", the reading order, the display block and the sticky bar', async () => {
    const { el } = await render();
    const panel = byId(el, 'left-panel')!;
    const expected = [
      'left-panel-title',
      'review-toggle',
      'pr-card',
      'signals-section',
      'reading-order',
      'display-section',
      'reading-bar',
    ];
    expect(order(panel, expected)).toEqual(expected);
    // the "Tools · PR" wrapper and its title are gone
    expect(byId(el, 'tools-section')).toBeNull();
    expect(panel.textContent).not.toContain('Tools');
    const display = byId(el, 'display-section')!;
    expect(display.parentElement).toBe(panel);
    expect(byId(display, 'layout-section')).not.toBeNull();
    // the layers live in the top bar's Layers menu, not in the left panel
    expect(byId(panel, 'layers-section')).toBeNull();
    expect(display.querySelector('[data-testid="pr-card"]')).toBeNull();
  });

  it('in Explorer, stacks the head, the mode switch, the figures, the entry points, the hotspots, the rules, then the display block', async () => {
    const { el, fixture } = await render();
    await explore(fixture, el);
    const panel = byId(el, 'left-panel')!;
    const expected = [
      'left-panel-title',
      'explore-toggle',
      'explore-overview',
      'entry-points-section',
      'hotspots-section',
      'rules-section',
      'display-section',
    ];
    expect(order(panel, expected)).toEqual(expected);
    expect(byId(el, 'tools-section')).toBeNull();
    const display = byId(el, 'display-section')!;
    expect(byId(display, 'layout-section')).not.toBeNull();
    expect(byId(panel, 'layers-section')).toBeNull();
    for (const id of ['pr-card', 'reading-order', 'signals-section', 'reading-bar']) {
      expect(byId(el, id), id).toBeNull();
    }
  });

  it('leaves out the rules section in Explorer when the repository has no rule', async () => {
    api.rules.mockReset().mockResolvedValue({ rules: [], source: null });
    const { el, fixture } = await render();
    await explore(fixture, el);
    expect(byId(el, 'entry-points-section')).not.toBeNull();
    expect(byId(el, 'rules-section')).toBeNull();
  });

  it('shows the diff and focus layers in PR mode only, risk and co-change in Explorer only', async () => {
    const { el, fixture } = await render();
    let menu = await layersMenu(fixture, el);
    for (const id of ['toggle-diff-layer', 'toggle-focus-layer']) {
      expect(byId(menu, id), id).not.toBeNull();
    }
    expect(byId(menu, 'toggle-co-change-layer')).toBeNull();
    expect(byId(menu, 'toggle-risk-layer')).toBeNull();

    await explore(fixture, el);
    menu = await layersMenu(fixture, el);
    expect(byId(menu, 'toggle-diff-layer')).toBeNull();
    expect(byId(menu, 'toggle-focus-layer')).toBeNull();
    expect(byId(menu, 'toggle-co-change-layer')).not.toBeNull();
  });

  it('keeps impact, unchanged edges, rules and external dependencies in both modes', async () => {
    const { el, fixture } = await render();
    const shared = [
      'toggle-impact-layer',
      'toggle-unchanged-edges',
      'toggle-rules-layer',
      'toggle-hide-external',
    ];
    let menu = await layersMenu(fixture, el);
    for (const id of shared) {
      expect(byId(menu, id), `pr ${id}`).not.toBeNull();
    }
    await explore(fixture, el);
    menu = await layersMenu(fixture, el);
    for (const id of shared) {
      expect(byId(menu, id), `explore ${id}`).not.toBeNull();
    }
  });

  it('puts the external dependencies switch after the layers in the Layers menu', async () => {
    const { el, fixture } = await render();
    const menu = await layersMenu(fixture, el);
    expect(order(menu, ['toggle-impact-layer', 'toggle-hide-external'])).toEqual([
      'toggle-impact-layer',
      'toggle-hide-external',
    ]);
  });

  it('offers the Layers menu between Workspace and Settings, and toggles a layer from it', async () => {
    const { el, fixture } = await render();
    expect(
      order(el, ['menu-trigger-workspace', 'menu-trigger-layers', 'menu-trigger-settings']),
    ).toEqual(['menu-trigger-workspace', 'menu-trigger-layers', 'menu-trigger-settings']);
    const menu = await layersMenu(fixture, el);
    const focus = byId(menu, 'toggle-focus-layer')!;
    const before = focus.getAttribute('aria-checked');
    focus.click();
    await fixture.whenStable();
    // the menu stays open, so several layers can be toggled in a row
    expect(byId(el, 'layers-panel')!.hidden).toBe(false);
    expect(byId(el, 'toggle-focus-layer')!.getAttribute('aria-checked')).not.toBe(before);
  });

  it('folds the display block behind a fold line with its hint, in English and in French', async () => {
    const { el } = await render();
    const display = byId(el, 'display-section')!;
    expect(byId(display, 'display-toggle')!.getAttribute('aria-expanded')).toBe('false');
    expect(byId(display, 'display-toggle')!.textContent).toContain('Display');
    expect(byId(display, 'display-hint')!.textContent).toContain('Layers');
  });

  it('titles the display block in French', async () => {
    const { el } = await render('fr');
    expect(byId(el, 'display-toggle')!.textContent).toContain('Affichage');
    expect(byId(el, 'tools-section')).toBeNull();
    expect(byId(el, 'left-panel')!.textContent).not.toContain('Outils');
  });
});
