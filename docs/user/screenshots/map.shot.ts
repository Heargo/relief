import { $, browser } from '@wdio/globals';
import { openRelief } from '../../../tests/e2e/helpers/open-relief';
import { openDisplay, openInspectorTab, press, typeText } from '../../../tests/e2e/helpers/ui';
import { clickSceneEdge, scene, waitForScene } from '../../../tests/e2e/helpers/map-scene';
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

// The level buttons and the zoom controls (bottom right of the map).
for (const lang of languages) {
  it(`map: level buttons (${lang})`, async () => {
    await openRelief({ lang, size: { width: 1280, height: 720 } });
    await waitForScene((s) => s.nodes.length > 0);
    await $('[data-testid="levels"]').saveScreenshot(shot(lang, 'map-levels'));
  });
}

// The inspector of a node, in exploration (Details tab), for computeTotal.
for (const lang of languages) {
  it(`map: node inspector (${lang})`, async () => {
    await openRelief({ lang, size: { width: 1600, height: 700 } });
    await waitForScene((s) => s.nodes.length > 0);
    await $('[data-testid="explore-toggle"]').click();
    await press('/');
    await typeText('computeTotal');
    await $('[data-testid="search-results"]').waitForDisplayed();
    await press('Enter');
    await $('[data-testid="selected-node"]').waitForDisplayed();
    await openInspectorTab('details');
    await browser.pause(700);
    await $('[data-testid="right-panel"]').saveScreenshot(shot(lang, 'map-inspector'));
  });
}

// The inspector of an arrow: its two ends, its links and where the code uses them.
for (const lang of languages) {
  it(`map: edge inspector (${lang})`, async () => {
    await openRelief({ lang, size: { width: 1600, height: 700 } });
    await waitForScene((s) => s.edges.length > 0);
    await readingLineGone();
    const edges = (await scene()).edges;
    await clickSceneEdge(edges[0]!);
    await $('[data-testid="edge-panel"]').waitForDisplayed();
    await browser.pause(700);
    await $('[data-testid="right-panel"]').saveScreenshot(shot(lang, 'map-edge'));
  });
}

// The Display block of the left bar, unfolded (layout, hidden elements).
for (const lang of languages) {
  it(`map: display block (${lang})`, async () => {
    // Tall enough for the left bar not to scroll: the block is at its very bottom.
    await openRelief({ lang, size: { width: 1600, height: 1700 } });
    await waitForScene((s) => s.nodes.length > 0);
    await openDisplay();
    const section = $('[data-testid="display-section"]');
    await section.scrollIntoView({ block: 'center' });
    await browser.pause(300);
    await section.saveScreenshot(shot(lang, 'map-display'));
  });
}
