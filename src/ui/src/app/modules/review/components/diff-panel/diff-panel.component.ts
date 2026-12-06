import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonDirective } from '@openng/optimus-ui/button';

import { TrustHtmlPipe } from '../../../../core/pipes/trust-html.pipe';
import type {
  Annotation,
  DiffResponse,
  GraphSnapshot,
  NodeChange,
} from '../../../../core/models/contract';
import {
  ANNOTATION_GLYPHS,
  annotationLines,
  placeAnnotations,
} from '../../helpers/annotations.logic';
import {
  type DiffBlock,
  DiffPanelBusiness,
  fileIdOf,
  MORE_LINES,
} from '../../business/diff-panel.business';
import {
  baseNodeId,
  formatOnlyHiddenLines,
  reasonTranslation,
  startLine,
} from '../../helpers/diff-panel.logic';
import {
  buildDiffLines,
  type ColoredDiffLine,
  mergeTouchingBlocks,
  sideBySideRows,
  type SideBySideRow,
} from '../../helpers/diff-context.logic';
import { clickedReference, linkDiffLines } from '../../helpers/code-references.logic';
import { lineDiff } from '../../helpers/line-diff.logic';

interface Member {
  nodeId: string;
  lines: ColoredDiffLine[];
  /** New-file numbers of the lines of the symbol's own diff. */
  own: Set<number>;
  signature: NonNullable<Extract<NodeChange, { status: 'modified' }>['signature']> | null;
  reason: ReturnType<typeof reasonTranslation> | null;
}

/** What the panel shows for one symbol, or for several symbols of a file whose lines meet. */
interface DisplayedBlock {
  nodeId: string;
  status: NodeChange['status'];
  head: string | null;
  lines: ColoredDiffLine[];
  rows: SideBySideRow<ColoredDiffLine>[];
  members: Member[];
  /** Annotations at the top of the block: their line is not in the block. */
  top: Annotation[];
  /** Annotations under a row of the block (index in `lines`, or in `rows` side by side). */
  after: Map<number, Annotation[]>;
}

