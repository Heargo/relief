// @workspace shop-scope
import { $$, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { scene, waitForNode, waitForScene } from '../helpers/map-scene';
import { tid } from '../helpers/ui';

// Ticket K18, on the workspace `tests/fixtures/shop-scope`: `web` (front, branch feat/order-badge)
// is touched; `api` (back, on main) has no change but `web` imports it: linked; `docs` (ops, on
// main) has no edge to the others: unlinked. The app opens in review mode.
//  - on the map, the default scope "+ linked" (`repo-scope-linked`, `aria-pressed`) shows `web` and
//    `api`, not `docs`; `api` has a dotted border (`dashed`) and the badge "linked to the change";
//  - the left panel, under the header, groups the repositories: `repo-group-touched` ("Touched · 1"),
//    `repo-group-linked` ("Linked · 1", one `repo-scope-row` per repository with its reason),
//    `repo-group-unlinked` ("Unlinked · 1", folded: its rows are not displayed until it is opened);
//  - `repo-scope-all` shows `docs` on the map; `repo-scope-touched` leaves `web` alone;
//  - a click on the row of a hidden repository switches the scope to All and frames it.

const SIZE = { width: 1280, height: 800 };
const onMap = async (id: string) => (await scene()).nodes.some((n) => n.id === id);

it('shows the touched and linked repositories, and folds the unlinked one in the panel', async () => {
  await openRelief({ size: SIZE });
  await tid('level-0').click();
  await waitForNode('repo:web');
  await waitForNode('repo:api');
  await expect(tid('repo-scope-linked')).toHaveAttribute('aria-pressed', 'true');
  expect(await onMap('repo:docs')).toBe(false);

  const api = await waitForNode('repo:api');
  expect(api.badges).toContain('linked to the change');
  expect(api.dashed).toBe(true);
  const web = await waitForNode('repo:web');
  expect(web.badges).not.toContain('linked to the change');
  expect(web.dashed).toBeFalsy();

  await expect(tid('repo-group-touched')).toHaveText(expect.stringContaining('Touched · 1'));
  await expect(tid('repo-group-linked')).toHaveText(expect.stringContaining('Linked · 1'));
  await expect(tid('repo-group-unlinked')).toHaveText(expect.stringContaining('Unlinked · 1'));
  await expect(tid('repo-group-unlinked').$('[data-testid="repo-scope-row"]')).not.toBeDisplayed();
  await expect(tid('repo-group-linked').$('[data-testid="repo-scope-row"]')).toHaveText(
    expect.stringContaining('api'),
  );
});

it('shows the unlinked repository with "All", and only the touched one with "Touched"', async () => {
  await openRelief({ size: SIZE });
  await tid('level-0').click();
  await waitForNode('repo:web');
  await tid('repo-scope-all').click();
  await expect(tid('repo-scope-all')).toHaveAttribute('aria-pressed', 'true');
  await waitForNode('repo:docs');

  await tid('repo-scope-touched').click();
  await waitForScene(
    (s) => s.nodes.some((n) => n.id === 'repo:web') && !s.nodes.some((n) => n.id === 'repo:api'),
  );
  expect(await onMap('repo:docs')).toBe(false);
  await tid('repo-scope-linked').click();
  await waitForNode('repo:api');
});

it('switches the scope to All and frames a hidden repository picked in the panel', async () => {
  await openRelief({ size: SIZE });
  await tid('level-0').click();
  await waitForNode('repo:web');
  await tid('repo-group-unlinked').click();
  const row = (await $$('[data-testid="repo-group-unlinked"] [data-testid="repo-scope-row"]'))[0];
  await expect(row).toHaveText(expect.stringContaining('docs'));
  await row.click();
  await expect(tid('repo-scope-all')).toHaveAttribute('aria-pressed', 'true');
  const docs = await waitForNode('repo:docs');
  expect(docs.left).toBeGreaterThanOrEqual(0);
  expect(docs.left + docs.width).toBeLessThanOrEqual(SIZE.width);
});
