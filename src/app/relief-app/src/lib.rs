//! Application layer: the use cases of relief over one opened repository.
//!
//! It sits above git, index, diff and adapters, which cannot call each other
//! (`relief-index` does not depend on `relief-diff`, query crates know no git),
//! and only calls those lower layers: it holds no diff rule of its own. The
//! caller (composition root) provides the detectors and adapters.

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};

use relief_adapter_api::{Detector, HttpCallSite, LanguageAdapter};
use relief_diff::{
    DiffOptions, SignatureTexts, attribute_edge_commits, diff_graphs_with_options,
    format_only_files, format_only_summary,
};
use relief_git::{CommitId, FileStatus, GitError, GitSource, ResolvedRange, RevSpec, TreeEntry};
use relief_index::{IndexedSnapshot, Indexer};
use relief_model::{
    CoChangePair, CoChangeResponse, CommitReadingEntry, CommitReadingResponse, DiffResponse,
    EdgeKind, FileChange, FileRename, GraphDiff, GraphSnapshot, ImpactDirection, ImpactResponse,
    ImpactedNode, MetaResponse, Metrics, MetricsResponse, NewReviewNote, NodeId, NodeKind,
    NodeStatus, NoteStatus, PathResponse, ReadingItem, ReadingOrderResponse, ReadingReason,
    ReviewNote, ReviewState, ReviewSummary, SearchHit, SearchResponse, SnapshotResponse, ViewState,
    WorkspaceMeta, WorkspaceRepoMeta,
};
use relief_rules::{Config, ConfigError, Rule, parse_config};

mod brief;
mod data_dir;
mod error;
mod launch;
mod range;
mod review_markdown;
mod union;
mod workspace;

pub use brief::{Annotation, AnnotationKind, AnnotationTarget, LaunchBrief};
pub use data_dir::{DataDir, DataDirEnv};
pub use error::AppError;
pub use launch::{LaunchRequest, RepoLaunch};
pub use range::{
    CoChangeRequest, CodeReferencesRequest, CodeRequest, CommitReadingRequest, DiffRequest,
    EdgeUsagesRequest, ImpactRequest, MetricsRequest, PathRequest, RangeSpec, ReadingOrderRequest,
    ReviewSummaryRequest, SearchRequest, Side, SnapshotRequest,
};
pub use relief_diff::Granularity;
pub use relief_model::{
    CodeReference, EdgeUsagesResponse, FileUsages, LogEntry, LogResponse, Settings,
};
pub use workspace::{Workspace, WorkspaceRepo};

/// What the import edges of one source file ask `edge_usages` to look for.
struct Wanted {
    file: NodeId,
    /// Names imported from the target, by name.
    bindings: Vec<String>,
    /// Files imported by default or as a namespace, by repository path.
    targets: Vec<String>,
}

impl Wanted {
    fn new(file: NodeId) -> Self {
        Self {
            file,
            bindings: Vec::new(),
            targets: Vec::new(),
        }
    }
}

/// Most usages an `edge_usages` answer lists, all files together.
pub const EDGE_USAGES_CAP: usize = 200;

const CONFIG_FILE: &str = "relief.config.yaml";
const DEFAULT_CHURN_DAYS: u32 = 90;
const DAY_SECONDS: i64 = 86_400;
const DEFAULT_CO_CHANGE_MIN_COMMITS: u32 = 2;
/// A commit touching more files than this (a mass refactor) says nothing about coupling.
const CO_CHANGE_MAX_FILES: usize = 30;

/// The rules of a repository and the text they come from.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, schemars::JsonSchema)]
pub struct RulesResponse {
    pub rules: Vec<Rule>,
    /// Text of `relief.config.yaml`; absent when the repository has none.
    pub source: Option<String>,
}

/// JSON Schema of [`RulesResponse`] (the `rules` command), pretty-printed, ending with a newline.
pub fn rules_response_schema() -> String {
    let mut json =
        serde_json::to_string_pretty(&schemars::schema_for!(RulesResponse)).unwrap_or_default();
    json.push('\n');
    json
}

/// JSON Schema of [`LaunchBrief`] (the `launch_brief` command), pretty-printed, ending with a newline.
pub fn launch_brief_schema() -> String {
    let mut json =
        serde_json::to_string_pretty(&schemars::schema_for!(LaunchBrief)).unwrap_or_default();
    json.push('\n');
    json
}

/// How a session is opened.
pub struct SessionOptions {
    /// Where the data folder is resolved from; nothing is written when absent.
    pub data_dir: Option<DataDirEnv>,
    /// Range shown by default; HEAD against the working tree when absent.
    pub range: Option<RangeSpec>,
    pub detectors: Vec<Box<dyn Detector>>,
    pub adapters: Vec<Box<dyn LanguageAdapter>>,
}

/// A diff with the snapshots it compares.
pub struct DiffAnalysis {
    pub base: GraphSnapshot,
    pub head: GraphSnapshot,
    pub diff: GraphDiff,
    pub renames: Vec<FileRename>,
    /// Short SHA of the base really compared.
    pub base_resolved: String,
    /// HTTP calls of the base and of the head, for the links between repositories.
    pub base_calls: Vec<HttpCallSite>,
    pub head_calls: Vec<HttpCallSite>,
    /// Cache warnings raised while indexing.
    pub warnings: Vec<String>,
}

impl DiffAnalysis {
    /// The API form of the diff.
    pub fn into_response(self) -> DiffResponse {
        DiffResponse {
            format_only: format_only_summary(&self.diff),
            format_only_paths: format_only_files(&self.diff)
                .into_iter()
                .map(|f| f.path)
                .collect(),
            renames: self.renames,
            diff: self.diff,
            base_resolved: self.base_resolved,
            graph: None,
        }
    }
}

/// The review state file: the range in clear next to its state.
#[derive(serde::Serialize, serde::Deserialize)]
struct StoredReviewState {
    range: String,
    #[serde(flatten)]
    state: ReviewState,
    #[serde(default)]
    notes: Vec<ReviewNote>,
    /// Fingerprints of the launch annotations marked as handled.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    annotations_done: Vec<String>,
}

/// The sides of a range typed as `A...B`, `A..B` or `REV`.
fn settings_of_range(text: &str) -> Option<Settings> {
    let (destination, source) = if let Some((a, b)) = text.split_once("...") {
        (a, b)
    } else if let Some((a, b)) = text.split_once("..") {
        (a, b)
    } else if matches!(text, "WORKTREE" | "INDEX") {
        return None;
    } else {
        (text, "WORKTREE")
    };
    Some(Settings {
        source: source.to_owned(),
        destination: destination.to_owned(),
    })
}

fn reading_reason(reason: relief_diff::ReadingReason) -> ReadingReason {
    use relief_diff::ReadingReason as R;
    match reason {
        R::BreakingSignature => ReadingReason::BreakingSignature,
        R::ModifiedSignature => ReadingReason::ModifiedSignature,
        R::Violation => ReadingReason::Violation,
        R::New => ReadingReason::New,
        R::Removed => ReadingReason::Removed,
        R::MovedIdentical => ReadingReason::MovedIdentical,
        R::Lines { added, removed } => ReadingReason::Lines { added, removed },
    }
}

/// A repository opened for analysis. It remembers the snapshots of real
/// commits; the working tree and the index are recomputed on each call.
pub struct Session {
    path: PathBuf,
    name: String,
    range: Option<RangeSpec>,
    indexer: Indexer,
    data_dir: Option<DataDir>,
    workspace: Option<Workspace>,
    /// The comparisons changed in session, by repository: (source, destination, direct).
    comparisons: Mutex<HashMap<String, (String, String, bool)>>,
    memory: Mutex<HashMap<String, IndexedSnapshot>>,
    indexed: AtomicUsize,
    launch_warnings: Vec<String>,
    brief: Option<LaunchBrief>,
}

impl std::fmt::Debug for Session {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Session")
            .field("path", &self.path)
            .field("range", &self.range)
            .finish_non_exhaustive()
    }
}

/// Name of the repository directory at `path`.
fn repo_name(path: &Path) -> String {
    path.canonicalize()
        .ok()
        .and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned()))
        .unwrap_or_else(|| "repo".to_owned())
}

/// The most frequent author; the first in alphabetical order on a tie.
fn majority(authors: &[&str]) -> Option<String> {
    let mut counts: std::collections::BTreeMap<&str, usize> = std::collections::BTreeMap::new();
    for author in authors {
        *counts.entry(author).or_default() += 1;
    }
    let best = counts.values().copied().max()?;
    counts
        .into_iter()
        .find(|(_, n)| *n == best)
        .map(|(a, _)| a.to_owned())
}

/// The default destination of a repository, in a single repository as in a workspace: `main`,
/// else `master`, else its current branch, else `HEAD` (a detached HEAD has no branch name).
pub(crate) fn default_destination(git: &GitSource) -> Result<String, AppError> {
    let branches = git.branches()?;
    for name in ["main", "master"] {
        if branches.iter().any(|b| b == name) {
            return Ok(name.to_owned());
        }
    }
    Ok(git.current_branch().unwrap_or_else(|| "HEAD".to_owned()))
}

