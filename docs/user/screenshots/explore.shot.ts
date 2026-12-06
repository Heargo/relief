import { $, browser } from '@wdio/globals';
import { openRelief } from '../../../tests/e2e/helpers/open-relief';
import { clearReviewState } from '../../../tests/e2e/helpers/review-state';
import { openInspectorTab } from '../../../tests/e2e/helpers/ui';
import { languages, shot } from './shots';

const size = { width: 1600, height: 900 };

// Explore mode: the entry points and the overview (left sidebar), once per language.
for (const lang of languages) {
  it(`explore: entry points and overview (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="explore-toggle"]').waitForDisplayed();
    await $('[data-testid="explore-toggle"]').click();
    const section = $('[data-testid="entry-points-section"]');
    await section.$('[data-testid="entry-point-row"]').waitForDisplayed();
    await section.saveScreenshot(shot(lang, 'explore-entry-points'));
  });
}

// Explore mode: the Hotspots section (left sidebar), once per language.
for (const lang of languages) {
  it(`explore: hotspots (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="explore-toggle"]').waitForDisplayed();
    await $('[data-testid="explore-toggle"]').click();
    const section = $('[data-testid="hotspots-section"]');
    await section.$('[data-testid="hotspot-row"]').waitForDisplayed();
    await browser.waitUntil(
      async () => (await section.$$('[data-testid="hotspot-row"]').length) === 6,
    );
    await section.scrollIntoView({ block: 'end' });
    await section.saveScreenshot(shot(lang, 'explore-hotspots'));
  });
}

// Explore mode: a flow traced from the entry point POST /checkout, on the whole window.
for (const lang of languages) {
  it(`explore: flow from an entry point (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="explore-toggle"]').waitForDisplayed();
    await $('[data-testid="explore-toggle"]').click();
    const row = $('//*[@data-testid="entry-point-row"][contains(., "/checkout")]');
    await row.waitForDisplayed();
    await row.click();
    await $('[data-testid="selected-node"]').waitForDisplayed();
    await openInspectorTab('impact');
    await browser.pause(1200);
    await $('[data-testid="zoom-fit"]').click(); // the whole flow, not the entry point alone
    await browser.pause(1500); // end of the framing animation
    await browser.saveScreenshot(shot(lang, 'explore-flow'));
  });
}
