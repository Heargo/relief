import { inject, Injectable, signal } from '@angular/core';

import { ReliefApiService } from '../../../core/services/relief-api.service';

/** The shortest dependency path between the selected node and another one. */
export interface PathResult {
  from: string;
  to: string;
  /** Every step, ends included; null when the nodes are not connected. */
  steps: string[] | null;
}

/** State of the path between two nodes (`Shift` + click on a second node). */
@Injectable()
export class PathBusiness {
  private readonly api = inject(ReliefApiService);

  private readonly _result = signal<PathResult | null>(null);
  private token = 0;
  private last: { from: string; to: string; range: string | null } | null = null;

  readonly result = this._result.asReadonly();

  async load(from: string, to: string, followHttp: boolean, range: string | null): Promise<void> {
    const token = ++this.token;
    this.last = { from, to, range };
    try {
      const response = await this.api.path(from, to, followHttp, range);
      if (token === this.token) this._result.set({ from, to, steps: response.path ?? null });
    } catch {
      if (token === this.token) this._result.set(null);
    }
  }

  /** Asks again, with another "via HTTP" setting, for the path being shown. */
  async reload(followHttp: boolean): Promise<void> {
    if (!this._result() || !this.last) return;
    await this.load(this.last.from, this.last.to, followHttp, this.last.range);
  }

  clear(): void {
    this.token++;
    this.last = null;
    this._result.set(null);
  }
}