fn is_virtual(commit: &CommitId) -> bool {
    matches!(commit.to_string().as_str(), "WORKTREE" | "INDEX")
}

fn cache_warnings(snapshot: &IndexedSnapshot) -> impl Iterator<Item = String> + '_ {
    snapshot
        .meta
        .warnings
        .iter()
        .filter(|w| w.starts_with("cache "))
        .cloned()
}

impl Session {
    /// Opens the repository at `path` and checks the opening range.
    pub fn open(path: &Path, options: SessionOptions) -> Result<Self, AppError> {
        let source = GitSource::open(path)?;
        let name = repo_name(path);
        let mut indexer = Indexer::new(&name).with_detectors(options.detectors);
        for adapter in options.adapters {
            indexer = indexer.with_adapter(adapter);
        }
        let data_dir = match &options.data_dir {
            Some(env) => Some(DataDir::open(path, env)?),
            None => None,
        };
        if let Some(data) = &data_dir {
            indexer = indexer.with_cache(data.cache_dir());
        }
        let session = Self {
            path: path.to_path_buf(),
            name,
            range: options.range,
            indexer,
            data_dir,
            workspace: None,
            comparisons: Mutex::new(HashMap::new()),
            memory: Mutex::new(HashMap::new()),
            indexed: AtomicUsize::new(0),
            launch_warnings: Vec::new(),
            brief: None,
        };
        session.sides(&source, None)?;
        Ok(session)
    }

    /// Opens the workspace at `path` (its `.relief.json` file or its folder). The data folder is
    /// the `.relief/` next to the file; the repositories are checked but never written.
    pub fn open_workspace(path: &Path, options: SessionOptions) -> Result<Self, AppError> {
        let workspace = Workspace::open(path)?;
        for repo in &workspace.repos {
            let path = workspace.path_of(repo);
            GitSource::open(&path)?;
            Workspace::check_outside(workspace.dir(), &path)?;
        }
        let mut indexer = Indexer::new(&workspace.name).with_detectors(options.detectors);
        for adapter in options.adapters {
            indexer = indexer.with_adapter(adapter);
        }
        let data_dir = match &options.data_dir {
            Some(env) => Some(DataDir::open_workspace(
                workspace.dir(),
                &workspace.name,
                env,
            )?),
            None => None,
        };
        if let Some(data) = &data_dir {
            indexer = indexer.with_cache(data.cache_dir());
        }
        Ok(Self {
            path: workspace.dir().to_path_buf(),
            name: workspace.name.clone(),
            range: options.range,
            indexer,
            data_dir,
            workspace: Some(workspace),
            comparisons: Mutex::new(HashMap::new()),
            memory: Mutex::new(HashMap::new()),
            indexed: AtomicUsize::new(0),
            launch_warnings: Vec::new(),
            brief: None,
        })
    }

    /// Like `open`, with the launch request of `relief` applied: the opening range is its
    /// positional range, else `destination...source` (`..` with `direct`).
    pub fn open_with(
        path: &Path,
        mut options: SessionOptions,
        request: &LaunchRequest,
    ) -> Result<Self, AppError> {
        if let Some(name) = request.repo_names().first() {
            return Err(AppError::Workspace(format!(
                "--repo '{name}' needs a workspace: {} is a single repository",
                path.display()
            )));
        }
        if let Some(range) = request.range() {
            options.range = Some(RangeSpec::parse(range)?);
        } else if !request.is_empty() {
            let git = GitSource::open(path)?;
            let exists = |name: &str| git.resolve(name).is_ok();
            match request.resolve(&repo_name(path), &exists) {
                RepoLaunch::Default => {}
                RepoLaunch::Missing(names) => {
                    return Err(AppError::UnknownRef(format!(
                        "no such ref: {}",
                        names.join(", ")
                    )));
                }
                RepoLaunch::Compare {
                    source,
                    destination,
                    direct,
                } => {
                    let destination = match destination {
                        Some(d) => d,
                        None => default_destination(&git)?,
                    };
                    let source = source.unwrap_or_else(|| "WORKTREE".to_owned());
                    let dots = if direct { ".." } else { "..." };
                    options.range =
                        Some(RangeSpec::parse(&format!("{destination}{dots}{source}"))?);
                }
            }
        }
        Self::open(path, options)
    }

    /// Like `open_workspace`, with the launch request of `relief` applied: the comparison of
    /// each repository is set for the session only. A repository where no name given exists keeps
    /// its comparison and gets a line in `launch_warnings`.
    pub fn open_workspace_with(
        path: &Path,
        mut options: SessionOptions,
        request: &LaunchRequest,
    ) -> Result<Self, AppError> {
        if let Some(range) = request.range() {
            options.range = Some(RangeSpec::parse(range)?);
        }
        let mut session = Self::open_workspace(path, options)?;
        let rows = session.repo_comparisons();
        for name in request.repo_names() {
            if !rows.iter().any(|r| r.name == name) {
                return Err(AppError::Workspace(format!(
                    "--repo '{name}' is not in the workspace"
                )));
            }
        }
        let mut warnings = Vec::new();
        let members: Vec<(String, GitSource)> = match &session.workspace {
            Some(workspace) => workspace
                .repos
                .iter()
                .map(|r| Ok((r.name.clone(), GitSource::open(&workspace.path_of(r))?)))
                .collect::<Result<_, AppError>>()?,
            None => Vec::new(),
        };
        for row in &rows {
            let Some((_, git)) = members.iter().find(|(n, _)| *n == row.name) else {
                continue;
            };
            let exists = |name: &str| git.resolve(name).is_ok();
            match request.resolve(&row.name, &exists) {
                RepoLaunch::Default => {}
                RepoLaunch::Missing(names) => warnings.push(format!(
                    "{}: none of {} exists, keeping its default comparison",
                    row.name,
                    names.join(", ")
                )),
                RepoLaunch::Compare {
                    source,
                    destination,
                    direct,
                } => {
                    let source = source.unwrap_or_else(|| "WORKTREE".to_owned());
                    let destination = destination.unwrap_or_else(|| row.destination.clone());
                    session.set_repo_comparison_mode(
                        &row.name,
                        &source,
                        &destination,
                        direct,
                        false,
                    )?;
                }
            }
        }
        session.launch_warnings = warnings;
        Ok(session)
    }

    /// Like `open_with`, with the annotations given at launch attached.
    pub fn open_with_brief(
        path: &Path,
        options: SessionOptions,
        request: &LaunchRequest,
        brief: LaunchBrief,
    ) -> Result<Self, AppError> {
        let mut session = Self::open_with(path, options, request)?;
        session.attach_brief(brief)?;
        Ok(session)
    }

    /// Like `open_workspace_with`, with the annotations given at launch attached.
    pub fn open_workspace_with_brief(
        path: &Path,
        options: SessionOptions,
        request: &LaunchRequest,
        brief: LaunchBrief,
    ) -> Result<Self, AppError> {
        let mut session = Self::open_workspace_with(path, options, request)?;
        session.attach_brief(brief)?;
        Ok(session)
    }

    /// Resolves the targets of `brief` on the source side; the ones not found get a warning line.
    fn attach_brief(&mut self, mut brief: LaunchBrief) -> Result<(), AppError> {
        let graph = if self.workspace.is_some() {
            self.workspace_snapshot()?.graph
        } else {
            let source = self.git()?;
            let head = self.sides(&source, None)?.new;
            self.indexed_snapshot(&source, &head)?.graph
        };
        let warnings = brief.resolve(&graph, self.workspace.is_some());
        self.launch_warnings.extend(warnings);
        self.brief = Some(brief);
        Ok(())
    }

    /// The annotations given at launch, resolved, with their handled state; none without any.
    pub fn launch_brief(&self) -> Option<LaunchBrief> {
        let mut brief = self.brief.clone()?;
        let done = self
            .read_stored_review(&self.brief_range())
            .map(|stored| stored.annotations_done)
            .unwrap_or_default();
        for annotation in &mut brief.annotations {
            annotation.done = done.contains(&annotation.fingerprint());
        }
        Some(brief)
    }

    /// Marks the annotation `index` as handled or not, in the review state of the comparison.
    pub fn set_annotation_done(&self, index: u32, done: bool) -> Result<(), AppError> {
        let range = self.brief_range();
        let mut stored = self.read_stored_review(&range)?;
        let fingerprint = self
            .brief
            .as_ref()
            .and_then(|b| b.annotations.iter().find(|a| a.index == index))
            .map(Annotation::fingerprint)
            .ok_or_else(|| AppError::LaunchOptions(format!("no annotation {index}")))?;
        stored.annotations_done.retain(|f| *f != fingerprint);
        if done {
            stored.annotations_done.push(fingerprint);
        }
        self.write_stored_review(&range, &stored)
    }

