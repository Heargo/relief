import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_PROVIDERS } from '../../../../testing/test-providers';
import { ReliefApiService } from '../../../core/services/relief-api.service';
import { DetachedViewBusiness } from './detached-view.business';
import {
  type PanelId,
  PanelWindowsBusiness,
  type UiIntent,
  type UiState,
} from './panel-windows.business';

// N11, business seam: the synchronisation of the detached panels by the UI (option A of the
// v6 mock-up). The main window keeps the UI state and emits it as `ui-state`; a detached window is
// a view that sends `ui-intent`s back; only ReliefApiService (events and window commands) is mocked,
// by an in-memory bus shared by both sides.

const SCREEN = { x: 0, y: 0, width: 1920, height: 1080 };

const STATE: UiState = {
  selection: 'pkg:@acme/api::file:src/a.ts',
  range: 'main...feat/x',
  layers: ['diff', 'impact'],
  cursor: 'pkg:@acme/api::file:src/b.ts',
};

function fakeApi() {
  const states: ((s: UiState) => void)[] = [];
  const intents: ((i: UiIntent) => void)[] = [];
  const closed: ((p: PanelId) => void)[] = [];
  const listen = <T>(list: T[], handler: T) => {
    list.push(handler);
    return Promise.resolve(() => list.splice(list.indexOf(handler), 1));
  };
  return {
    emitUiState: vi.fn((s: UiState) => {
      states.slice().forEach((h) => h(s));
      return Promise.resolve();
    }),
    onUiState: vi.fn((h: (s: UiState) => void) => listen(states, h)),
    emitUiIntent: vi.fn((i: UiIntent) => {
      intents.slice().forEach((h) => h(i));
      return Promise.resolve();
    }),
    onUiIntent: vi.fn((h: (i: UiIntent) => void) => listen(intents, h)),
    onPanelWindowClosed: vi.fn((h: (p: PanelId) => void) => listen(closed, h)),
    openPanelWindow: vi.fn().mockResolvedValue(undefined),
    closePanelWindow: vi.fn().mockResolvedValue(undefined),
    focusPanelWindow: vi.fn().mockResolvedValue(undefined),
    screens: vi.fn().mockResolvedValue([SCREEN]),
    /** The user closes the detached window with its own close button. */
    userClosesWindow: (panel: PanelId) => closed.slice().forEach((h) => h(panel)),
  };
}

type Api = ReturnType<typeof fakeApi>;

function setup(api: Api = fakeApi()) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      ...TEST_PROVIDERS,
      PanelWindowsBusiness,
      DetachedViewBusiness,
      { provide: ReliefApiService, useValue: api },
    ],
  });
  return {
    api,
    main: TestBed.inject(PanelWindowsBusiness),
    view: TestBed.inject(DetachedViewBusiness),
  };
}

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('PanelWindowsBusiness, main window', () => {
  beforeEach(() => localStorage.clear());

  it('detaching the inspector opens its window, titled with the repository, and lists it as detached', async () => {
    const { api, main } = setup();
    await main.start('shop', () => undefined);
    expect(main.detached()).toEqual([]);

    await main.detach('inspector');

    expect(api.openPanelWindow).toHaveBeenCalledWith(
      'inspector',
      'relief · Inspector · shop',
      null,
    );
    expect(main.detached()).toEqual(['inspector']);
  });

  it('both panels can be detached at once', async () => {
    const { main } = setup();
    await main.start('shop', () => undefined);
    await main.detach('journey');
    await main.detach('inspector');
    expect([...main.detached()].sort()).toEqual(['inspector', 'journey']);
  });

  it('attaching closes the window and the panel is no longer detached', async () => {
    const { api, main } = setup();
    await main.start('shop', () => undefined);
    await main.detach('inspector');

    await main.attach('inspector');

    expect(api.closePanelWindow).toHaveBeenCalledWith('inspector');
    expect(main.detached()).toEqual([]);
  });

  it('closing the detached window attaches the panel again', async () => {
    const { api, main } = setup();
    await main.start('shop', () => undefined);
    await main.detach('inspector');
    await main.detach('journey');

    api.userClosesWindow('inspector');

    expect(main.detached()).toEqual(['journey']);
  });

  it('a click on the rail brings the detached window to the front', async () => {
    const { api, main } = setup();
    await main.start('shop', () => undefined);
    await main.detach('journey');

    await main.focus('journey');

    expect(api.focusPanelWindow).toHaveBeenCalledWith('journey');
  });

  it('emits the UI state on every change while a panel is detached', async () => {
    const { api, main } = setup();
    await main.start('shop', () => undefined);
    await main.detach('inspector');

    main.publish(STATE);
    main.publish({ ...STATE, selection: null });

    expect(api.emitUiState).toHaveBeenNthCalledWith(1, STATE);
    expect(api.emitUiState).toHaveBeenNthCalledWith(2, { ...STATE, selection: null });
  });

  it('emits nothing while no panel is detached', async () => {
    const { api, main } = setup();
    await main.start('shop', () => undefined);

    main.publish(STATE);

    expect(api.emitUiState).not.toHaveBeenCalled();
  });

  it('applies the intents of a detached window: select, mark seen, next', async () => {
    const { api, main } = setup();
    const applied: UiIntent[] = [];
    await main.start('shop', (intent) => applied.push(intent));

    await api.emitUiIntent({ kind: 'select', node: 'pkg:@acme/api::file:src/a.ts' });
    await api.emitUiIntent({ kind: 'mark-seen', node: 'pkg:@acme/api::file:src/a.ts' });
    await api.emitUiIntent({ kind: 'next' });

    expect(applied).toEqual([
      { kind: 'select', node: 'pkg:@acme/api::file:src/a.ts' },
      { kind: 'mark-seen', node: 'pkg:@acme/api::file:src/a.ts' },
      { kind: 'next' },
    ]);
  });

  it('answers a view that has just opened with the current state', async () => {
    const { api, main } = setup();
    await main.start('shop', () => undefined);
    await main.detach('inspector');
    main.publish(STATE);
    api.emitUiState.mockClear();

    await api.emitUiIntent({ kind: 'ready' });

    expect(api.emitUiState).toHaveBeenCalledWith(STATE);
  });
});

