// @fixture acme-shop
// @no-range
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { $, browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { tid } from '../helpers/ui';

// Contract with the UI (ticket K05), on acme-shop opened WITHOUT a range (`// @no-range` on the
// second line makes wdio.base.ts start the app on the repository alone):
//  - `compare-section` holds one frame `compare-control` with `compare-source` (button: a small
//    "Source" label and the ref), the arrow `compare-arrow`, `compare-destination` (button) and
//    the swap `range-swap`; the three old chips ("Working tree" / "merged into" / "main") are gone,
//    so is `compare-merged-into`;
//  - without configuration the source is "Working tree" and the destination `main`;
//  - each button opens the `range-popover` (`range-option` rows, tab `range-tab-branches`); picking
//    a row sets the range `destination...source` (URL `?range=`);
//  - `compare-default` ("Set as default") is an entry of the `range-popover` (no free button under
//    the control) and writes `.relief/settings.json`; the app reads it back
//    when it is opened again without a range.
const PROMO = 'feat/promo-codes';
const settingsFile = () =>
  join(process.env['RELIEF_E2E_REPO'] as string, '.relief', 'settings.json');
const clearSettings = () => rmSync(settingsFile(), { force: true });

const pick = async (button: string, ref: string) => {
  await tid(button).click();
  await tid('range-popover').waitForDisplayed();
  await tid('range-tab-branches').click();
  await $(`//*[@data-testid="range-option"][normalize-space(.)="${ref}"]`).click();
  await tid('range-popover').waitForExist({ reverse: true });
};

before(clearSettings);
after(clearSettings);

it('shows the working tree merged into main without any configuration', async () => {
  clearSettings();
  await openRelief({ size: { width: 1280, height: 800 } });
  await expect(tid('compare-source')).toHaveText(expect.stringContaining('Working tree'));
  await expect(tid('compare-merged-into')).not.toBeExisting();
  await expect(tid('compare-destination')).toHaveText(expect.stringContaining('main'));
  await expect(tid('compare-default')).not.toBeDisplayed();
  // No "WORKTREE" caption in the panel head: the branch is a small `⎇ …` line.
  const head = await browser.execute(
    () => (document.querySelector('[data-testid="workspace-header"]') as HTMLElement).innerText,
  );
  expect(head.toUpperCase()).not.toContain('WORKTREE');
});

it('changing the source changes the map: main merged into main is empty', async () => {
  clearSettings();
  await openRelief({ size: { width: 1280, height: 800 } });
  await tid('pr-stats').waitForExist();
  await pick('compare-source', PROMO);
  await expect(tid('compare-source')).toHaveText(expect.stringContaining(PROMO));
  await expect(tid('pr-stats')).toHaveAttribute('data-files', '15');
  expect(new URL(await browser.getUrl()).searchParams.get('range')).toBe(`main...${PROMO}`);

  await pick('compare-source', 'main');
  await expect(tid('pr-stats')).toHaveAttribute('data-files', '0');
});

it('"Set as default" survives a reload of the app', async () => {
  clearSettings();
  await openRelief({ size: { width: 1280, height: 800 } });
  await pick('compare-source', PROMO);
  await tid('compare-source').click();
  await tid('range-popover').waitForDisplayed();
  await tid('compare-default').click();

  await openRelief({ size: { width: 1280, height: 800 } });
  await expect(tid('compare-source')).toHaveText(expect.stringContaining(PROMO));
  await expect(tid('compare-destination')).toHaveText(expect.stringContaining('main'));
  await expect(tid('pr-stats')).toHaveAttribute('data-files', '15');
});

// U33: the arrow of the PR card carries the mode (`compare-arrow`: `···→` from the common
// ancestor, `→` direct, one click toggles it), and the reading line (`map-reading-line`) sits at
// the top left of the map, then fades at the first gesture on the map.
it('shows the reading line at the top left of the map on opening', async () => {
  clearSettings();
  await openRelief({ size: { width: 1280, height: 800 } });
  await pick('compare-source', PROMO);
  const line = tid('map-reading-line');
  await line.waitForDisplayed();
  await expect(line).toHaveText(expect.stringContaining(PROMO));
  await expect(line).toHaveText(expect.stringContaining('common ancestor'));
  await expect(line).toHaveText(expect.stringMatching(/[0-9a-f]{7}/));
  const canvas = await browser.execute(() => {
    const r = document.querySelector('canvas')?.getBoundingClientRect();
    return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
  });
  const box = await line.getSize();
  const loc = await line.getLocation();
  expect(canvas).not.toBeNull();
  expect(loc.x - (canvas?.x ?? 0)).toBeLessThan((canvas?.width ?? 0) / 2);
  expect(loc.y - (canvas?.y ?? 0)).toBeLessThan(120);
  expect(box.width).toBeGreaterThan(0);
});

it('a click on the arrow switches to a direct diff and the line changes', async () => {
  clearSettings();
  await openRelief({ size: { width: 1280, height: 800 } });
  await pick('compare-source', PROMO);
  await expect(tid('compare-arrow')).toHaveText('···→');
  const before = await tid('map-reading-line').getText();

  await tid('compare-arrow').click();
  await expect(tid('compare-arrow')).toHaveText('→');
  expect(new URL(await browser.getUrl()).searchParams.get('range')).toBe(`main..${PROMO}`);
  await browser.waitUntil(async () => (await tid('map-reading-line').getText()) !== before);
  await expect(tid('map-reading-line')).not.toHaveText(expect.stringContaining('common ancestor'));

  await tid('compare-arrow').click();
  await expect(tid('compare-arrow')).toHaveText('···→');
  expect(new URL(await browser.getUrl()).searchParams.get('range')).toBe(`main...${PROMO}`);
});

it('the reading line fades at the first gesture on the map', async () => {
  clearSettings();
  await openRelief({ size: { width: 1280, height: 800 } });
  await pick('compare-source', PROMO);
  await tid('map-reading-line').waitForDisplayed();
  const canvas = $('canvas');
  await canvas.moveTo({ xOffset: 200, yOffset: 200 });
  await browser
    .action('pointer')
    .move({ origin: canvas, x: 0, y: 0 })
    .down()
    .move({ origin: canvas, x: 40, y: 20 })
    .up()
    .perform();
  await tid('map-reading-line').waitForDisplayed({ reverse: true, timeout: 2000 });
});