/** Structural diff of the selected node: unified lines per symbol, and the verdict on its signature. */
@Component({
  selector: 'app-diff-panel',
  imports: [TranslatePipe, ButtonDirective, TrustHtmlPipe, NgTemplateOutlet],
  providers: [DiffPanelBusiness],
  templateUrl: './diff-panel.component.html',
  styleUrl: './diff-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiffPanelComponent {
  protected readonly panel = inject(DiffPanelBusiness);

  readonly nodeId = input.required<string>();
  readonly diff = input.required<DiffResponse>();
  readonly range = input<string | null>(null);
  readonly baseGraph = input<GraphSnapshot | null>(null);
  readonly headGraph = input<GraphSnapshot | null>(null);
  /** Annotations provided at launch, those of the node and of its content: inserted under their lines. */
  readonly annotations = input<readonly Annotation[]>([]);
  readonly wide = input(false);
  readonly toggleWide = output<void>();
  /** The reviewer wants a note on a line (new-file number) of a symbol of the diff. */
  readonly noteLine = output<{ node: string; line: number }>();
  /** The line under the pointer, null when it leaves. */
  readonly lineHover = output<{ node: string; line: number } | null>();

  /** The reviewer clicked a linked identifier: `keepReading` is a `Ctrl` + click. */
  readonly codeReference = output<{ target: string; keepReading: boolean }>();

  protected clickCode(event: MouseEvent): void {
    const clicked = clickedReference(event);
    if (clicked) this.codeReference.emit(clicked);
  }

  protected hover(node: string, line: number | null | undefined): void {
    this.lineHover.emit(line === null || line === undefined ? null : { node, line });
  }

  protected readonly shownAnyway = signal(false);
  protected readonly hiddenLines = computed(() =>
    formatOnlyHiddenLines(this.nodeId(), this.diff()),
  );
  protected readonly textHidden = computed(
    () => this.hiddenLines() !== null && !this.shownAnyway(),
  );
  protected readonly moreLines = MORE_LINES;
  protected readonly blocks = computed(() => {
    const merged: DisplayedBlock[] = [];
    for (const block of this.panel.blocks()) {
      const entry = this.member(block);
      const last = merged[merged.length - 1];
      // Blocks are merged only once the context is unfolded: until then each symbol stays apart.
      const unfolded = (id: string) =>
        (this.panel.extra()[id]?.above ?? 0) + (this.panel.extra()[id]?.below ?? 0) > 0;
      if (
        last &&
        fileIdOf(last.nodeId) === fileIdOf(block.nodeId) &&
        (last.members.some((m) => unfolded(m.nodeId)) || unfolded(block.nodeId))
      ) {
        const joined = mergeTouchingBlocks([last.lines, entry.lines]);
        if (joined.length === 1) {
          last.lines = joined[0];
          last.members.push(entry);
          last.head = last.head ?? block.head;
          continue;
        }
      }
      merged.push({
        nodeId: block.nodeId,
        status: block.status,
        head: block.head,
        lines: entry.lines,
        rows: [],
        members: [entry],
        top: [],
        after: new Map(),
      });
    }
    const split = this.panel.view() === 'split';
    for (const block of merged) block.rows = split ? sideBySideRows(block.lines) : [];
    this.placeAnnotations(merged, split);
    return merged;
  });

  protected readonly glyphs: Record<string, string> = ANNOTATION_GLYPHS;
  protected readonly linesOf = annotationLines;

  /**
   * Inserts each annotation with lines under its last line, in the first block that shows it; the
   * ones whose line is nowhere in the diff go at the top of the first block.
   */
  private placeAnnotations(blocks: DisplayedBlock[], split: boolean): void {
    let pending = this.annotations().filter((a) => a.lines);
    for (const block of blocks) {
      const rows = split
        ? block.rows.map((row) => row.right?.newLine ?? null)
        : block.lines.map((line) => line.newLine);
      const { after } = placeAnnotations(pending, rows);
      block.after = after;
      const placed = new Set([...after.values()].flat());
      pending = pending.filter((a) => !placed.has(a));
    }
    if (blocks.length > 0) blocks[0].top = pending;
  }

  /** The symbol a line belongs to: the one whose own diff holds it, else the first of the block. */
  protected owner(block: DisplayedBlock, line: number | null | undefined): string {
    if (line === null || line === undefined) return block.nodeId;
    const found = block.members.find((m) => m.own.has(line));
    return (found ?? block.members[0]).nodeId;
  }

  private member(block: DiffBlock): Member {
    const signature = block.change?.status === 'modified' ? (block.change.signature ?? null) : null;
    const oldStart = startLine(this.baseGraph(), baseNodeId(block.nodeId, this.diff()));
    const newStart = startLine(this.headGraph(), block.nodeId);
    const plain = lineDiff(block.base, block.head, { oldStart, newStart });
    const fileId = fileIdOf(block.nodeId);
    const colors = this.panel.colors()[block.nodeId];
    const fileHtml = this.panel.fileHtml()[fileId];
    const head = fileHtml
      ? { html: fileHtml, start: 1 }
      : colors?.head
        ? { html: colors.head, start: newStart }
        : null;
    const lines = buildDiffLines({
      plain,
      headFileText: this.panel.fileText()[fileId],
      extra: this.panel.extra()[block.nodeId],
      base: colors?.base ? { html: colors.base, start: oldStart } : null,
      head,
    });
    const refs = this.panel.references()[fileId];
    return {
      nodeId: block.nodeId,
      lines: refs ? linkDiffLines(lines, refs.base, refs.head) : lines,
      own: new Set(plain.map((l) => l.newLine).filter((n): n is number => n !== null)),
      signature,
      reason: signature ? reasonTranslation(signature.reason) : null,
    };
  }

  constructor() {
    effect(() => {
      const [id, diff, range] = [this.nodeId(), this.diff(), this.range()];
      untracked(() => {
        this.shownAnyway.set(false);
        void this.panel.show(id, diff, range);
      });
    });
  }
}
