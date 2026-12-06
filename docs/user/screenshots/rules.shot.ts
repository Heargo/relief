import { $, browser } from '@wdio/globals';
import { openRelief } from '../../../tests/e2e/helpers/open-relief';
import { clearReviewState } from '../../../tests/e2e/helpers/review-state';
import { languages, shot } from './shots';

const size = { width: 1600, height: 900 };

// The Architecture rules section (left sidebar) on main...feat/promo-codes, once per language.
for (const lang of languages) {
  it(`rules: architecture rules section (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    const section = $('[data-testid="rules-section"]');
    await section.$('[data-testid="rule-row"]').waitForDisplayed();
    await section.saveScreenshot(shot(lang, 'rules-section'));
  });
}

// The arrow that breaks web-sans-db, selected from the rule: the map and the rule in the inspector.
for (const lang of languages) {
  it(`rules: a violation on the map (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    await $('[data-testid="pr-stats"]').waitForDisplayed();
    const row = $('[data-testid="rules-section"] [data-testid="rule-row"]');
    await row.waitForExist();
    await row.scrollIntoView({ block: 'center' });
    await row.click();
    await $('[data-testid="rule-box"]').waitForDisplayed();
    await browser.pause(1500); // end of the framing animation
    await browser.saveScreenshot(shot(lang, 'rules-violation'));
  });
}
