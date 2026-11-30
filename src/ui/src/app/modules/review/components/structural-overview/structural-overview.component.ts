import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { LanguageBusiness } from '../../../../core/business/language.business';
import type { ReviewSummary } from '../../../../core/models/contract';
import type { OverviewTile } from '../../../map/business/inspector.business';
import { splitViolations } from '../../../rules/helpers/rules.logic';
import { repeatedSummary } from '../../helpers/repeated-changes.logic';
import { displayPath, nodeLabel } from '../../helpers/review-summary.logic';

type FileKind = 'added' | 'removed' | 'moved' | 'format-only';

interface FileRow {
  kind: FileKind;
  path: string;
  from: string | null;
  nodeId: string;
}

/** The right panel without selection: structural changes of the range, each row selects its node. */
@Component({
  selector: 'app-structural-overview',
  imports: [TranslatePipe],
  templateUrl: './structural-overview.component.html',
  styleUrl: './structural-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StructuralOverviewComponent {
  private readonly language = inject(LanguageBusiness);

  readonly summary = input.required<ReviewSummary>();
  readonly copied = input(false);
  /** The tile the list is filtered on; none shows every group. */
  readonly filter = input<OverviewTile | null>(null);
  readonly tileToggle = output<OverviewTile>();
  readonly nodeSelect = output<string>();
  readonly copyReview = output<void>();

  protected readonly label = nodeLabel;

  protected readonly tiles = computed(() => {
    const summary = this.summary();
    return [
      {
        group: 'signatures' as const,
        key: 'review.overview.tiles.signatures',
        count: summary.signatures.filter((s) => s.breaking).length,
      },
      {
        group: 'violations' as const,
        key: 'review.overview.tiles.violations',
        count: splitViolations(summary.violations).introduced.length,
      },
      {
        group: 'couplings' as const,
        key: 'review.overview.tiles.couplings',
        count: summary.couplingsAdded.length,
      },
      {
        group: 'out-of-diff' as const,
        key: 'review.overview.tiles.outOfDiff',
        count: summary.outOfDiff.length,
      },
    ];
  });

  /** The signatures listed: only the breaking ones while their tile filters, as many as it counts. */
  protected readonly signatureRows = computed(() =>
    this.filter() === 'signatures'
      ? this.summary().signatures.filter((s) => s.breaking)
      : this.summary().signatures,
  );

  /** The group is listed: no tile filters, or this one does. */
  protected shows(group: OverviewTile): boolean {
    const filter = this.filter();
    return filter === null || filter === group;
  }
  protected readonly violations = computed(() => splitViolations(this.summary().violations));

  protected readonly fileRows = computed<FileRow[]>(() => {
    const summary = this.summary();
    const row = (
      kind: FileKind,
      path: string,
      nodeId: string,
      from: string | null = null,
    ): FileRow => ({
      kind,
      path: displayPath(path),
      from: from === null ? null : displayPath(from),
      nodeId,
    });
    return [
      ...summary.addedFiles.map((f) => row('added', f.path, f.node)),
      ...summary.removedFiles.map((f) => row('removed', f.path, f.node)),
      ...summary.movedFiles.map((m) => row('moved', m.to, m.node, m.from)),
      ...summary.formatOnlyFiles.map((f) => row('format-only', f.path, f.node)),
    ];
  });

  /** The groups of files that make the same change, each with its summary line. */
  protected readonly groups = computed(() =>
    (this.summary().repeated ?? []).map((group) => ({
      ...group,
      text: this.language.t('review.overview.repeatedRow', {
        count: group.members.length,
        summary: repeatedSummary(group.summary, (key, params) => this.language.t(key, params)),
      }),
    })),
  );
  protected readonly unfolded = signal<ReadonlySet<string>>(new Set());

  protected toggleMembers(representative: string): void {
    const next = new Set(this.unfolded());
    if (!next.delete(representative)) next.add(representative);
    this.unfolded.set(next);
  }

  protected select(id: string): void {
    this.nodeSelect.emit(id);
  }

  protected plural(key: string, count: number): string {
    return this.language.t(count === 1 ? `${key}_one` : key, { count });
  }
}
