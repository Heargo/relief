//! Seam 1 of ticket C07 (app side, no git): the annotations given at launch (`--annotations`,
//! `--by`) parsed into a `LaunchBrief`.
//!
//! API expected:
//! - `LaunchBrief::parse(json: &str, by: Option<&str>, origin: &str, received_at: &str) ->
//!   Result<LaunchBrief, AppError>`: `json` is the content of the file, `by` the `--by` value,
//!   `origin` the path of the file or `"stdin"`, `received_at` the instant of the launch (given
//!   by the caller: no clock here). Every refusal is `AppError::LaunchOptions`.
//! - `LaunchBrief { source: String, summary: Option<String>, origin: String, received_at: String,
//!   annotations: Vec<Annotation> }`.
//! - `Annotation { index: u32 (1-based, in file order), source: String, kind: AnnotationKind,
//!   text: String, target: AnnotationTarget, lines: Option<[u32; 2]>, done: bool }`.
//! - `AnnotationKind::{ Review, Question, Warning, Note }` (`Review` by default).
//! - `AnnotationTarget::{ Pr, Unresolved { at: String }, Node { at: String, id: NodeId } }`: at
//!   parse time an annotation without `at` targets the whole PR (`Pr`), any other is `Unresolved`
//!   (the session resolves it).

use relief_app::{AnnotationKind, AnnotationTarget, AppError, LaunchBrief};

fn parse(json: &str, by: Option<&str>) -> Result<LaunchBrief, AppError> {
    LaunchBrief::parse(json, by, "review-142.json", "2026-12-06T10:00:00Z")
}

fn refused(json: &str, by: Option<&str>, needle: &str) {
    match parse(json, by) {
        Err(AppError::LaunchOptions(message)) => assert!(
            message.contains(needle),
            "'{needle}' missing from: {message}"
        ),
        other => panic!("expected a launch refusal mentioning '{needle}', got {other:?}"),
    }
}

const FULL: &str = r#"{
  "source": "review-script",
  "summary": "Replaces the WELCOME10 coupon.",
  "annotations": [
    { "at": "apps/api/auth/session.ts#SessionStore.refresh", "kind": "warning",
      "text": "refresh returns null." },
    { "at": "apps/web/components/PromoCodeInput.tsx", "lines": [1, 3], "kind": "question",
      "text": "Direct import of @acme/db?" },
    { "text": "Payment e2e not run." }
  ]
}"#;

#[test]
fn a_file_becomes_a_brief_with_its_annotations_in_order() {
    let brief = parse(FULL, None).unwrap();
    assert_eq!(brief.source, "review-script");
    assert_eq!(
        brief.summary.as_deref(),
        Some("Replaces the WELCOME10 coupon.")
    );
    assert_eq!(brief.origin, "review-142.json");
    assert_eq!(brief.received_at, "2026-12-06T10:00:00Z");
    assert_eq!(brief.annotations.len(), 3);

    let first = &brief.annotations[0];
    assert_eq!(first.index, 1);
    assert_eq!(first.source, "review-script");
    assert_eq!(first.kind, AnnotationKind::Warning);
    assert_eq!(first.text, "refresh returns null.");
    assert_eq!(
        first.target,
        AnnotationTarget::Unresolved {
            at: "apps/api/auth/session.ts#SessionStore.refresh".to_owned()
        }
    );
    assert_eq!(first.lines, None);
    assert!(!first.done);

    let second = &brief.annotations[1];
    assert_eq!(second.index, 2);
    assert_eq!(second.kind, AnnotationKind::Question);
    assert_eq!(second.lines, Some([1, 3]));

    let third = &brief.annotations[2];
    assert_eq!(third.index, 3);
    assert_eq!(third.target, AnnotationTarget::Pr);
}

#[test]
fn the_kind_defaults_to_review() {
    let brief = parse(
        r#"{"source":"s","annotations":[{"text":"look here"}]}"#,
        None,
    )
    .unwrap();
    assert_eq!(brief.annotations[0].kind, AnnotationKind::Review);
}

#[test]
fn every_kind_is_accepted() {
    let brief = parse(
        r#"{"source":"s","annotations":[
            {"kind":"review","text":"a"},{"kind":"question","text":"b"},
            {"kind":"warning","text":"c"},{"kind":"note","text":"d"}]}"#,
        None,
    )
    .unwrap();
    let kinds: Vec<AnnotationKind> = brief.annotations.iter().map(|a| a.kind).collect();
    assert_eq!(
        kinds,
        [
            AnnotationKind::Review,
            AnnotationKind::Question,
            AnnotationKind::Warning,
            AnnotationKind::Note
        ]
    );
}

#[test]
fn by_replaces_the_source_of_the_file() {
    let brief = parse(FULL, Some("claude-code")).unwrap();
    assert_eq!(brief.source, "claude-code");
    assert!(brief.annotations.iter().all(|a| a.source == "claude-code"));
}

#[test]
fn by_is_enough_when_the_file_has_no_source() {
    let brief = parse(r#"{"annotations":[{"text":"x"}]}"#, Some("ci · danger-bot")).unwrap();
    assert_eq!(brief.source, "ci · danger-bot");
    assert_eq!(brief.summary, None);
}

#[test]
fn a_file_without_annotations_is_a_brief_with_a_summary_only() {
    let brief = parse(r#"{"source":"s","summary":"Just a summary."}"#, None).unwrap();
    assert!(brief.annotations.is_empty());
    assert_eq!(brief.summary.as_deref(), Some("Just a summary."));
}

#[test]
fn invalid_json_is_refused_with_its_position() {
    refused("{\n  \"source\": \"s\",\n  oops\n}", None, "line 3");
}

#[test]
fn no_source_at_all_is_refused() {
    refused(r#"{"annotations":[{"text":"x"}]}"#, None, "source");
}

#[test]
fn an_empty_source_is_refused() {
    refused(r#"{"source":"  ","annotations":[]}"#, None, "source");
    refused(r#"{"annotations":[]}"#, Some(""), "source");
}

#[test]
fn an_unknown_kind_is_refused() {
    refused(
        r#"{"source":"s","annotations":[{"kind":"praise","text":"x"}]}"#,
        None,
        "praise",
    );
}

#[test]
fn an_empty_text_is_refused() {
    refused(
        r#"{"source":"s","annotations":[{"text":"   "}]}"#,
        None,
        "text",
    );
    refused(
        r#"{"source":"s","annotations":[{"kind":"note"}]}"#,
        None,
        "text",
    );
}

#[test]
fn malformed_lines_are_refused() {
    for lines in ["[3, 1]", "[1]", "[1, 2, 3]", "\"1-2\"", "[0, 2]", "[-1, 2]"] {
        refused(
            &format!(r#"{{"source":"s","annotations":[{{"lines":{lines},"text":"x"}}]}}"#),
            None,
            "lines",
        );
    }
}

#[test]
fn the_refusal_names_the_annotation_at_fault() {
    refused(
        r#"{"source":"s","annotations":[{"text":"ok"},{"text":""}]}"#,
        None,
        "annotation 2",
    );
}
