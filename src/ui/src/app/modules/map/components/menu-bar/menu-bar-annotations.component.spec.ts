import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { describe, expect, it } from 'vitest';

import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { MenuBarComponent } from './menu-bar.component';

// R24: the Help menu opens the help "Lancer relief depuis un agent…" (entry `annotations-help`,
// output `annotationsHelp`), after Documentation.

describe('MenuBarComponent annotations help', () => {
  it('lists "Lancer relief depuis un agent…" in the Help menu and emits annotationsHelp', async () => {
    TestBed.configureTestingModule({ imports: [MenuBarComponent], providers: TEST_PROVIDERS });
    await TestBed.inject(TranslateService).use('fr').toPromise();
    const fixture = TestBed.createComponent(MenuBarComponent);
    fixture.componentRef.setInput('theme', 'system');
    fixture.componentRef.setInput('language', 'fr');
    fixture.componentRef.setInput('languages', [{ code: 'fr', label: 'Français' }]);
    let opened = 0;
    fixture.componentInstance.annotationsHelp.subscribe(() => opened++);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector<HTMLElement>('[data-testid="menu-trigger-help"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const labels = [...host.querySelectorAll('[data-testid="menu-panel"] [role="menuitem"]')].map(
      (el) => el.textContent?.trim(),
    );
    expect(labels.at(-1)).toBe('Lancer relief depuis un agent…');
    host.querySelector<HTMLElement>('[data-testid="menu-item-annotations-help"]')!.click();
    expect(opened).toBe(1);
  });
});
