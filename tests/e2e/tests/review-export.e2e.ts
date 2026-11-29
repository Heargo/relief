import { browser, expect } from '@wdio/globals';
import { clearReviewState } from '../helpers/review-state';
import { openRelief } from '../helpers/open-relief';
import { press, tid, typeText } from '../helpers/ui';

// Contract with the UI:
//  - the structural overview of the PR (nothing selected) has the button `copy-review`;
//  - while `window.__reliefE2eCopies` is an array (set by the spec), the button pushes the text
//    to copy into it instead of writing to the system clipboard, which tauri-driver cannot read
//    (e2e only, like `window.__reliefE2ePicks`);
//  - the text is the Markdown of the review, resolved notes left out.
const REFRESH = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts::sym:SessionStore.refresh';

describe('review export', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief();
  });

  it('copy review copies the range and the open notes', async () => {
    await press('/');
    await typeText('SessionStore.refresh');
    await press('Enter');
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', REFRESH);
    await tid('add-note').click();
    await tid('note-kind-question').click();
    await tid('note-text').click();
    await typeText('Why can it return null');
    await tid('note-save').click();
    await expect(tid('note-row')).toBeDisplayed();

    await press('Escape');
    await expect(tid('selected-node')).not.toBeExisting();
    await browser.execute(() => {
      (window as unknown as { __reliefE2eCopies?: string[] }).__reliefE2eCopies = [];
    });
    await tid('copy-review').click();

    await browser.waitUntil(
      async () =>
        (await browser.execute(
          () => (window as unknown as { __reliefE2eCopies?: string[] }).__reliefE2eCopies?.length,
        )) === 1,
      { timeoutMsg: 'nothing was copied' },
    );
    const copies = await browser.execute(
      () => (window as unknown as { __reliefE2eCopies: string[] }).__reliefE2eCopies,
    );
    expect(copies[0]).toContain('main...feat/promo-codes');
    expect(copies[0]).toContain('apps/api/auth/session.ts');
    expect(copies[0]).toContain('Why can it return null');
  });
});
