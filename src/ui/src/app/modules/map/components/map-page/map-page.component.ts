import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  computed,
  effect,
  ElementRef,
  inject,
  PendingTasks,
  OnInit,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { InputText } from '@openng/optimus-ui/inputtext';

import { DocsBusiness } from '../../../../core/business/docs.business';
import { LanguageBusiness } from '../../../../core/business/language.business';
import { ThemeBusiness } from '../../../../core/business/theme.business';
import { PAGE_RELOAD } from '../../../../core/services/page-reload';
import { WelcomeBusiness } from '../../../welcome/business/welcome.business';
import { WelcomeComponent } from '../../../welcome/components/welcome/welcome.component';
import { MenuBarComponent } from '../menu-bar/menu-bar.component';
import { LanguageCode } from '../../../../core/constants/languages';
import { type AggregatedEdge, edgeTooltip } from '../../helpers/edges.logic';
import { DiffPanelComponent } from '../../../review/components/diff-panel/diff-panel.component';
import { DiffBusiness } from '../../../review/business/diff.business';
import { ReviewSummaryBusiness } from '../../../review/business/review-summary.business';
import { SignalsSectionComponent } from '../../../review/components/signals-section/signals-section.component';
import { StructuralOverviewComponent } from '../../../review/components/structural-overview/structural-overview.component';
import { aggregateEdgeStatus, edgeStatus } from '../../../review/helpers/diff-layer.logic';
import { ImpactBusiness } from '../../../review/business/impact.business';
import { PathBusiness } from '../../../review/business/path.business';
import { PathSectionComponent } from '../../../review/components/path-section/path-section.component';
import { keepsPath, pathMarks } from '../../../review/helpers/path.logic';
import { RangePickerBusiness } from '../../../review/business/range-picker.business';
import { RangePickerComponent } from '../../../review/components/range-picker/range-picker.component';
import { ReloadBusiness } from '../../../review/business/reload.business';
import { AnnotationsBusiness } from '../../../review/business/annotations.business';
import { AnnotationsBoxComponent } from '../../../review/components/annotations-box/annotations-box.component';
import { AnnotationsHelpComponent } from '../../../review/components/annotations-help/annotations-help.component';
import { AnnotationsSectionComponent } from '../../../review/components/annotations-section/annotations-section.component';
import { annotationCounts, annotationsOfNode } from '../../../review/helpers/annotations.logic';
import { ReviewNotesBusiness } from '../../../review/business/review-notes.business';
import { NoteFormComponent } from '../../../review/components/note-form/note-form.component';
import { NotesSectionComponent } from '../../../review/components/notes-section/notes-section.component';
import {
  idParent,
  isCompleteGraph,
  noteBadges,
  withVanished,
} from '../../../review/helpers/review-notes.logic';
import type { Annotation, NoteKind, ReviewSummary } from '../../../../core/models/contract';
import { ReadingOrderBusiness } from '../../../review/business/reading-order.business';
import { ReadingOrderSectionComponent } from '../../../review/components/reading-order-section/reading-order-section.component';
import { LayersSectionComponent } from '../../../review/components/layers-section/layers-section.component';
import { focusSet } from '../../../review/helpers/focus.logic';
import { ImpactSectionComponent } from '../../../review/components/impact-section/impact-section.component';
import { hasStructuralChange } from '../../../review/helpers/diff-panel.logic';
import { scopeDiff } from '../../../review/helpers/commit-replay.logic';
import { impactMarks } from '../../../review/helpers/impact.logic';
import { InspectorBusiness } from '../../business/inspector.business';
import { impactStats, nodeChangeSummary } from '../../helpers/inspector.logic';
import { whereAmI } from '../../../review/helpers/orientation.logic';
import { filePart, shortName, systemPathOf } from '../../../review/helpers/reading-rows.logic';
import { nodeLabel, symbolStatusCounts } from '../../../review/helpers/review-summary.logic';
import { RulesBusiness } from '../../../rules/business/rules.business';
import { RuleBoxComponent } from '../../../rules/components/rule-box/rule-box.component';
import { RulesSectionComponent } from '../../../rules/components/rules-section/rules-section.component';
import {
  archiNodes,
  baseOfRange,
  faultyEdge,
  linkViolations,
  nodeViolations,
  withAncestors,
} from '../../../rules/helpers/rules.logic';
import { ExploreSectionComponent } from '../../../explore/components/explore-section/explore-section.component';
import { entryPoints, overview as overviewOf } from '../../../explore/helpers/explore.logic';
import { CoChangeBusiness } from '../../../explore/business/co-change.business';
import { coChangeEdges } from '../../../explore/helpers/co-change.logic';
import { RiskBusiness } from '../../../explore/business/risk.business';
import { HotspotsSectionComponent } from '../../../explore/components/hotspots-section/hotspots-section.component';
import { hotspots, riskLevel, riskMap } from '../../../explore/helpers/risk.logic';
import { MapBusiness } from '../../business/map.business';
import { REPO_SCOPES, type RepoState } from '../../helpers/repo-scope.logic';
import { PanelsBusiness } from '../../business/panels.business';
import {
  type PanelId,
  PanelWindowsBusiness,
  type UiIntent,
} from '../../business/panel-windows.business';
import { uiState } from '../../helpers/ui-state.logic';
import { RepoComparisonsBusiness } from '../../business/repo-comparisons.business';
import { RepoComparisonsComponent } from '../repo-comparisons/repo-comparisons.component';
import { RepoBusiness } from '../../business/repo.business';
import { SubgraphBusiness } from '../../business/subgraph.business';
import { repoMetaLine } from '../../helpers/repo-meta.logic';
import { pruneLabels, toggled } from '../../helpers/label-list.logic';
import { repoBoxes, type RepoBox } from '../../helpers/repo-level.logic';
import { isPartial } from '../../../review/helpers/review-graph.logic';
import type { EdgeBundle } from '../../helpers/edge-bundles.logic';
import type { SearchResult } from '../../helpers/search.logic';
import {
  actionForKey,
  historyMove,
  isTypingTarget,
  keyLabel,
  mouseHistoryMove,
  GESTURES,
  SHORTCUTS,
} from '../../helpers/shortcuts.logic';
import { EdgeHeadComponent } from '../edge-head/edge-head.component';
import { InspectorHeaderComponent } from '../inspector-header/inspector-header.component';
import { NodeEdgesComponent } from '../node-edges/node-edges.component';
import { MapCanvasComponent } from '../map-canvas/map-canvas.component';
import { MinimapComponent } from '../minimap/minimap.component';
import { NodePanelComponent } from '../node-panel/node-panel.component';
import { EdgeUsagesComponent } from '../edge-usages/edge-usages.component';
import { EdgeUsagesBusiness } from '../../business/edge-usages.business';
import { hasCodeUsages } from '../../helpers/edge-usages.logic';
import { markHiddenReading } from '../../helpers/hidden.logic';

