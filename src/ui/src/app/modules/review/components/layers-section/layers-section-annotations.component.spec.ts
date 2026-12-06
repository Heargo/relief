import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { describe, expect, it } from 'vitest';

import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { LayersSectionComponent } from './layers-section.component';

// R24: the "Annotations" toggle of the Layers menu, offered only when the launch provided some
// (`hasAnnotations`), with the source in its description line. Mockup `layersHTML`.

async function render(inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({ imports: [LayersSectionComponent], providers: TEST_PROVIDERS });
  await TestBed.inject(TranslateService).use('fr').toPromise();
  const fixture = TestBed.createComponent(LayersSectionComponent);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  const events: boolean[] = [];
  fixture.componentInstance.annotationsChange.subscribe((v: boolean) => events.push(v));
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const toggle = () => el.querySelector<HTMLElement>('[data-testid="toggle-annotations-layer"]');
  return { el, toggle, events };
}

describe('LayersSectionComponent annotations toggle', () => {
  it('has no Annotations toggle when the launch gave none', async () => {
    const { toggle } = await render({ hasAnnotations: false });
    expect(toggle()).toBeNull();
  });

  it('offers "Annotations" with "fournies au lancement · <source>"', async () => {
    const { toggle } = await render({
      hasAnnotations: true,
      annotations: true,
      annotationsSource: 'claude-code',
    });
    const row = toggle()!;
    expect(row.getAttribute('aria-checked')).toBe('true');
    expect(row.querySelector('[data-layer="annotations"]')).not.toBeNull();
    expect(row.textContent).toContain('Annotations');
    expect(row.querySelector('[data-testid="layer-description"]')?.textContent?.trim()).toBe(
      'fournies au lancement · claude-code',
    );
  });

  it('comes after the impact layer', async () => {
    const { el } = await render({ hasAnnotations: true, annotationsSource: 'claude-code' });
    const layers = Array.from(el.querySelectorAll('[data-testid="layer-toggle"]')).map(
      (b) => (b as HTMLElement).dataset['layer'],
    );
    expect(layers.indexOf('annotations')).toBeGreaterThan(layers.indexOf('impact'));
  });

  it('emits the new state when toggled', async () => {
    const { toggle, events } = await render({
      hasAnnotations: true,
      annotations: true,
      annotationsSource: 'claude-code',
    });
    toggle()!.click();
    expect(events).toEqual([false]);
  });
});
