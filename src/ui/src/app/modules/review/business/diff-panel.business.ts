import { inject, Injectable, PendingTasks, signal } from '@angular/core';

import type { CodeReference, DiffResponse, NodeChange } from '../../../core/models/contract';
import { ReliefApiService } from '../../../core/services/relief-api.service';
import { highlight } from '../../map/helpers/highlight';
import { isHighlightable } from '../../map/helpers/node-panel.logic';
import { ALL_LINES } from '../helpers/diff-context.logic';
import { baseNodeId, fileSymbolChanges } from '../helpers/diff-panel.logic';

/** Lines of context shown more at each click on "more lines". */
export const MORE_LINES = 10;

export type DiffView = 'unified' | 'split';
export interface ExtraContext {
  above: number;
  below: number;
}
/** The references of a file on each side, by line of that side. */
export interface FileReferences {
  base: CodeReference[];
  head: CodeReference[];
}
export interface BlockColors {
  base: string[] | null;
  head: string[] | null;
}

const VIEW_KEY = 'relief.diffView';

function readView(): DiffView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'split' ? 'split' : 'unified';
  } catch {
    return 'unified';
  }
}

/** The file holding a node: the id up to its symbol segment. */
export function fileIdOf(nodeId: string): string {
  const at = nodeId.indexOf('::sym:');
  return at < 0 ? nodeId : nodeId.slice(0, at);
}

function isHighlightableId(nodeId: string): boolean {
  const segment = fileIdOf(nodeId)
    .split('::')
    .find((s) => s.startsWith('file:'));
  return isHighlightable(segment ? segment.slice('file:'.length) : null);
}

/** The code of a node on both sides; a side is null when the node does not exist there. */
export interface DiffBlock {
  nodeId: string;
  status: NodeChange['status'];
  change: NodeChange | null;
  base: string | null;
  head: string | null;
}

/** State of the structural diff panel: the code read for the range chosen. */
@Injectable()
export class DiffPanelBusiness {
  private readonly api = inject(ReliefApiService);
  private readonly pending = inject(PendingTasks);

  private readonly _blocks = signal<DiffBlock[]>([]);
  private readonly _error = signal<string | null>(null);
  private readonly _extra = signal<Record<string, ExtraContext>>({});
  private readonly _fileText = signal<Record<string, string>>({});
  private readonly _fileHtml = signal<Record<string, string[]>>({});
  private readonly _colors = signal<Record<string, BlockColors>>({});
  private readonly _references = signal<Record<string, FileReferences>>({});
  private readonly _view = signal<DiffView>(readView());
  private token = 0;
  private range: string | null = null;

  readonly blocks = this._blocks.asReadonly();
  readonly error = this._error.asReadonly();
  /** Extra lines of context shown around each block, by node id. */
  readonly extra = this._extra.asReadonly();
  /** Head text of the files read to show more context, by file id. */
  readonly fileText = this._fileText.asReadonly();
  readonly fileHtml = this._fileHtml.asReadonly();
  readonly colors = this._colors.asReadonly();
  /** Identifiers that refer to other nodes, by file id. */
  readonly references = this._references.asReadonly();
  readonly view = this._view.asReadonly();

  toggleView(): void {
    const next: DiffView = this._view() === 'split' ? 'unified' : 'split';
    this._view.set(next);
    try {
      localStorage.setItem(VIEW_KEY, next);
    } catch {
      // Preference not saved: the choice still holds for this session.
    }
  }

  /** Shows `lines` more lines above or below a block (all of them for ALL_LINES). */
  async more(nodeId: string, where: 'above' | 'below' | 'all', lines = MORE_LINES): Promise<void> {
    const done = this.pending.add();
    try {
      await this.loadFile(nodeId);
    } finally {
      done();
    }
    this._extra.update((all) => {
      const now = all[nodeId] ?? { above: 0, below: 0 };
      const add = where === 'all' ? ALL_LINES : lines;
      return {
        ...all,
        [nodeId]: {
          above: where === 'below' ? now.above : now.above + add,
          below: where === 'above' ? now.below : now.below + add,
        },
      };
    });
  }

