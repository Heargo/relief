import { $, expect } from '@wdio/globals';
import { clearReviewState } from '../helpers/review-state';
import { openRelief } from '../helpers/open-relief';
import { waitForScene } from '../helpers/map-scene';
import { openInspectorTab, poll, press, tid, tids } from '../helpers/ui';

// Contract with the UI (data attributes, no i18n dependency):
//  - the inspector of the selected node has `where-am-i` with `data-in-diff="true"|"false"`; outside
//    the diff it also carries `data-hops` (number of hops to the current reading entry) and
//    `data-relation` (caller | callee);
//  - the inspector has the button `back-to-entry` (visible once a reading entry is current), the
//    key `r` does the same: it selects and frames the current reading entry;
//  - `v` on a node outside the diff marks it verified (same storage as seen); the impact rows
//    (`impact-row`) carry `data-node-id` and `data-verified="true"|"false"`, and the scene nodes
//    `verified: boolean`; the impact shows `impact-verified-count` ("1/…");
//  - verified nodes do not count in `pr-progress-label`.
const REFRESH = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts::sym:SessionStore.refresh';
const RENEW = 'pkg:@acme/api/jobs::file:apps/api/jobs/renewals.ts::sym:renewSubscriptions';

describe('stay oriented in transitive dependencies', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief();
  });

  it('from the entry SessionStore.refresh: renewSubscriptions is out of the diff, v verifies it, r goes back', async () => {
    // The reading entry: SessionStore.refresh, picked in the reading order (symbol mode).
    await $('[data-testid="reading-mode-symbol"]').click();
    await poll(
      async () => (await tids('reading-row')).length,
      (n) => n === 22,
    );
    for (const row of await tids('reading-row')) {
      if ((await row.getAttribute('data-node-id')) === REFRESH) await row.click();
    }
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', REFRESH);
    await expect(tid('where-am-i')).toHaveAttribute('data-in-diff', 'true');
    const seenBefore = await tid('pr-progress-label').getText();

    // Select the caller from the impact.
    await openInspectorTab('impact');
    let caller;
    for (const row of await tids('impact-row')) {
      if ((await row.getAttribute('data-node-id')) === RENEW) caller = row;
    }
    await caller!.click();
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', RENEW);
    await expect(tid('where-am-i')).toHaveAttribute('data-in-diff', 'false');
    await expect(tid('where-am-i')).toHaveAttribute('data-relation', 'caller');
    expect(Number(await tid('where-am-i').getAttribute('data-hops'))).toBeGreaterThanOrEqual(1);
    await expect(tid('back-to-entry')).toBeDisplayed();

    // v marks it verified: impact row, map node, impact count; not the diff progress.
    await press('v');
    await poll(
      async () => {
        for (const row of await tids('impact-row')) {
          if ((await row.getAttribute('data-node-id')) === RENEW) {
            return row.getAttribute('data-verified');
          }
        }
        return null;
      },
      (v) => v === 'true',
    );
    await expect(tid('impact-verified-count')).toHaveText(expect.stringContaining('1/'));
    await waitForScene((s) => s.nodes.some((n) => n.id === RENEW && n.verified === true));
    await expect(tid('pr-progress-label')).toHaveText(seenBefore);

    // r goes back to the reading entry.
    await press('r');
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', REFRESH);
  });
});