    /// The range whose review state holds the annotations' handled state.
    fn brief_range(&self) -> RangeSpec {
        self.range.clone().unwrap_or_else(RangeSpec::worktree)
    }

    /// One line per workspace repository that kept its default comparison because no name given
    /// at launch exists in it.
    pub fn launch_warnings(&self) -> Vec<String> {
        self.launch_warnings.clone()
    }

    /// The workspace file, when the session is a workspace.
    pub fn workspace_file(&self) -> Option<&Path> {
        self.workspace.as_ref().map(Workspace::file)
    }

    /// The git source of the repository; a workspace has none (see `Session::locate` for the
    /// repository serving a prefixed id), so the use cases without a workspace version refuse it.
    fn git(&self) -> Result<GitSource, AppError> {
        if self.workspace.is_some() {
            return Err(AppError::Workspace(
                "this operation is not available on a workspace yet".to_owned(),
            ));
        }
        Ok(GitSource::open(&self.path)?)
    }

    /// The data folder, when the session writes one.
    pub fn data_dir(&self) -> Option<&DataDir> {
        self.data_dir.as_ref()
    }

    /// Number of indexings really done (memory hits excluded).
    pub fn indexed_count(&self) -> usize {
        self.indexed.load(Ordering::SeqCst)
    }

    /// Repository name, opening range, branches and tags.
    pub fn meta(&self) -> MetaResponse {
        let source = if self.workspace.is_some() {
            None
        } else {
            GitSource::open(&self.path).ok()
        };
        MetaResponse {
            repo: self.name.clone(),
            path: Some(self.path.to_string_lossy().into_owned()),
            range: self.range.as_ref().map(|r| r.text().to_owned()),
            branches: source
                .as_ref()
                .and_then(|s| s.branches().ok())
                .unwrap_or_default(),
            tags: source
                .as_ref()
                .and_then(|s| s.tags().ok())
                .unwrap_or_default(),
            workspace: self.workspace.as_ref().map(|w| WorkspaceMeta {
                repos: w
                    .repos
                    .iter()
                    .map(|r| WorkspaceRepoMeta {
                        name: r.name.clone(),
                        labels: r.labels.clone(),
                    })
                    .collect(),
            }),
        }
    }

    /// The architecture rules of the head side of `range`, with the source text of the file.
    pub fn rules(&self, range: &RangeSpec) -> Result<RulesResponse, AppError> {
        let source = self.git()?;
        let head = self.sides(&source, Some(range))?.new;
        match self.read_config(&source, &head)? {
            None => Ok(RulesResponse {
                rules: Vec::new(),
                source: None,
            }),
            Some((text, config)) => Ok(RulesResponse {
                rules: config.map_err(|e| AppError::Config(e.to_string()))?.rules,
                source: Some(text),
            }),
        }
    }

    /// The text of `relief.config.yaml` at `commit` and its analysis, when the file exists.
    #[allow(clippy::type_complexity)]
    fn read_config(
        &self,
        source: &GitSource,
        commit: &CommitId,
    ) -> Result<Option<(String, Result<Config, ConfigError>)>, AppError> {
        let entries = source.list_tree(commit)?;
        let Some(entry) = entries.iter().find(|e| e.path == CONFIG_FILE) else {
            return Ok(None);
        };
        let bytes = source.read_blob(&entry.blob)?;
        let config = parse_config(&bytes);
        Ok(Some((String::from_utf8_lossy(&bytes).into_owned(), config)))
    }

    /// The graph of a ref (or `WORKTREE` / `INDEX`).
    pub fn snapshot(&self, request: &SnapshotRequest) -> Result<SnapshotResponse, AppError> {
        let indexed = if self.workspace.is_some() {
            // A workspace reads each repository at its own source: `rev` is ignored.
            self.workspace_snapshot()?
        } else {
            let source = self.git()?;
            let commit = self.resolve(&source, &request.rev)?;
            let indexed = self.indexed_snapshot(&source, &commit)?;
            SnapshotResponse {
                graph: indexed.graph,
                meta: indexed.meta,
            }
        };
        let graph = match request.budget {
            Some(budget) => relief_diff::budgeted(&indexed.graph, budget, &request.expand),
            None => indexed.graph,
        };
        Ok(SnapshotResponse {
            graph,
            meta: indexed.meta,
        })
    }

    /// The diff of a range; with a budget, also the head subgraph of the review.
    pub fn diff(&self, request: &DiffRequest) -> Result<DiffResponse, AppError> {
        let analysed = self.analyse(request)?;
        let graph = request.budget.map(|budget| {
            let changed: Vec<NodeId> = analysed
                .diff
                .nodes
                .iter()
                .filter(|c| !matches!(c.status, NodeStatus::Removed))
                .map(|c| c.id.clone())
                .collect();
            relief_diff::review_subgraph(&analysed.head, budget, &changed, &request.expand)
        });
        let mut response = analysed.into_response();
        response.graph = graph;
        Ok(response)
    }

    /// The nodes of the head snapshot of a range whose name matches `query`, best match first.
    pub fn search(&self, request: &SearchRequest) -> Result<SearchResponse, AppError> {
        let graph = if self.workspace.is_some() {
            self.workspace_snapshot()?.graph
        } else {
            let source = self.git()?;
            let head = self.sides(&source, request.range.as_ref())?.new;
            self.indexed_snapshot(&source, &head)?.graph
        };
        let hits = relief_diff::rank_search(&graph, &request.query, request.limit)
            .into_iter()
            .filter_map(|id| {
                let kind = graph.nodes().iter().find(|n| n.id == id)?.kind;
                Some(SearchHit { id, kind })
            })
            .collect();
        Ok(SearchResponse { hits })
    }

    /// The diff of a range with the snapshots it compares and the cache warnings.
    pub fn analyse(&self, request: &DiffRequest) -> Result<DiffAnalysis, AppError> {
        if self.workspace.is_some() {
            return self.workspace_analysis();
        }
        let source = self.git()?;
        let sides = self.sides(&source, request.range.as_ref())?;
        self.analyse_sides(&source, &sides)
    }

    /// Reading aids of a range: signature verdicts with callers, couplings, violations.
    pub fn review_summary(
        &self,
        request: &ReviewSummaryRequest,
    ) -> Result<ReviewSummary, AppError> {
        if self.workspace.is_some() {
            let analysed = self.workspace_analysis()?;
            return Ok(relief_diff::review_summary(
                &analysed.base,
                &analysed.head,
                &analysed.diff,
                &analysed.renames,
            ));
        }
        let source = self.git()?;
        let sides = self.sides(&source, request.range.as_ref())?;
        let analysed = self.analyse_sides(&source, &sides)?;
        let mut summary = relief_diff::review_summary(
            &analysed.base,
            &analysed.head,
            &analysed.diff,
            &analysed.renames,
        );
        if let Some(config) = self
            .read_config(&source, &sides.new)?
            .and_then(|(_, c)| c.ok())
        {
            summary.violations = relief_rules::violations(&config, &analysed.head, &analysed.diff);
        }
        Ok(summary)
    }

    /// The changed files or symbols of a range, dependencies first.
    pub fn reading_order(
        &self,
        request: &ReadingOrderRequest,
    ) -> Result<ReadingOrderResponse, AppError> {
        let analysed = self.analyse_range(request.range.as_ref())?;
        let items = relief_diff::reading_order(&analysed.diff, &analysed.head, request.granularity)
            .into_iter()
            .map(|item| ReadingItem {
                id: item.id,
                reasons: item.reasons.into_iter().map(reading_reason).collect(),
            })
            .collect();
        Ok(ReadingOrderResponse { items })
    }

    /// The first-parent history of `rev`, newest first, keeping the commits whose SHA starts with
    /// `query` or whose subject contains it (case-insensitive), at most `limit`.
    pub fn log(
        &self,
        rev: &str,
        limit: usize,
        query: Option<&str>,
    ) -> Result<Vec<LogEntry>, AppError> {
        if self.workspace.is_some() {
            return self.workspace_log(limit, query);
        }
        let source = self.git()?;
        let head = source.resolve(rev)?;
        Self::log_of(&source, &head, limit, query)
    }

    fn log_of(
        source: &GitSource,
        head: &CommitId,
        limit: usize,
        query: Option<&str>,
    ) -> Result<Vec<LogEntry>, AppError> {
        let query = query.map(str::trim).filter(|q| !q.is_empty());
        let needle = query.map(str::to_lowercase);
        let items = source.first_parent_log(head, limit, |item| match &needle {
            None => true,
            Some(q) => {
                item.id.to_string().starts_with(q) || item.subject.to_lowercase().contains(q)
            }
        })?;
        Ok(items
            .into_iter()
            .map(|item| LogEntry {
                sha: item.id.to_string(),
                short: item.short,
                subject: item.subject,
                author: item.author,
                time: item.date,
                repo: None,
            })
            .collect())
    }

