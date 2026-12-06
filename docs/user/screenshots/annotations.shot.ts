// @fixture acme-shop
// @args {repo} -s feat/promo-codes -i main --annotations {root}/tests/e2e/fixtures/annotations/review-142.json --by claude-code
import { $, browser } from '@wdio/globals';
import { openRelief } from '../../../tests/e2e/helpers/open-relief';
import { clearReviewState } from '../../../tests/e2e/helpers/review-state';
import { languages, shot } from './shots';

const size = { width: 1600, height: 900 };

// relief launched with --annotations and --by claude-code: the Annotations section of the left
// bar, then the whole window with the first annotation opened.
for (const lang of languages) {
  it(`annotations: section and target (${lang})`, async () => {
    clearReviewState();
    await openRelief({ lang, size });
    const section = $('[data-testid="annotations-section"]');
    await section.$('[data-testid="annotation-row"]').waitForDisplayed();
    await section.saveScreenshot(shot(lang, 'review-annotations'));
    await section.$('[data-testid="annotation-row"][data-index="1"]').click();
    await $('[data-testid="annotations-box"]').waitForDisplayed();
    await browser.pause(1500); // end of the framing animation
    await browser.saveScreenshot(shot(lang, 'review-annotations-map'));
  });
}
