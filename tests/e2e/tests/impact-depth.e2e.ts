import { browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { waitForScene } from '../helpers/map-scene';
import { openInspectorTab, press, tid, tids, typeText } from '../helpers/ui';

// Contract with the UI (data attributes, no i18n dependency):
//  - the impact section has a depth selector `impact-depth` carrying `data-depth="1"|"2"|"3"|"all"`
//    (default "all"), with the options `impact-depth-1`, `impact-depth-2`, `impact-depth-3`,
//    `impact-depth-all`; the choice is remembered across a reload;
//  - the map paints (scene `impact: 'hit'`) only the seed and the callers up to that depth;
//  - the list keeps every depth: `impact-count` does not change, rows beyond the depth are folded
//    behind `impact-folded` ("n more at k hops and beyond").
// The camera dives on the selected file, so callers off screen leave the scene: zoom out to the
// symbol level (key 3) and wait for the camera to be still before counting.
const hits = async (): Promise<number> => {
  await browser.pause(1500); // the dive on the selection ends before the level key
  await browser.execute(() => (document.activeElement as HTMLElement | null)?.blur());
  await press('3');
  let previous = -1;
  let stable = 0;
  await browser.waitUntil(
    async () => {
      const s = await waitForScene((sc) => sc.nodes.some((n) => n.impact === 'hit'));
      const n = s.nodes.filter((x) => x.impact === 'hit').length;
      stable = n === previous ? stable + 1 : 0;
      previous = n;
      await browser.pause(300);
      return stable >= 3;
    },
    { timeout: 15000, timeoutMsg: 'the highlighted count never settled' },
  );
  return previous;
};

async function selectRefresh(): Promise<void> {
  await press('/');
  await typeText('SessionStore.refresh');
  await expect(tid('search-results')).toBeDisplayed();
  await press('Enter');
  await expect(tid('selected-node')).toHaveAttribute(
    'data-node-id',
    expect.stringMatching(/sym:SessionStore\.refresh$/),
  );
  await openInspectorTab('impact');
}

it('depth 1 then "all" changes the number of highlighted nodes of SessionStore.refresh, and is remembered', async () => {
  await openRelief();
  await selectRefresh();
  await expect(tid('impact-depth')).toHaveAttribute('data-depth', 'all');
  const all = await hits();

  await tid('impact-depth-1').click();
  await expect(tid('impact-depth')).toHaveAttribute('data-depth', '1');
  const direct = await hits();
  expect(direct).toBeLessThan(all);
  expect(direct).toBeGreaterThan(1); // the seed and its direct callers
  // The list keeps every depth, the rest folded.
  await expect(tid('impact-count')).toHaveText(expect.stringContaining('8 transitive callers'));
  await expect(tid('impact-folded')).toBeDisplayed();

  await tid('impact-depth-all').click();
  expect(await hits()).toBe(all);
  expect((await tids('impact-folded')).length).toBe(0);

  // Remembered.
  await tid('impact-depth-1').click();
  await browser.refresh();
  await tid('repo-name').waitForDisplayed();
  await selectRefresh();
  await expect(tid('impact-depth')).toHaveAttribute('data-depth', '1');
  expect(await hits()).toBe(direct);
});
