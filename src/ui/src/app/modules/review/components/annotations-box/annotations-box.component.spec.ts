import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { describe, expect, it, vi } from 'vitest';

import type { Annotation } from '../../../../core/models/contract';
import { TEST_PROVIDERS } from '../../../../../testing/test-providers';
import { AnnotationsBoxComponent } from './annotations-box.component';

// R24, inspector. Contract: the block is `annotations-box` (header with the source chip
// `annotations-source` and "non vérifiées par relief"); one `annotation-item` per annotation
// (`data-index`, `data-done`) with `annotation-glyph`, `annotation-text`, `annotation-meta` and the
// button `annotation-done`; the input `nodeId` is the selected node, `annotations` the ones to show
// (already those of the node and of its content).

const SESSION = 'pkg:@acme/api/auth::file:apps/api/auth/session.ts';
const REFRESH = `${SESSION}::sym:SessionStore.refresh`;

const OWN: Annotation = {
  done: false,
  index: 1,
  kind: 'question',
  source: 'claude-code',
  target: { type: 'node', id: SESSION, at: 'apps/api/auth/session.ts' },
  text: 'Pourquoi ce fichier ?',
};
const BELOW: Annotation = {
  done: true,
  index: 2,
  kind: 'warning',
  source: 'claude-code',
  target: { type: 'node', id: REFRESH, at: 'apps/api/auth/session.ts#SessionStore.refresh' },
  lines: [4, 6],
  text: 'refresh renvoie null',
};

async function render(nodeId: string, annotations: Annotation[]) {
  TestBed.configureTestingModule({ imports: [AnnotationsBoxComponent], providers: TEST_PROVIDERS });
  await TestBed.inject(TranslateService).use('fr').toPromise();
  const fixture = TestBed.createComponent(AnnotationsBoxComponent);
  fixture.componentRef.setInput('nodeId', nodeId);
  fixture.componentRef.setInput('annotations', annotations);
  const toggled = vi.fn();
  fixture.componentInstance.doneChange.subscribe(toggled);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const item = (index: number) =>
    el.querySelector<HTMLElement>(`[data-testid="annotation-item"][data-index="${index}"]`)!;
  const part = (index: number, id: string) =>
    item(index).querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
  return { el, item, part, toggled };
}

describe('AnnotationsBoxComponent', () => {
  it('titles the block with the source and says relief did not check them', async () => {
    const { el } = await render(SESSION, [OWN]);
    const box = el.querySelector('[data-testid="annotations-box"]')!;
    expect(box.textContent).toContain('Annotations');
    expect(box.querySelector('[data-testid="annotations-source"]')?.textContent?.trim()).toBe(
      'claude-code',
    );
    expect(box.textContent).toContain('non vérifiées par relief');
  });

  it('shows nothing without annotation', async () => {
    const { el } = await render(SESSION, []);
    expect(el.querySelector('[data-testid="annotations-box"]')).toBeNull();
  });

  it('shows the glyph, the text and the type of an annotation of the node itself', async () => {
    const { part } = await render(SESSION, [OWN, BELOW]);
    expect(part(1, 'annotation-glyph').textContent?.trim()).toBe('?');
    expect(part(1, 'annotation-text').textContent?.trim()).toBe('Pourquoi ce fichier ?');
    expect(part(1, 'annotation-meta').textContent?.trim()).toBe('question');
  });

  it('says where an annotation of the content points, with its lines', async () => {
    const { part } = await render(SESSION, [OWN, BELOW]);
    expect(part(2, 'annotation-glyph').textContent?.trim()).toBe('!');
    expect(part(2, 'annotation-meta').textContent?.trim()).toBe(
      'attention · SessionStore.refresh · l. 4–6',
    );
  });

  it('shows the lines of an annotation of the node itself', async () => {
    const { part } = await render(REFRESH, [BELOW]);
    expect(part(2, 'annotation-meta').textContent?.trim()).toBe('attention · l. 4–6');
  });

  it('has a "Traitée" button per annotation, "✓ Traitée" once handled, that emits the change', async () => {
    const { part, item, toggled } = await render(SESSION, [OWN, BELOW]);
    expect(part(1, 'annotation-done').textContent?.trim()).toBe('Traitée');
    expect(part(2, 'annotation-done').textContent?.trim()).toBe('✓ Traitée');
    expect(item(2).dataset['done']).toBe('true');
    part(1, 'annotation-done').click();
    part(2, 'annotation-done').click();
    expect(toggled.mock.calls).toEqual([[{ index: 1, done: true }], [{ index: 2, done: false }]]);
  });
});
