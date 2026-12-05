import { $, $$, browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { press, tid, typeText } from '../helpers/ui';

// Contract with the UI, on main...feat/promo-codes:
//  - the tokens of a diff line are highlight.js spans (`hljs-*`) inside `diff-line-text`;
//  - `diff-more-above` / `diff-more-below` show more lines of the file around the block,
//    `diff-all` shows the whole file.
const LINES = '[data-testid="diff-panel"] [data-testid="diff-line"]';
const TOKENS = `${LINES} [data-testid="diff-line-text"] [class^="hljs-"]`;

it('the diff of SessionStore.refresh has colored tokens and unfolds more context', async () => {
  await openRelief();
  await press('/');
  await typeText('SessionStore.refresh');
  await expect(tid('search-results')).toBeDisplayed();
  await press('Enter');
  await expect(tid('selected-node')).toHaveAttribute(
    'data-node-id',
    expect.stringMatching(/sym:SessionStore\.refresh$/),
  );

  await browser.waitUntil(async () => (await $$(TOKENS)).length > 0, {
    timeout: 20000,
    timeoutMsg: 'the diff has no colored token',
  });

  const before = (await $$(LINES)).length;
  await tid('diff-more-above').click();
  await browser.waitUntil(async () => (await $$(LINES)).length > before, {
    timeout: 20000,
    timeoutMsg: 'no line was added above the block',
  });
  // `login` ends on line 13 of session.ts, just above `refresh` (line 15).
  await expect($(`${LINES}[data-new-line="13"]`)).toExist();

  const afterAbove = (await $$(LINES)).length;
  await tid('diff-all').click();
  await browser.waitUntil(async () => (await $$(LINES)).length > afterAbove, {
    timeout: 20000,
    timeoutMsg: 'the whole file was not shown',
  });
  // session.ts has 27 lines at the head, plus the two removed lines (signature and throw).
  await expect($$(LINES)).toBeElementsArrayOfSize(29);
});