    /// The reading list of each commit of a range, oldest first: the diff of a
    /// commit is taken against the previous commit (the base for the first).
    pub fn commit_reading(
        &self,
        request: &CommitReadingRequest,
    ) -> Result<CommitReadingResponse, AppError> {
        if self.workspace.is_some() {
            return self.workspace_commit_reading();
        }
        let source = self.git()?;
        let sides = self.sides(&source, request.range.as_ref())?;
        Ok(CommitReadingResponse {
            commits: self.commit_reading_in(&source, &sides)?,
        })
    }

    fn commit_reading_in(
        &self,
        source: &GitSource,
        sides: &ResolvedRange,
    ) -> Result<Vec<CommitReadingEntry>, AppError> {
        let log = source.log(sides)?;
        let mut steps = Vec::new();
        let mut parent = sides.old.clone();
        for info in &log {
            let step = ResolvedRange {
                old: parent,
                new: info.id.clone(),
            };
            let analysed = self.analyse_sides(source, &step)?;
            steps.push((analysed.diff, analysed.head));
            parent = info.id.clone();
        }
        let commits = log
            .iter()
            .zip(relief_diff::reading_by_commit(&steps))
            .map(|(info, reading)| CommitReadingEntry {
                commit: info.id.to_string(),
                short: info.short.clone(),
                message: info.message.lines().next().unwrap_or_default().to_owned(),
                files: reading
                    .files
                    .into_iter()
                    .map(|item| ReadingItem {
                        id: item.id,
                        reasons: item.reasons.into_iter().map(reading_reason).collect(),
                    })
                    .collect(),
                other_files: reading.other_files,
                repo: None,
            })
            .collect();
        Ok(commits)
    }

    /// What the reviewer marked as seen in a range; empty when never saved.
    pub fn review_state(&self, range: &RangeSpec) -> Result<ReviewState, AppError> {
        Ok(self.read_stored_review(range)?.state)
    }

    /// Saves the review state of a range (temporary file, then `rename`); the notes are kept.
    pub fn set_review_state(&self, range: &RangeSpec, state: &ReviewState) -> Result<(), AppError> {
        let mut stored = self.read_stored_review(range)?;
        stored.state = state.clone();
        self.write_stored_review(range, &stored)
    }

    /// How the repository is shown (hidden nodes), whatever the range; the default when never saved.
    pub fn view_state(&self) -> Result<ViewState, AppError> {
        let file = self.view_state_file()?;
        match fs::read_to_string(&file) {
            Ok(text) => serde_json::from_str(&text)
                .map_err(|e| AppError::DataDir(format!("cannot read {}: {e}", file.display()))),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(ViewState::default()),
            Err(e) => Err(AppError::DataDir(format!(
                "cannot read {}: {e}",
                file.display()
            ))),
        }
    }

    /// Saves the view state (temporary file, then `rename`).
    pub fn set_view_state(&self, state: &ViewState) -> Result<(), AppError> {
        let file = self.view_state_file()?;
        let io =
            |e: std::io::Error| AppError::DataDir(format!("cannot write {}: {e}", file.display()));
        if let Some(dir) = file.parent() {
            fs::create_dir_all(dir).map_err(io)?;
        }
        let text = serde_json::to_string_pretty(state)
            .map_err(|e| AppError::DataDir(format!("cannot write {}: {e}", file.display())))?;
        let tmp = file.with_extension(format!("json.{}.tmp", std::process::id()));
        fs::write(&tmp, text).map_err(io)?;
        fs::rename(&tmp, &file).map_err(io)
    }

    fn view_state_file(&self) -> Result<PathBuf, AppError> {
        let data = self.data_dir.as_ref().ok_or(AppError::NoDataDir)?;
        Ok(data.state_dir().join("view.json"))
    }

    /// The review notes of a range, in creation order.
    pub fn review_notes(&self, range: &RangeSpec) -> Result<Vec<ReviewNote>, AppError> {
        Ok(self.read_stored_review(range)?.notes)
    }

    /// The Markdown of the review of a range: progress, signals and notes (the resolved ones
    /// only when `include_resolved`).
    pub fn review_markdown(
        &self,
        range: &RangeSpec,
        include_resolved: bool,
    ) -> Result<String, AppError> {
        let stored = self.read_stored_review(range)?;
        let summary = self.review_summary(&ReviewSummaryRequest {
            range: Some(range.clone()),
        })?;
        let order = |granularity| {
            self.reading_order(&ReadingOrderRequest {
                range: Some(range.clone()),
                granularity,
            })
        };
        let files = order(relief_diff::Granularity::File)?.items;
        let symbols = order(relief_diff::Granularity::Symbol)?.items;
        let seen = |id: &NodeId| stored.state.seen.contains(id);
        let seen_files = files
            .iter()
            .filter(|f| {
                let own: Vec<&ReadingItem> =
                    symbols.iter().filter(|s| s.id.file_id() == f.id).collect();
                if own.is_empty() {
                    seen(&f.id)
                } else {
                    own.iter().all(|s| seen(&s.id))
                }
            })
            .count();
        let notes: Vec<ReviewNote> = stored
            .notes
            .into_iter()
            .filter(|n| include_resolved || n.status == NoteStatus::Open)
            .collect();
        Ok(review_markdown::format_review(
            range.text(),
            review_markdown::Progress {
                seen: seen_files,
                total: files.len(),
            },
            &summary,
            &notes,
        ))
    }

    /// Adds an open note to a range.
    pub fn add_review_note(
        &self,
        range: &RangeSpec,
        note: NewReviewNote,
    ) -> Result<ReviewNote, AppError> {
        let mut stored = self.read_stored_review(range)?;
        let id = stored.notes.iter().map(|n| n.id).max().map_or(1, |m| m + 1);
        let note = ReviewNote {
            id,
            node: note.node,
            to: note.to,
            line: note.line,
            kind: note.kind,
            status: NoteStatus::Open,
            text: note.text,
        };
        stored.notes.push(note.clone());
        self.write_stored_review(range, &stored)?;
        Ok(note)
    }

    /// Replaces the note with the same id.
    pub fn update_review_note(&self, range: &RangeSpec, note: &ReviewNote) -> Result<(), AppError> {
        let mut stored = self.read_stored_review(range)?;
        let slot = stored
            .notes
            .iter_mut()
            .find(|n| n.id == note.id)
            .ok_or(AppError::NoteNotFound(note.id))?;
        *slot = note.clone();
        self.write_stored_review(range, &stored)
    }

    /// Removes the note with this id.
    pub fn delete_review_note(&self, range: &RangeSpec, id: u32) -> Result<(), AppError> {
        let mut stored = self.read_stored_review(range)?;
        let before = stored.notes.len();
        stored.notes.retain(|n| n.id != id);
        if stored.notes.len() == before {
            return Err(AppError::NoteNotFound(id));
        }
        self.write_stored_review(range, &stored)
    }

    fn read_stored_review(&self, range: &RangeSpec) -> Result<StoredReviewState, AppError> {
        let file = self.review_state_file(range)?;
        match fs::read_to_string(&file) {
            Ok(text) => serde_json::from_str(&text)
                .map_err(|e| AppError::DataDir(format!("cannot read {}: {e}", file.display()))),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(StoredReviewState {
                range: range.text().to_owned(),
                state: ReviewState::default(),
                notes: Vec::new(),
                annotations_done: Vec::new(),
            }),
            Err(e) => Err(AppError::DataDir(format!(
                "cannot read {}: {e}",
                file.display()
            ))),
        }
    }

    fn write_stored_review(
        &self,
        range: &RangeSpec,
        stored: &StoredReviewState,
    ) -> Result<(), AppError> {
        let file = self.review_state_file(range)?;
        let io =
            |e: std::io::Error| AppError::DataDir(format!("cannot write {}: {e}", file.display()));
        if let Some(dir) = file.parent() {
            fs::create_dir_all(dir).map_err(io)?;
        }
        let text = serde_json::to_string_pretty(stored)
            .map_err(|e| AppError::DataDir(format!("cannot write {}: {e}", file.display())))?;
        let tmp = file.with_extension(format!("json.{}.tmp", std::process::id()));
        fs::write(&tmp, text).map_err(io)?;
        fs::rename(&tmp, &file).map_err(io)
    }

    /// The comparison to start from: the opening range, else the saved defaults, else the
    /// working tree against `main` (or the default branch of the repository).
    pub fn settings(&self) -> Result<Settings, AppError> {
        if let Some(range) = &self.range
            && let Some(settings) = settings_of_range(range.text())
        {
            return Ok(settings);
        }
        if let Some(data) = &self.data_dir {
            let file = data.root().join("settings.json");
            // A missing, unreadable or corrupt file gives the computed defaults.
            if let Some(saved) = fs::read_to_string(&file)
                .ok()
                .and_then(|text| serde_json::from_str::<Settings>(&text).ok())
            {
                return Ok(saved);
            }
        }
        Ok(Settings {
            source: "WORKTREE".to_owned(),
            destination: default_destination(&self.git()?)?,
        })
    }

