import { $, $$, browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { tid } from '../helpers/ui';

// Contract with the UI (data attributes, no i18n dependency), on main...feat/promo-codes:
//  - with nothing selected, the right panel shows the overview: groups are
//    `data-testid="overview-group"` with `data-group` (signatures | violations | files | out-of-diff),
//    rows are `overview-row` with `data-node-id`, badges `tested-badge` with `data-tested`;
//  - above the groups, four tiles `overview-tile` (`data-group` = signatures | violations |
//    couplings | out-of-diff, `data-count`); a click filters the list on that group, a second click
//    removes the filter (`aria-pressed` on the tile);
//  - the left bar has a "Signals" section whose rows are `signal-row` with `data-kind`.
const REQUIRE_AUTH = 'pkg:@acme/api/routes::file:apps/api/routes/middleware.ts::sym:requireAuth';
const RENEW = 'pkg:@acme/api/jobs::file:apps/api/jobs/renewals.ts::sym:renewSubscriptions';
const OUT_OF_DIFF = '[data-testid="overview-group"][data-group="out-of-diff"]';

it('the overview lists the callers out of the diff and a click selects one', async () => {
  await openRelief();

  await expect($(OUT_OF_DIFF)).toBeDisplayed();
  const auth = $(`${OUT_OF_DIFF} [data-testid="overview-row"][data-node-id="${REQUIRE_AUTH}"]`);
  const renew = $(`${OUT_OF_DIFF} [data-testid="overview-row"][data-node-id="${RENEW}"]`);
  await expect(auth).toHaveText(expect.stringContaining('requireAuth'));
  await expect(auth.$('[data-testid="tested-badge"]')).toHaveAttribute('data-tested', 'true');
  await expect(renew).toHaveText(expect.stringContaining('renewSubscriptions'));
  await expect(renew.$('[data-testid="tested-badge"]')).toHaveAttribute('data-tested', 'false');

  await renew.click();

  await expect(tid('selected-node')).toHaveAttribute('data-node-id', RENEW);
});

it('the signals section flags the breaking signature and the new couplings', async () => {
  await openRelief();

  const left = '[data-testid="left-panel"]';
  // "Look at first" shows four signals; unfold the rest before counting.
  const more = tid('signals-more');
  if (await more.isExisting()) await more.click();
  await expect(
    $$(
      `//*[@data-testid="left-panel"]//*[@data-testid="signal-row"][@data-kind="breaking"][contains(., "SessionStore.refresh")]`,
    ),
  ).toBeElementsArrayOfSize(1);
  await expect(
    $$(`${left} [data-testid="signal-row"][data-kind="new-coupling"]`),
  ).toBeElementsArrayOfSize(4);
  // The 4th is the HTTP edge PromoCodeInput -> postPromoValidate (T04).
  await expect(
    $$(
      `//*[@data-testid="left-panel"]//*[@data-testid="signal-row"][@data-kind="new-coupling"][contains(., "apps/web/components → apps/api/routes")]`,
    ),
  ).toBeElementsArrayOfSize(1);
  await expect(
    $$(`${left} [data-testid="quiet-row"][data-kind="removed-coupling"]`),
  ).toBeElementsArrayOfSize(1);
});

const TILE = (group: string) => `[data-testid="overview-tile"][data-group="${group}"]`;
const GROUPS = '[data-testid="overview-group"]';

it('the overview opens on four tiles: breaking signatures, violations, new couplings, callers at risk', async () => {
  await openRelief();

  const groups: string[] = [];
  for (const tile of await $$('[data-testid="overview-tile"]')) {
    groups.push(await tile.getAttribute('data-group'));
  }
  expect(groups).toEqual(['signatures', 'violations', 'couplings', 'out-of-diff']);
  await expect($(TILE('signatures'))).toHaveAttribute('data-count', '1');
  await expect($(TILE('couplings'))).toHaveAttribute('data-count', '4');
});

it('a click on the breaking signature tile keeps only that group, a second click brings the rest back', async () => {
  await openRelief();
  await expect($(OUT_OF_DIFF)).toBeDisplayed();

  await $(TILE('signatures')).click();

  await expect($(TILE('signatures'))).toHaveAttribute('aria-pressed', 'true');
  await expect($$(GROUPS)).toBeElementsArrayOfSize(1);
  await expect($(`${GROUPS}[data-group="signatures"]`)).toBeDisplayed();
  await expect($(OUT_OF_DIFF)).not.toBeExisting();

  await $(TILE('signatures')).click();

  await expect($(TILE('signatures'))).toHaveAttribute('aria-pressed', 'false');
  await expect($(OUT_OF_DIFF)).toBeDisplayed();
  await expect($(`${GROUPS}[data-group="signatures"]`)).toBeDisplayed();
});

// R23: the overview follows the mockup's `overviewHTML()`.
//  - no "Structural changes" title and no "Files added, removed, moved" group (the list is gone:
//    these files are in the reading order); the `files` group does not exist;
//  - the tiles form a 2 x 2 grid;
//  - the groups have a title in 11 px capitals and the count in a pill (`overview-group-count`);
//  - a row stays on one line: the metric (`overview-row-metric`) sits on the right of the name;
//  - `copy-review` stays, discreet, after the last group; `overview-format-only` is the discreet
//    "Format only: …" paragraph that replaces the files list.
it('R23: no "Structural changes" title, no files list, a "Format only" paragraph instead', async () => {
  await openRelief();
  await expect($(OUT_OF_DIFF)).toBeDisplayed();
  const text = await browser.execute(
    () => (document.querySelector('[data-testid="structural-overview"]') as HTMLElement).innerText,
  );
  expect(text.toLowerCase()).not.toContain('structural changes');
  expect(text.toLowerCase()).not.toContain('files added, removed, moved');
  await expect($(`${GROUPS}[data-group="files"]`)).not.toBeExisting();
  await expect(tid('overview-format-only')).toBeDisplayed();
  await expect(tid('overview-format-only')).toHaveText(expect.stringContaining('client.ts'));
});

it('R23: the four tiles form a 2 x 2 grid', async () => {
  await openRelief();
  const boxes = await browser.execute(() =>
    [...document.querySelectorAll('[data-testid="overview-tile"]')].map((t) => {
      const r = t.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y) };
    }),
  );
  expect(boxes).toHaveLength(4);
  expect(boxes[0].y).toBe(boxes[1].y);
  expect(boxes[2].y).toBe(boxes[3].y);
  expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
  expect(boxes[0].x).toBe(boxes[2].x);
  expect(boxes[1].x).toBeGreaterThan(boxes[0].x);
  // The figure is big and coloured by gravity (breaking: red), the label small and grey under it.
  const look = await browser.execute(() => {
    const tile = document.querySelector(
      '[data-testid="overview-tile"][data-group="signatures"]',
    ) as HTMLElement;
    const figure = getComputedStyle(tile.querySelector('strong')!);
    const label = getComputedStyle(tile.querySelector('span')!);
    return {
      figure: parseFloat(figure.fontSize),
      label: parseFloat(label.fontSize),
      coloured: figure.color !== label.color,
    };
  });
  expect(look.figure).toBeGreaterThanOrEqual(22);
  expect(look.label).toBeLessThanOrEqual(11.5);
  expect(look.coloured).toBe(true);
});

