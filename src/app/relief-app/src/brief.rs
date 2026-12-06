//! The annotations given at launch (`--annotations`, `--by`): parsed into a `LaunchBrief`, whose
//! targets the session resolves on the source side of the comparison.

use std::collections::HashMap;

use relief_model::{GraphSnapshot, NodeId, NodeKind};
use serde::{Deserialize, Serialize};

use crate::AppError;

/// What an annotation asks of the reviewer.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, schemars::JsonSchema)]
#[serde(rename_all = "camelCase")]
pub enum AnnotationKind {
    Review,
    Question,
    Warning,
    Note,
}

impl AnnotationKind {
    fn parse(text: &str) -> Option<Self> {
        match text {
            "review" => Some(Self::Review),
            "question" => Some(Self::Question),
            "warning" => Some(Self::Warning),
            "note" => Some(Self::Note),
            _ => None,
        }
    }
}

/// What an annotation points at.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, schemars::JsonSchema)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum AnnotationTarget {
    /// The whole PR (no `at`).
    Pr,
    /// An `at` that no node of the source side matches.
    Unresolved { at: String },
    /// An `at` resolved to a node of the source side.
    Node { at: String, id: NodeId },
}

/// One point to review, with its source and whether it was handled.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, schemars::JsonSchema)]
#[serde(rename_all = "camelCase")]
pub struct Annotation {
    /// Position in the file, from 1.
    pub index: u32,
    pub source: String,
    pub kind: AnnotationKind,
    pub text: String,
    pub target: AnnotationTarget,
    /// First and last line, in the file of the source side.
    pub lines: Option<[u32; 2]>,
    pub done: bool,
}

impl Annotation {
    /// Stable identity of the annotation (source, `at`, text): it survives a relaunch.
    pub(crate) fn fingerprint(&self) -> String {
        let at = match &self.target {
            AnnotationTarget::Pr => "",
            AnnotationTarget::Unresolved { at } | AnnotationTarget::Node { at, .. } => at,
        };
        // FNV-1a, not `DefaultHasher`: the value is stored on disk and must not change between
        // versions of relief or of the standard library.
        let hash = [self.source.as_str(), at, self.text.as_str()]
            .iter()
            .flat_map(|part| part.bytes().chain(std::iter::once(0)))
            .fold(0xcbf29ce484222325_u64, |h, b| {
                (h ^ u64::from(b)).wrapping_mul(0x100000001b3)
            });
        format!("{hash:016x}")
    }

    fn at(&self) -> Option<&str> {
        match &self.target {
            AnnotationTarget::Pr => None,
            AnnotationTarget::Unresolved { at } | AnnotationTarget::Node { at, .. } => Some(at),
        }
    }
}

/// The annotations of one launch with where they come from.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, schemars::JsonSchema)]
#[serde(rename_all = "camelCase")]
pub struct LaunchBrief {
    pub source: String,
    pub summary: Option<String>,
    /// Path of the file, or `stdin`.
    pub origin: String,
    pub received_at: String,
    pub annotations: Vec<Annotation>,
}

#[derive(Deserialize)]
struct RawBrief {
    source: Option<String>,
    summary: Option<String>,
    #[serde(default)]
    annotations: Vec<RawAnnotation>,
}

#[derive(Deserialize)]
struct RawAnnotation {
    at: Option<String>,
    lines: Option<serde_json::Value>,
    kind: Option<String>,
    text: Option<String>,
}

fn bad(message: String) -> AppError {
    AppError::LaunchOptions(message)
}

fn parse_lines(value: &serde_json::Value, index: u32) -> Result<[u32; 2], AppError> {
    let invalid = || {
        bad(format!(
            "annotation {index}: lines must be [start, end] with 1 <= start <= end"
        ))
    };
    let list = value.as_array().ok_or_else(invalid)?;
    let [start, end] = list.as_slice() else {
        return Err(invalid());
    };
    let number = |v: &serde_json::Value| v.as_u64().and_then(|n| u32::try_from(n).ok());
    match (number(start), number(end)) {
        (Some(start), Some(end)) if start >= 1 && start <= end => Ok([start, end]),
        _ => Err(invalid()),
    }
}

impl LaunchBrief {
    /// Parses the content `json` of the annotations file. `by` (`--by`) replaces its `source`;
    /// `origin` is the path of the file or `stdin`; `received_at` the instant of the launch.
    pub fn parse(
        json: &str,
        by: Option<&str>,
        origin: &str,
        received_at: &str,
    ) -> Result<Self, AppError> {
        let raw: RawBrief = serde_json::from_str(json)
            .map_err(|e| bad(format!("{origin}: invalid annotations file: {e}")))?;
        let source = by
            .map(str::to_owned)
            .or(raw.source)
            .map(|s| s.trim().to_owned())
            .filter(|s| !s.is_empty())
            .ok_or_else(|| {
                bad(
                    "no source for the annotations: give --by or a \"source\" in the file"
                        .to_owned(),
                )
            })?;
        let mut annotations = Vec::new();
        for (position, entry) in raw.annotations.into_iter().enumerate() {
            let index = u32::try_from(position + 1).unwrap_or(u32::MAX);
            let kind = match entry.kind.as_deref() {
                None => AnnotationKind::Review,
                Some(text) => AnnotationKind::parse(text).ok_or_else(|| {
                    bad(format!(
                        "annotation {index}: unknown kind '{text}' (review, question, warning, note)"
                    ))
                })?,
            };
            let text = entry
                .text
                .filter(|t| !t.trim().is_empty())
                .ok_or_else(|| bad(format!("annotation {index}: text is missing or empty")))?;
            let lines = entry
                .lines
                .as_ref()
                .map(|v| parse_lines(v, index))
                .transpose()?;
            let target = match entry.at {
                None => AnnotationTarget::Pr,
                Some(at) if at.trim().is_empty() => {
                    return Err(bad(format!("annotation {index}: at is empty")));
                }
                Some(at) => AnnotationTarget::Unresolved { at },
            };
            annotations.push(Annotation {
                index,
                source: source.clone(),
                kind,
                text,
                target,
                lines,
                done: false,
            });
        }
        Ok(Self {
            source,
            summary: raw.summary.filter(|s| !s.trim().is_empty()),
            origin: origin.to_owned(),
            received_at: received_at.to_owned(),
            annotations,
        })
    }