    /// Saves the default comparison in `settings.json` (temporary file, then `rename`).
    pub fn set_settings(&self, settings: &Settings) -> Result<(), AppError> {
        let data = self.data_dir.as_ref().ok_or(AppError::NoDataDir)?;
        let file = data.root().join("settings.json");
        let io =
            |e: std::io::Error| AppError::DataDir(format!("cannot write {}: {e}", file.display()));
        let text = serde_json::to_string_pretty(settings)
            .map_err(|e| AppError::DataDir(format!("cannot write {}: {e}", file.display())))?;
        let tmp = file.with_extension(format!("json.{}.tmp", std::process::id()));
        fs::write(&tmp, text).map_err(io)?;
        fs::rename(&tmp, &file).map_err(io)
    }

    fn review_state_file(&self, range: &RangeSpec) -> Result<PathBuf, AppError> {
        let data = self.data_dir.as_ref().ok_or(AppError::NoDataDir)?;
        // FNV-1a: stable across runs and platforms.
        let hash = range.text().bytes().fold(0xcbf29ce484222325_u64, |h, b| {
            (h ^ u64::from(b)).wrapping_mul(0x100000001b3)
        });
        Ok(data
            .state_dir()
            .join("review")
            .join(format!("{hash:016x}.json")))
    }

    /// The symbols reached from the seeds in the head of a range, with their
    /// path, whether a test reaches them and whether the range left them untouched.
    pub fn impact(&self, request: &ImpactRequest) -> Result<ImpactResponse, AppError> {
        let analysed = self.analyse_range(request.range.as_ref())?;
        let direction = match request.direction {
            ImpactDirection::Callers => relief_diff::Direction::Callers,
            ImpactDirection::Dependencies => relief_diff::Direction::Dependencies,
        };
        let options = relief_diff::ImpactOptions {
            max_depth: request.max_depth,
            follow_http: request.follow_http,
        };
        let reached = relief_diff::impact(&analysed.head, &request.seeds, direction, &options);
        let untouched: HashSet<NodeId> = relief_diff::out_of_diff(&analysed.diff, &reached)
            .into_iter()
            .map(|r| r.node)
            .collect();
        Ok(ImpactResponse {
            reached: reached
                .into_iter()
                .map(|r| ImpactedNode {
                    out_of_diff: untouched.contains(&r.node),
                    node: r.node,
                    depth: r.depth,
                    via: r.via,
                    kind: r.kind,
                    tested: r.tested,
                })
                .collect(),
        })
    }

    /// The shortest dependency path between two nodes in the head of a range. A file or a
    /// module stands for the symbols below it.
    pub fn path(&self, request: &PathRequest) -> Result<PathResponse, AppError> {
        let analysed = self.analyse_range(request.range.as_ref())?;
        let head = &analysed.head;
        let symbols_of = |id: &NodeId| -> Result<Vec<NodeId>, AppError> {
            if head.node(id).is_none() {
                return Err(AppError::UnknownNode(format!("unknown node '{id}'")));
            }
            let mut out = Vec::new();
            for node in head.nodes() {
                if node.kind != NodeKind::Symbol {
                    continue;
                }
                let mut current = Some(&node.id);
                while let Some(c) = current {
                    if c == id {
                        out.push(node.id.clone());
                        break;
                    }
                    current = head.node(c).and_then(|n| n.parent.as_ref());
                }
            }
            Ok(out)
        };
        let from = symbols_of(&request.from)?;
        let to = symbols_of(&request.to)?;
        let options = relief_diff::ImpactOptions {
            max_depth: usize::MAX,
            follow_http: request.follow_http,
        };
        let path = relief_diff::shortest_path_between(head, &from, &to, &options).map(|r| {
            let mut steps = r.via;
            steps.push(r.node);
            steps
        });
        Ok(PathResponse { path })
    }

    /// Churn, owner, complexity and tests of the files and symbols of a ref. Kept apart from the
    /// snapshot: the churn depends on the window, counted back from the date of the commit.
    /// The answer is kept in the cache folder, keyed by commit and window.
    pub fn metrics(&self, request: &MetricsRequest) -> Result<MetricsResponse, AppError> {
        let since_days = request.since_days.unwrap_or(DEFAULT_CHURN_DAYS);
        if self.workspace.is_some() {
            return self.workspace_metrics(since_days);
        }
        let source = self.git()?;
        let commit = self.resolve(&source, &request.rev)?;
        self.metrics_of(&source, &commit, since_days)
    }

    fn metrics_of(
        &self,
        source: &GitSource,
        commit: &CommitId,
        since_days: u32,
    ) -> Result<MetricsResponse, AppError> {
        let cache = self.metrics_cache_file(commit, since_days);
        if let Some(file) = &cache
            && let Some(hit) = fs::read_to_string(file)
                .ok()
                .and_then(|text| serde_json::from_str::<MetricsResponse>(&text).ok())
        {
            return Ok(hit);
        }
        let response = self.compute_metrics(source, commit, since_days)?;
        if let Some(file) = &cache
            && let Ok(text) = serde_json::to_string(&response)
        {
            // Best effort: a cache that cannot be written is only slower.
            if let Some(dir) = file.parent() {
                let _ = fs::create_dir_all(dir);
            }
            let tmp = file.with_extension(format!("json.{}.tmp", std::process::id()));
            if fs::write(&tmp, text).is_ok() {
                let _ = fs::rename(&tmp, file);
            }
        }
        Ok(response)
    }

    /// The cache file of a real commit; none for a virtual commit or without a data folder.
    fn metrics_cache_file(&self, commit: &CommitId, since_days: u32) -> Option<PathBuf> {
        if is_virtual(commit) {
            return None;
        }
        let versions: Vec<String> = self
            .indexer
            .adapters()
            .iter()
            .map(|a| format!("{}{}", a.name(), a.version()))
            .collect();
        let data = self.data_dir.as_ref()?;
        Some(data.cache_dir().join(format!(
            "metrics-{commit}-{since_days}d-{}.json",
            versions.join("-")
        )))
    }

    fn compute_metrics(
        &self,
        source: &GitSource,
        commit: &CommitId,
        since_days: u32,
    ) -> Result<MetricsResponse, AppError> {
        let graph = self.indexed_snapshot(source, commit)?.graph;
        let log_head = if is_virtual(commit) {
            source.resolve("HEAD")?
        } else {
            commit.clone()
        };
        let since = source.commit_time(&log_head)? - i64::from(since_days) * DAY_SECONDS;
        let history = source.touching_commits(&log_head, since)?;
        let blobs: HashMap<String, relief_git::BlobId> = source
            .list_tree(commit)?
            .into_iter()
            .map(|e| (e.path, e.blob))
            .collect();
        // Same definition as the impact (a test has a direct edge to the node); a file also
        // counts as tested when a test reaches one of its symbols (an import names them).
        let tested = relief_diff::tested_nodes(&graph);
        let tested_files: HashSet<&str> = tested.iter().filter_map(|id| id.file_path()).collect();
        let mut complexities: HashMap<String, HashMap<String, u32>> = HashMap::new();
        let mut nodes = std::collections::BTreeMap::new();
        for node in graph.nodes() {
            if !matches!(node.kind, NodeKind::File | NodeKind::Symbol) {
                continue;
            }
            let Some(path) = node.id.file_path() else {
                continue;
            };
            let authors: Vec<&str> = history
                .iter()
                .filter(|c| {
                    c.files.iter().any(|f| {
                        f.path == path
                            && match node.span.filter(|_| node.kind == NodeKind::Symbol) {
                                Some(span) => f
                                    .lines
                                    .iter()
                                    .any(|(a, b)| *a <= span.end_line && *b >= span.start_line),
                                None => true,
                            }
                    })
                })
                .map(|c| c.author.as_str())
                .collect();
            let complexity = match (node.kind, node.id.symbol_key()) {
                (NodeKind::Symbol, Some(name)) => {
                    if !complexities.contains_key(path) {
                        let found = match (blobs.get(path), node.lang.as_deref()) {
                            (Some(blob), Some(lang)) => {
                                let bytes = source.read_blob(blob)?;
                                self.indexer
                                    .adapters()
                                    .iter()
                                    .find(|a| a.handles(lang))
                                    .map(|a| a.complexity(path, &bytes))
                                    .unwrap_or_default()
                            }
                            _ => Vec::new(),
                        };
                        complexities.insert(path.to_owned(), found.into_iter().collect());
                    }
                    complexities.get(path).and_then(|c| c.get(&name)).copied()
                }
                _ => None,
            };
            let loc = match (node.kind, node.span) {
                (NodeKind::Symbol, Some(span)) => {
                    (span.end_line + 1).saturating_sub(span.start_line)
                }
                _ => match blobs.get(path) {
                    Some(blob) => source
                        .read_blob(blob)?
                        .iter()
                        .filter(|b| **b == b'\n')
                        .count() as u32,
                    None => 0,
                },
            };
            nodes.insert(
                node.id.to_string(),
                Metrics {
                    loc,
                    complexity,
                    churn: Some(authors.len() as u32),
                    owner: majority(&authors),
                    tested: Some(match node.kind {
                        NodeKind::File => tested_files.contains(path),
                        _ => tested.contains(&node.id),
                    }),
                },
            );
        }
        Ok(MetricsResponse { since_days, nodes })
    }

