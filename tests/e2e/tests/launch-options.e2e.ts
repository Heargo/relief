// @fixture acme-shop
// @args {repo} -s feat/promo-codes -i main
import { expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { tid } from '../helpers/ui';

// Ticket C05, on acme-shop launched as `relief <repo> -s feat/promo-codes -i main` (the `@args`
// line on the second line makes wdio.base.ts replace the default arguments, `{repo}` being the
// fixture folder). Without a positional range, the options alone give the comparison: the PR card
// shows `feat/promo-codes` as its source and `main` as its destination, and the 15 files of that
// branch are the changed ones.

it('opens on the comparison given by --source and --into', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  await tid('pr-stats').waitForExist();
  await expect(tid('compare-source')).toHaveText(expect.stringContaining('feat/promo-codes'));
  await expect(tid('compare-destination')).toHaveText(expect.stringContaining('main'));
  await expect(tid('pr-stats')).toHaveAttribute('data-files', '15');
  await expect(tid('pr-card')).toHaveText(expect.stringContaining('feat/promo-codes'));
});
