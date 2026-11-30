import { $, browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { tid } from '../helpers/ui';

// Contract with the UI (ticket U19), on acme-shop main...feat/promo-codes:
//  - the comparison of the left panel is `compare-source` (button, text = source ref, "Working
//    tree" for WORKTREE), `compare-destination` (button, text = destination ref), `range-swap` (⇄,
//    disabled when the source is the working tree) and the number of commits `pr-commits` ("5 commits"/"1 commit", on the right of the `pr-stats` line; the old `range-count` is gone);
//    there is no mode button: the range read is always `destination...source`;
//  - `compare-destination` / `compare-source` open `range-popover`: a `range-filter` field, tabs
//    `range-tab-branches`, `range-tab-tags`, `range-tab-commits`; branches and tags are
//    `range-option` rows, commits are `range-commit` rows (subject in the text, the commits of
//    the range carry `data-mark="in"`, the other end `data-mark="base"` or `"head"`);
//  - picking a row closes the popover and sets the range (URL `?range=`).
const PROMO = 'feat/promo-codes';
const MAIN = 'main';

const rangeParam = async () => new URL(await browser.getUrl()).searchParams.get('range');
const row = (testid: string, text: string) =>
  $(`//*[@data-testid="${testid}"][contains(normalize-space(.), "${text}")]`);

async function openLoaded(query = ''): Promise<void> {
  await openRelief({ size: { width: 1280, height: 800 }, query });
  await tid('pr-stats').waitForExist();
}

it('the control shows the range split into destination, source and the number of commits', async () => {
  await openLoaded();
  await expect(tid('compare-destination')).toHaveText(expect.stringContaining(MAIN));
  await expect(tid('compare-source')).toHaveText(expect.stringContaining(PROMO));
  await expect(tid('pr-commits')).toHaveText(expect.stringContaining('5 commits'));
  await expect(tid('range-count')).not.toBeExisting();
  await expect(tid('range-swap')).toBeEnabled();
});

it('a range given in the URL is shown split in the control', async () => {
  await openLoaded('?range=feat/promo-codes..main');
  await expect(tid('compare-destination')).toHaveText(expect.stringContaining(PROMO));
  await expect(tid('compare-source')).toHaveText(expect.stringContaining(MAIN));
});

it('base = a commit of the Commits tab and head = a branch load that diff', async () => {
  await openLoaded();
  await expect(tid('pr-stats')).toHaveAttribute('data-files', '15');

  await tid('compare-source').click();
  await tid('range-popover').waitForDisplayed();
  await tid('range-tab-branches').click();
  await row('range-option', PROMO).click();
  await tid('range-popover').waitForExist({ reverse: true });

  await tid('compare-destination').click();
  await tid('range-popover').waitForDisplayed();
  await tid('range-tab-commits').click();
  await row('range-commit', 'remise dans computeTotal').waitForDisplayed();
  // the commits of the range are highlighted; head is marked
  await expect(row('range-commit', 'champ code promo')).toHaveAttribute('data-mark', 'head');
  await expect(row('range-commit', 'formatPrice déplacé')).toHaveAttribute('data-mark', 'in');
  await row('range-commit', 'remise dans computeTotal').click();
  await tid('range-popover').waitForExist({ reverse: true });

  await expect(tid('compare-source')).toHaveText(expect.stringContaining(PROMO));
  await expect(tid('pr-commits')).toHaveText(expect.stringContaining('3 commits'));
  const range = await rangeParam();
  expect(range).toMatch(/^[0-9a-f]{7,40}\.\.\.feat\/promo-codes$/);
  const files = await tid('pr-stats').getAttribute('data-files');
  expect(files).not.toBe('15');
});

it('the filter narrows the commits by subject', async () => {
  await openLoaded();
  await tid('compare-destination').click();
  await tid('range-popover').waitForDisplayed();
  await tid('range-tab-commits').click();
  await row('range-commit', 'remise dans computeTotal').waitForDisplayed();
  await tid('range-filter').setValue('auth');
  await expect(row('range-commit', 'refresh() renvoie null')).toBeDisplayed();
  await expect(row('range-commit', 'remise dans computeTotal')).not.toExist();
});

it('swap exchanges base and head, the PR becomes empty', async () => {
  await openLoaded();
  await tid('range-swap').click();
  await expect(tid('compare-destination')).toHaveText(expect.stringContaining(PROMO));
  await expect(tid('compare-source')).toHaveText(expect.stringContaining(MAIN));
  await expect(tid('pr-stats')).toHaveAttribute('data-files', '0');
  expect(await rangeParam()).toBe('feat/promo-codes...main');
});

it('there is no mode button: the range is always destination...source', async () => {
  await openLoaded();
  await expect(tid('range-mode')).not.toExist();
  await tid('range-swap').click();
  await browser.waitUntil(async () => (await rangeParam()) === 'feat/promo-codes...main');
});

it('head offers the working tree, base does not, and swap is disabled on it', async () => {
  await openLoaded();
  await tid('compare-destination').click();
  await tid('range-popover').waitForDisplayed();
  await expect(row('range-option', 'Working tree')).not.toExist();
  await browser.keys('Escape');
  await tid('range-popover').waitForExist({ reverse: true });

  await tid('compare-source').click();
  await tid('range-popover').waitForDisplayed();
  await row('range-option', 'Working tree').click();
  await expect(tid('compare-source')).toHaveText(expect.stringContaining('Working tree'));
  await expect(tid('range-swap')).toBeDisabled();
});

it('b opens the base popover, Escape closes it', async () => {
  await openLoaded();
  await browser.keys('b');
  await tid('range-popover').waitForDisplayed();
  await browser.keys('Escape');
  await tid('range-popover').waitForExist({ reverse: true });
  await browser.keys('h');
  await tid('range-popover').waitForDisplayed();
});
