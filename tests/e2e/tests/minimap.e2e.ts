import { $, $$, browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { clearReviewState } from '../helpers/review-state';
import { settledNode, waitForNode } from '../helpers/map-scene';
import { rectOf, tid } from '../helpers/ui';

// Contract with the UI (U26), on acme-shop (main...feat/promo-codes):
//  - `minimap` is the corner container, with a single `<canvas data-testid="minimap-canvas">`
//    and an overlay `minimap-frame` that is the view frame; its attributes `data-x`, `data-y`,
//    `data-w`, `data-h` give the frame in minimap pixels (relative to the canvas), and they change
//    as the camera moves;
//  - a click on the canvas centres the camera on that point (a drag keeps moving it);
//  - the `minimap-toggle` button hides the minimap (`minimap` is gone) or shows it again; the
//    choice is kept in `localStorage`, so it survives a reload.
const WEB = 'pkg:@acme/web';

interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

async function frame(): Promise<Frame> {
  const el = tid('minimap-frame');
  const [x, y, w, h] = await Promise.all(
    ['data-x', 'data-y', 'data-w', 'data-h'].map(async (a) => Number(await el.getAttribute(a))),
  );
  return { x, y, w, h };
}

const centre = (f: Frame) => ({ x: f.x + f.w / 2, y: f.y + f.h / 2 });

/** Waits until the frame stops moving (the camera animation is over). */
async function settledFrame(): Promise<Frame> {
  let previous = '';
  let current: Frame = { x: 0, y: 0, w: 0, h: 0 };
  await browser.waitUntil(
    async () => {
      current = await frame();
      const key = JSON.stringify(current);
      const same = current.w > 0 && key === previous;
      previous = key;
      return same;
    },
    { timeout: 8000, interval: 300, timeoutMsg: 'the minimap frame never stopped moving' },
  );
  return current;
}

async function zoomIn(): Promise<void> {
  await browser.execute(() => {
    const canvas = document.querySelector('[data-testid="map-canvas"]') as HTMLElement;
    const b = canvas.getBoundingClientRect();
    for (let k = 0; k < 10; k++)
      canvas.dispatchEvent(
        new WheelEvent('wheel', {
          bubbles: true,
          cancelable: true,
          deltaY: -60,
          clientX: b.x + b.width / 2,
          clientY: b.y + b.height / 2,
        }),
      );
  });
}

/** Client coordinates of a point of the minimap canvas given in canvas pixels. */
async function onMinimap(x: number, y: number): Promise<{ x: number; y: number }> {
  const r = await rectOf('minimap-canvas');
  return { x: Math.round(r.x + x), y: Math.round(r.y + y) };
}

describe('minimap', () => {
  beforeEach(async () => {
    clearReviewState();
    await openRelief();
    await waitForNode(WEB);
    await settledNode(WEB);
  });

  it('is drawn in a corner with a frame inside it', async () => {
    await expect(tid('minimap')).toBeDisplayed();
    await expect(tid('minimap-canvas')).toBeDisplayed();
    expect(await $$('[data-testid="minimap-canvas"]')).toHaveLength(1);
    const canvas = await rectOf('minimap-canvas');
    const f = await settledFrame();
    expect(f.w).toBeGreaterThan(0);
    expect(f.h).toBeGreaterThan(0);
    expect(f.x + f.w).toBeGreaterThan(0);
    expect(f.x).toBeLessThan(canvas.width);
  });

  it('a click in the minimap moves the camera there', async () => {
    await zoomIn();
    const before = await settledFrame();
    const node = await settledNode(WEB);
    const canvas = await rectOf('minimap-canvas');
    // A point on the other side of the frame, inside the minimap.
    const target = {
      x: centre(before).x < canvas.width / 2 ? canvas.width * 0.75 : canvas.width * 0.25,
      y: centre(before).y < canvas.height / 2 ? canvas.height * 0.75 : canvas.height * 0.25,
    };
    const p = await onMinimap(target.x, target.y);
    await browser.action('pointer').move({ x: p.x, y: p.y }).down().up().perform();

    await browser.waitUntil(
      async () => {
        const c = centre(await frame());
        return Math.abs(c.x - target.x) < 3 && Math.abs(c.y - target.y) < 3;
      },
      { timeout: 8000, interval: 300, timeoutMsg: 'the frame never centred on the click' },
    );
    const after = await settledFrame();
    expect(after.w).toBeCloseTo(before.w, 0);
    expect(after.h).toBeCloseTo(before.h, 0);
    // The map moved with it: the same node is not where it was.
    const nodeNow = await settledNode(WEB);
    expect(Math.abs(nodeNow.left - node.left) + Math.abs(nodeNow.top - node.top)).toBeGreaterThan(
      20,
    );
  });

  it('dragging in the minimap keeps moving the camera', async () => {
    await zoomIn();
    await settledFrame();
    const canvas = await rectOf('minimap-canvas');
    const from = await onMinimap(canvas.width * 0.3, canvas.height * 0.4);
    const to = await onMinimap(canvas.width * 0.7, canvas.height * 0.6);
    await browser
      .action('pointer')
      .move({ x: from.x, y: from.y })
      .down()
      .move({ x: Math.round((from.x + to.x) / 2), y: Math.round((from.y + to.y) / 2) })
      .move({ x: to.x, y: to.y })
      .up()
      .perform();
    await browser.waitUntil(
      async () => {
        const c = centre(await frame());
        return Math.abs(c.x - canvas.width * 0.7) < 3 && Math.abs(c.y - canvas.height * 0.6) < 3;
      },
      { timeout: 8000, interval: 300, timeoutMsg: 'the frame never followed the drag' },
    );
  });

  it('the frame follows a pan of the map', async () => {
    await zoomIn();
    const before = await settledFrame();
    const map = await rectOf('map-canvas');
    const x = Math.round(map.x + map.width / 2);
    const y = Math.round(map.y + map.height / 2);
    // Dragging the map to the left and up shows what is on its right and below.
    await browser
      .action('pointer')
      .move({ x, y })
      .down()
      .move({ x: x - 60, y: y - 30 })
      .move({ x: x - 120, y: y - 60 })
      .up()
      .perform();
    await browser.waitUntil(async () => (await frame()).x > before.x + 1, {
      timeout: 8000,
      interval: 300,
      timeoutMsg: 'the frame did not follow the pan',
    });
    const after = await settledFrame();
    expect(after.y).toBeGreaterThan(before.y);
    expect(after.w).toBeCloseTo(before.w, 0);
  });

  it('hides, shows again, and remembers the choice after a reload', async () => {
    await expect(tid('minimap')).toBeDisplayed();
    await tid('minimap-toggle').click();
    await expect(tid('minimap')).not.toBeExisting();

    await browser.refresh();
    await $('[data-testid="repo-name"]').waitForDisplayed();
    await expect(tid('minimap')).not.toBeExisting();

    await tid('minimap-toggle').click();
    await expect(tid('minimap')).toBeDisplayed();
    await browser.refresh();
    await $('[data-testid="repo-name"]').waitForDisplayed();
    await expect(tid('minimap')).toBeDisplayed();
  });
});
