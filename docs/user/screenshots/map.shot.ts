import { $, browser } from '@wdio/globals';
import { openRelief } from '../../../tests/e2e/helpers/open-relief';
import { press, typeText } from '../../../tests/e2e/helpers/ui';
import { waitForScene } from '../../../tests/e2e/helpers/map-scene';
import { languages, shot } from './shots';

// The reading line shows for 5 s when the review opens: wait until it fades so it does not cover the breadcrumbs.
const readingLineGone = () =>
  $('[data-testid="map-reading-line"]').waitForExist({ reverse: true, timeout: 10_000 });

// The map screen (top bar and three columns), once per documentation language.
for (const lang of languages) {
  it(`map: screen (${lang})`, async () => {
    await openRelief({ lang, size: { width: 1280, height: 720 } });
    await waitForScene((s) => s.nodes.length > 0);
    await waitForScene((s) => s.edges.length > 0);
    await readingLineGone();
    await browser.saveScreenshot(shot(lang, 'map'));
  });
}

// Search and breadcrumbs: `/`, `refresh`, Enter selects SessionStore.refresh.
for (const lang of languages) {
  it(`map: search and breadcrumbs (${lang})`, async () => {
    await openRelief({ lang, size: { width: 1280, height: 720 } });
    await waitForScene((s) => s.nodes.length > 0);
    await press('/');
    await typeText('refresh');
    await press('Enter');
    await $(
      '//*[@data-testid="breadcrumbs"][contains(., "SessionStore.refresh")]',
    ).waitForDisplayed();
    await readingLineGone();
    await browser.pause(700); // end of the framing animation
    await browser.saveScreenshot(shot(lang, 'map-search'));
  });
}
