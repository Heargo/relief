import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { TEST_PROVIDERS } from '../../../../testing/test-providers';
import { InspectorBusiness } from './inspector.business';

const FILE_A = 'pkg:@acme/api/billing::file:apps/api/billing/invoice.ts';
const FILE_B = 'pkg:@acme/api/billing::file:apps/api/billing/money.ts';

function create(): InspectorBusiness {
  TestBed.configureTestingModule({ providers: [...TEST_PROVIDERS, InspectorBusiness] });
  return TestBed.inject(InspectorBusiness);
}

describe('InspectorBusiness, the tab of the inspector', () => {
  beforeEach(() => localStorage.clear());

  it('starts on Diff in review and on Details in explore', () => {
    const inspector = create();
    inspector.setReviewMode(true);
    expect(inspector.tab()).toBe('diff');
    inspector.setReviewMode(false);
    expect(inspector.tab()).toBe('details');
  });

  it('keeps the chosen tab when the selection moves to another node', () => {
    const inspector = create();
    inspector.setReviewMode(true);
    inspector.selectNode(FILE_A);
    inspector.setTab('impact');
    inspector.selectNode(FILE_B);
    expect(inspector.tab()).toBe('impact');
    inspector.selectNode(null);
    inspector.selectNode(FILE_A);
    expect(inspector.tab()).toBe('impact');
  });

  it('remembers one tab per mode', () => {
    const inspector = create();
    inspector.setReviewMode(true);
    inspector.setTab('impact');
    inspector.setReviewMode(false);
    expect(inspector.tab()).toBe('details');
    inspector.setTab('dependencies');
    inspector.setReviewMode(true);
    expect(inspector.tab()).toBe('impact');
    inspector.setReviewMode(false);
    expect(inspector.tab()).toBe('dependencies');
  });
});

describe('InspectorBusiness, the filter of the overview tiles', () => {
  it('starts without a filter', () => {
    expect(create().tileFilter()).toBeNull();
  });

  it('a click on a tile filters on its group, a second click removes the filter', () => {
    const inspector = create();
    inspector.toggleTile('signatures');
    expect(inspector.tileFilter()).toBe('signatures');
    inspector.toggleTile('signatures');
    expect(inspector.tileFilter()).toBeNull();
  });

  it('a click on another tile moves the filter to that group', () => {
    const inspector = create();
    inspector.toggleTile('signatures');
    inspector.toggleTile('couplings');
    expect(inspector.tileFilter()).toBe('couplings');
    inspector.toggleTile('violations');
    expect(inspector.tileFilter()).toBe('violations');
    inspector.toggleTile('out-of-diff');
    expect(inspector.tileFilter()).toBe('out-of-diff');
  });
});
