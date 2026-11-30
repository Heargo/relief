import { $, $$, expect } from '@wdio/globals';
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
