// @workspace shop-space
// @args {repo} --repo web=main --repo api=feat/order-total:main
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { $$, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { tid } from '../helpers/ui';

// Ticket C05, on the workspace `tests/fixtures/shop-space` (file: `web` on feat/order-badge, `api`
// on feat/order-total, both into main) launched with
// `relief <workspace> --repo web=main --repo api=feat/order-total:main`: the menu of the
// comparisons per repository shows `web` on main (the launch overrides the file) and `api` on
// feat/order-total, and the workspace file keeps its own values (the options are for the session).

const FILE = () => join(process.env['RELIEF_E2E_REPO'] as string, 'shop.relief.json');

it('shows the comparison of each repository given by --repo', async () => {
  await openRelief({ size: { width: 1280, height: 800 } });
  await tid('repo-comparisons-button').click();
  await expect(tid('repo-comparisons-menu')).toExist();
  const rows = await $$('[data-testid="repo-comparison"]');
  expect(rows).toHaveLength(2);
  await expect(rows[0].$('[data-testid="repo-comparison-name"]')).toHaveText('web');
  await expect(rows[0].$('[data-testid="repo-comparison-source"]')).toHaveText('main');
  await expect(rows[0].$('[data-testid="repo-comparison-destination"]')).toHaveText('main');
  await expect(rows[1].$('[data-testid="repo-comparison-name"]')).toHaveText('api');
  await expect(rows[1].$('[data-testid="repo-comparison-source"]')).toHaveText('feat/order-total');
  await expect(rows[1].$('[data-testid="repo-comparison-destination"]')).toHaveText('main');
  expect(JSON.parse(readFileSync(FILE(), 'utf8')).repos[0].source).toBe('feat/order-badge');
});
