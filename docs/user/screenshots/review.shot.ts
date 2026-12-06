import { $, $$, browser } from '@wdio/globals';
import { openRelief } from '../../../tests/e2e/helpers/open-relief';
import { clearReviewState } from '../../../tests/e2e/helpers/review-state';
import { openInspectorTab, openLayersMenu, press, typeText } from '../../../tests/e2e/helpers/ui';
import { waitForScene } from '../../../tests/e2e/helpers/map-scene';
import { languages, shot } from './shots';

const size = { width: 1600, height: 900 };

// The map with the diff layer at file level (main...feat/promo-codes), once per documentation language.
for (const lang of languages) {
  it(`review: diff layer on the map (${lang})`, async () => {
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    await $('[data-testid="level-2"]').click();
    await $('[data-testid="current-level"][data-level="2"]').waitForExist();
    await waitForScene((s) => s.nodes.some((n) => n.status === 'added'));
    await browser.pause(700); // end of the framing animation
    await browser.saveScreenshot(shot(lang, 'review-map'));
  });
}

// The PR card (top of the left sidebar).
for (const lang of languages) {
  it(`review: PR card (${lang})`, async () => {
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    const card = $('[data-testid="pr-card"]');
    await card.saveScreenshot(shot(lang, 'review-card'));
  });
}

// The structural overview (right panel, nothing selected) and the signals (left sidebar).
for (const lang of languages) {
  it(`review: structural overview and signals (${lang})`, async () => {
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    const overview = $('app-structural-overview');
    await overview.$('[data-testid="overview-group"]').waitForDisplayed();
    await overview.saveScreenshot(shot(lang, 'review-overview'));
    const signals = $('app-signals-section');
    await signals.$('[data-testid="signals-count"]').waitForDisplayed();
    await signals.saveScreenshot(shot(lang, 'review-signals'));
  });
}

// The impact radius section of SessionStore.refresh, in the selected node panel.
for (const lang of languages) {
  it(`review: impact radius section (${lang})`, async () => {
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    await press('/');
    await typeText('SessionStore.refresh');
    await $('[data-testid="search-results"]').waitForDisplayed();
    await press('Enter');
    await openInspectorTab('impact');
    const section = $('app-impact-section');
    await section.$('[data-testid="impact-count"]').waitForDisplayed();
    await section.saveScreenshot(shot(lang, 'review-impact'));
  });
}

// The reading order section (File mode), in the left sidebar.
for (const lang of languages) {
  it(`review: reading order section (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    const section = $('app-reading-order-section');
    await section.$('[data-testid="reading-row"]').waitForDisplayed();
    await section.saveScreenshot(shot(lang, 'review-reading-order'));
  });
}

// Commit mode of the reading order, the auth commit replayed on the map.
for (const lang of languages) {
  it(`review: replay one commit (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    await $('[data-testid="reading-mode-commit"]').click();
    await $('[data-testid="commit-row"]').waitForDisplayed();
    const rows = await $$('[data-testid="commit-row"]');
    for (const row of rows) {
      if ((await row.getText()).includes('refactor(auth): refresh() renvoie null')) {
        await row.click();
        break;
      }
    }
    await $('[data-testid="commit-row"][data-selected="true"]').waitForExist();
    await browser.pause(1200); // end of the framing animation
    await browser.saveScreenshot(shot(lang, 'review-commits'));
  });
}

// The Layers menu (top bar), with PR focus on.
for (const lang of languages) {
  it(`review: layers section (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    await press('f');
    await $('[data-testid="toggle-focus-layer"][aria-checked="true"]').waitForExist();
    await openLayersMenu();
    await $('[data-testid="layers-panel"]').saveScreenshot(shot(lang, 'review-layers'));
  });
}

// The comparison control with the destination list open.
for (const lang of languages) {
  it(`review: comparison picker (${lang})`, async () => {
    // A short window: the left panel is captured whole, down to the end of the list.
    await openRelief({ lang, size: { width: 1280, height: 500 } });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    await $('[data-testid="map-reading-line"]').waitForExist({ reverse: true, timeout: 10_000 });
    await $('[data-testid="compare-destination"]').click();
    await $('[data-testid="range-popover"]').waitForDisplayed();
    await browser.pause(300);
    await $('[data-testid="left-panel"]').saveScreenshot(shot(lang, 'review-compare'));
  });
}

// The inspector of a changed node: header, three figures, four tabs (Diff open).
for (const lang of languages) {
  it(`review: node inspector (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size: { width: 1600, height: 760 } });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    await press('/');
    await typeText('SessionStore.refresh');
    await $('[data-testid="search-results"]').waitForDisplayed();
    await press('Enter');
    await $('[data-testid="diff-panel"] [data-testid="diff-line"]').waitForDisplayed();
    await browser.pause(700);
    await $('[data-testid="right-panel"]').saveScreenshot(shot(lang, 'review-inspector'));
  });
}

// The bar stuck at the bottom of the left panel: current entry, Skip, Seen and next.
for (const lang of languages) {
  it(`review: reading bar (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    await $('[data-testid="reading-bar"]').saveScreenshot(shot(lang, 'review-reading-bar'));
  });
}

// A review note on SessionStore.refresh: the form, then the Notes section of the left bar.
for (const lang of languages) {
  it(`review: notes (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    await press('/');
    await typeText('SessionStore.refresh');
    await $('[data-testid="search-results"]').waitForDisplayed();
    await press('Enter');
    await $('[data-testid="add-note"]').click();
    await $('[data-testid="note-kind-question"]').click();
    await $('[data-testid="note-text"]').click();
    await typeText(
      lang === 'fr' ? 'Pourquoi null au lieu de lever ?' : 'Why null instead of throwing?',
    );
    await $('[data-testid="note-form"]').saveScreenshot(shot(lang, 'review-note-form'));
    await $('[data-testid="note-save"]').click();
    const section = $('[data-testid="notes-section"]');
    await section.$('[data-testid="note-row"]').waitForDisplayed();
    await section.scrollIntoView({ block: 'end' });
    await section.saveScreenshot(shot(lang, 'review-notes'));
    clearReviewState();
  });
}
