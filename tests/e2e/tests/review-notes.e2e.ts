import { browser, expect } from '@wdio/globals';
import { clearReviewState } from '../helpers/review-state';
import { openRelief } from '../helpers/open-relief';
import { sceneNodes, settledNode, waitForScene } from '../helpers/map-scene';
import { press, tid, tids, typeText } from '../helpers/ui';

// Contract with the UI (data attributes, no i18n dependency):
//  - the inspector of a node has the button `add-note`; it opens a form with the kind buttons
//    `note-kind-note` / `note-kind-question` / `note-kind-to_fix`, the field `note-text` and
//    `note-save`; the key `c` opens the same form for the selected node;
//  - the left bar has the section `notes-section`; each note is a `note-row` with
//    `data-node-id`, `data-kind` (note | question | to_fix), `data-status` (open | resolved);
//    a click on it selects the node and brings it into view;
//  - the scene nodes carry `notes: { open, kind } | null` (own notes and those of descendants).
const REFRESH = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts::sym:SessionStore.refresh';

describe('review notes', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief();
  });

  it('a question on SessionStore.refresh badges the node and its box, is listed and a click frames it', async () => {
    await press('/');
    await typeText('SessionStore.refresh');
    await expect(tid('search-results')).toBeDisplayed();
    await press('Enter');
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', REFRESH);

    await tid('add-note').click();
    await tid('note-kind-question').click();
    await tid('note-text').click();
    await typeText('Why can it return null');
    await tid('note-save').click();

    // Badge on the node, and on the boxes above it (kind of the most serious note: question).
    const scene = await waitForScene((s) =>
      s.nodes.some((n) => n.id === REFRESH && n.notes?.open === 1),
    );
    expect(scene.nodes.find((n) => n.id === REFRESH)!.notes).toEqual({
      open: 1,
      kind: 'question',
    });
    const boxes = scene.nodes.filter(
      (n) => n.id !== REFRESH && REFRESH.startsWith(`${n.id}::`) && n.notes !== null,
    );
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) expect(box.notes).toEqual({ open: 1, kind: 'question' });

    // The Notes section lists it.
    await expect(tid('notes-section')).toBeDisplayed();
    const rows = await tids('note-row');
    expect(rows.length).toBe(1);
    await expect(rows[0]).toHaveAttribute('data-node-id', REFRESH);
    await expect(rows[0]).toHaveAttribute('data-kind', 'question');
    await expect(rows[0]).toHaveAttribute('data-status', 'open');

    // A click selects the node again and frames it in the viewport.
    await press('Escape');
    await expect(tid('selected-node')).not.toBeExisting();
    await rows[0].click();
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', REFRESH);
    const node = await settledNode(REFRESH);
    const { width, height } = await browser.execute(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }));
    expect(node.left).toBeGreaterThanOrEqual(0);
    expect(node.top).toBeGreaterThanOrEqual(0);
    expect(node.left + node.width).toBeLessThanOrEqual(width);
    expect(node.top + node.height).toBeLessThanOrEqual(height);
    expect((await sceneNodes()).some((n) => n.id === REFRESH)).toBe(true);
  });

  it('the note survives a reload', async () => {
    await press('/');
    await typeText('SessionStore.refresh');
    await press('Enter');
    await tid('add-note').click();
    await tid('note-text').click();
    await typeText('Check this');
    await tid('note-save').click();
    await expect(tids('note-row')[0]).toBeDisplayed();

    await browser.refresh();
    await tid('repo-name').waitForDisplayed();
    const rows = await tids('note-row');
    expect(rows.length).toBe(1);
    await expect(rows[0]).toHaveAttribute('data-node-id', REFRESH);
  });
});
