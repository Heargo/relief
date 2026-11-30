import { $, $$, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { clickNode, settledNode, waitForNodeMatching } from '../helpers/map-scene';
import { openInspectorTab, press, tid, tids, typeText } from '../helpers/ui';

// Contract with the UI (data attributes, no i18n dependency):
//  - the right panel of a selected node is `data-testid="selected-node"`; its code is
//    `data-testid="node-code"`, one `code-line` (with `data-line`) per line;
//  - its callers / dependencies are `node-used-by` / `node-uses`, each link a `node-link`;
//  - the inspector (R21) has a header `node-header` (with `node-name`, `node-path`,
//    `node-status`, and the buttons `mark-seen`, `next-seen`, `center-node`), three figures
//    `inspector-stat` (`data-stat` = direct | transitive | untested, `data-value`), then the tabs
//    `inspector-tab` (`data-tab` = diff | impact | dependencies | details, `aria-selected`,
//    `data-count`); only the content of the selected tab is shown. Diff is the tab by default in
//    review, and the one chosen stays from one node to the next.
it('selecting computeTotal shows its code and its callers', async () => {
  await openRelief();
  await press('/');
  await typeText('computeTotal');
  await expect(tid('search-results')).toBeDisplayed();
  await press('Enter');

  await expect(tid('selected-node')).toHaveAttribute(
    'data-node-id',
    expect.stringMatching(/sym:computeTotal$/),
  );
  await openInspectorTab('details');
  await expect(tid('node-code')).toHaveText(
    expect.stringContaining('export function computeTotal'),
  );
  await openInspectorTab('dependencies');
  await expect($('[data-testid="node-used-by"] [data-testid="node-link"]')).toBeDisplayed();
});

it('a plain click on the computeTotal box of the map selects it and shows its code', async () => {
  await openRelief();
  // Search frames the file so that the symbol box is on screen, then the selection is cleared.
  await press('/');
  await typeText('computeTotal');
  await expect(tid('search-results')).toBeDisplayed();
  await press('Enter');
  await expect(tid('selected-node')).toHaveAttribute(
    'data-node-id',
    expect.stringMatching(/sym:computeTotal$/),
  );
  const idEnding = async (suffix: string) =>
    (await waitForNodeMatching((id) => id.endsWith(suffix))).id;
  const renderInvoice = await idEnding('sym:renderInvoice');
  await settledNode(renderInvoice);
  await clickNode(renderInvoice);
  await expect(tid('selected-node')).toHaveAttribute(
    'data-node-id',
    expect.stringMatching(/sym:renderInvoice$/),
  );

  const computeTotal = await idEnding('sym:computeTotal');
  await settledNode(computeTotal);
  await clickNode(computeTotal);
  await expect(tid('selected-node')).toHaveAttribute(
    'data-node-id',
    expect.stringMatching(/sym:computeTotal$/),
  );
  await openInspectorTab('details');
  await expect(tid('node-code')).toHaveText(
    expect.stringContaining('export function computeTotal'),
  );
});

const REFRESH = /sym:SessionStore\.refresh$/;

async function pick(query: string, suffix: RegExp): Promise<void> {
  await press('/');
  await typeText(query);
  await expect(tid('search-results')).toBeDisplayed();
  await press('Enter');
  await expect(tid('selected-node')).toHaveAttribute('data-node-id', expect.stringMatching(suffix));
}

it('the inspector of SessionStore.refresh has a header, three figures and four tabs with counts', async () => {
  await openRelief();
  await pick('SessionStore.refresh', REFRESH);

  const header = tid('node-header');
  await expect(header).toBeDisplayed();
  await expect(header.$('[data-testid="node-name"]')).toHaveText(
    expect.stringContaining('SessionStore.refresh'),
  );
  await expect(header.$('[data-testid="node-path"]')).toHaveText(
    expect.stringContaining('apps/api'),
  );
  await expect(header.$('[data-testid="node-status"]')).toBeDisplayed();
  await expect(header.$('[data-testid="mark-seen"]')).toBeDisplayed();
  await expect(header.$('[data-testid="next-seen"]')).toBeDisplayed();
  await expect(header.$('[data-testid="center-node"]')).toBeDisplayed();

  const found: Record<string, string> = {};
  for (const stat of await tids('inspector-stat')) {
    found[await stat.getAttribute('data-stat')] = await stat.getAttribute('data-value');
  }
  expect(Object.keys(found).sort()).toEqual(['direct', 'transitive', 'untested']);
  expect(found['transitive']).toBe('8');
  expect(Number(found['direct'])).toBeGreaterThanOrEqual(1);
  expect(Number(found['direct'])).toBeLessThanOrEqual(8);

  const order: string[] = [];
  const counts: Record<string, string> = {};
  for (const tab of await tids('inspector-tab')) {
    const name = await tab.getAttribute('data-tab');
    order.push(name);
    counts[name] = await tab.getAttribute('data-count');
  }
  expect(order).toEqual(['diff', 'impact', 'dependencies', 'details']);
  expect(counts['impact']).toBe('8');
  for (const name of order) expect(counts[name]).toMatch(/^\d+$/);
  await expect($('[data-testid="inspector-tab"][data-tab="diff"]')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(tid('diff-panel')).toBeDisplayed();
  await expect(tid('impact-section')).not.toBeDisplayed();
});

it('the Impact tab stays selected when another file is selected', async () => {
  await openRelief();
  await pick('SessionStore.refresh', REFRESH);
  await openInspectorTab('impact');
  await expect(tid('impact-section')).toBeDisplayed();

  await pick('computeTotal', /sym:computeTotal$/);

  await expect($('[data-testid="inspector-tab"][data-tab="impact"]')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(tid('impact-section')).toBeDisplayed();
  await expect(tid('diff-panel')).not.toBeDisplayed();
});
