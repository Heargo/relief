import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { describe, expect, it } from 'vitest';

import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { AnnotationsHelpComponent } from './annotations-help.component';

// R24, help "Lancer relief depuis un agent…" (mockup `annHelpHTML`): three CLI examples
// (`annotations-help-example`) then the table of the file format (`annotations-help-field`).

async function render() {
  TestBed.configureTestingModule({
    imports: [AnnotationsHelpComponent],
    providers: TEST_PROVIDERS,
  });
  await TestBed.inject(TranslateService).use('fr').toPromise();
  const fixture = TestBed.createComponent(AnnotationsHelpComponent);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const all = (id: string) => Array.from(el.querySelectorAll(`[data-testid="${id}"]`));
  return { el, all };
}

describe('AnnotationsHelpComponent', () => {
  it('is titled "Annotations fournies au lancement"', async () => {
    const { el } = await render();
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Annotations fournies au lancement');
  });

  it('gives the three launch examples: a file, the standard input, several repositories', async () => {
    const { all } = await render();
    const examples = all('annotations-help-example').map((e) => e.textContent ?? '');
    expect(examples).toHaveLength(3);
    expect(examples[0]).toContain(
      'relief ~/dev/shop -s feat/promo-codes -i main \\\n  --annotations review-142.json --by claude-code',
    );
    expect(examples[1]).toContain("--annotations - <<'EOF'");
    expect(examples[1]).toContain('"at": "apps/api/auth/session.ts#SessionStore.refresh"');
    expect(examples[2]).toContain('--repo acme-web=feat/promo-codes:main');
    expect(examples[2]).toContain('"at": "acme-api:apps/api/billing/discount.ts#applyDiscount"');
  });

  it('describes the six fields of the file', async () => {
    const { all } = await render();
    const names = all('annotations-help-field').map((row) =>
      row.querySelector('td')?.textContent?.trim(),
    );
    expect(names).toEqual(['source', 'summary', 'at', 'lines', 'kind', 'text']);
  });
});