  private async loadFile(nodeId: string): Promise<void> {
    const id = fileIdOf(nodeId);
    if (this._fileText()[id] !== undefined) return;
    const token = this.token;
    let text: string;
    try {
      text = await this.api.code(id, 'head', this.range);
    } catch (error) {
      if (token === this.token) {
        this._error.set(error instanceof Error ? error.message : String(error));
      }
      return;
    }
    if (token !== this.token) return;
    this._fileText.update((all) => ({ ...all, [id]: text }));
    if (!isHighlightableId(nodeId)) return;
    const html = await highlight(text);
    if (html && token === this.token) this._fileHtml.update((all) => ({ ...all, [id]: html }));
  }

  /** Links come from the core (positions of the references of each file), never from a re-analysis. */
  private async loadReferences(blocks: DiffBlock[], token: number): Promise<void> {
    const ids = [...new Set(blocks.map((b) => fileIdOf(b.nodeId)))];
    await Promise.all(
      ids.map(async (id) => {
        // A file that does not exist on a side (added or removed) has no references there; any
        // other failure only leaves the code without links, the diff itself is already shown.
        // `Promise.resolve().then` turns a synchronous throw of the API into the same fallback.
        const side = (which: 'base' | 'head') =>
          Promise.resolve()
            .then(() => this.api.codeReferences(id, which, this.range))
            .catch((): CodeReference[] => []);
        const [base, head] = await Promise.all([side('base'), side('head')]);
        if (token !== this.token) return;
        this._references.update((all) => ({ ...all, [id]: { base, head } }));
      }),
    );
  }

  private async colorBlocks(blocks: DiffBlock[], token: number): Promise<void> {
    for (const block of blocks) {
      if (!isHighlightableId(block.nodeId)) continue;
      const [base, head] = await Promise.all([
        block.base === null ? null : highlight(block.base),
        block.head === null ? null : highlight(block.head),
      ]);
      if (token !== this.token) return;
      this._colors.update((all) => ({ ...all, [block.nodeId]: { base, head } }));
    }
  }

  /** Reads the code of a symbol, or of every changed symbol of a file (the whole file when none changed). */
  async show(nodeId: string, diff: DiffResponse, range: string | null): Promise<void> {
    // Pending task: the page is stable (tests, prerender) once the code is read.
    const done = this.pending.add();
    try {
      await this.load(nodeId, diff, range);
    } finally {
      done();
    }
  }

  private async load(nodeId: string, diff: DiffResponse, range: string | null): Promise<void> {
    const token = ++this.token;
    this.range = range;
    this._error.set(null);
    this._extra.set({});
    this._fileText.set({});
    this._fileHtml.set({});
    this._colors.set({});
    this._references.set({});
    try {
      const blocks = await this.read(nodeId, diff, range);
      if (token !== this.token) return;
      this._blocks.set(blocks);
      await Promise.all([this.colorBlocks(blocks, token), this.loadReferences(blocks, token)]);
    } catch (error) {
      if (token !== this.token) return;
      this._blocks.set([]);
      this._error.set(error instanceof Error ? error.message : String(error));
    }
  }

  private async read(
    nodeId: string,
    diff: DiffResponse,
    range: string | null,
  ): Promise<DiffBlock[]> {
    const symbols = nodeId.includes('::sym:')
      ? diff.diff.nodes.filter((c) => c.id === nodeId)
      : fileSymbolChanges(nodeId, diff);
    if (symbols.length === 0) {
      const [base, head] = await Promise.all([
        this.side(nodeId, 'base', range),
        this.side(nodeId, 'head', range),
      ]);
      return [{ nodeId, status: 'modified', change: null, base, head }];
    }
    return Promise.all(
      symbols.map(async (change) => {
        const [base, head] = await Promise.all([
          change.status === 'added'
            ? null
            : this.api.code(baseNodeId(change.id, diff), 'base', range),
          change.status === 'removed' ? null : this.api.code(change.id, 'head', range),
        ]);
        return { nodeId: change.id, status: change.status, change, base, head };
      }),
    );
  }

  /** A whole file may not exist on one side (added or removed file). */
  private async side(id: string, side: 'base' | 'head', range: string | null) {
    try {
      return await this.api.code(id, side, range);
    } catch {
      return null;
    }
  }
}
