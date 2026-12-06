import { expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { sceneNodes, waitForScene } from '../helpers/map-scene';
import { openLayersMenu, tid } from '../helpers/ui';

// Ticket R24, acme-shop opened without `--annotations`: no Annotations section, no badge on the
// map, no Annotations toggle in the Layers menu. The Help menu still explains how to launch relief
// with annotations (`menu-item-annotations-help`, opening `annotations-help`).
it('shows no annotation block without annotations, but still offers the launch help', async () => {
  await openRelief({ lang: 'fr' });
  await expect(tid('pr-card')).toBeDisplayed();
  await expect(tid('signals-section')).toBeDisplayed();
  await expect(tid('annotations-section')).not.toBeExisting();

  await waitForScene((s) => s.nodes.length > 0);
  expect((await sceneNodes()).every((n) => !n.annotations)).toBe(true);

  await openLayersMenu();
  await expect(tid('toggle-diff-layer')).toBeDisplayed();
  await expect(tid('toggle-annotations-layer')).not.toBeExisting();

  await tid('menu-trigger-help').click();
  await tid('menu-item-annotations-help').click();
  await expect(tid('annotations-help')).toBeDisplayed();
});
