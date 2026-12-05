import { browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { clearReviewState } from '../helpers/review-state';
import { openLayersMenu, poll, tid, tids, toggleLayer, openDisplay } from '../helpers/ui';

// Contract with the UI (left panel like the mockup, `.sec` / `.seg` / `.tog`):
//  - the mode switch (`review-toggle`, `explore-toggle`) is a segmented control at the top of
//    `left-panel`, not in the top bar;
//  - the section titles (`h3` of `layout-section`) are 11 px, uppercase;
//  - the layers live in the Layers menu of the top bar (`menu-trigger-layers`, between Workspace
//    and Settings), as menu checkboxes (`role="menuitemcheckbox"`, `aria-checked`) on `toggle-*`;
//  - the PR card has a progress bar `pr-progress` (`role="progressbar"`).

const style = (testId: string, selector: string) =>
  browser.execute(
    (id: string, sel: string) => {
      const el = document.querySelector(`[data-testid="${id}"] ${sel}`);
      if (!el) throw new Error(`${id} ${sel} not found`);
      const s = getComputedStyle(el);
      return { size: s.fontSize, transform: s.textTransform };
    },
    testId,
    selector,
  );

it('a section title is 11 px and uppercase', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  await openDisplay();
  await expect(tid('layout-section')).toBeDisplayed();
  expect(await style('layout-section', 'h3')).toEqual({ size: '11px', transform: 'uppercase' });
});

it('the mode switch sits at the top of the left panel and switches the mode', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  await expect(tid('review-toggle')).toBeDisplayed();
  const placed = await browser.execute(() => {
    const panel = document.querySelector('[data-testid="left-panel"]')!;
    const review = document.querySelector('[data-testid="review-toggle"]')!;
    const explore = document.querySelector('[data-testid="explore-toggle"]')!;
    return {
      inPanel: panel.contains(review) && panel.contains(explore),
      inTopbar: !!document.querySelector('header.topbar [data-testid="review-toggle"]'),
    };
  });
  expect(placed).toEqual({ inPanel: true, inTopbar: false });
  // Under the panel and repository head, and as wide as the panel (mockup `seg`, full width).
  expect(await orderOf(['left-panel-title', 'repo-name', 'review-toggle'])).toEqual([
    'left-panel-title',
    'repo-name',
    'review-toggle',
  ]);
  const widths = await browser.execute(() => {
    const panel = document.querySelector('[data-testid="left-panel"]')!.getBoundingClientRect();
    const seg = document.querySelector('[data-testid="review-toggle"]')!.parentElement!;
    return { panel: panel.width, seg: seg.getBoundingClientRect().width };
  });
  expect(widths.seg).toBeGreaterThan(widths.panel * 0.85);
  await expect(tid('review-toggle')).toHaveAttribute('aria-pressed', 'true');
  await tid('explore-toggle').click();
  await expect(tid('explore-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(tid('review-toggle')).toHaveAttribute('aria-pressed', 'false');
});

it('the layers sit in the Layers menu of the top bar, between Workspace and Settings', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  const triggers = await browser.execute(() =>
    [...document.querySelectorAll('header.topbar [data-testid^="menu-trigger-"]')].map((el) =>
      el.getAttribute('data-testid'),
    ),
  );
  expect(triggers).toEqual([
    'menu-trigger-workspace',
    'menu-trigger-layers',
    'menu-trigger-settings',
    'menu-trigger-help',
  ]);
  const inPanel = await browser.execute(
    () => !!document.querySelector('[data-testid="left-panel"] [data-testid="layers-section"]'),
  );
  expect(inPanel).toBe(false);
  await openLayersMenu();
  await expect(tid('toggle-focus-layer')).toBeDisplayed();
});

it('the layers are menu checkboxes that flip on click', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  await expect(tid('toggle-focus-layer')).toHaveAttribute('role', 'menuitemcheckbox');
  const before = await tid('toggle-focus-layer').getAttribute('aria-checked');
  await toggleLayer('toggle-focus-layer');
  await expect(tid('toggle-focus-layer')).toHaveAttribute(
    'aria-checked',
    before === 'true' ? 'false' : 'true',
  );
});