it('R23: a group has a capital title with its count in a pill, rows stay on one line, Copy review comes last', async () => {
  await openRelief();
  await expect($(OUT_OF_DIFF)).toBeDisplayed();
  const group = $(`${GROUPS}[data-group="signatures"]`);
  expect(
    await browser.execute(() => {
      const h = document.querySelector(
        '[data-testid="overview-group"][data-group="signatures"] h3',
      ) as HTMLElement | null;
      return h ? [getComputedStyle(h).fontSize, getComputedStyle(h).textTransform] : null;
    }),
  ).toEqual(['11px', 'uppercase']);
  await expect(group.$('[data-testid="overview-group-count"]')).toHaveText('3');

  const rows = await browser.execute(() =>
    [...document.querySelectorAll('[data-testid="overview-row"]')].map((row) => {
      const name = row.querySelector('code')?.getBoundingClientRect();
      const metric = row.querySelector('[data-testid="overview-row-metric"]');
      const m = metric?.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      return {
        height: Math.round(r.height),
        metricRight: !metric || (!!m && !!name && m.left >= name.right - 1),
      };
    }),
  );
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row.height).toBeLessThanOrEqual(34);
    expect(row.metricRight).toBe(true);
  }

  const copyLast = await browser.execute(() => {
    const copy = document.querySelector('[data-testid="copy-review"]')!;
    const groups = [...document.querySelectorAll('[data-testid="overview-group"]')];
    return groups.every((g) => g.compareDocumentPosition(copy) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(copyLast).toBe(true);
});
