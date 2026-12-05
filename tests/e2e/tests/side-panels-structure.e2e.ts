import { browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { clearReviewState } from '../helpers/review-state';
import { poll, tid, tids } from '../helpers/ui';

// R23: the left panel follows the mockup (`renderSide()`, `readingHTML()`, `stickyHTML()`,
// `cmpHTML()`), on acme-shop main...feat/promo-codes. Contract with the UI (data-testid):
//  - head: `left-panel-title` and `detach-journey` on one line; `repo-name` + `repo-meta` on one
//    line; `ref` reads `⎇ feat/promo-codes`; no "WORKTREE" caption;
//  - PR card (`pr-card`) in this order: `compare-control` (one frame holding `compare-source`,
//    `compare-arrow`, `compare-destination`, `range-swap`), `pr-stats` (files, +a, −d on the left,
//    `pr-commits` on the right), `pr-status-bar` (thick, rounded), `pr-status-legend` (one
//    `.dot` per entry), then `pr-progress` and `pr-progress-label` on one row;
//  - "Look at first" (`signals-section`): title in capitals, `signals-count` pill, `signals-more`
//    on the right; each `signal-row` has `signal-icon`, `signal-name` (mono) and `signal-reason`
//    below the name;
//  - reading order (`reading-order`): header with the checkbox `toggle-step-by-step`; the modes
//    `reading-mode-file|symbol|commit` in that order; in file mode `reading-group` lines (system
//    names) before their `reading-row`s; a row has `reading-row-status` (`data-status`),
//    `reading-row-name` (file name only, no slash) and `reading-row-dir`, the full path in the
//    row's `title`; no `reading-mark`, `reading-mark-next`, `reading-progress`;
//  - Display: `display-toggle` with, on its right, `display-hint`; sticky bar `reading-bar` with
//    `reading-bar-current` ("1. session.ts"), `reading-bar-skip`, `reading-bar-next` (with `n`);
//  - Explorer: `explore-overview` is one compact line of figures, `entry-point-row` and
//    `hotspot-row` are one line each, a hotspot has `hotspot-risk-bar`.
//  - kept (not in the mockup): `workspace-header`, `repo-scope`, `notes-section`, `hidden-section`,
//    `label-filter`, `layout-section`, `reading-previous` / `reading-next`, `commit-show-all`.
const box = (id: string) =>
  browser.execute((testid: string) => {
    const el = document.querySelector(`[data-testid="${testid}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right };
  }, id);

const must = async (id: string) => {
  const b = await box(id);
  if (!b) throw new Error(`${id} is missing`);
  return b;
};

describe('left panel, review mode', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief({ size: { width: 1280, height: 800 } });
    await poll(
      async () => (await tids('reading-row')).length,
      (n) => n >= 3,
    );
  });

  it('the head has the panel title and detach on one line, then the repository and its branch', async () => {
    const title = await must('left-panel-title');
    const detach = await must('detach-journey');
    expect(Math.abs(title.y - detach.y)).toBeLessThan(14);
    expect(detach.x).toBeGreaterThan(title.x);
    const name = await must('repo-name');
    const meta = await must('repo-meta');
    expect(Math.abs(name.y - meta.y)).toBeLessThan(6);
    await expect(tid('ref')).toHaveText('⎇ feat/promo-codes');
    const ref = await box('ref');
    expect(ref!.h).toBeLessThan(22);
    const head = await browser.execute(
      () => (document.querySelector('[data-testid="workspace-header"]') as HTMLElement).innerText,
    );
    expect(head.toUpperCase()).not.toContain('WORKTREE');
  });

  it('the PR card is one section: comparison frame, figures, thick bar, legend, progress row', async () => {
    const card = await must('pr-card');
    const order = [
      'compare-control',
      'pr-stats',
      'pr-status-bar',
      'pr-status-legend',
      'pr-progress',
    ];
    const boxes = [];
    for (const id of order) boxes.push(await must(id));
    for (let i = 1; i < boxes.length; i++)
      expect(boxes[i].y).toBeGreaterThanOrEqual(boxes[i - 1].y);
    for (const b of boxes) {
      expect(b.y).toBeGreaterThanOrEqual(card.y);
      expect(b.b).toBeLessThanOrEqual(card.b + 1);
    }

    // One frame, three boxes: source, arrow, destination, then the swap, on one row.
    const frame = await must('compare-control');
    const parts = [];
    for (const id of ['compare-source', 'compare-arrow', 'compare-destination', 'range-swap']) {
      parts.push(await must(id));
    }
    for (let i = 1; i < parts.length; i++) expect(parts[i].x).toBeGreaterThan(parts[i - 1].x);
    for (const p of parts) {
      expect(p.x).toBeGreaterThanOrEqual(frame.x - 1);
      expect(p.r).toBeLessThanOrEqual(frame.r + 1);
      expect(p.b).toBeLessThanOrEqual(frame.b + 1);
    }
    await expect(tid('compare-source')).toHaveText(expect.stringContaining('feat/promo-codes'));
    await expect(tid('compare-destination')).toHaveText(expect.stringContaining('main'));
    await expect(tid('compare-arrow')).toHaveText('···→');
    await expect(tid('compare-merged-into')).not.toBeExisting();
    await expect(tid('compare-default')).not.toBeDisplayed();
    await expect(tid('range-count')).not.toBeExisting();
  });

  it('the figures line has the files and the lines on the left and the commits on the right', async () => {
    await expect(tid('pr-files')).toHaveText(expect.stringContaining('15'));
    await expect(tid('pr-added')).toHaveText(expect.stringMatching(/^\+\d+$/));
    await expect(tid('pr-commits')).toHaveText(expect.stringContaining('5 commits'));
    const removed = await must('pr-removed');
    const commits = await must('pr-commits');
    const stats = await must('pr-stats');
    expect(Math.abs(commits.y - removed.y)).toBeLessThan(8);
    expect(commits.x).toBeGreaterThan(removed.r);
    expect(commits.r).toBeGreaterThan(stats.x + stats.w - 24);
    // The old summary lines are gone.
    const text = await browser.execute(
      () => (document.querySelector('[data-testid="pr-card"]') as HTMLElement).innerText,
    );
    expect(text).not.toMatch(/signatures? ·/);
    expect(text).not.toMatch(/files moved/);
    expect(text).not.toMatch(/format only/);
  });

  it('the status bar is thick and rounded, the legend has one coloured dot per status', async () => {
    const style = await browser.execute(() => {
      const bar = document.querySelector('[data-testid="pr-status-bar"]') as HTMLElement;
      return {
        h: bar.getBoundingClientRect().height,
        radius: parseFloat(getComputedStyle(bar).borderRadius),
      };
    });
    expect(style.h).toBeGreaterThanOrEqual(6);
    expect(style.radius).toBeGreaterThanOrEqual(3);
    const segments = (await tids('pr-status-segment')).length;
    const dots = await browser.execute(
      () => document.querySelectorAll('[data-testid="pr-status-legend"] .dot').length,
    );
    expect(dots).toBe(segments);
    // Pills like the mockup's "● 8 added ● 9 modified": a count and a lower-case status.
    const legend = await tid('pr-status-legend').getText();
    expect(legend).toMatch(/\d+ added/);
    expect(legend).not.toMatch(/\d+ Added/);
  });

  it('the progress bar and its "n / m seen" label share one row', async () => {
    const bar = await must('pr-progress');
    const label = await must('pr-progress-label');
    expect(Math.abs(bar.y + bar.h / 2 - (label.y + label.h / 2))).toBeLessThan(8);
    expect(label.x).toBeGreaterThanOrEqual(bar.r - 1);
    await expect(tid('reading-progress')).not.toBeExisting();
  });

  it('"Look at first": capital title, count pill, rows with an icon, a mono name and a reason below', async () => {
    const title = await browser.execute(() => {
      const h = document.querySelector('[data-testid="signals-section"] h3') as HTMLElement;
      const s = getComputedStyle(h);
      return { size: s.fontSize, transform: s.textTransform };
    });
    expect(title).toEqual({ size: '11px', transform: 'uppercase' });
    await expect(tid('signals-count')).toBeDisplayed();
    const first = (await tids('signal-row'))[0];
    expect(await first.getAttribute('data-kind')).toBe('breaking');
    const parts = await browser.execute(() => {
      const row = document.querySelector('[data-testid="signal-row"]')!;
      const get = (id: string) => row.querySelector(`[data-testid="${id}"]`);
      const icon = get('signal-icon')?.getBoundingClientRect();
      const name = get('signal-name');
      const reason = get('signal-reason')?.getBoundingClientRect();
      const n = name?.getBoundingClientRect();
      return {
        icon: !!icon,
        iconSize: icon ? Math.round(icon.width) : 0,
        mono: name ? getComputedStyle(name).fontFamily.includes('mono') : false,
        reasonBelow: !!n && !!reason && reason.top >= n.bottom - 1,
        name: name?.textContent?.trim() ?? '',
        reason: get('signal-reason')?.textContent?.trim() ?? '',
      };
    });
    expect(parts.icon).toBe(true);
    expect(parts.iconSize).toBeGreaterThanOrEqual(18);
    expect(parts.mono).toBe(true);
    expect(parts.reasonBelow).toBe(true);
    expect(parts.name).toBe('SessionStore.refresh');
    expect(parts.reason).toContain('callers');
    const more = await must('signals-more');
    const section = await must('signals-section');
    expect(more.x).toBeGreaterThan(section.x + section.w / 2);
  });

  it('"Look at first", folded, shows the first four signals only; the quiet lines come after "+ N more", the pill reads 4', async () => {
    expect(await tids('signal-row')).toHaveLength(4);
    await expect(tid('signals-count')).toHaveText('4');
    expect(await tids('quiet-row')).toHaveLength(0);
    await tid('signals-more').click();
    await poll(
      async () => (await tids('quiet-row')).length,
      (n) => n >= 1,
    );
    await expect(tid('signals-count')).toHaveText('4');
  });

  it('the panel title stays visible when the panel scrolls', async () => {
    await tid('display-toggle').click();
    const result = await browser.execute(() => {
      const panel = document.querySelector('[data-testid="left-panel"]') as HTMLElement;
      let scrolled = 0;
      for (const el of [panel, ...panel.querySelectorAll<HTMLElement>('*')]) {
        if (el.scrollHeight > el.clientHeight + 4 && getComputedStyle(el).overflowY !== 'visible') {
          el.scrollTop = 100000;
          scrolled += el.scrollTop;
        }
      }
      const title = document
        .querySelector('[data-testid="left-panel-title"]')!
        .getBoundingClientRect();
      const box = panel.getBoundingClientRect();
      return { scrolled, offset: title.top - box.top, visible: title.height > 0 };
    });
    expect(result.scrolled).toBeGreaterThan(0);
    expect(result.visible).toBe(true);
    expect(result.offset).toBeGreaterThanOrEqual(0);
    expect(result.offset).toBeLessThan(40);
  });

  it('the reading order has "Step by step" as a checkbox in its header, no top buttons, grouped files', async () => {
    const toggle = tid('toggle-step-by-step');
    expect(await toggle.getProperty('type')).toBe('checkbox');
    const inHeader = await browser.execute(
      () =>
        !!document.querySelector(
          '[data-testid="reading-order"] h3 [data-testid="toggle-step-by-step"]',
        ),
    );
    expect(inHeader).toBe(true);
    for (const gone of ['reading-mark', 'reading-mark-next', 'reading-progress']) {
      await expect(tid(gone)).not.toBeExisting();
    }
    const modes = await browser.execute(() =>
      [...document.querySelectorAll('[data-testid^="reading-mode-"]')].map((b) =>
        b.getAttribute('data-testid'),
      ),
    );
    expect(modes).toEqual(['reading-mode-file', 'reading-mode-symbol', 'reading-mode-commit']);

    // Lines are grouped by system, a group line comes before its rows.
    const sequence = await browser.execute(() =>
      [
        ...document.querySelectorAll('[data-testid="reading-group"], [data-testid="reading-row"]'),
      ].map((el) =>
        el.getAttribute('data-testid') === 'reading-group'
          ? `G:${(el as HTMLElement).innerText.trim()}`
          : 'R',
      ),
    );
    expect(sequence[0]).toMatch(/^G:\S+\/\S+/);
    expect(sequence.filter((x) => x.startsWith('G:')).length).toBeGreaterThanOrEqual(2);
    expect(sequence.filter((x) => x === 'R')).toHaveLength(14);
    expect(sequence).toContain('G:apps/api');
    expect(sequence).toContain('G:packages/db');
  });

  it('a reading row has a status dot, the file name alone and the folder below, the full path as title', async () => {
    const first = (await tids('reading-row'))[0];
    const info = await browser.execute(() => {
      const row = document.querySelector('[data-testid="reading-row"]') as HTMLElement;
      const get = (id: string) => row.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
      const name = get('reading-row-name');
      const dir = get('reading-row-dir');
      const n = name?.getBoundingClientRect();
      const d = dir?.getBoundingClientRect();
      return {
        status: get('reading-row-status')?.getAttribute('data-status') ?? null,
        name: name?.textContent?.trim() ?? '',
        dir: dir?.textContent?.trim() ?? '',
        mono: name ? getComputedStyle(name).fontFamily.includes('mono') : false,
        dirBelow: !!n && !!d && d.top >= n.bottom - 1,
        title: row.getAttribute('title') ?? name?.getAttribute('title') ?? '',
        height: Math.round(row.getBoundingClientRect().height),
      };
    });
    expect(['added', 'modified', 'removed', 'moved']).toContain(info.status);
    expect(info.name).toBe('session.ts');
    expect(info.name).not.toContain('/');
    expect(info.dir).toContain('auth');
    expect(info.mono).toBe(true);
    expect(info.dirBelow).toBe(true);
    expect(info.title).toContain('apps/api/auth/session.ts');
    expect(info.height).toBeLessThanOrEqual(52);
    // The pills and the figures are on the right, on the row.
    await expect(first.$('[data-testid="reading-pill-breaking"]')).toBeDisplayed();
    await expect(first.$('[data-testid="reading-pill-lines"]')).toHaveText(
      expect.stringMatching(/^\+\d+ [−-]\d+$/),
    );
    expect(await first.getText()).not.toMatch(/^\d+\.? /);
  });

  it('the Display block is folded, with its hint on the right', async () => {
    await expect(tid('display-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(tid('display-hint')).toHaveText(expect.stringContaining('Layers'));
    const toggle = await must('display-toggle');
    const hint = await must('display-hint');
    expect(hint.x).toBeGreaterThan(toggle.x + 40);
    expect(Math.abs(hint.y - toggle.y)).toBeLessThan(10);
  });

  it('the sticky bar has the current file in mono, a discreet "Skip" and a primary "Seen, next"', async () => {
    await expect(tid('reading-bar-current')).toHaveText('1. session.ts');
    expect(
      await browser.execute(() =>
        getComputedStyle(
          document.querySelector('[data-testid="reading-bar-current"]')!,
        ).fontFamily.includes('mono'),
      ),
    ).toBe(true);
    const skip = await must('reading-bar-skip');
    const next = await must('reading-bar-next');
    expect(next.x).toBeGreaterThan(skip.x);
    await expect($kbd()).toHaveText('n');
    const colours = await browser.execute(() => {
      const bg = (id: string) =>
        getComputedStyle(document.querySelector(`[data-testid="${id}"]`)!).backgroundColor;
      return { skip: bg('reading-bar-skip'), next: bg('reading-bar-next') };
    });
    expect(colours.next).not.toBe(colours.skip);
  });

  it('keeps the elements of the app that the mockup does not show', async () => {
    await expect(tid('workspace-header')).toBeDisplayed();
    await expect(tid('expand-right')).toBeDisplayed();
    await tid('display-toggle').click();
    await expect(tid('layout-section')).toBeDisplayed();
    await tid('toggle-step-by-step').click();
    await expect(tid('reading-previous')).toBeDisplayed();
    await expect(tid('reading-next')).toBeDisplayed();
    await tid('reading-mode-commit').click();
    await tids('commit-row')[0].click();
    await expect(tid('commit-show-all')).toBeDisplayed();
  });
});

const $kbd = () => tid('reading-bar-next').$('kbd');

describe('left panel, Explorer', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief({ size: { width: 1280, height: 800 } });
    await tid('explore-toggle').click();
    await tid('hotspots-section').waitForDisplayed();
  });

  it('the figures are one compact line, the lists are one line per entry, a hotspot has a risk bar', async () => {
    const overview = await must('explore-overview');
    expect(overview.h).toBeLessThanOrEqual(56);
    const rows = await browser.execute(() =>
      [
        ...document.querySelectorAll(
          '[data-testid="entry-point-row"], [data-testid="hotspot-row"]',
        ),
      ].map((el) => Math.round(el.getBoundingClientRect().height)),
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const h of rows) expect(h).toBeLessThanOrEqual(36);
    await expect(tid('hotspot-row')).toBeDisplayed();
    const first = (await tids('hotspot-row'))[0];
    await expect(first.$('[data-testid="hotspot-risk-bar"]')).toBeDisplayed();
  });

  it('with nothing selected, the right panel shows the Explorer overview: Detected, Packages, Externals, Files, Symbols, Links, then Where to start', async () => {
    await tid('explore-panel-overview').waitForDisplayed();
    const text = await browser.execute(
      () =>
        (document.querySelector('[data-testid="explore-panel-overview"]') as HTMLElement).innerText,
    );
    const labels = [
      'Detected',
      'Packages',
      'Externals',
      'Files',
      'Symbols',
      'Links',
      'Where to start',
    ];
    const at = labels.map((l) => text.toLowerCase().indexOf(l.toLowerCase()));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((x, y) => x - y)).toEqual(at);
    expect(
      await browser.execute(
        () =>
          !!document.querySelector(
            '[data-testid="right-panel"] [data-testid="explore-panel-overview"]',
          ),
      ),
    ).toBe(true);
  });

  it('keeps the rules and the Display block', async () => {
    await expect(tid('display-toggle')).toBeDisplayed();
    await expect(tid('rules-section')).toBeDisplayed();
  });
});