    /// Refuses a `NAME:` repository prefix: only a workspace has repositories to name.
    pub fn refuse_repository_prefixes(&self) -> Result<(), AppError> {
        for annotation in &self.annotations {
            if let Some(at) = annotation.at()
                && let Some((name, _)) = split_repo(at)
            {
                return Err(bad(format!(
                    "annotation {}: '{name}:' names a repository, but this is a single repository: {at}",
                    annotation.index
                )));
            }
        }
        Ok(())
    }

    /// Resolves each target on `graph`, the source side; the warning lines of those that are not
    /// found. `workspace` tells whether `at` carries the repository name.
    pub(crate) fn resolve(&mut self, graph: &GraphSnapshot, workspace: bool) -> Vec<String> {
        let mut warnings = Vec::new();
        for annotation in &mut self.annotations {
            let Some(at) = annotation.at().map(str::to_owned) else {
                continue;
            };
            let (repo, spec) = if workspace {
                match split_repo(&at) {
                    Some((name, rest)) => (Some(name), rest),
                    None => (None, at.as_str()),
                }
            } else {
                (None, at.as_str())
            };
            let found = if workspace && repo.is_none() {
                None
            } else {
                resolve_spec(graph, repo, spec)
            };
            match found {
                Some(id) => annotation.target = AnnotationTarget::Node { at, id },
                None => warnings.push(format!(
                    "annotation {}: target not found: {at}",
                    annotation.index
                )),
            }
        }
        warnings
    }
}

/// `NAME:rest` where `NAME` is a repository name (no `/`, `#` or `:` in it).
fn split_repo(at: &str) -> Option<(&str, &str)> {
    let (name, rest) = at.split_once(':')?;
    (!name.is_empty() && !name.contains(['/', '#'])).then_some((name, rest))
}

fn is_file(graph_node: &relief_model::Node) -> bool {
    graph_node.kind == NodeKind::File && graph_node.id.symbol_key().is_none()
}

/// The node of `graph` (of `repo` in a workspace) that `spec` names: `path`, `path#Symbol` or
/// `folder/`.
fn resolve_spec(graph: &GraphSnapshot, repo: Option<&str>, spec: &str) -> Option<NodeId> {
    let nodes = || graph.nodes().iter().filter(|n| n.id.repo() == repo);
    if let Some((path, symbol)) = spec.split_once('#') {
        return nodes()
            .find(|n| {
                n.id.file_path() == Some(path) && n.id.symbol_key().as_deref() == Some(symbol)
            })
            .map(|n| n.id.clone());
    }
    if let Some(folder) = spec.strip_suffix('/') {
        return resolve_folder(graph, repo, folder);
    }
    nodes()
        .find(|n| is_file(n) && n.id.file_path() == Some(spec))
        .map(|n| n.id.clone())
}

/// What the files of a container have in common.
struct Folder<'a> {
    /// Longest folder (as path segments) that holds all its files.
    common: Vec<&'a str>,
    /// Number of files it holds.
    files: usize,
}

/// The deepest container whose files all sit in `folder` (and its sub-folders) and whose files
/// share no deeper folder.
fn resolve_folder(graph: &GraphSnapshot, repo: Option<&str>, folder: &str) -> Option<NodeId> {
    let mut common: HashMap<&NodeId, Folder> = HashMap::new();
    for file in graph
        .nodes()
        .iter()
        .filter(|n| n.id.repo() == repo && is_file(n))
    {
        let Some(path) = file.id.file_path() else {
            continue;
        };
        let dir: Vec<&str> = path.split('/').rev().skip(1).collect::<Vec<_>>();
        let dir: Vec<&str> = dir.into_iter().rev().collect();
        let mut parent = file.parent.as_ref();
        while let Some(id) = parent {
            common
                .entry(id)
                .and_modify(|folder| {
                    let shared = folder
                        .common
                        .iter()
                        .zip(&dir)
                        .take_while(|(a, b)| a == b)
                        .count();
                    folder.common.truncate(shared);
                    folder.files += 1;
                })
                .or_insert_with(|| Folder {
                    common: dir.clone(),
                    files: 1,
                });
            parent = graph.node(id).and_then(|n| n.parent.as_ref());
        }
    }
    let wanted: Vec<&str> = folder.split('/').filter(|s| !s.is_empty()).collect();
    common
        .into_iter()
        .filter(|(id, entry)| {
            entry.common == wanted
                || graph
                    .node(id)
                    .and_then(|n| n.path.as_deref())
                    .is_some_and(|p| p.trim_end_matches('/') == folder)
        })
        .min_by(|(a, fa), (b, fb)| fa.files.cmp(&fb.files).then_with(|| b.cmp(a)))
        .map(|(id, _)| id.clone())
}
