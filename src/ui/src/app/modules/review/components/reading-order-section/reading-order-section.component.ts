import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Checkbox } from '@openng/optimus-ui/checkbox';

import type { ReadingItem, ReadingReason, RepeatedChange } from '../../../../core/models/contract';
import type { CommitRow, ReadingMode } from '../../business/reading-order.business';
import { groupProposal } from '../../helpers/repeated-changes.logic';
import { rowView, type RowView } from '../../helpers/reading-rows.logic';

/** The "reading order" section of the left panel: the lines grouped by system, the seen boxes. */
@Component({
  selector: 'app-reading-order-section',
  imports: [TranslatePipe, FormsModule, Checkbox, NgTemplateOutlet],
  templateUrl: './reading-order-section.component.html',
  styleUrl: './reading-order-section.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReadingOrderSectionComponent {
  readonly items = input.required<ReadingItem[]>();
  readonly mode = input<ReadingMode>('file');
  readonly selected = input<string | null>(null);
  readonly seenIds = input<ReadonlySet<string>>(new Set());
  readonly progress = input.required<{ seen: number; total: number }>();
  readonly persisted = input(true);
  /** Groups of files that make the same change: the entry stands for the whole group. */
  readonly repeated = input<RepeatedChange[]>([]);
  /** Entries inside a hidden node of the map: they stay in the list, with a mention. */
  readonly hiddenIds = input<ReadonlySet<string>>(new Set());
  readonly stepByStep = input(false);
  /** The current element of the step-by-step reading, null while it is off. */
  readonly current = input<string | null>(null);
  /** The folder of the system of an entry when the graph knows it (the lines are grouped by it). */
  readonly systemOf = input<(id: string) => string | null>(() => null);
  readonly commits = input<CommitRow[]>([]);
  readonly selectedCommit = input<string | null>(null);
  readonly modeChange = output<ReadingMode>();
  readonly nodeSelect = output<string>();
  readonly commitSelect = output<string>();
  readonly showAll = output<void>();
  readonly toggle = output<string>();
  /** The representative of a group whose members the user asks to mark seen. */
  readonly groupMark = output<string>();
  readonly stepChange = output<boolean>();
  readonly move = output<'next' | 'previous'>();

  protected readonly modes: ReadingMode[] = ['file', 'symbol', 'commit'];
  private readonly views = computed(() => {
    const symbols = this.mode() === 'symbol';
    const systemOf = this.systemOf();
    const cache = new Map<ReadingItem, RowView>();
    return (item: ReadingItem): RowView => {
      let view = cache.get(item);
      if (!view) {
        view = rowView(item.id, item.reasons, symbols, systemOf(item.id));
        cache.set(item, view);
      }
      return view;
    };
  });

  protected viewOf(item: ReadingItem): RowView {
    return this.views()(item);
  }

  protected pillClass(reason: ReadingReason): string {
    switch (reason.kind) {
      case 'breakingSignature':
        return 'brk';
      case 'modifiedSignature':
        return 'mod';
      case 'violation':
        return 'viol';
      case 'new':
        return 'add';
      case 'removed':
        return 'del';
      default:
        return 'mov';
    }
  }

  protected groupSize(id: string): number | null {
    return this.repeated().find((g) => g.representative === id)?.members.length ?? null;
  }

  /** Whether the group of `id` is seen at its representative only. */
  protected proposes(id: string): boolean {
    return groupProposal(this.repeated(), this.seenIds(), id) !== null;
  }

  protected reasonKey(reason: ReadingReason): string {
    return `review.reading.reasons.${reason.kind}`;
  }

  protected pillKey(reason: ReadingReason): string {
    return reason.kind === 'breakingSignature' ? 'breaking' : reason.kind;
  }

  protected lines(reason: ReadingReason): { added: number; removed: number } | null {
    return reason.kind === 'lines' ? reason : null;
  }
}
