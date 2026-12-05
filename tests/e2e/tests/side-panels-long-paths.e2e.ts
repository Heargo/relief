// @fixture long-paths
import { browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { clearReviewState } from '../helpers/review-state';
import { poll, tid, tids } from '../helpers/ui';

// R23, "real volume": names far wider than the panels (fixture `long-paths`, main...feat/long-names:
// apps/subscription-billing-service/src/renewals/scheduling/renewalSchedulingCoordinator.ts ...).
// Nothing breaks in the middle of a name or a path in a list: one line with an ellipsis and the full
// text in `title`.
//  - a `reading-row` is at most two lines tall (name, folder), `reading-row-name` and
//    `reading-row-dir` are one line each and ellipsized, the full path is the `title` of the row;
//  - a `signal-row` of "Look at first" is at most name + reason, each on one line;
//  - an `overview-row` of the right panel is one line (name, pill, metric on the right) and carries
//    the full name in `title`;
//  - the sticky bar `reading-bar` stays on one line.
const RANGE = '?range=main...feat/long-names';
const LONG =
  'apps/subscription-billing-service/src/renewals/scheduling/renewalSchedulingCoordinator.ts';

describe('long names stay on one line', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief({ size: { width: 1280, height: 800 }, query: RANGE });
    await poll(
      async () => (await tids('reading-row')).length,
      (n) => n >= 3,
    );
  });

  it('a reading order row keeps its name and its folder on one line each, the full path in the title', async () => {
    const rows = await browser.execute(() =>
      [...document.querySelectorAll('[data-testid="reading-row"]')].map((row) => {
        const one = (id: string) => {
          const el = row.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
          if (!el) return null;
          const style = getComputedStyle(el);
          const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.3;
          return {
            lines: Math.round(el.getBoundingClientRect().height / line),
            ellipsis: style.textOverflow === 'ellipsis' && style.whiteSpace === 'nowrap',
            clipped: el.scrollWidth > el.clientWidth,
          };
        };
        return {
          height: Math.round(row.getBoundingClientRect().height),
          name: one('reading-row-name'),
          dir: one('reading-row-dir'),
          title: row.getAttribute('title') ?? '',
        };
      }),
    );
    expect(rows.length).toBeGreaterThanOrEqual(3);
    for (const row of rows) {
      expect(row.height).toBeLessThanOrEqual(52);
      expect(row.name?.lines).toBe(1);
      expect(row.name?.ellipsis).toBe(true);
      expect(row.dir?.lines).toBe(1);
      expect(row.dir?.ellipsis).toBe(true);
    }
    const long = rows.find((r) => r.title.endsWith('renewalSchedulingCoordinator.ts'));
    expect(long?.title).toBe(LONG);
    expect(long?.name?.clipped).toBe(true);
  });

  it('a "Look at first" row and the sticky bar stay compact', async () => {
    const heights = await browser.execute(() => ({
      rows: [...document.querySelectorAll('[data-testid="signal-row"]')].map((r) =>
        Math.round(r.getBoundingClientRect().height),
      ),
      bar: Math.round(
        document.querySelector('[data-testid="reading-bar"]')!.getBoundingClientRect().height,
      ),
      current: Math.round(
        document.querySelector('[data-testid="reading-bar-current"]')!.getBoundingClientRect()
          .height,
      ),
    }));
    expect(heights.rows.length).toBeGreaterThan(0);
    for (const h of heights.rows) expect(h).toBeLessThanOrEqual(60);
    expect(heights.bar).toBeLessThanOrEqual(56);
    expect(heights.current).toBeLessThanOrEqual(24);
  });

  it('an overview row of the right panel is one line, name on the left, metric on the right', async () => {
    await tid('structural-overview').waitForDisplayed();
    const rows = await browser.execute(() =>
      [
        ...document.querySelectorAll(
          '[data-testid="overview-row"], [data-testid="overview-coupling"]',
        ),
      ].map((row) => {
        const name = row.querySelector('code') as HTMLElement | null;
        const metric = row.querySelector('[data-testid="overview-row-metric"]');
        const n = name?.getBoundingClientRect();
        const m = metric?.getBoundingClientRect();
        return {
          height: Math.round(row.getBoundingClientRect().height),
          ellipsis: !!name && getComputedStyle(name).textOverflow === 'ellipsis',
          title: (row.getAttribute('title') ?? name?.getAttribute('title') ?? '').length > 0,
          metricRight:
            !metric || (!!m && !!n && m.left >= n.right - 1 && Math.abs(m.top - n.top) < 12),
        };
      }),
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.height).toBeLessThanOrEqual(34);
      expect(row.ellipsis).toBe(true);
      expect(row.title).toBe(true);
      expect(row.metricRight).toBe(true);
    }
    // The breaking signature has its direct / transitive callers on that same line.
    const metric = $metric();
    await expect(metric).toHaveText(expect.stringMatching(/\d+ direct.*\d+ transitive/));
  });
});

const $metric = () => tid('overview-row-metric');
