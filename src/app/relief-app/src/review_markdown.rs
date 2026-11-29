//! The Markdown of a review: range, progress, signals and notes, ready to paste in a PR.

use std::collections::BTreeMap;

use relief_model::{NodeId, NoteKind, NoteStatus, ReviewNote, ReviewSummary};

/// Seen and total files of the reading order.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Progress {
    pub seen: usize,
    pub total: usize,
}

/// A symbol by its name, a file by its path.
fn label(id: &NodeId) -> String {
    id.symbol_key()
        .or_else(|| id.file_path().map(str::to_owned))
        .unwrap_or_else(|| id.to_string())
}

fn kind_label(kind: NoteKind) -> &'static str {
    match kind {
        NoteKind::Note => "note",
        NoteKind::Question => "question",
        NoteKind::ToFix => "to fix",
    }
}

fn signals(summary: &ReviewSummary) -> Vec<String> {
    let mut lines = Vec::new();
    for s in summary.signatures.iter().filter(|s| s.breaking) {
        let file = s.node.file_path().unwrap_or_default();
        lines.push(format!(
            "- Breaking signature: `{}` ({file}), {} direct callers, {} transitive",
            label(&s.node),
            s.direct_callers,
            s.transitive_callers
        ));
    }
    for c in &summary.couplings_added {
        lines.push(format!("- New coupling: `{}` -> `{}`", c.from, c.to));
    }
    for v in summary.violations.iter().filter(|v| v.introduced) {
        lines.push(format!(
            "- Introduced violation: `{}`, `{}` -> `{}`",
            v.rule,
            label(&v.edge.from),
            label(&v.edge.to)
        ));
    }
    lines
}

fn note_line(note: &ReviewNote) -> String {
    let mark = if note.status == NoteStatus::Resolved {
        "x"
    } else {
        " "
    };
    let path = note.node.file_path().unwrap_or_default();
    let place = match note.line {
        Some(line) => format!("{path}:{line}"),
        None => path.to_owned(),
    };
    let symbol = note
        .node
        .symbol_key()
        .map(|s| format!(" `{s}`"))
        .unwrap_or_default();
    format!(
        "- [{mark}] {} `{place}`{symbol}: {}",
        kind_label(note.kind),
        // One list item per note: a line break would end it.
        note.text.split_whitespace().collect::<Vec<_>>().join(" ")
    )
}

/// Formats the review; `notes` are listed as given (the caller leaves out the resolved ones).
pub fn format_review(
    range: &str,
    progress: Progress,
    summary: &ReviewSummary,
    notes: &[ReviewNote],
) -> String {
    let mut sections = vec![
        format!("# Review of {range}"),
        format!("Progress: {}/{} seen", progress.seen, progress.total),
    ];
    let signals = signals(summary);
    if !signals.is_empty() {
        sections.push(format!("## Signals\n\n{}", signals.join("\n")));
    }
    if !notes.is_empty() {
        let mut by_file: BTreeMap<String, Vec<&ReviewNote>> = BTreeMap::new();
        for note in notes {
            let path = note.node.file_path().unwrap_or_default().to_owned();
            by_file.entry(path).or_default().push(note);
        }
        let mut block = vec!["## Notes".to_owned()];
        for (path, notes) in by_file {
            let lines: Vec<String> = notes.into_iter().map(note_line).collect();
            block.push(format!("### {path}\n\n{}", lines.join("\n")));
        }
        sections.push(block.join("\n\n"));
    }
    let mut text = sections.join("\n\n");
    text.push('\n');
    text
}
