import { $, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { press, tid, typeText } from '../helpers/ui';

// Contract with the UI (ticket R14), on acme-shop (main...feat/promo-codes): in the diff panel
// an identifier that the graph knows is a link `code-ref` (`data-target` = id of the target
// node) inside the diff line; a click selects the target node (`selected-node`).
// The ticket speaks of `CheckoutPage`, which does not call `computeTotal` in the fixture:
// the call is in `postCheckout` (apps/api/routes/checkout.ts, line 10 of the head file).
const LINE = '[data-testid="diff-panel"] [data-testid="diff-line"][data-new-line="10"]';

describe('navigating from the code', () => {
  it('clicking the computeTotal call in the diff of postCheckout selects computeTotal', async () => {
    await openRelief();
    await press('/');
    await typeText('postCheckout');
    await expect(tid('search-results')).toBeDisplayed();
    await press('Enter');
    await expect(tid('selected-node')).toHaveAttribute(
      'data-node-id',
      expect.stringMatching(/sym:postCheckout$/),
    );

    // The camera dives on the selection: wait for the diff, then for the link itself.
    const link = $(`${LINE} [data-testid="code-ref"]`);
    await link.waitForExist({ timeout: 20000, timeoutMsg: 'no link in line 10 of the diff' });
    await expect(link).toHaveText('computeTotal');
    await expect(link).toHaveAttribute('data-target', expect.stringMatching(/sym:computeTotal$/));

    await link.click();
    await expect(tid('selected-node')).toHaveAttribute(
      'data-node-id',
      expect.stringMatching(/apps\/api\/billing\/invoice\.ts::sym:computeTotal$/),
    );
  });
});
