import { expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { clearReviewState } from '../helpers/review-state';
import { rightClickNode, sceneEdges, sceneNode, waitForScene } from '../helpers/map-scene';
import { tid, tids } from '../helpers/ui';

// Contract with the UI (U27), at the system level of acme-shop (main...feat/promo-codes):
//  - a right click on a node opens its context menu, with an entry `node-menu-hide`; choosing it
//    removes the node, its descendants and their edges from the scene (the layout is redone);
//  - the left panel has a section `hidden-section` (under the display settings) listing the hidden
//    nodes as `hidden-item` rows (`data-node-id`), each a button that shows the node again, and a
//    `hidden-show-all` button;
//  - the hidden nodes are kept in `.relief/state/view.json`.
const DB = 'pkg:@acme/db';

describe('hide nodes', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief();
  });

  it('hides packages/db with its edges, and shows it again from the Hidden section', async () => {
    await waitForScene((s) => s.nodes.some((n) => n.id === DB));
    expect((await sceneEdges()).some((e) => e.from === DB || e.to === DB)).toBe(true);

    await rightClickNode(DB);
    await expect(tid('node-menu-hide')).toBeDisplayed();
    await tid('node-menu-hide').click();

    await waitForScene((s) => !s.nodes.some((n) => n.id === DB || n.id.startsWith(`${DB}::`)));
    expect((await sceneEdges()).some((e) => e.from.startsWith(DB) || e.to.startsWith(DB))).toBe(
      false,
    );

    await expect(tid('hidden-section')).toBeDisplayed();
    const items = await tids('hidden-item');
    expect(items).toHaveLength(1);
    await expect(items[0]).toHaveAttribute('data-node-id', DB);

    await items[0].click();
    await waitForScene((s) => s.nodes.some((n) => n.id === DB));
    expect(await sceneNode(DB)).toBeDefined();
    expect((await sceneEdges()).some((e) => e.from === DB || e.to === DB)).toBe(true);
    expect(await tids('hidden-item')).toHaveLength(0);
  });

  it('"Show all" brings back everything that was hidden', async () => {
    await waitForScene((s) => s.nodes.some((n) => n.id === DB));
    await rightClickNode(DB);
    await tid('node-menu-hide').click();
    await waitForScene((s) => !s.nodes.some((n) => n.id === DB));

    await tid('hidden-show-all').click();
    await waitForScene((s) => s.nodes.some((n) => n.id === DB));
    expect(await tids('hidden-item')).toHaveLength(0);
  });
});