describe('PanelWindowsBusiness, memory per repository', () => {
  beforeEach(() => localStorage.clear());

  it('reopens the panels detached last time, with their geometry, for the same repository', async () => {
    const first = setup();
    await first.main.start('shop', () => undefined);
    await first.main.detach('inspector');
    first.main.rememberGeometry('inspector', { x: 2000, y: 40, width: 700, height: 800 });

    const second = setup();
    second.api.screens.mockResolvedValue([SCREEN, { x: 1920, y: 0, width: 2560, height: 1440 }]);
    await second.main.start('shop', () => undefined);

    expect(second.api.openPanelWindow).toHaveBeenCalledTimes(1);
    expect(second.api.openPanelWindow).toHaveBeenCalledWith(
      'inspector',
      'relief · Inspector · shop',
      { x: 2000, y: 40, width: 700, height: 800 },
    );
    expect(second.main.detached()).toEqual(['inspector']);
  });

  it('does not reopen them for another repository', async () => {
    const first = setup();
    await first.main.start('shop', () => undefined);
    await first.main.detach('inspector');

    const second = setup();
    await second.main.start('blog', () => undefined);

    expect(second.api.openPanelWindow).not.toHaveBeenCalled();
    expect(second.main.detached()).toEqual([]);
  });

  it('does not reopen a panel that was attached again', async () => {
    const first = setup();
    await first.main.start('shop', () => undefined);
    await first.main.detach('journey');
    first.api.userClosesWindow('journey');

    const second = setup();
    await second.main.start('shop', () => undefined);

    expect(second.api.openPanelWindow).not.toHaveBeenCalled();
  });

  it('opens on the main screen, at the remembered size, when the screen has disappeared', async () => {
    const first = setup();
    await first.main.start('shop', () => undefined);
    await first.main.detach('inspector');
    first.main.rememberGeometry('inspector', { x: 2000, y: 40, width: 700, height: 800 });

    const second = setup(); // one screen only
    await second.main.start('shop', () => undefined);

    expect(second.api.openPanelWindow).toHaveBeenCalledWith(
      'inspector',
      'relief · Inspector · shop',
      { width: 700, height: 800 },
    );
  });
});

describe('DetachedViewBusiness, detached window', () => {
  beforeEach(() => localStorage.clear());

  it('shows nothing until the main window sends its state, and asks for it when it opens', async () => {
    const { api, view } = setup();
    await view.start();
    expect(view.state()).toBeNull();
    expect(api.emitUiIntent).toHaveBeenCalledWith({ kind: 'ready' });
  });

  it('applies every ui-state it receives', async () => {
    const { api, view } = setup();
    await view.start();

    await api.emitUiState(STATE);
    expect(view.state()).toEqual(STATE);

    await api.emitUiState({ ...STATE, selection: null, layers: [] });
    expect(view.state()).toEqual({ ...STATE, selection: null, layers: [] });
  });

  it('only sends intents: selecting does not change its own state', async () => {
    const { api, view } = setup();
    await view.start();
    await api.emitUiState(STATE);

    await view.select('pkg:@acme/api::file:src/c.ts');

    expect(api.emitUiIntent).toHaveBeenCalledWith({
      kind: 'select',
      node: 'pkg:@acme/api::file:src/c.ts',
    });
    expect(view.state()?.selection).toBe('pkg:@acme/api::file:src/a.ts');
  });

  it('sends the mark-seen and next intents', async () => {
    const { api, view } = setup();
    await view.start();

    await view.markSeen('pkg:@acme/api::file:src/a.ts');
    await view.next();

    expect(api.emitUiIntent).toHaveBeenCalledWith({
      kind: 'mark-seen',
      node: 'pkg:@acme/api::file:src/a.ts',
    });
    expect(api.emitUiIntent).toHaveBeenCalledWith({ kind: 'next' });
  });
});

describe('round trip between the main window and a detached view', () => {
  beforeEach(() => localStorage.clear());

  it('a selection made in the detached view comes back to it through the main window', async () => {
    const { main, view } = setup();
    let current: UiState = { ...STATE, selection: null };
    await main.start('shop', (intent) => {
      if (intent.kind === 'select') {
        current = { ...current, selection: intent.node };
        main.publish(current);
      }
    });
    await main.detach('inspector');
    main.publish(current);
    await view.start();
    await settle();

    await view.select('pkg:@acme/api::file:src/c.ts');
    await settle();

    expect(view.state()?.selection).toBe('pkg:@acme/api::file:src/c.ts');
  });

  it('a view opened late receives the state the main window already holds', async () => {
    const { main, view } = setup();
    await main.start('shop', () => undefined);
    await main.detach('inspector');
    main.publish(STATE);

    await view.start();
    await settle();

    expect(view.state()).toEqual(STATE);
  });
});
