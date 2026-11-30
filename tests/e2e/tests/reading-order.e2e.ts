import { $, browser } from '@wdio/globals';
import { clearReviewState } from '../helpers/review-state';
import { openRelief } from '../helpers/open-relief';
import { poll, press, tid, tids } from '../helpers/ui';

// Contract with the UI (data attributes, no i18n dependency):
//  - the section is `reading-order`; its mode buttons are `reading-mode-file` / `reading-mode-symbol`;
//  - rows are `reading-row` with `data-node-id` and `data-seen="true"|"false"`;
//  - the progress is in the PR card, `pr-progress-label` ("1 / 14 seen"); `reading-progress` no longer exists;
//  - keys: `n` next, `p` previous, `v` toggles seen on the selected entry.
const COMPUTE_TOTAL = /sym:computeTotal$/;

describe('reading order and seen', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief();
  });

  it('n selects the first file, v marks it seen, the progress is 1/14 and survives a reload', async () => {
    await expect(tid('reading-order')).toBeDisplayed();
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^0 \/ 14\b/));
    const first = await tids('reading-row')[0].getAttribute('data-node-id');

    await press('n');
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', first);
    await press('v');
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^1 \/ 14\b/));

    await browser.refresh();
    await tid('repo-name').waitForDisplayed();
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^1 \/ 14\b/));
    await expect(tids('reading-row')[0]).toHaveAttribute('data-seen', 'true');
  });

  it('n marks the current file seen then opens the next; the help and the button show n', async () => {
    const rows = tids('reading-row');
    const first = await rows[0].getAttribute('data-node-id');
    const second = await rows[1].getAttribute('data-node-id');

    await press('n');
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', first);
    await press('n');
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^1 \/ 14\b/));
    await expect(tids('reading-row')[0]).toHaveAttribute('data-seen', 'true');
    await expect(tid('selected-node')).toHaveAttribute('data-node-id', second);

    await expect($('[data-testid="reading-bar-next"] kbd')).toHaveText('n');
    await press('?');
    await expect(tid('shortcuts-help')).toHaveText(expect.stringContaining('Seen, next'));
  });

  it('in symbol mode there are 22 entries and marking computeTotal does not mark invoice.ts', async () => {
    await $('[data-testid="reading-mode-symbol"]').click();
    await poll(
      async () => (await tids('reading-row')).length,
      (n) => n === 22,
    );

    const rows = await tids('reading-row');
    let target;
    for (const row of rows) {
      if (COMPUTE_TOTAL.test(await row.getAttribute('data-node-id'))) target = row;
    }
    await target!.click();
    await press('v');
    await expect(target!).toHaveAttribute('data-seen', 'true');
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^1 \/ 22\b/));

    await $('[data-testid="reading-mode-file"]').click();
    for (const row of await tids('reading-row')) {
      const id = await row.getAttribute('data-node-id');
      if (id.endsWith('apps/api/billing/invoice.ts')) {
        await expect(row).toHaveAttribute('data-seen', 'false');
      }
    }
  });

  it('a row never wraps a path: the file name and its folder stay on one line each, beside the checkbox', async () => {
    await expect(tid('pr-progress-label')).toHaveText(expect.stringMatching(/^0 \/ 14\b/));
    const rows = await browser.execute(() =>
      Array.from(document.querySelectorAll('[data-testid="reading-row"]')).map((row) => {
        const check = row.querySelector('p-checkbox')?.getBoundingClientRect();
        const name = row.querySelector('[data-testid="reading-row-name"]') as HTMLElement | null;
        const dir = row.querySelector('[data-testid="reading-row-dir"]') as HTMLElement | null;
        const lines = (el: HTMLElement | null) =>
          el
            ? Math.round(
                el.getBoundingClientRect().height /
                  (parseFloat(getComputedStyle(el).lineHeight) || 14),
              )
            : 0;
        const text = name?.getBoundingClientRect();
        return {
          id: row.getAttribute('data-node-id'),
          nameLines: lines(name),
          dirLines: lines(dir),
          beside: !!check && !!text && text.left >= check.right,
        };
      }),
    );
    expect(rows).toHaveLength(14);
    expect(rows.filter((r) => r.nameLines !== 1 || r.dirLines !== 1)).toEqual([]);
    expect(rows.filter((r) => !r.beside)).toEqual([]);
  });
});