    /// Pairs of files changed in the same commits over a period before a ref. Kept apart from the
    /// snapshot (it depends on the history); the answer is kept in the cache folder.
    pub fn co_change(&self, request: &CoChangeRequest) -> Result<CoChangeResponse, AppError> {
        let since_days = request.since_days.unwrap_or(DEFAULT_CHURN_DAYS);
        if self.workspace.is_some() {
            return self.workspace_co_change(since_days, request.min_commits);
        }
        let source = self.git()?;
        let commit = self.resolve(&source, &request.rev)?;
        self.co_change_of(&source, &commit, since_days, request.min_commits)
    }

    fn co_change_of(
        &self,
        source: &GitSource,
        commit: &CommitId,
        since_days: u32,
        min_commits: Option<u32>,
    ) -> Result<CoChangeResponse, AppError> {
        let min_commits = match min_commits {
            Some(min) => min,
            None => self
                .read_config(source, commit)?
                .and_then(|(_, config)| config.ok())
                .and_then(|config| config.co_change.min_commits)
                .unwrap_or(DEFAULT_CO_CHANGE_MIN_COMMITS),
        };
        let cache = if is_virtual(commit) {
            None
        } else {
            self.data_dir.as_ref().map(|data| {
                data.cache_dir().join(format!(
                    "co_change-{commit}-{since_days}d-{min_commits}.json"
                ))
            })
        };
        if let Some(file) = &cache
            && let Some(hit) = fs::read_to_string(file)
                .ok()
                .and_then(|text| serde_json::from_str::<CoChangeResponse>(&text).ok())
        {
            return Ok(hit);
        }
        let log_head = if is_virtual(commit) {
            source.resolve("HEAD")?
        } else {
            commit.clone()
        };
        let since = source.commit_time(&log_head)? - i64::from(since_days) * DAY_SECONDS;
        let history = source.touching_commits(&log_head, since)?;
        let counted: Vec<Vec<&str>> = history
            .iter()
            .filter(|c| c.files.len() <= CO_CHANGE_MAX_FILES)
            .map(|c| c.files.iter().map(|f| f.path.as_str()).collect())
            .collect();
        let mut per_file: HashMap<&str, u32> = HashMap::new();
        let mut together: HashMap<(&str, &str), u32> = HashMap::new();
        for files in &counted {
            let mut files = files.clone();
            files.sort_unstable();
            files.dedup();
            for (i, a) in files.iter().enumerate() {
                *per_file.entry(a).or_default() += 1;
                for b in &files[i + 1..] {
                    *together.entry((a, b)).or_default() += 1;
                }
            }
        }
        let total = counted.len() as f64;
        let mut pairs: Vec<CoChangePair> = together
            .into_iter()
            .filter(|(_, n)| *n >= min_commits)
            .map(|((a, b), n)| {
                let busiest = per_file[a].max(per_file[b]);
                CoChangePair {
                    a: a.to_owned(),
                    b: b.to_owned(),
                    commits: n,
                    support: f64::from(n) / total,
                    confidence: f64::from(n) / f64::from(busiest),
                }
            })
            .collect();
        pairs.sort_by(|x, y| {
            y.commits
                .cmp(&x.commits)
                .then_with(|| x.a.cmp(&y.a))
                .then_with(|| x.b.cmp(&y.b))
        });
        let response = CoChangeResponse { pairs };
        if let Some(file) = &cache
            && let Ok(text) = serde_json::to_string(&response)
        {
            // Best effort: a cache that cannot be written is only slower.
            if let Some(dir) = file.parent() {
                let _ = fs::create_dir_all(dir);
            }
            let tmp = file.with_extension(format!("json.{}.tmp", std::process::id()));
            if fs::write(&tmp, text).is_ok() {
                let _ = fs::rename(&tmp, file);
            }
        }
        Ok(response)
    }

    /// The text of a node (a file, or the declaration of a symbol) at one side of a range.
    pub fn code(&self, request: &CodeRequest) -> Result<String, AppError> {
        if self.workspace.is_some() {
            return self.workspace_code(request);
        }
        let source = self.git()?;
        let sides = self.sides(&source, request.range.as_ref())?;
        self.code_in(&source, &sides, &request.node, request.side)
    }

    /// The text of a node of `source`, at one side of `sides`.
    fn code_in(
        &self,
        source: &GitSource,
        sides: &ResolvedRange,
        node: &NodeId,
        side: Side,
    ) -> Result<String, AppError> {
        let head = side == Side::Head;
        let commit = if head { &sides.new } else { &sides.old };
        let node = node.to_string();
        let graph = self.indexed_snapshot(source, commit)?.graph;
        // A symbol moved to another file has another id on the base side.
        let mut wanted = node.clone();
        if !head && !graph.nodes().iter().any(|n| n.id.to_string() == node) {
            let analysed = self.analyse_sides(source, sides)?;
            let moved = analysed.diff.nodes.iter().find_map(|c| match &c.status {
                NodeStatus::Moved { from, .. } if c.id.to_string() == node => {
                    Some(from.to_string())
                }
                _ => None,
            });
            if let Some(from) = moved {
                wanted = from;
            }
        }
        // Only ids of the graph are served: nothing is read from a forged path.
        let found = graph
            .nodes()
            .iter()
            .find(|n| n.id.to_string() == wanted)
            .ok_or_else(|| AppError::UnknownNode(format!("unknown node '{node}'")))?;
        let path = found
            .id
            .file_path()
            .ok_or_else(|| AppError::UnknownNode("this node has no code".to_owned()))?;
        let entry = source
            .list_tree(commit)?
            .into_iter()
            .find(|e| e.path == path)
            .ok_or_else(|| AppError::UnknownNode(format!("no file '{path}'")))?;
        let bytes = source.read_blob(&entry.blob)?;
        let text = String::from_utf8_lossy(&bytes).into_owned();
        Ok(match (found.id.symbol_key(), found.span) {
            (Some(_), Some(span)) => text
                .lines()
                .skip(span.start_line.saturating_sub(1) as usize)
                .take((span.end_line + 1).saturating_sub(span.start_line) as usize)
                .collect::<Vec<_>>()
                .join("\n"),
            _ => text,
        })
    }

    /// Where the identifiers of a node (a file, or a symbol: only its span) refer to other
    /// nodes of the graph, at one side of a range, sorted by line then column. They come from
    /// the import edges of the file and the usages of what they import.
    pub fn code_references(
        &self,
        request: &CodeReferencesRequest,
    ) -> Result<Vec<CodeReference>, AppError> {
        if self.workspace.is_some() {
            return self.workspace_code_references(request);
        }
        let source = self.git()?;
        let sides = self.sides(&source, request.range.as_ref())?;
        self.code_references_in(&source, &sides, &request.node, request.side)
    }

