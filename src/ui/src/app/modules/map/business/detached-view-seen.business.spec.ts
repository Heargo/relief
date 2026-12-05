import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { ReliefApiService } from '../../../core/services/relief-api.service';
import { DetachedViewBusiness } from './detached-view.business';

// The checkbox of the journey toggles "seen"; "mark seen" never un-marks.
describe('DetachedViewBusiness, seen intents', () => {
  it('the list checkbox sends toggle-seen, marking sends mark-seen', async () => {
    const api = { emitUiIntent: vi.fn().mockResolvedValue(undefined) };
    TestBed.configureTestingModule({
      providers: [DetachedViewBusiness, { provide: ReliefApiService, useValue: api }],
    });
    const view = TestBed.inject(DetachedViewBusiness);

    await view.toggleSeen('n');
    await view.markSeen('n');

    expect(api.emitUiIntent).toHaveBeenNthCalledWith(1, { kind: 'toggle-seen', node: 'n' });
    expect(api.emitUiIntent).toHaveBeenNthCalledWith(2, { kind: 'mark-seen', node: 'n' });
  });
});
