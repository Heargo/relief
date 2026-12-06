import { computed, inject, Injectable, signal } from '@angular/core';

import { LanguageBusiness } from '../../../core/business/language.business';
import type { Annotation, LaunchBrief } from '../../../core/models/contract';
import { ReliefApiService } from '../../../core/services/relief-api.service';
import { sourceTooltip } from '../helpers/annotations.logic';

/**
 * The annotations the launch provided (`--annotations`): read from the core, never computed. They
 * hold for the session; "handled" is kept by the core.
 */
@Injectable()
export class AnnotationsBusiness {
  private readonly api = inject(ReliefApiService);
  private readonly language = inject(LanguageBusiness);

  private readonly _brief = signal<LaunchBrief | null>(null);
  private readonly _layer = signal(true);
  private readonly _notice = signal<string | null>(null);
  private noticeTimer: ReturnType<typeof setTimeout> | null = null;

  /** What the launch provided, null without annotations. */
  readonly brief = this._brief.asReadonly();
  /** The "Annotations" layer of the Layers menu. */
  readonly layer = this._layer.asReadonly();
  /** A short message for the reviewer (a target that cannot be found), shown for a moment. */
  readonly notice = this._notice.asReadonly();
  /** The launch provided some, even when the layer is off (the toggle stays offered). */
  readonly available = computed(() => (this._brief()?.annotations.length ?? 0) > 0);
  /** What is shown: the annotations while the layer is on. */
  readonly shown = computed<readonly Annotation[]>(() =>
    this._layer() ? (this._brief()?.annotations ?? []) : [],
  );

  /** The tooltip of the source chip, shared by the left bar and the inspector. */
  readonly tooltip = computed(() => {
    const brief = this._brief();
    return brief
      ? sourceTooltip(brief, this.language.current(), (k, p) => this.language.t(k, p))
      : '';
  });

  async load(): Promise<void> {
    try {
      this._brief.set((await this.api.launchBrief()) ?? null);
    } catch {
      this._brief.set(null);
    }
  }

  setLayer(on: boolean): void {
    this._layer.set(on);
  }

  /** Marks an annotation handled, or not; undone when the core could not keep it. */
  async setDone(index: number, done: boolean): Promise<void> {
    this.patch(index, done);
    try {
      await this.api.setAnnotationDone(index, done);
    } catch {
      this.patch(index, !done);
    }
  }

  say(message: string): void {
    this._notice.set(message);
    if (this.noticeTimer !== null) clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => this._notice.set(null), 3000);
  }

  private patch(index: number, done: boolean): void {
    this._brief.update((brief) =>
      brief
        ? {
            ...brief,
            annotations: brief.annotations.map((a) => (a.index === index ? { ...a, done } : a)),
          }
        : brief,
    );
  }
}