    fn code_references_in(
        &self,
        source: &GitSource,
        sides: &ResolvedRange,
        node: &NodeId,
        side: Side,
    ) -> Result<Vec<CodeReference>, AppError> {
        let commit = if side == Side::Head {
            &sides.new
        } else {
            &sides.old
        };
        let graph = self.indexed_snapshot(source, commit)?.graph;
        let found = graph
            .nodes()
            .iter()
            .find(|n| &n.id == node)
            .ok_or_else(|| AppError::UnknownNode(format!("unknown node '{node}'")))?;
        let path = found
            .id
            .file_path()
            .ok_or_else(|| AppError::UnknownNode("this node has no code".to_owned()))?
            .to_owned();
        let file = file_id(&found.id);
        let lines = match (found.id.symbol_key(), found.span) {
            (Some(_), Some(span)) => span.start_line..=span.end_line,
            _ => 0..=u32::MAX,
        };
        // What the file imports: a symbol by its name, a module by the local names of the file.
        let mut by_binding: HashMap<String, NodeId> = HashMap::new();
        let mut modules: Vec<(String, NodeId)> = Vec::new();
        for edge in graph
            .edges()
            .iter()
            .filter(|e| e.kind == EdgeKind::Imports && e.from == file)
        {
            match (edge.to.symbol_key(), edge.to.file_path()) {
                (Some(binding), _) => {
                    by_binding.entry(binding).or_insert_with(|| edge.to.clone());
                }
                (None, Some(target)) => modules.push((target.to_owned(), edge.to.clone())),
                (None, None) => {}
            }
        }
        self.with_resolve_env(source, commit, |tree, env| {
            let Some(entry) = tree.iter().find(|e| e.path == path) else {
                return Err(AppError::UnknownNode(format!("no file '{path}'")));
            };
            let bytes = source.read_blob(&entry.blob)?;
            let adapters = self.indexer.adapters();
            let mut found_usages: Vec<(relief_model::Usage, NodeId)> = Vec::new();
            if !by_binding.is_empty() {
                let bindings: Vec<String> = by_binding.keys().cloned().collect();
                if let Some(usages) = adapters
                    .iter()
                    .find_map(|a| a.usages(&path, &bytes, &bindings))
                {
                    for usage in usages {
                        if let Some(target) = by_binding.get(&usage.binding) {
                            found_usages.push((usage, target.clone()));
                        }
                    }
                }
            }
            for (target_path, target) in &modules {
                if let Some(usages) = adapters
                    .iter()
                    .find_map(|a| a.module_usages(&path, &bytes, target_path, env))
                {
                    found_usages.extend(usages.into_iter().map(|u| (u, target.clone())));
                }
            }
            let mut references: Vec<CodeReference> = found_usages
                .into_iter()
                .filter(|(u, _)| lines.contains(&u.line))
                .map(|(u, target)| {
                    // `Usage` has the column only: the identifier runs from there to the first
                    // character that cannot be part of a name (a local alias may differ from the
                    // imported name, so the length is read in the line, not from `binding`).
                    let length = u
                        .snippet
                        .chars()
                        .skip(u.column as usize)
                        .take_while(|c| c.is_alphanumeric() || *c == '_' || *c == '$')
                        .count() as u32;
                    CodeReference {
                        line: u.line,
                        column: u.column,
                        length,
                        target,
                    }
                })
                .filter(|r| r.length > 0)
                .collect();
            references.sort_by_key(|a| (a.line, a.column));
            references.dedup();
            Ok(references)
        })
    }

    /// Where the source files of an edge use the symbols they import from its target, read in
    /// the blobs of one side of a range. At most [`EDGE_USAGES_CAP`] usages are listed.
    pub fn edge_usages(&self, request: &EdgeUsagesRequest) -> Result<EdgeUsagesResponse, AppError> {
        if self.workspace.is_some() {
            return self.workspace_edge_usages(request);
        }
        let source = self.git()?;
        let sides = self.sides(&source, request.range.as_ref())?;
        let commit = if request.side == Side::Head {
            &sides.new
        } else {
            &sides.old
        };
        let graph = self.indexed_snapshot(&source, commit)?.graph;
        let wanted = import_wanted(&graph, &request.from, &request.to);
        self.usages_in(&source, commit, wanted)
    }

