// @workspace shop-scope
import { $, browser } from '@wdio/globals';
import { openRelief } from '../../../tests/e2e/helpers/open-relief';
import { waitForNode } from '../../../tests/e2e/helpers/map-scene';
import { languages, shot } from './shots';

// The workspace shop-scope in review: web is touched, api is linked, docs has no link (hidden).
for (const lang of languages) {
  it(`workspace: touched and linked repositories (${lang})`, async () => {
    await openRelief({ lang, size: { width: 1280, height: 720 } });
    await $('[data-testid="level-0"]').click();
    await waitForNode('repo:web');
    await waitForNode('repo:api');
    await browser.pause(800); // end of the framing animation
    await browser.saveScreenshot(shot(lang, 'workspace-scope'));
  });
}
