import { TestBed } from '@angular/core/testing';

import { ReliefApiService } from '../../../core/services/relief-api.service';
import { PathBusiness } from './path.business';

describe('PathBusiness', () => {
  const path = vi.fn();
  let business: PathBusiness;

  beforeEach(() => {
    path.mockReset();
    TestBed.configureTestingModule({
      providers: [PathBusiness, { provide: ReliefApiService, useValue: { path } }],
    });
    business = TestBed.inject(PathBusiness);
  });

  it('keeps the answer of the last request only', async () => {
    let release: (value: { path: string[] | null }) => void = () => undefined;
    path.mockImplementationOnce(
      () => new Promise((resolve) => (release = resolve as typeof release)),
    );
    path.mockResolvedValueOnce({ path: ['a', 'c'] });

    const stale = business.load('a', 'b', true, null);
    await business.load('a', 'c', true, null);
    release({ path: ['a', 'b'] });
    await stale;

    expect(business.result()).toEqual({ from: 'a', to: 'c', steps: ['a', 'c'] });
  });

  it('asks again with the new "via HTTP" setting for the path shown', async () => {
    path.mockResolvedValueOnce({ path: ['a', 'b'] });
    await business.load('a', 'b', true, 'x...y');
    path.mockResolvedValueOnce({ path: null });

    await business.reload(false);

    expect(path).toHaveBeenLastCalledWith('a', 'b', false, 'x...y');
    expect(business.result()).toEqual({ from: 'a', to: 'b', steps: null });
  });

  it('does not ask when no path is shown', async () => {
    await business.reload(false);
    expect(path).not.toHaveBeenCalled();
  });
});