    /// Runs `f` with the tree of `commit` and what resolves import specifiers in it, as the
    /// index does: the setup `edge_usages` and `code_references` share.
    fn with_resolve_env<T>(
        &self,
        source: &GitSource,
        commit: &CommitId,
        f: impl FnOnce(&[TreeEntry], &relief_adapter_api::ResolveEnv<'_>) -> Result<T, AppError>,
    ) -> Result<T, AppError> {
        let tree = source.list_tree(commit)?;
        let paths: Vec<&str> = tree.iter().map(|e| e.path.as_str()).collect();
        let blobs: HashMap<&str, _> = tree.iter().map(|e| (e.path.as_str(), &e.blob)).collect();
        let package_dirs = self.indexer.package_dirs(source, commit)?;
        let read = |p: &str| source.read_blob(blobs.get(p)?).ok();
        let env = relief_adapter_api::ResolveEnv {
            paths: &paths,
            read: &read,
            package_dirs: &package_dirs,
        };
        f(&tree, &env)
    }

    /// The usages of what `wanted` asks for, read in the blobs of `commit`.
    fn usages_in(
        &self,
        source: &GitSource,
        commit: &CommitId,
        wanted: std::collections::BTreeMap<String, Wanted>,
    ) -> Result<EdgeUsagesResponse, AppError> {
        self.with_resolve_env(source, commit, |tree, env| {
            let blobs: HashMap<&str, _> = tree.iter().map(|e| (e.path.as_str(), &e.blob)).collect();
            let mut supported = wanted.is_empty();
            let mut total = 0;
            let mut files = Vec::new();
            let mut left = EDGE_USAGES_CAP;
            for (
                path,
                Wanted {
                    file,
                    bindings,
                    targets,
                },
            ) in wanted
            {
                let Some(blob) = blobs.get(path.as_str()) else {
                    continue;
                };
                let bytes = source.read_blob(blob)?;
                let adapters = self.indexer.adapters();
                let mut usages = Vec::new();
                let mut handled = false;
                if !bindings.is_empty()
                    && let Some(found) = adapters
                        .iter()
                        .find_map(|a| a.usages(&path, &bytes, &bindings))
                {
                    handled = true;
                    usages.extend(found);
                }
                for target in &targets {
                    if let Some(found) = adapters
                        .iter()
                        .find_map(|a| a.module_usages(&path, &bytes, target, env))
                    {
                        handled = true;
                        usages.extend(found);
                    }
                }
                if !handled {
                    continue;
                }
                supported = true;
                usages.sort_by_key(|u| (u.line, u.column));
                total += usages.len();
                usages.truncate(left);
                left -= usages.len();
                if !usages.is_empty() {
                    files.push(FileUsages { file, usages });
                }
            }
            Ok(EdgeUsagesResponse {
                supported,
                total,
                files,
            })
        })
    }

    /// Resolves `rev`; an unknown rev in an empty repository is `NoCommits`.
    fn resolve(&self, source: &GitSource, rev: &str) -> Result<CommitId, AppError> {
        match source.resolve(rev) {
            Ok(commit) => Ok(commit),
            Err(GitError::UnknownRev(_)) if source.repo_id().is_err() => {
                Err(GitError::NoCommits.into())
            }
            Err(err) => Err(err.into()),
        }
    }

    /// The two commits a range compares; without a range, the opening range,
    /// else HEAD against the working tree.
    fn sides(
        &self,
        source: &GitSource,
        range: Option<&RangeSpec>,
    ) -> Result<ResolvedRange, AppError> {
        let worktree = RangeSpec::worktree();
        let spec = range.or(self.range.as_ref()).unwrap_or(&worktree).spec();
        Ok(match spec {
            RevSpec::Range { .. } | RevSpec::MergeBase { .. } => source.resolve_range(spec)?,
            RevSpec::Single(rev) => ResolvedRange {
                old: self.resolve(source, rev)?,
                new: source.resolve("WORKTREE")?,
            },
            RevSpec::Worktree => ResolvedRange {
                old: self.resolve(source, "HEAD")?,
                new: source.resolve("WORKTREE")?,
            },
            RevSpec::Index => ResolvedRange {
                old: self.resolve(source, "HEAD")?,
                new: source.resolve("INDEX")?,
            },
        })
    }

    /// The snapshot of `commit`, from memory for a real commit.
    fn indexed_snapshot(
        &self,
        source: &GitSource,
        commit: &CommitId,
    ) -> Result<IndexedSnapshot, AppError> {
        self.indexed_snapshot_from(source, commit, None)
    }

    /// Like `indexed_snapshot`; a snapshot to start from (its commit and the snapshot) lets
    /// the indexer extract and link only what differs.
    fn indexed_snapshot_from(
        &self,
        source: &GitSource,
        commit: &CommitId,
        from: Option<(&CommitId, &IndexedSnapshot)>,
    ) -> Result<IndexedSnapshot, AppError> {
        let key = commit.to_string();
        let real = !is_virtual(commit);
        if real && let Some(hit) = self.memory.lock().ok().and_then(|m| m.get(&key).cloned()) {
            return Ok(hit);
        }
        let config = self.read_config(source, commit)?.and_then(|(_, c)| c.ok());
        let exclude = |path: &str| config.as_ref().is_some_and(|c| c.is_excluded(path));
        let exclude: Option<&dyn Fn(&str) -> bool> = config.as_ref().map(|_| &exclude as _);
        // A workspace names the root of each repository after its folder.
        let name = match (&self.workspace, source.workdir()) {
            (Some(_), Some(dir)) => repo_name(dir),
            _ => self.name.clone(),
        };
        let indexed = match from {
            Some((base_commit, base)) => self.indexer.snapshot_from_named_excluding(
                &name,
                source,
                base_commit,
                base,
                commit,
                exclude,
            )?,
            None => self
                .indexer
                .snapshot_named_excluding(&name, source, commit, exclude)?,
        };
        self.indexed.fetch_add(1, Ordering::SeqCst);
        if real && let Ok(mut memory) = self.memory.lock() {
            memory.insert(key, indexed.clone());
        }
        Ok(indexed)
    }

    /// A file without structural change is only `format_only` when its text is the same once
    /// the blanks are removed, unless an adapter reads it (rule E05: its comments are ignored).
    /// Any other such file is marked as a modified file node, so that it is a real change.
    fn mark_text_changes(
        &self,
        source: &GitSource,
        trees: (&[TreeEntry], &[TreeEntry]),
        base: &GraphSnapshot,
        head: &GraphSnapshot,
        renames: &[FileRename],
        diff: &mut GraphDiff,
    ) -> Result<(), AppError> {
        let candidates = format_only_files(diff);
        if candidates.is_empty() {
            return Ok(());
        }
        let analysed = |lang: &Option<String>| {
            lang.as_deref()
                .is_some_and(|l| self.indexer.adapters().iter().any(|a| a.handles(l)))
        };
        let file_nodes = |graph: &GraphSnapshot| -> HashMap<String, (NodeId, bool)> {
            graph
                .nodes()
                .iter()
                .filter(|n| n.kind == NodeKind::File)
                .filter_map(|n| {
                    Some((
                        n.id.file_path()?.to_owned(),
                        (n.id.clone(), analysed(&n.lang)),
                    ))
                })
                .collect()
        };
        let (head_files, base_files) = (file_nodes(head), file_nodes(base));
        let from: HashMap<&str, &str> = renames
            .iter()
            .map(|r| (r.to.as_str(), r.from.as_str()))
            .collect();
        let mut wanted = Vec::new();
        for file in &candidates {
            let old = from.get(file.path.as_str()).copied().unwrap_or(&file.path);
            let (Some((id, head_analysed)), base_node) =
                (head_files.get(&file.path), base_files.get(old))
            else {
                continue;
            };
            if *head_analysed || base_node.is_some_and(|(_, a)| *a) {
                continue;
            }
            wanted.push((file, old.to_owned(), id.clone()));
        }
        if wanted.is_empty() {
            return Ok(());
        }
        let old_blobs: HashMap<&str, _> =
            trees.0.iter().map(|e| (e.path.as_str(), &e.blob)).collect();
        let new_blobs: HashMap<&str, _> =
            trees.1.iter().map(|e| (e.path.as_str(), &e.blob)).collect();
        for (file, old, id) in wanted {
            let (Some(before), Some(after)) = (
                old_blobs.get(old.as_str()),
                new_blobs.get(file.path.as_str()),
            ) else {
                continue;
            };
            let (before, after) = (source.read_blob(before)?, source.read_blob(after)?);
            let blank = |b: &&u8| !b.is_ascii_whitespace();
            if !before.iter().filter(blank).eq(after.iter().filter(blank)) {
                diff.nodes.push(relief_model::NodeChange {
                    id,
                    status: NodeStatus::Modified {
                        body: true,
                        signature: None,
                    },
                    lines_added: file.lines_added,
                    lines_removed: file.lines_removed,
                });
            }
        }
        Ok(())
    }

    /// Normalised signature text of the symbols of `paths`, at `commit`.
    fn signature_texts(
        &self,
        source: &GitSource,
        tree: &[TreeEntry],
        graph: &GraphSnapshot,
        paths: &HashSet<&str>,
    ) -> Result<HashMap<NodeId, String>, GitError> {
        let files: HashMap<&str, &NodeId> = graph
            .nodes()
            .iter()
            .filter(|n| n.kind == NodeKind::File)
            .filter_map(|n| Some((n.id.file_path()?, &n.id)))
            .collect();
        let mut texts = HashMap::new();
        for entry in tree {
            let Some(file) = files.get(entry.path.as_str()) else {
                continue;
            };
            if !paths.contains(entry.path.as_str()) {
                continue;
            }
            let bytes = source.read_blob(&entry.blob)?;
            for adapter in self.indexer.adapters() {
                for (name, signature) in adapter.symbol_signatures(&entry.path, &bytes) {
                    texts.insert((*file).clone().symbol(&name), signature);
                }
            }
        }
        Ok(texts)
    }

    /// The analysis of a range; a workspace diffs each repository on its own range.
    fn analyse_range(&self, range: Option<&RangeSpec>) -> Result<DiffAnalysis, AppError> {
        if self.workspace.is_some() {
            return self.workspace_analysis();
        }
        let source = self.git()?;
        let sides = self.sides(&source, range)?;
        self.analyse_sides(&source, &sides)
    }

    /// Indexes both sides of `sides` and computes the `GraphDiff` between them:
    /// renames, signature verdicts and the commit of each changed edge.
    fn analyse_sides(
        &self,
        source: &GitSource,
        sides: &ResolvedRange,
    ) -> Result<DiffAnalysis, AppError> {
        let base = self.indexed_snapshot(source, &sides.old)?;
        let head = self.indexed_snapshot_from(source, &sides.new, Some((&sides.old, &base)))?;
        let (base_calls, head_calls) = (
            self.indexer.http_calls(&base),
            self.indexer.http_calls(&head),
        );
        let mut warnings: Vec<String> =
            cache_warnings(&base).chain(cache_warnings(&head)).collect();
        let base_indexed = base;
        let (base, head) = (&base_indexed.graph, head.graph);
        let changes = source.diff_trees(&sides.old, &sides.new)?;
        let renames: Vec<FileRename> = changes
            .iter()
            .filter_map(|c| match &c.status {
                FileStatus::Renamed { from, .. } => Some(FileRename {
                    from: from.clone(),
                    to: c.path.clone(),
                }),
                _ => None,
            })
            .collect();
        let old_paths: HashSet<&str> = changes
            .iter()
            .map(|c| match &c.status {
                FileStatus::Renamed { from, .. } => from.as_str(),
                _ => c.path.as_str(),
            })
            .collect();
        let new_paths: HashSet<&str> = changes.iter().map(|c| c.path.as_str()).collect();
        let (old_tree, new_tree) = (source.list_tree(&sides.old)?, source.list_tree(&sides.new)?);
        let signatures = SignatureTexts {
            base: self.signature_texts(source, &old_tree, base, &old_paths)?,
            head: self.signature_texts(source, &new_tree, &head, &new_paths)?,
        };
        let files: Vec<FileChange> = changes
            .iter()
            .map(|c| FileChange {
                path: c.path.clone(),
                lines_added: c.lines_added,
                lines_removed: c.lines_removed,
            })
            .collect();
        let adapter = self.indexer.adapters().first();
        let compare = |a: &str, b: &str| match adapter {
            Some(adapter) => adapter.compare_signatures(a, b),
            None => relief_model::SignatureVerdict {
                breaking: a != b,
                reason: relief_model::SignatureReason::Unspecified,
                equivalent: a == b,
            },
        };
        let options = DiffOptions {
            signatures,
            renames: renames.clone(),
            compare: Some(&compare),
            ..DiffOptions::default()
        };
        let mut diff = diff_graphs_with_options(base, &head, &files, &options);
        self.mark_text_changes(
            source,
            (&old_tree, &new_tree),
            base,
            &head,
            &renames,
            &mut diff,
        )?;
        if !is_virtual(&sides.old) && !is_virtual(&sides.new) {
            let mut commits = Vec::new();
            for info in source.log(sides)? {
                let snapshot = self.indexed_snapshot_from(
                    source,
                    &info.id,
                    Some((&sides.old, &base_indexed)),
                )?;
                warnings.extend(cache_warnings(&snapshot));
                commits.push(snapshot.graph);
            }
            attribute_edge_commits(&mut diff, &commits);
        }
        Ok(DiffAnalysis {
            base: base_indexed.graph,
            head,
            diff,
            renames,
            base_resolved: sides.old.to_string().chars().take(7).collect(),
            base_calls,
            head_calls,
            warnings,
        })
    }
}

/// Imported symbols and imported files per source file, from the import edges of `graph` that
/// leave `from` (or what is under it) for `to` (or what is under it).
fn import_wanted(
    graph: &GraphSnapshot,
    from: &NodeId,
    to: &NodeId,
) -> std::collections::BTreeMap<String, Wanted> {
    let within =
        |id: &NodeId, root: &NodeId| id == root || graph.ancestors(id).any(|a| &a.id == root);
    let mut wanted: std::collections::BTreeMap<String, Wanted> = std::collections::BTreeMap::new();
    for edge in graph.edges().iter().filter(|e| e.kind == EdgeKind::Imports) {
        let Some(path) = edge.from.file_path() else {
            continue;
        };
        if !within(&edge.from, from) || !within(&edge.to, to) {
            continue;
        }
        let entry = wanted
            .entry(path.to_owned())
            .or_insert_with(|| Wanted::new(file_id(&edge.from)));
        match (edge.to.symbol_key(), edge.to.file_path()) {
            (Some(binding), _) => {
                if !entry.bindings.contains(&binding) {
                    entry.bindings.push(binding);
                }
            }
            (None, Some(target)) => {
                if !entry.targets.iter().any(|t| t == target) {
                    entry.targets.push(target.to_owned());
                }
            }
            (None, None) => {}
        }
    }
    wanted
}

/// The file node an id (a file or one of its symbols) belongs to.
fn file_id(id: &NodeId) -> NodeId {
    let text = id.to_string();
    let end = text.find("::sym:").unwrap_or(text.len());
    text[..end].parse().unwrap_or_else(|_| id.clone())
}