it('the PR card shows the range and a progress bar', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  await expect(tid('pr-card')).toBeDisplayed();
  await expect(tid('pr-progress')).toHaveAttribute('role', 'progressbar');
  await expect(tid('pr-progress')).toHaveAttribute('aria-valuenow', /^\d+$/);
  // The old range line of the "Tools" block is gone: the range is the comparison control.
  await expect(tid('pr-range')).not.toBeExisting();
  await expect(tid('compare-control')).toBeDisplayed();
});

// R23 (mockup `renderSide()`): the left panel reads, in review, head (panel title, repository),
// mode switch, PR card, "Look at first", reading order, then the folded Display block, and the
// sticky bar at the bottom. There is no "Tools · PR" wrapper any more (`tools-section`). The layers
// are in the top bar's Layers menu.
const orderOf = (ids: string[]) =>
  browser.execute((list: string[]) => {
    const found = list
      .map((id) => ({ id, el: document.querySelector(`[data-testid="${id}"]`) }))
      .filter((x) => x.el);
    found.sort((a, b) =>
      a.el!.compareDocumentPosition(b.el!) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
    return found.map((x) => x.id);
  }, ids);

it('in PR mode the panel reads head, switch, PR card, look at first, reading order, display, sticky bar', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  await expect(tid('pr-card')).toBeDisplayed();
  await expect(tid('display-section')).toBeDisplayed();
  await openDisplay();
  const expected = [
    'left-panel-title',
    'repo-name',
    'review-toggle',
    'pr-card',
    'signals-section',
    'reading-order',
    'display-section',
    'reading-bar',
  ];
  expect(await orderOf(expected)).toEqual(expected);
  expect(await orderOf(['display-section', 'layout-section'])).toEqual([
    'display-section',
    'layout-section',
  ]);
  // The replaced block is gone, with its title.
  await expect(tid('tools-section')).not.toBeExisting();
  const text = await browser.execute(
    () => (document.querySelector('[data-testid="left-panel"]') as HTMLElement).innerText,
  );
  expect(text.toLowerCase()).not.toContain('tools');
  await openLayersMenu();
  await expect(tid('toggle-diff-layer')).toBeDisplayed();
  await expect(tid('toggle-co-change-layer')).not.toBeExisting();
});

it('in Explorer the panel reads head, switch, entry points, hotspots, then the same display block', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  await tid('explore-toggle').click();
  await expect(tid('hotspots-section')).toBeDisplayed();
  await openDisplay();
  const expected = [
    'left-panel-title',
    'explore-toggle',
    'explore-overview',
    'entry-points-section',
    'hotspots-section',
    'display-section',
  ];
  expect(await orderOf(expected)).toEqual(expected);
  await expect(tid('tools-section')).not.toBeExisting();
  await expect(tid('pr-card')).not.toBeExisting();
  await expect(tid('reading-bar')).not.toBeExisting();
  await openLayersMenu();
  await expect(tid('toggle-diff-layer')).not.toBeExisting();
  await expect(tid('toggle-co-change-layer')).toBeDisplayed();
  await expect(tid('toggle-hide-external')).toBeDisplayed();
});

