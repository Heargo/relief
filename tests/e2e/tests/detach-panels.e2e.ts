import { $, browser, expect } from '@wdio/globals';
import { openRelief } from '../helpers/open-relief';
import { openInspectorTab, press, tid, typeText } from '../helpers/ui';

// N11. tauri-driver drives a second WebviewWindow with getWindowHandles / switchToWindow (docs.e2e.ts
// already does it on the `docs` window). Contract with the UI (data-testid):
//  - `detach-inspector`: the ⧉ button of the inspector header (right panel);
//  - `panel-rail-inspector`: the 28 px rail that replaces the detached panel, `right-panel` is absent;
//  - in the detached window: `selected-node` (with `data-node-id`), `panel-sync-badge` and
//    `attach-inspector` ("Rattacher").

async function detachInspector(): Promise<{ main: string; panel: string }> {
  const main = await browser.getWindowHandle();
  const before = await browser.getWindowHandles();
  await tid('detach-inspector').click();
  await browser.waitUntil(async () => (await browser.getWindowHandles()).length > before.length, {
    timeoutMsg: 'the detach button did not open a second window',
  });
  const panel = (await browser.getWindowHandles()).find((handle) => !before.includes(handle));
  if (!panel) throw new Error('no detached window');
  return { main, panel };
}

/**
 * Closes the current (detached) window the way the app does for its own close: through the
 * `close_panel_window` command of its capability, which destroys the native window and so sends
 * the native close event. WebDriver's `closeWindow` removes the webview without any Tauri event.
 */
async function closeDetachedWindow(): Promise<void> {
  await browser.execute(() => {
    const internals = (
      window as unknown as {
        __TAURI_INTERNALS__: { invoke: (c: string, a: object) => Promise<void> };
      }
    ).__TAURI_INTERNALS__;
    void internals.invoke('close_panel_window', { panel: 'inspector' });
  });
  await browser.waitUntil(async () => (await browser.getWindowHandles()).length === 1, {
    timeoutMsg: 'the detached window did not close',
  });
}

describe('detached inspector', () => {
  let handles: { main: string; panel: string } | undefined;

  afterEach(async () => {
    if (!handles) return;
    const open = await browser.getWindowHandles();
    if (open.includes(handles.panel)) {
      await browser.switchToWindow(handles.panel);
      await closeDetachedWindow();
    }
    await browser.switchToWindow(handles.main);
    handles = undefined;
  });

  it('detaching the right panel leaves a rail on the main window and opens the inspector window', async () => {
    await openRelief();

    handles = await detachInspector();

    await browser.switchToWindow(handles.main);
    await expect(tid('panel-rail-inspector')).toBeDisplayed();
    await expect(tid('right-panel')).not.toBeDisplayed();
    await browser.switchToWindow(handles.panel);
    await expect(tid('panel-sync-badge')).toBeDisplayed();
    await expect(tid('attach-inspector')).toBeDisplayed();
    await expect(browser).toHaveTitle(expect.stringMatching(/^relief · Inspector · .+/));
  });

  it('selecting a node on the map shows its inspector in the detached window; closing it attaches the panel again', async () => {
    await openRelief();
    handles = await detachInspector();
    await browser.switchToWindow(handles.main);
    await expect(tid('panel-rail-inspector')).toBeDisplayed();

    await press('/');
    await typeText('computeTotal');
    await expect(tid('search-results')).toBeDisplayed();
    await press('Enter');

    await browser.switchToWindow(handles.panel);
    await expect(tid('selected-node')).toHaveAttribute(
      'data-node-id',
      expect.stringMatching(/sym:computeTotal$/),
    );
    await openInspectorTab('details');
    await expect(tid('node-code')).toHaveText(
      expect.stringContaining('export function computeTotal'),
    );

    await closeDetachedWindow();
    await browser.switchToWindow(handles.main);
    await expect(tid('right-panel')).toBeDisplayed();
    await expect(tid('panel-rail-inspector')).not.toBeDisplayed();
    await expect($('[data-testid="selected-node"]')).toHaveAttribute(
      'data-node-id',
      expect.stringMatching(/sym:computeTotal$/),
    );
  });

  it('the Attach button of the detached window puts the panel back', async () => {
    await openRelief();
    handles = await detachInspector();

    await browser.switchToWindow(handles.panel);
    await tid('attach-inspector').click();

    await browser.switchToWindow(handles.main);
    await expect(tid('right-panel')).toBeDisplayed();
    await expect(tid('panel-rail-inspector')).not.toBeDisplayed();
  });
});
