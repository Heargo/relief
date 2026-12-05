//! Universal graph model: nodes, edges, stable ids and snapshots.

mod api;
pub mod contract;
mod diff;
mod graph;
mod id;
mod types;

#[cfg(feature = "testing")]
pub mod testing;

pub use api::{
    ApiError, CoChangePair, CoChangeResponse, CodeReference, CommitReadingEntry,
    CommitReadingResponse, DiffResponse, EdgeUsagesResponse, FileRef, FileRename, FileUsages,
    FormatOnlyFile, FormatOnlySummary, ImpactDirection, ImpactResponse, ImpactedNode, LogEntry,
    LogResponse, MetaResponse, MetricsResponse, ModuleCoupling, MovedFile, NewReviewNote, NoteKind,
    NoteStatus, OutOfDiffCaller, PathResponse, ReadingItem, ReadingOrderResponse, ReadingReason,
    RepeatedChange, RepeatedChangeItem, RepoComparison, ReviewNote, ReviewState, ReviewSummary,
    SearchHit, SearchResponse, Settings, SignatureSummary, SnapshotMeta, SnapshotResponse, Usage,
    ViewState, Violation, ViolationEdge, WorkspaceMeta, WorkspaceRepoMeta,
};
pub use diff::{
    EdgeChange, EdgeStatus, FileChange, GraphDiff, NodeChange, NodeStatus, SignatureChange,
    SignatureReason, SignatureVerdict,
};
pub use graph::{GraphSnapshot, ValidationError};
pub use id::{NodeId, NodeIdParseError};
pub use types::{Edge, EdgeKind, Metrics, Node, NodeKind, Precision, Span, Visibility};