/** Level of the map at which the files are drawn: where a big review starts. */
const CHANGED_FILES_LEVEL = 2;

@Component({
  selector: 'app-map-page',
  imports: [
    TranslatePipe,
    FormsModule,
    RangePickerComponent,
    InputText,
    MapCanvasComponent,
    MinimapComponent,
    NodePanelComponent,
    EdgeUsagesComponent,
    InspectorHeaderComponent,
    EdgeHeadComponent,
    MenuBarComponent,
    WelcomeComponent,
    NodeEdgesComponent,
    DiffPanelComponent,
    SignalsSectionComponent,
    ImpactSectionComponent,
    PathSectionComponent,
    LayersSectionComponent,
    RuleBoxComponent,
    RulesSectionComponent,
    ReadingOrderSectionComponent,
    StructuralOverviewComponent,
    ExploreSectionComponent,
    HotspotsSectionComponent,
    RepoComparisonsComponent,
    NotesSectionComponent,
    AnnotationsSectionComponent,
    AnnotationsBoxComponent,
    AnnotationsHelpComponent,
    NoteFormComponent,
  ],
  providers: [
    RepoBusiness,
    WelcomeBusiness,
    SubgraphBusiness,
    PanelsBusiness,
    PanelWindowsBusiness,
    MapBusiness,
    EdgeUsagesBusiness,
    DiffBusiness,
    ReviewSummaryBusiness,
    ImpactBusiness,
    InspectorBusiness,
    PathBusiness,
    ReadingOrderBusiness,
    ReviewNotesBusiness,
    AnnotationsBusiness,
    ReloadBusiness,
    RangePickerBusiness,
    RepoComparisonsBusiness,
    RulesBusiness,
    RiskBusiness,
    CoChangeBusiness,
  ],
  templateUrl: './map-page.component.html',
  styleUrls: ['./map-page.component.scss', './map-page-left-panel.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MapPageComponent implements OnInit {
  protected readonly repo = inject(RepoBusiness);
  protected readonly map = inject(MapBusiness);
  protected readonly usages = inject(EdgeUsagesBusiness);
  protected readonly subgraph = inject(SubgraphBusiness);
  protected readonly panels = inject(PanelsBusiness);
  protected readonly windows = inject(PanelWindowsBusiness);
  protected readonly review = inject(DiffBusiness);
  protected readonly overview = inject(ReviewSummaryBusiness);
  protected readonly impactState = inject(ImpactBusiness);
  protected readonly inspector = inject(InspectorBusiness);
  /** The overview while the summary loads: its tiles are there, at zero. */
  protected readonly emptySummary: ReviewSummary = {
    addedFiles: [],
    couplingsAdded: [],
    couplingsRemoved: [],
    formatOnlyFiles: [],
    movedFiles: [],
    outOfDiff: [],
    removedFiles: [],
    signatures: [],
    violations: [],
  };
  protected readonly pathState = inject(PathBusiness);
  protected readonly reading = inject(ReadingOrderBusiness);
  protected readonly notes = inject(ReviewNotesBusiness);
  protected readonly annotations = inject(AnnotationsBusiness);
  protected readonly reloader = inject(ReloadBusiness);
  protected readonly rangePicker = inject(RangePickerBusiness);
  protected readonly repoComparisons = inject(RepoComparisonsBusiness);
  protected readonly ruleState = inject(RulesBusiness);
  protected readonly riskState = inject(RiskBusiness);
  protected readonly coChangeState = inject(CoChangeBusiness);
  protected readonly docs = inject(DocsBusiness);
  protected readonly language = inject(LanguageBusiness);
  protected readonly theme = inject(ThemeBusiness);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly shortcuts = SHORTCUTS;
  protected readonly gestures = GESTURES;
  protected readonly keyLabel = keyLabel;
  protected readonly query = signal('');
  protected readonly searchOpen = signal(false);
  protected readonly activeIndex = signal(0);
  /** What the core answered for a query; the local search stands in until it does. */
  private readonly found = signal<{ query: string; results: SearchResult[] } | null>(null);
  protected readonly results = computed(() => {
    const found = this.found();
    return found && found.query === this.query() ? found.results : this.map.search(this.query());
  });

  /** The repositories of a workspace with their current branch; empty on a single repository. */
  protected readonly workspaceRepos = computed(() => {
    const snapshot = this.repo.snapshot();
    return this.repo.meta()?.workspace && snapshot ? repoBoxes(snapshot.graph) : [];
  });

  protected readonly repoScopes = REPO_SCOPES;
  private readonly openGroups = signal<ReadonlySet<RepoState>>(new Set(['touched', 'linked']));

  /** The repositories of the workspace grouped by state for the left panel. */
  protected readonly repoGroups = computed(() => {
    const statuses = this.map.repoStatuses();
    const states: RepoState[] = ['touched', 'linked', 'unlinked'];
    return {
      all: statuses.length,
      groups: states.map((state) => ({
        state,
        rows: statuses.filter((r) => r.state === state),
      })),
    };
  });

  protected isGroupOpen(state: RepoState): boolean {
    return this.openGroups().has(state);
  }

  protected toggleGroup(state: RepoState): void {
    this.openGroups.update((open) => {
      const next = new Set(open);
      if (!next.delete(state)) next.add(state);
      return next;
    });
  }

  /** The repository whose label editor is open. */
  protected readonly editingRepo = signal<string | null>(null);

  protected toggleLabelEditor(name: string): void {
    this.editingRepo.update((current) => (current === name ? null : name));
  }

  /** Adds the label to the repository, or removes it when it already carries it. */
  protected async toggleRepoLabel(item: RepoBox, label: string): Promise<void> {
    const labels = toggled(item.labels, label);
    try {
      await this.repo.setRepoLabels(item.name, labels);
      // The review graph is the subgraph of the diff: it carries the labels too.
      await this.review.reload();
    } catch (error) {
      // The labels stay as they were: the header still shows what is saved.
      this.welcomeState.fail(error);
    }
  }

  protected toggleLabelFilter(label: string): void {
    this.map.setLabelFilter(toggled(this.map.labelFilter(), label));
  }

  /** The grey line after the repo name: languages and detector. */
  protected readonly repoMeta = computed(() => {
    const meta = this.repo.snapshot()?.meta;
    return meta ? repoMetaLine(meta) : '';
  });

  /** The diff has been loaded once: the map is drawn once, with its removed nodes. */
  private readonly diffSettled = signal(false);

  /** The graph drawn: the head, with what the diff removed; only once the diff is settled. */
  protected readonly graph = computed(() => {
    const snapshot = this.repo.snapshot();
    if (!snapshot || !this.diffSettled()) return null;
    return this.review.graphWithBase(snapshot.graph);
  });

  /** What the map paints for the impact of the selected node. */
  protected readonly impactMarks = computed(() => {
    const id = this.map.selectedNodeId() ? this.impactState.seedId() : null;
    const impact = this.impactState.impact();
    const snapshot = this.repo.snapshot();
    return id && impact && snapshot
      ? impactMarks(snapshot.graph, id, impact, this.impactState.depth())
      : null;
  });

  /** What the map paints for the path between the selection and another node. */
  protected readonly pathMarks = computed(() => {
    const steps = this.pathState.result()?.steps;
    const snapshot = this.repo.snapshot();
    return steps && snapshot ? pathMarks(snapshot.graph, steps) : null;
  });

  /** Every violation of the range, introduced and existing. */
  protected readonly violations = computed(() => this.overview.summary()?.violations ?? []);

  /** What the map paints of the rules: the violations, none while the layer is off. */
  protected readonly mapViolations = computed(() =>
    this.ruleState.layer() ? this.violations() : [],
  );

  /** Nodes (and the boxes holding them) with the "archi" badge; null while the layer is off. */
  protected readonly archiIds = computed(() => {
    if (!this.ruleState.layer()) return null;
    const ids = archiNodes(this.violations(), this.review.reviewMode());
    const parents = new Map(
      (this.repo.snapshot()?.graph.nodes ?? []).map((n) => [n.id, n.parent ?? null]),
    );
    return withAncestors(ids, (id) => parents.get(id));
  });

  /** The rules behind the violations of the selected edge. */
  protected readonly edgeRules = computed(() => {
    const edge = this.map.selectedEdge();
    return edge ? linkViolations(edge.links, this.violations()) : [];
  });

  /** The rules behind the violations of the selected node and what it holds. */
  protected readonly nodeRules = computed(() => {
    const id = this.map.selectedNodeId();
    return id ? nodeViolations(id, this.violations()) : [];
  });

  /** What the right panel inspects, and the subtitle of its header. */
  protected readonly inspectorKind = computed<'none' | 'node' | 'edge' | 'bundle'>(() => {
    if (this.map.selectedBundle()) return 'bundle';
    if (this.map.selectedEdge()) return 'edge';
    return this.map.selectedNodeId() ? 'node' : 'none';
  });
  protected readonly inspectorSubtitle = computed(() => {
    const bundle = this.map.selectedBundle();
    if (bundle) return this.map.label(bundle.box);
    const edge = this.map.selectedEdge();
    if (edge) return edge.kinds.join(', ');
    const id = this.map.selectedNodeId();
    const kind = id ? this.map.info(id)?.kind : undefined;
    return kind ? this.language.t(`map.kinds.${kind}`) : '';
  });
  /** Where the inspected thing is: the path of the file of a node, the two ends of an edge. */
  protected readonly inspectorCrumb = computed(() => {
    const bundle = this.map.selectedBundle();
    if (bundle) return this.map.label(bundle.box);
    const edge = this.map.selectedEdge();
    if (edge) return `${this.map.label(edge.from)} → ${this.map.label(edge.to)}`;
    const id = this.map.selectedNodeId();
    if (!id) return '';
    const { path } = filePart(id);
    return path !== id ? path : this.map.label(id);
  });
  protected readonly edgeHeuristic = computed(
    () => this.map.selectedEdge()?.links.some((l) => l.precision === 'syntactic') ?? false,
  );
  protected readonly edgeAdded = computed(() => {
    const edge = this.map.selectedEdge();
    const diff = this.mapDiff()?.diff;
    if (!edge || !diff) return false;
    return aggregateEdgeStatus(edge.links.map((l) => edgeStatus(l, diff))) === 'added';
  });

  /** What the usages section asks for: the selected edge and the side it lives on, or none. */
  private readonly usagesKey = computed(() => {
    const edge = this.map.selectedEdge();
    if (!edge || !hasCodeUsages(edge.kinds)) return null;
    const diff = this.mapDiff()?.diff;
    const removed =
      !!diff && aggregateEdgeStatus(edge.links.map((l) => edgeStatus(l, diff))) === 'removed';
    return `${removed ? 'base' : 'head'}\n${edge.from}\n${edge.to}`;
  });

  /** The line to mark when a usage opens the code of its source file. */
  protected readonly usageFocus = signal<{ file: string; line: number } | null>(null);

  protected readonly rangeBase = computed(() => baseOfRange(this.review.range()));

  /** The entry points of the head, and the overview figures, shown in exploration. */
  protected readonly entryGroups = computed(() => {
    const snapshot = this.repo.snapshot();
    return snapshot ? entryPoints(snapshot.graph) : [];
  });
  protected readonly exploreOverview = computed(() => {
    const snapshot = this.repo.snapshot();
    return snapshot ? overviewOf(snapshot) : null;
  });
  /** The kinds of links of the repository, as one line: "12 imports · 8 calls". */
  protected linkLine(overview: { links: Record<string, number> }): string {
    return Object.entries(overview.links)
      .map(([kind, count]) => `${count} ${this.language.t(`explore.overview.linkKinds.${kind}`)}`)
      .join(' · ');
  }
  /** The riskiest symbols of the head. */
  protected readonly hotspotRows = computed(() => {
    const snapshot = this.repo.snapshot();
    return snapshot ? hotspots(snapshot.graph, this.riskState.metrics()) : [];
  });
  /** The tint step of each node while the risk layer is on; null when it is off. */
  protected readonly riskLevels = computed(() => {
    const snapshot = this.repo.snapshot();
    if (!this.riskState.layer() || !snapshot) return null;
    const risk = riskMap(snapshot.graph, this.riskState.metrics());
    return new Map([...risk].map(([id, value]) => [id, riskLevel(value)]));
  });
  protected readonly hasMetrics = computed(() => Object.keys(this.riskState.metrics()).length > 0);
  protected readonly selectedMetrics = computed(() => {
    const id = this.map.selectedNodeId();
    return (id && this.riskState.metrics()[id]) || null;
  });
  /** The three figures of the inspector; none until the impact of the node is loaded. */
  protected readonly selectedImpactStats = computed(() => {
    const impact = this.impactState.impact();
    return impact ? impactStats(impact.reached) : null;
  });
  /** What the diff changes in the selected node (nothing outside the review mode). */
  protected readonly selectedChange = computed(() =>
    nodeChangeSummary(
      this.review.reviewMode() ? (this.panelView()?.diff.diff ?? null) : null,
      this.map.selectedNodeId() ?? '',
    ),
  );
  /** The diff view of the panel when the node has a change to show in review; else null. */
  protected diffViewOf(id: string) {
    const view = this.review.reviewMode() ? this.panelView() : null;
    return view?.has(id) ? view : null;
  }
  protected readonly hiddenLabel = nodeLabel;
  protected readonly labelOf = (id: string): string => this.map.label(id);

  /** What the step-by-step reading keeps sharp; null while it is off. */
  private readonly stepFocus = computed(() => {
    const snapshot = this.repo.snapshot();
    return snapshot ? this.reading.stepFocus(snapshot.graph) : null;
  });
  protected readonly stepElements = computed(() => this.stepFocus()?.elements ?? null);
  protected readonly stepEdges = computed(() => this.stepFocus()?.edges ?? null);

  /** The ids kept sharp by the PR focus layer; null when it is off or there is no diff. */
  protected readonly focusIds = computed(() => {
    const step = this.stepFocus();
    if (step) return step.nodes;
    const diff = this.mapDiff();
    const snapshot = this.repo.snapshot();
    if (!this.review.focusLayer() || !diff || !snapshot) return null;
    const changed = diff.diff.nodes.map((n) => n.id).filter((id) => id.includes('::sym:'));
    return focusSet(snapshot.graph, changed);
  });

  /** The reading entries inside a hidden node: they stay in the list, marked hidden. */
  protected readonly hiddenReadingIds = computed(
    () =>
      new Set(
        markHiddenReading(this.map.sourceGraphSignal(), this.map.hidden(), this.reading.items())
          .filter((m) => m.hidden)
          .map((m) => m.item.id),
      ),
  );

  /** Selects a reading entry; a hidden one is shown again first. */
  protected selectReading(id: string): void {
    if (!this.map.isHidden(id)) {
      this.map.selectResult(id);
      return;
    }
    void this.map.reveal(id).then(() => this.map.selectResult(id));
  }

  /** The ids of the entries of the list that are seen, for the boxes. */
  protected readonly seenIds = computed(() => {
    const ids = this.reading.ids().flatMap((id) => [id, ...(this.reading.groupOf(id) ?? [])]);
    return new Set(ids.filter((id) => this.reading.isSeen(id)));
  });

  /** The diff line under the pointer: `c` writes a note on it. */
  protected readonly hoveredLine = signal<{ node: string; line: number } | null>(null);

  /** The parent of a node; a node missing from a truncated graph still rolls up along its id (`parent::kind:name`). */
  private readonly parentOf = computed(() => {
    const parents = new Map(
      (this.repo.snapshot()?.graph.nodes ?? []).map((n) => [n.id, n.parent ?? null]),
    );
    return (id: string): string | null =>
      parents.has(id) ? (parents.get(id) ?? null) : idParent(id);
  });

  /** Open notes by node, rolled up into the boxes that hold them. */
  protected readonly noteBadges = computed(() => noteBadges(this.notes.notes(), this.parentOf()));

  /** Untreated annotations of the launch by node, for the badges of the map (review only). */
  protected readonly annotationCounts = computed(() =>
    this.review.reviewMode() && this.annotations.available()
      ? annotationCounts(this.annotations.shown(), this.parentOf())
      : undefined,
  );

  /** The annotations of the selected node and of its content, for the inspector and the diff. */
  protected readonly selectedAnnotations = computed(() => {
    const id = this.map.selectedNodeId();
    if (!id || !this.review.reviewMode()) return [];
    const node = this.repo.snapshot()?.graph.nodes.find((n) => n.id === id);
    return annotationsOfNode(
      this.annotations.shown(),
      { id, kind: node?.kind ?? 'file' },
      this.parentOf(),
    );
  });

  protected readonly annotationsHelpOpen = signal(false);

  /** A click on an annotation of the left bar: its target selected and framed, the diff shown. */
  protected onAnnotationSelect(annotation: Annotation): void {
    const { target } = annotation;
    if (target.type === 'unresolved') {
      this.annotations.say(this.language.t('review.annotations.lostToast', { at: target.at }));
      return;
    }
    if (target.type === 'pr') {
      this.map.selectCrumb({ kind: 'root', label: '' });
      return;
    }
    this.inspector.setTab('diff');
    this.selectReading(target.id);
  }

  /**
   * The notes of the left bar; the ones whose node is gone from the graph stay listed, marked
   * as vanished only when the graph is complete (a subgraph cannot tell).
   */
  protected readonly shownNotes = computed(() => {
    const nodes = this.repo.snapshot()?.graph.nodes ?? [];
    const shown = this.notes.shown();
    if (!isCompleteGraph(nodes)) return shown.map((n) => ({ ...n, vanished: false }));
    return withVanished(shown, new Set(nodes.map((n) => n.id)));
  });

  protected onNoteSave(note: { kind: NoteKind; text: string }): void {
    void this.notes.add(note.kind, note.text);
  }

  /** Files that make the same change; only in review mode, where the diff is read. */
  protected readonly repeated = computed(() =>
    this.review.reviewMode() ? (this.overview.summary()?.repeated ?? []) : [],
  );

  /** What the map paints of the reading progress; none outside the review mode. */
  protected readonly reviewReading = computed(() =>
    this.review.reviewMode() ? this.reading.nodeState() : null,
  );

  /** The diff the map paints: reduced to the selected commit when there is one. */
  protected readonly mapDiff = computed(() => {
    const diff = this.review.activeDiff();
    const scope = diff ? this.reading.scope(diff.diff.edges) : null;
    return diff && scope ? scopeDiff(diff, scope) : diff;
  });

  /** The diff of the panel: the selected commit's own diff, else the range's. */
  protected readonly panelView = computed(() => {
    const commit = this.reading.commitView();
    if (commit) {
      const { diff } = commit;
      return {
        diff,
        range: commit.range,
        base: commit.base,
        head: commit.head,
        has: (id: string) => hasStructuralChange(id, diff),
      };
    }
    const diff = this.review.diff();
    if (!diff) return null;
    return {
      diff,
      range: this.review.range(),
      base: this.review.baseGraph(),
      head: this.review.headGraph(),
      has: (id: string) => this.review.hasChange(id),
    };
  });

  constructor() {
    // Coming back to the review shows the reading line again for a few seconds.
    let wasReview = false;
    effect(() => {
      const on = this.review.reviewMode();
      if (on && !wasReview) untracked(() => this.rangePicker.flash());
      wasReview = on;
    });
    // The detached panels are views of this state: it is shown to them at each change.
    effect(() => {
      const state = uiState(
        this.map.selectedNodeId(),
        this.review.range(),
        {
          diff: this.review.showDiffLayer(),
          focus: this.review.focusLayer(),
          impact: this.impactState.layer(),
          rules: this.ruleState.layer(),
          risk: this.riskState.layer(),
          'co-change': this.coChangeState.layer(),
        },
        this.reading.current() ?? this.reading.entry(),
      );
      untracked(() => this.windows.publish(state));
    });
    // A label that no longer exists leaves the active filter.
    effect(() => {
      const available = this.repo.availableLabels();
      const chosen = this.map.labelFilter();
      if (available.length === 0) return;
      const kept = pruneLabels(chosen, available);
      if (kept.length !== chosen.length) untracked(() => this.map.setLabelFilter(kept));
    });
    // The unchanged edges layer has a default and a memory per mode, and so does the tab.
    effect(() => {
      const review = this.review.reviewMode();
      untracked(() => {
        this.map.setReviewMode(review);
        this.inspector.setReviewMode(review);
      });
    });
    // The tab of the inspector stays while the selection moves.
    effect(() => {
      const id = this.map.selectedNodeId();
      untracked(() => this.inspector.selectNode(id));
    });
    // The usages follow the selected edge.
    effect(() => {
      const key = this.usagesKey();
      untracked(() => {
        if (key === null) return this.usages.clear();
        const [side, from, to] = key.split('\n');
        void this.usages.load(from, to, side as 'base' | 'head');
      });
    });
    // The search asks the core, which also knows the nodes that are not loaded.
    effect(() => {
      const query = this.query();
      untracked(() => void this.askCore(query));
    });
    // Replaying one commit colours its files only.
    effect(() => {
      const scope = this.review.activeDiff() ? this.reading.scope([]) : null;
      untracked(() => {
        this.map.setCommitFiles(scope?.files ?? null);
        this.map.frameNodes(scope ? [...scope.files] : null);
      });
    });
    // The map selection is the entry the reader opened.
    effect(() => {
      const id = this.map.selectedNodeId();
      untracked(() => {
        if (id && this.reading.has(id)) this.reading.open(id);
      });
    });
    // Step by step frames the current element and its neighbours; off, the view comes back.
    let framing = false;
    effect(() => {
      const snapshot = this.repo.snapshot();
      const ids = snapshot ? this.reading.frameIds(snapshot.graph) : null;
      untracked(() => {
        if (ids) {
          framing = true;
          this.map.frameNodes(ids, 'step');
        } else if (framing) {
          framing = false;
          this.map.frameNodes(null, 'step');
        }
      });
    });
    // The impact follows the selection and the range.
    effect(() => {
      const id = this.map.selectedNodeId();
      const range = this.review.range();
      untracked(() => {
        if (id && range === this.impactRange && this.impactState.keeps(id)) return;
        this.impactRange = range;
        void this.impactState.load(id, range);
      });
    });
    // The path belongs to the selection it was asked from.
    effect(() => {
      const id = this.map.selectedNodeId();
      untracked(() => {
        if (!keepsPath(this.pathState.result(), id)) this.pathState.clear();
      });
    });
    // The path follows the "via HTTP" setting.
    effect(() => {
      const followHttp = this.impactState.followHttp();
      untracked(() => void this.pathState.reload(followHttp));
    });
    // The metrics follow the displayed ref.
    effect(() => {
      const ref = this.repo.snapshot() ? this.repo.ref() : null;
      untracked(() => void this.riskState.load(ref));
    });
    // The logical coupling is asked once its layer is on, then follows the displayed ref.
    effect(() => {
      const ref = this.repo.snapshot() && this.coChangeState.layer() ? this.repo.ref() : null;
      untracked(() => void this.coChangeState.load(ref));
    });
    effect(() => {
      const nodes = this.repo.snapshot()?.graph.nodes ?? [];
      const edges = this.coChangeState.layer()
        ? coChangeEdges(this.coChangeState.pairs(), nodes)
        : [];
      untracked(() => this.map.setCoChangeEdges(edges));
    });
    // The rules follow the range.
    effect(() => {
      const range = this.review.range();
      untracked(() => void this.ruleState.load(range));
    });
    // The overview follows the diff: it is reloaded each time a range is read.
    effect(() => {
      if (this.review.status() === 'ready') {
        const range = this.review.range();
        untracked(() => {
          void this.overview.load(range);
          void this.reading.load(range, this.review.diff()?.diff.base);
          void this.notes.load(range);
          void this.annotations.load();
        });
      }
    });
    // The note form belongs to the selection it was opened on.
    effect(() => {
      this.map.selectedNodeId();
      this.map.selectedEdge();
      untracked(() => this.notes.closeForm());
    });
  }

  private readonly pending = inject(PendingTasks);
  private readonly welcomeState = inject(WelcomeBusiness);
  private readonly reloadPage = inject(PAGE_RELOAD);
  /** Why the menu could not open a repository (the welcome screen shows its own). */
  protected readonly openError = this.welcomeState.error;

  private readonly groupsToReading = effect(() => {
    const groups = this.repeated();
    untracked(() => this.reading.setRepeated(groups));
  });

  ngOnInit(): void {
    void this.start();
  }

  /** Reads the repository, then its diff; nothing more while no repository is opened. */
  protected start(): Promise<void> {
    return this.repo.load().then(() => {
      if (this.repo.noSession()) return;
      const name = this.repo.repoName();
      if (name) {
        // The detached panels are an extra: the map works without them.
        void this.windows
          .start(name, (intent) => this.applyIntent(intent))
          .then(() => this.windows.trackGeometry())
          .catch(() => undefined);
      }
      // The page is stable once the map is drawn, not as soon as the diff is read.
      const done = this.pending.add();
      return this.review
        .load(this.repo.range())
        .then(() => {
          // A big repository: the review subgraph holds the changed files, shown without a zoom.
          const diff = this.review.diff();
          if (diff?.graph && diff.diff.nodes.length > 0 && isPartial(diff.graph)) {
            this.map.whenShown(() => this.map.setLevel(CHANGED_FILES_LEVEL));
          }
          this.diffSettled.set(true);
        })
        .finally(done);
    });
  }

  /** What a detached panel asks for: the main window applies it, the core records "seen". */
  private applyIntent(intent: UiIntent): void {
    switch (intent.kind) {
      case 'select':
        this.selectReading(intent.node);
        break;
      case 'mark-seen':
      case 'toggle-seen': {
        const { node } = intent;
        if (!this.reading.has(node)) break;
        if (intent.kind === 'toggle-seen' || !this.reading.isSeen(node)) this.reading.toggle(node);
        // The views read "seen" from the core: tell them once it is written.
        void this.reading.whenSaved().then(() => this.windows.republish());
        break;
      }
      case 'next':
        this.onReading('next');
        break;
    }
  }

  /** Opens the panel in its own window, or attaches it again. */
  protected togglePanel(panel: PanelId): void {
    if (this.windows.isDetached(panel)) void this.windows.attach(panel);
    else void this.windows.detach(panel);
  }

  /** The menu entry "Open a repository": folder picker, then the map of the chosen one. */
  protected async onOpenRepo(): Promise<void> {
    const wasOpen = !this.repo.noSession();
    if (!(await this.welcomeState.pickAndOpen())) return;
    // A map already shown holds the state of the previous repository: start the page again.
    if (wasOpen) this.reloadPage();
    else await this.start();
  }

  /** The menu entry "Open a workspace": folder picker, then the map of the chosen one. */
  protected async onOpenWorkspace(): Promise<void> {
    const wasOpen = !this.repo.noSession();
    if (!(await this.welcomeState.pickAndOpenWorkspace())) return;
    if (wasOpen) this.reloadPage();
    else await this.start();
  }

  /** The menu entry "Create a workspace": folder picker, then the new, empty workspace. */
  protected async onCreateWorkspace(): Promise<void> {
    const wasOpen = !this.repo.noSession();
    if (!(await this.welcomeState.pickAndCreateWorkspace())) return;
    if (wasOpen) this.reloadPage();
    else await this.start();
  }

  /** The menu entry "Add a repository to the workspace": folder picker, then the workspace again. */
  protected async onAddRepo(): Promise<void> {
    if (await this.welcomeState.pickAndAddRepo()) this.reloadPage();
  }

  /** The menu entry "Open this repository as a workspace": folder picker, then the workspace. */
  protected async onOpenAsWorkspace(): Promise<void> {
    const path = this.repo.meta()?.path;
    if (!path) return;
    if (await this.welcomeState.pickFolderAndOpenAsWorkspace(path)) this.reloadPage();
  }

  @HostListener('window:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.annotationsHelpOpen()) {
      this.annotationsHelpOpen.set(false);
      return;
    }
    if (event.key === 'Escape' && this.rangePicker.open()) {
      this.rangePicker.close();
      return;
    }
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const move = isTypingTarget(target) ? null : historyMove(event.key);
      if (move) {
        event.preventDefault();
        this.moveInHistory(move);
      }
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (isTypingTarget(target)) return;
    const action = actionForKey(event.key);
    if (!action) return;
    event.preventDefault();
    switch (action.type) {
      case 'level':
        this.map.setLevel(action.level);
        break;
      case 'search':
        this.searchInput()?.nativeElement.focus();
        break;
      case 'help':
        this.map.toggleHelp();
        break;
      case 'impact':
        this.impactState.toggleLayer();
        break;
      case 'range':
        this.rangePicker.openSide(action.side);
        break;
      case 'focus':
        this.review.setFocusLayer(!this.review.focusLayer());
        break;
      case 'reading':
        this.onReading(action.move);
        break;
      case 'back-to-entry':
        this.backToEntry();
        break;
      case 'note': {
        const line = this.hoveredLine();
        const current = this.map.selectedNodeId();
        if (line) this.notes.openForm(line.node, null, line.line);
        else if (current) this.notes.openForm(current);
        break;
      }
      case 'detach':
        this.togglePanel(action.panel);
        break;
      case 'escape':
        this.map.escape();
        break;
    }
  }

  protected setImpactLayer(on: boolean): void {
    this.impactState.setLayer(on);
    void this.impactState.load(this.map.selectedNodeId(), this.review.range());
  }

  protected onReading(move: 'next' | 'seen-next' | 'previous' | 'seen'): void {
    const current = this.map.selectedNodeId();
    if (this.reading.mode() === 'commit' && move !== 'seen') {
      if (move === 'seen-next') this.reading.markCommitSeenAndNext();
      else this.reading.stepCommit(move === 'previous' ? -1 : 1);
      return;
    }
    if (move === 'seen-next') {
      const next = this.reading.markSeenAndNext(
        current && this.reading.has(current) ? current : null,
      );
      if (next) this.selectReading(next);
      return;
    }
    if (move === 'seen') {
      if (!current) return;
      if (this.reading.has(current)) this.reading.toggle(current);
      else if (this.review.reviewMode() && !this.diffNodeIds().has(current))
        this.reading.toggleVerified(current);
      return;
    }
    const target = this.reading.stepByStep()
      ? this.reading.stepCurrent(move === 'next' ? 1 : -1)
      : this.reading.step(current, move === 'next' ? 1 : -1);
    if (target) this.selectReading(target);
  }

  protected selectRule(ruleId: string): void {
    const edge = faultyEdge(ruleId, this.violations());
    if (edge) this.map.selectFineEdge(edge);
  }

  private impactRange: string | null = null;

  /** The ids of the nodes the diff touches. */
  protected readonly diffNodeIds = computed(
    () => new Set((this.review.activeDiff()?.diff.nodes ?? []).map((n) => n.id)),
  );

  /** Where the selected node stands against the reading entry; null outside the review mode. */
  protected readonly orientation = computed(() => {
    const id = this.map.selectedNodeId();
    const snapshot = this.repo.snapshot();
    if (!id || !snapshot || !this.review.reviewMode() || !this.review.activeDiff()) return null;
    const where = whereAmI(snapshot.graph, this.diffNodeIds(), id, this.reading.entry());
    if (where.inDiff) {
      return {
        inDiff: true,
        hops: null,
        relation: null,
        key: 'review.orientation.inDiff',
        params: {},
      };
    }
    const entry = this.entryLabel();
    const known = where.hops !== null && where.relation !== null && entry !== null;
    return {
      inDiff: false,
      hops: where.hops,
      relation: where.relation,
      key: known ? `review.orientation.${where.relation}` : 'review.orientation.outOfDiff',
      params: { count: where.hops, name: entry?.name, position: entry?.count },
    };
  });

  /** "(3/14)" of the reading entry, for the orientation line and the back button. */
  protected readonly entryLabel = computed(() => {
    const entry = this.reading.entry();
    const position = this.reading.entryPosition();
    return entry && position
      ? { name: nodeLabel(entry), count: `${position.index}/${position.total}` }
      : null;
  });

  protected backToEntry(): void {
    const entry = this.reading.entry();
    if (entry) this.map.selectResult(entry);
  }

  /** The Display block of the left panel, folded until opened. */
  protected readonly displayOpen = signal(false);

  /** The stacked bar of the PR card: the non-empty statuses of the changed symbols. */
  protected readonly statusSegments = computed(() => {
    const counts = symbolStatusCounts(this.review.diff()?.diff.nodes ?? []);
    return (['added', 'modified', 'removed', 'moved'] as const)
      .map((status) => ({ status, count: counts[status] }))
      .filter((segment) => segment.count > 0);
  });

  /** The entry of the sticky bar: the selected one when it is listed, else the first unseen. */
  protected readonly barCurrent = computed<string | null>(() => {
    const selected = this.map.selectedNodeId();
    if (selected && this.reading.has(selected)) return selected;
    return this.reading.ids().find((id) => !this.reading.isSeen(id)) ?? null;
  });

  /** The entry of the sticky bar as read there: its place in the order and its short name. */
  protected readonly barLabel = computed<string | null>(() => {
    const id = this.barCurrent();
    if (!id) return null;
    return `${this.reading.ids().indexOf(id) + 1}. ${shortName(id)}`;
  });
  protected readonly barTitle = computed(() => {
    const id = this.barCurrent();
    return id ? nodeLabel(id) : '';
  });

  /** The commits of the range, for the figures line of the PR card. */
  protected readonly commitCount = computed(
    () => this.rangePicker.count() ?? this.reading.commitRows().length,
  );

  /** The system folder of an entry of the reading order, the key of its group. */
  protected readonly systemOf = computed(() => {
    const snapshot = this.repo.snapshot();
    return snapshot ? systemPathOf(snapshot.graph) : () => null;
  });

  /** The branch under the repository name; none while the working tree is the source. */
  protected readonly branchRef = computed(() => {
    const ref = this.repo.ref();
    return ref && ref !== 'WORKTREE' && ref !== 'INDEX' ? ref : null;
  });

  protected skipCurrent(): void {
    const target = this.reading.step(this.barCurrent(), 1);
    if (target) this.selectReading(target);
  }

  protected seenNextCurrent(): void {
    const current = this.barCurrent();
    if (!current) return;
    const next = this.reading.markSeenAndNext(current);
    if (next) this.selectReading(next);
  }

  /** Toggles the seen mark of the selected node: an entry of the order, else a verified caller. */
  protected markSelectedSeen(): void {
    const current = this.map.selectedNodeId();
    if (!current) return;
    if (this.reading.has(current)) this.reading.toggle(current);
    else if (this.review.reviewMode()) this.reading.toggleVerified(current);
  }

  protected markSeenAndNext(): void {
    const current = this.map.selectedNodeId();
    if (!current || !this.reading.has(current)) return;
    const next = this.reading.markSeenAndNext(current);
    if (next) this.selectReading(next);
  }

  protected onQuery(value: string): void {
    this.query.set(value);
    this.activeIndex.set(0);
    this.searchOpen.set(true);
  }

  protected onSearchKey(event: KeyboardEvent): void {
    const count = this.results().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (count > 0) this.activeIndex.set((this.activeIndex() + 1) % count);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count > 0) this.activeIndex.set((this.activeIndex() + count - 1) % count);
        break;
      case 'Enter': {
        event.preventDefault();
        const result = this.results()[this.activeIndex()];
        if (result) this.pick(result.id);
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.query.set('');
        this.searchOpen.set(false);
        this.searchInput()?.nativeElement.blur();
        break;
    }
  }

  /** An entry point is selected and its flow traced: what it reaches, down to the externals. */
  protected traceEntryPoint(id: string): void {
    this.impactState.setDirection('dependencies');
    this.map.selectResult(id);
  }

  private async askCore(query: string): Promise<void> {
    // What the core said of an earlier typing of the query may be out of date (a reload since).
    this.found.set(null);
    const results = await this.subgraph.search(query, this.review.range());
    if (results && query === this.query()) this.found.set({ query, results });
  }

  protected pick(id: string): void {
    void this.subgraph.reveal(id);
    this.query.set('');
    this.searchOpen.set(false);
    this.searchInput()?.nativeElement.blur();
  }

  /** `key_one` for a count of 1, else `key`: the pipe does not pick the singular on its own. */
  protected plural(key: string, count: number): string {
    return this.language.t(count === 1 ? `${key}_one` : key, { count });
  }

  protected openUsage(usage: { file: string; line: number }): void {
    this.map.selectResult(usage.file);
    this.usageFocus.set(usage);
  }

  protected clearSelection(): void {
    this.map.clearBundleSelection();
    this.map.deselectNode();
    this.map.clearEdgeSelection();
    this.usageFocus.set(null);
  }

  protected bundleTitle(bundle: EdgeBundle): string {
    return this.language.t(bundle.end === 'in' ? 'map.bundle.titleIn' : 'map.bundle.titleOut', {
      count: bundle.count,
      box: this.map.label(bundle.box),
    });
  }

  protected edgeTitle(edge: AggregatedEdge): string {
    return edgeTooltip(
      edge,
      (id) => this.map.label(id),
      (count) =>
        this.language.t(count === 1 ? 'map.edges.links_one' : 'map.edges.links', { count }),
    );
  }

  /** The back / forward buttons of a mouse (buttons 4 and 5). */
  @HostListener('window:mouseup', ['$event'])
  protected onMouseButton(event: MouseEvent): void {
    const move = mouseHistoryMove(event.button);
    if (!move) return;
    event.preventDefault();
    this.moveInHistory(move);
  }

  /** A linked identifier of the code: select and frame its node, or `Ctrl` + click: queue it. */
  protected onCodeReference(click: { target: string; keepReading: boolean }): void {
    if (click.keepReading) this.map.queueVisit(click.target);
    else this.map.selectResult(click.target);
  }

  /** `Shift` + click on a node: the path from the selection to it. */
  protected onPathTo(target: string): void {
    const from = this.map.selectedNodeId();
    if (!from || from === target) return;
    void this.pathState.load(from, target, this.impactState.followHttp(), this.review.range());
  }

  private moveInHistory(move: 'back' | 'forward'): void {
    if (move === 'back') this.map.goBack();
    else this.map.goForward();
  }

  @HostListener('window:focus')
  protected onWindowFocus(): void {
    void this.reloader.onWindowFocus();
  }

  @HostListener('window:resize')
  protected onWindowResize(): void {
    this.panels.windowResized();
  }

  protected onLanguageChange(code: LanguageCode): void {
    this.language.use(code);
  }

  protected resetPanel(side: 'left' | 'right'): void {
    this.panels.reset(side);
    this.renderNow();
  }

  protected toggleRightWide(): void {
    this.panels.toggleRightWide();
    this.renderNow();
  }

  /** Panel widths follow the pointer at once, without waiting for the next scheduled render. */
  private renderNow(): void {
    this.cdr.detectChanges();
  }

  protected startDrag(side: 'left' | 'right', event: PointerEvent): void {
    event.preventDefault();
    document.body.classList.add('resizing');
    const move = (ev: PointerEvent) => {
      this.panels.drag(side, ev.clientX);
      this.renderNow();
    };
    const up = () => {
      document.body.classList.remove('resizing');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      this.panels.save();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
}