// R20: "My journey" left panel (mockup v4). Contract with the UI, all inside `left-panel`:
//  - `left-panel-title` reads "My journey" in review, "Exploration" in explore;
//  - the PR card holds `pr-files`, `pr-added`, `pr-removed`, `pr-commits`, the stacked bar
//    `pr-status-bar` (one `pr-status-segment` per non-empty status, `data-status` and
//    `data-count`), its legend `pr-status-legend`, and `pr-progress-label` ("N / M seen");
//  - "Look at first" is `signals-section`: `signal-row` buttons (`data-kind`: breaking, violation,
//    out-of-diff, new-coupling), at most four before `signals-more` ("+ N more") is clicked;
//    existing violations and removed couplings are `quiet-row`s, never counted as `signal-row`;
//  - the sticky bar `reading-bar` has `reading-bar-current`, `reading-bar-skip`, `reading-bar-next`;
//  - the display block is collapsed: `display-toggle` (`aria-expanded`) shows `layout-section`;
//  - R23: "Look at first" (`signals-section`) comes right after the PR card, before the reading order.
describe('my journey panel', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief({ size: { width: 1280, height: 800 } });
    await poll(
      async () => (await tids('reading-row')).length,
      (n) => n >= 3,
    );
  });

  it('titles the panel "My journey" in review and "Exploration" in explore', async () => {
    await expect(tid('left-panel-title')).toHaveText(/^my journey$/i);
    await tid('explore-toggle').click();
    await expect(tid('left-panel-title')).toHaveText(/^exploration$/i);
  });

  it('shows the PR card with files, lines, commits, the stacked status bar and the progress', async () => {
    await expect(tid('pr-files')).toBeDisplayed();
    await expect(tid('pr-added')).toHaveText(expect.stringMatching(/^\+\d+$/));
    await expect(tid('pr-removed')).toHaveText(expect.stringMatching(/^[−-]\d+$/));
    await expect(tid('pr-commits')).toBeDisplayed();
    await expect(tid('pr-status-bar')).toBeDisplayed();
    const segments = await tids('pr-status-segment');
    expect(segments.length).toBeGreaterThan(0);
    for (const segment of segments) {
      expect(['added', 'modified', 'removed', 'moved']).toContain(
        await segment.getAttribute('data-status'),
      );
      expect(Number(await segment.getAttribute('data-count'))).toBeGreaterThan(0);
    }
    await expect(tid('pr-status-legend')).toBeDisplayed();
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^0 \/ \d+/));
  });

  it('"Look at first" starts with the breaking signature, shows four and unfolds the rest', async () => {
    const rows = () => tids('signal-row');
    const first = (await rows())[0];
    expect(await first.getAttribute('data-kind')).toBe('breaking');
    await expect(first).toHaveText(expect.stringContaining('SessionStore.refresh'));

    expect(await rows()).toHaveLength(4);
    const more = tid('signals-more');
    await expect(more).toHaveText(expect.stringMatching(/^\+ ?\d+/));
    const hidden = Number(/\d+/.exec(await more.getText())![0]);
    expect(hidden).toBeGreaterThan(0);

    await more.click();
    // "+ N" counts every signal after the first four, the quiet lines included.
    await poll(
      async () => (await rows()).length + (await tids('quiet-row')).length,
      (n) => n === 4 + hidden,
    );
    // Gravity order holds once unfolded: breaking before any coupling.
    const kinds = await (await rows()).map((r) => r.getAttribute('data-kind'));
    expect(kinds.indexOf('breaking')).toBeLessThan(kinds.indexOf('new-coupling'));
    // The removed coupling stays a quiet line, outside the ranked rows.
    expect(kinds).not.toContain('removed-coupling');
    await expect(tid('quiet-row')).toBeDisplayed();
  });

  it('clicking a signal selects its element', async () => {
    const first = (await tids('signal-row'))[0];
    await first.click();
    await expect(tid('selected-node')).toHaveAttribute(
      'data-node-id',
      expect.stringContaining('SessionStore.refresh'),
    );
  });

  it('the reading order rows carry pills', async () => {
    await expect(tid('reading-pill-breaking')).toBeDisplayed();
    await expect(tid('reading-pill-new')).toBeDisplayed();
    await expect(tid('reading-pill-lines')).toHaveText(expect.stringMatching(/^\+\d+ [−-]\d+$/));
  });

  it('the sticky bar shows the current entry and "Seen, next" advances', async () => {
    await expect(tid('reading-bar')).toBeDisplayed();
    const stuck = await browser.execute(() => {
      const bar = document.querySelector('[data-testid="reading-bar"]')!;
      const panel = document.querySelector('[data-testid="left-panel"]')!;
      const b = bar.getBoundingClientRect();
      const p = panel.getBoundingClientRect();
      return Math.abs(b.bottom - p.bottom) <= 2;
    });
    expect(stuck).toBe(true);

    const before = await tid('reading-bar-current').getText();
    await expect(tid('reading-bar-skip')).toBeDisplayed();
    await tid('reading-bar-next').click();
    await poll(
      async () => tid('reading-bar-current').getText(),
      (text) => text !== before,
    );
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^1 \/ \d+/));
  });

  it('"Skip" moves to another entry without marking it seen', async () => {
    const before = await tid('reading-bar-current').getText();
    await tid('reading-bar-skip').click();
    await poll(
      async () => tid('reading-bar-current').getText(),
      (text) => text !== before,
    );
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^0 \/ \d+/));
  });

  it('keeps the display block folded until opened', async () => {
    await expect(tid('display-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(tid('layout-section')).not.toBeDisplayed();
    await tid('display-toggle').click();
    await expect(tid('display-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(tid('layout-section')).toBeDisplayed();
  });
});
