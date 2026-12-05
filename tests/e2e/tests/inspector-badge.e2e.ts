import { $, $$, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { clickEdge, sceneEdge, waitForScene } from '../helpers/map-scene';
import { openInspectorTab, press, tid } from '../helpers/ui';

// Contract with the UI (data attributes, no i18n dependency):
//  - the head of the right panel (mockup `rhead`) is `data-testid="inspector-badge"` with
//    `data-kind="node|edge|none"`; it holds the crumb on the left and the detach button on the
//    right; with nothing selected it shows no "Overview" pill; with a node or an edge selected it
//    shows a link `inspector-overview-back` ("Overview" + the Esc key) that clears the selection
//    (it replaces the old ✕ `inspector-close`, which no longer exists);
//  - the panel of an edge has its two ends as buttons `inspector-from` / `inspector-to`
//    (`data-node-id`);
//  - the panel of a node lists its edges: `node-edges-depends-on` and `node-edges-used-by`, one
//    `node-edge-row` per edge (`data-from`, `data-to`).
const WEB = 'pkg:@acme/web';
const DB = 'pkg:@acme/db';
const edgeLoaded = () =>
  waitForScene((s) => s.edges.some((e) => e.from === WEB && e.to === DB && !e.merged));

const kind = () => tid('inspector-badge');

it('a node, then one of its edges, then Escape: Node, Edge, Overview', async () => {
  await openRelief();
  await edgeLoaded(); // the edge exists once the diff is loaded
  await expect(kind()).toHaveAttribute('data-kind', 'none');
  await expect(kind()).not.toHaveText(expect.stringContaining('Overview'));
  await expect(tid('inspector-overview-back')).not.toBeExisting();

  // Reach the node `apps/web` through an edge, by its end button.
  await clickEdge(WEB, DB);
  await expect(kind()).toHaveAttribute('data-kind', 'edge');
  await expect(tid('inspector-from')).toHaveAttribute('data-node-id', WEB);
  await expect(tid('inspector-to')).toHaveAttribute('data-node-id', DB);
  await tid('inspector-from').click();
  await expect(kind()).toHaveAttribute('data-kind', 'node');
  await expect(tid('selected-node')).toHaveAttribute('data-node-id', WEB);

  // Its edge to packages/db is in "depends on": a click selects the edge.
  await openInspectorTab('dependencies');
  const row = $(
    `[data-testid="node-edges-depends-on"] [data-testid="node-edge-row"][data-from="${WEB}"][data-to="${DB}"]`,
  );
  await expect(row).toBeDisplayed();
  await row.click();
  await expect(kind()).toHaveAttribute('data-kind', 'edge');
  await expect(tid('inspector-from')).toHaveAttribute('data-node-id', WEB);
  await expect(tid('inspector-to')).toHaveAttribute('data-node-id', DB);
  await expect($$('[data-testid="edge-link"]')).toBeElementsArrayOfSize(
    (await sceneEdge(WEB, DB))!.count,
  );

  await press('Escape');
  await expect(kind()).toHaveAttribute('data-kind', 'none');
  await expect($$('[data-testid="edge-panel"]')).toBeElementsArrayOfSize(0);
});

it('the "Overview" link of the header clears the selection', async () => {
  await openRelief();
  await edgeLoaded(); // the edge exists once the diff is loaded
  await clickEdge(WEB, DB);
  await expect(kind()).toHaveAttribute('data-kind', 'edge');
  await expect(tid('inspector-close')).not.toBeExisting();
  await expect(tid('inspector-overview-back')).toHaveText(expect.stringContaining('Overview'));
  await tid('inspector-overview-back').click();
  await expect(kind()).toHaveAttribute('data-kind', 'none');
});
