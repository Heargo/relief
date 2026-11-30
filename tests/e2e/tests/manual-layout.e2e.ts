import { expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { clearReviewState } from '../helpers/review-state';
import { sceneNode, settledNodeCount, waitForScene } from '../helpers/map-scene';
import { tid, openDisplay } from '../helpers/ui';

// Contract with the UI (U28), at the system level of acme-shop (main...feat/promo-codes):
//  - a box is dragged by its header (6 px threshold) among its siblings; on release the order of
//    its container becomes manual and is kept in `.relief/state/view.json` (`order`);
//  - the Display section of the left panel has a `layout-reset` button ("Reset layout");
//  - the breadcrumb shows `layout-personal` ("Personal layout") with a `layout-personal-reset`
//    button while an order is manual; a `moved-banner` with `moved-undo` follows a drag.
const API = 'pkg:@acme/api';
const WEB = 'pkg:@acme/web';

async function leftOf(id: string): Promise<number> {
  const node = await sceneNode(id);
  if (!node) throw new Error(`${id} is not drawn`);
  return node.left;
}

/** A real drag by the header of `from`, released on the near edge of `onto` (the side given). */
async function dragHeader(from: string, onto: string, side: 'left' | 'right'): Promise<void> {
  const a = await sceneNode(from);
  const b = await sceneNode(onto);
  if (!a || !b) throw new Error('both boxes must be drawn');
  const start = { x: Math.round(a.left + a.width / 2), y: Math.round(a.top + 6) };
  const end = {
    x: Math.round(side === 'left' ? b.left + 12 : b.left + b.width - 12),
    y: Math.round(b.top + 6),
  };
  await browser.performActions([
    {
      type: 'pointer',
      id: 'mouse',
      parameters: { pointerType: 'mouse' },
      actions: [
        { type: 'pointerMove', duration: 0, x: start.x, y: start.y },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerMove', duration: 100, x: start.x + 10, y: start.y + 2 },
        { type: 'pointerMove', duration: 300, x: end.x, y: end.y },
        { type: 'pointerUp', button: 0 },
      ],
    },
  ]);
  await browser.releaseActions();
}

describe('manual layout', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief();
    await waitForScene(
      (s) => s.nodes.some((n) => n.id === API) && s.nodes.some((n) => n.id === WEB),
    );
    await settledNodeCount();
  });

  it('drags apps/api to the left of apps/web, keeps it after a reload, and resets', async () => {
    const initialApiFirst = (await leftOf(API)) < (await leftOf(WEB));
    // the boxes start in automatic order; move the one on the right to the left of the other
    const [mover, anchor] = initialApiFirst ? [WEB, API] : [API, WEB];
    await expect(tid('layout-personal')).not.toBeExisting();

    await dragHeader(mover, anchor, 'left');
    await browser.waitUntil(async () => (await leftOf(mover)) < (await leftOf(anchor)), {
      timeout: 8000,
      timeoutMsg: 'the dragged box never went to the left',
    });
    await expect(tid('moved-banner')).toBeDisplayed();
    await expect(tid('layout-personal')).toBeDisplayed();

    await openRelief();
    await waitForScene(
      (s) => s.nodes.some((n) => n.id === API) && s.nodes.some((n) => n.id === WEB),
    );
    await settledNodeCount();
    expect(await leftOf(mover)).toBeLessThan(await leftOf(anchor));
    await expect(tid('layout-personal')).toBeDisplayed();

    await openDisplay();
    await tid('layout-reset').click();
    await browser.waitUntil(
      async () => (await leftOf(API)) < (await leftOf(WEB)) === initialApiFirst,
      { timeout: 8000, timeoutMsg: 'the automatic order never came back' },
    );
    await expect(tid('layout-personal')).not.toBeExisting();
  });
});
