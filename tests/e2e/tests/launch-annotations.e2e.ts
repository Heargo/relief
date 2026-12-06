// @fixture acme-shop
// @args {repo} -s feat/promo-codes -i main --annotations {root}/tests/e2e/fixtures/annotations/review-142.json --by claude-code
import { $, browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { sceneNodes, settledNode, waitForScene } from '../helpers/map-scene';
import { clearReviewState } from '../helpers/review-state';
import { openLayersMenu, press, tid, tids, toggleLayer, typeText } from '../helpers/ui';

// Ticket R24, on acme-shop launched with `--annotations review-142.json --by claude-code` (7
// annotations, the sixth aims at a file that does not exist on the source side, the seventh at the
// whole PR). The labels are those of the mockup, read in French. Contract with the UI:
//  - the left bar has the section `annotations-section`, between `pr-card` and `signals-section`,
//    with the chip `annotations-source`, the counter `annotations-count`, the button
//    `annotations-more`, and one `annotation-row` per annotation (`data-index` from 1, `data-done`,
//    `data-lost`) with the check `annotation-check` and the target `annotation-target`;
//  - the scene nodes carry `annotations` (untreated annotations on the node, cumulated on a closed
//    box), null without;
//  - the inspector has `annotations-box` with `annotation-item` and `annotation-done`;
//  - the diff has `diff-annotation` (inserted after its last line);
//  - the Layers menu has `toggle-annotations-layer`; the Help menu `menu-item-annotations-help`,
//    which shows `annotations-help` with three `annotations-help-example`.
const REFRESH = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts::sym:SessionStore.refresh';

const row = (index: number) => `[data-testid="annotation-row"][data-index="${index}"]`;

describe('annotations provided at launch', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief({ lang: 'fr' });
  });

  it('shows the section between the PR card and the signals, with its source and counter', async () => {
    await expect(tid('annotations-section')).toBeDisplayed();
    const order = await browser.execute(() => {
      const at = (id: string) => document.querySelector(`[data-testid="${id}"]`)!;
      const before = (a: Element, b: Element) =>
        !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return {
        afterCard: before(at('pr-card'), at('annotations-section')),
        beforeSignals: before(at('annotations-section'), at('signals-section')),
      };
    });
    expect(order).toEqual({ afterCard: true, beforeSignals: true });
    await expect(tid('annotations-source')).toHaveText('claude-code');
    await expect(tid('annotations-count')).toHaveText('0/7 traitées');
  });

  it('lists four, then "+ 3 autres", and marks the target that was not found', async () => {
    await expect(tids('annotation-row')).toBeElementsArrayOfSize(4);
    await expect(tid('annotations-more')).toHaveText('+ 3 autres');
    await tid('annotations-more').click();
    await expect(tids('annotation-row')).toBeElementsArrayOfSize(7);
    await expect(tid('annotations-more')).toHaveText('Réduire');
    const lost = await $(row(6));
    await expect(lost).toHaveAttribute('data-lost', 'true');
    await expect(lost.$('[data-testid="annotation-target"]')).toHaveText(
      '⚠ introuvable · apps/web/hooks/usePromo.ts',
    );
    await expect($(row(7)).$('[data-testid="annotation-target"]')).toHaveText('toute la PR');
    await expect($(row(1)).$('[data-testid="annotation-target"]')).toHaveText(
      'session.ts › SessionStore.refresh',
    );
  });

  it('a click on an annotation selects its target and frames it', async () => {
    await $(row(1)).click();
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', REFRESH);
    await expect($(row(1))).toHaveAttribute('data-selected', 'true');
    const node = await settledNode(REFRESH);
    const { width, height } = await browser.execute(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }));
    expect(node.left).toBeGreaterThanOrEqual(0);
    expect(node.top).toBeGreaterThanOrEqual(0);
    expect(node.left + node.width).toBeLessThanOrEqual(width);
    expect(node.top + node.height).toBeLessThanOrEqual(height);
  });

  it('"traitée" updates the row, the counter and the badge, and survives a reload', async () => {
    // The map starts on the boxes: selecting the target frames it, so its symbol is drawn.
    await $(row(1)).click();
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', REFRESH);
    const before = await waitForScene((s) =>
      s.nodes.some((n) => n.id === REFRESH && n.annotations === 1),
    );
    // Closed boxes cumulate the annotations of their content; open ones count only their own.
    const closed = before.nodes.filter((n) => n.mode === 'box' && n.annotations);
    expect(closed.length).toBeGreaterThan(0);

    await $(row(1)).$('[data-testid="annotation-check"]').click();
    await expect($(row(1))).toHaveAttribute('data-done', 'true');
    await expect(tid('annotations-count')).toHaveText('1/7 traitées');
    await waitForScene((s) => s.nodes.some((n) => n.id === REFRESH && !n.annotations));

    await browser.refresh();
    await tid('repo-name').waitForDisplayed();
    await expect($(row(1))).toHaveAttribute('data-done', 'true');
    await expect(tid('annotations-count')).toHaveText('1/7 traitées');
  });

  it('the inspector of SessionStore.refresh has its annotations, with a "Traitée" button', async () => {
    await press('/');
    await typeText('SessionStore.refresh');
    await expect(tid('search-results')).toBeDisplayed();
    await press('Enter');
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', REFRESH);
    const box = tid('annotations-box');
    await expect(box).toBeDisplayed();
    await expect(box.$('[data-testid="annotations-source"]')).toHaveText('claude-code');
    await expect(box).toHaveText(expect.stringContaining('non vérifiées par relief'));
    await expect(box).toHaveText(expect.stringContaining('refresh ne lève plus'));
    await box.$('[data-testid="annotation-done"]').click();
    await expect(box.$('[data-testid="annotation-item"]')).toHaveAttribute('data-done', 'true');
    await expect(tid('annotations-count')).toHaveText('1/7 traitées');
  });

  it('the diff of PromoCodeInput.tsx shows the annotation under line 9', async () => {
    await press('/');
    await typeText('PromoCodeInput.tsx');
    await expect(tid('search-results')).toBeDisplayed();
    await press('Enter');
    await expect(tid('selected-node')).toHaveAttribute(
      'data-node-id',
      expect.stringMatching(/file:apps\/web\/components\/PromoCodeInput\.tsx$/),
    );
    const note = $('[data-testid="diff-panel"] [data-testid="diff-annotation"]');
    await expect(note).toBeDisplayed();
    await expect(note).toHaveText(expect.stringContaining('Import direct de @acme/db'));
    await expect(
      $(
        '(//*[@data-testid="diff-panel"]//*[@data-testid="diff-annotation"])[1]/preceding::*[@data-testid="diff-line"][1]',
      ),
    ).toHaveAttribute('data-new-line', '9');
    await expect(note.$('[data-testid="diff-annotation-sign"]')).toHaveText(
      'claude-code · annotation question · l. 9',
    );
  });

  it('the Layers menu switches the annotations off, and the Help menu opens the launch help', async () => {
    await openLayersMenu();
    await expect(tid('toggle-annotations-layer')).toHaveAttribute('aria-checked', 'true');
    await browser.keys('Escape');
    await toggleLayer('toggle-annotations-layer');
    await expect(tid('annotations-section')).not.toBeExisting();
    const scene = await sceneNodes();
    expect(scene.every((n) => !n.annotations)).toBe(true);
    await toggleLayer('toggle-annotations-layer');
    await expect(tid('annotations-section')).toBeDisplayed();

    await tid('menu-trigger-help').click();
    await tid('menu-item-annotations-help').click();
    await expect(tid('annotations-help')).toBeDisplayed();
    await expect(tids('annotations-help-example')).toBeElementsArrayOfSize(3);
  });
});
