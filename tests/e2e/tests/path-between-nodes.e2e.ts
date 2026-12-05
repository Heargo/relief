import { browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { shiftClickNode, waitForScene } from '../helpers/map-scene';
import { openInspectorTab, press, tid, tids, typeText } from '../helpers/ui';

// Contract with the UI (data attributes, no i18n dependency):
//  - with a node selected, Shift + click on a second node of the map asks for the shortest
//    dependency path between them (same "via HTTP" setting as the impact, `impact-http-toggle`);
//    a module or a file stands for the symbols below it;
//  - the inspector shows a section `path-section` listing the steps as `path-step` rows, in order,
//    each with `data-node-id`; a click on a row selects that node (`selected-node`);
//  - when the nodes are not connected the section shows `path-none` instead of rows;
//  - the scene (`window.__reliefScene()`) marks the nodes of the path `onPath: true`, and at
//    least one edge between two consecutive steps `onPath: true`.
// The camera dives on the selection, so the second node is out of the scene: after the dive the
// whole map is fitted (`zoom-fit`), where the packages are boxes that can be shift-clicked.
// On acme-shop CheckoutPage reaches SessionStore.refresh only through HTTP (CheckoutPage,
// useCheckoutTotals, postCheckout, chargeCustomer, SessionStore.refresh) and the first symbol of
// `@acme/api` it reaches is postCheckout; nothing goes the other way.
const PAGE = 'pkg:@acme/web/pages::file:apps/web/pages/Checkout.tsx::sym:CheckoutPage';
const USE_TOTALS = 'pkg:@acme/web/pages::file:apps/web/pages/Checkout.tsx::sym:useCheckoutTotals';
const POST_CHECKOUT = 'pkg:@acme/api/routes::file:apps/api/routes/checkout.ts::sym:postCheckout';
const API = 'pkg:@acme/api';
const WEB = 'pkg:@acme/web';

async function select(query: string, suffix: RegExp): Promise<void> {
  await press('/');
  await typeText(query);
  await expect(tid('search-results')).toBeDisplayed();
  await press('Enter');
  await expect(tid('selected-node')).toHaveAttribute('data-node-id', expect.stringMatching(suffix));
  // The dive on the selection ends, then the whole map is fitted.
  await browser.pause(1500);
  await tid('zoom-fit').click();
  await browser.pause(1500);
}

it('Shift + click on @acme/api with CheckoutPage selected highlights and lists the path', async () => {
  await openRelief();
  await select('CheckoutPage', /sym:CheckoutPage$/);

  await shiftClickNode(API);
  await openInspectorTab('impact');

  await expect(tid('path-section')).toBeDisplayed();
  const listed: string[] = [];
  for (const row of await tids('path-step')) listed.push(await row.getAttribute('data-node-id'));
  expect(listed).toEqual([PAGE, USE_TOTALS, POST_CHECKOUT]);

  const lit = await waitForScene((s) => s.nodes.some((n) => n.onPath));
  expect(lit.nodes.some((n) => n.onPath)).toBe(true);
  expect(lit.edges.some((e) => e.onPath)).toBe(true);

  // Each step is clickable.
  await (await tids('path-step'))[1].click();
  await expect(tid('selected-node')).toHaveAttribute('data-node-id', USE_TOTALS);
});

it('Shift + click on a node the selection does not depend on says there is no path', async () => {
  await openRelief();
  await select('SessionStore.refresh', /sym:SessionStore\.refresh$/);

  await shiftClickNode(WEB);
  await openInspectorTab('impact');

  await expect(tid('path-none')).toBeDisplayed();
  expect((await tids('path-step')).length).toBe(0);
  const s = await waitForScene(() => true);
  expect(s.nodes.filter((n) => n.onPath)).toHaveLength(0);
});

it('without "via HTTP" the path from CheckoutPage to @acme/api disappears', async () => {
  await openRelief();
  await select('CheckoutPage', /sym:CheckoutPage$/);
  await shiftClickNode(API);
  await openInspectorTab('impact');
  await expect(tid('path-section')).toBeDisplayed();
  await browser.waitUntil(async () => (await tids('path-step')).length === 3, { timeout: 8000 });

  await tid('impact-http-toggle').click();

  await expect(tid('path-none')).toBeDisplayed();
  expect((await tids('path-step')).length).toBe(0);
});
