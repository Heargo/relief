//! Seam 1 of ticket R09: `Session::review_notes` and friends on acme-shop.
//!
//! API expected:
//! - `relief_model::NoteKind { Note, Question, ToFix }`, `NoteStatus { Open, Resolved }`;
//! - `relief_model::NewReviewNote { node: NodeId, to: Option<NodeId>, line: Option<u32>,
//!   kind: NoteKind, text: String }` (`to` is set for a note on the edge `node -> to`;
//!   `line` is the new-file line of the diff, an optional landmark);
//! - `relief_model::ReviewNote { id: u32, node, to, line, kind, status, text }` (Clone, PartialEq, Debug);
//! - `Session::review_notes(&RangeSpec) -> Result<Vec<ReviewNote>, AppError>` (in creation order);
//! - `Session::add_review_note(&RangeSpec, NewReviewNote) -> Result<ReviewNote, AppError>`
//!   (status `Open`, a fresh `id`);
//! - `Session::update_review_note(&RangeSpec, &ReviewNote) -> Result<(), AppError>`
//!   (error code `note_not_found` for an unknown id);
//! - `Session::delete_review_note(&RangeSpec, u32) -> Result<(), AppError>` (same error code);
//! - error code `no_data_dir` without a data folder; files in `<data>/state/review/`.

mod common;

use common::*;
use relief_app::{DataDirEnv, RangeSpec, Session, SessionOptions};
use relief_model::{NewReviewNote, NodeId, NoteKind, NoteStatus};
use tempfile::TempDir;

fn open_with_data(acme: &Acme, data: &TempDir) -> Session {
    let mut opts: SessionOptions = options(Some(RangeSpec::parse(RANGE).unwrap()));
    opts.data_dir = Some(DataDirEnv {
        relief_cache_dir: Some(data.path().to_path_buf()),
        xdg_cache_home: None,
        home: None,
    });
    Session::open(&acme.path, opts).unwrap()
}

fn range() -> RangeSpec {
    RangeSpec::parse(RANGE).unwrap()
}

fn id(text: &str) -> NodeId {
    text.parse().unwrap()
}

fn question(text: &str) -> NewReviewNote {
    NewReviewNote {
        node: id(REFRESH),
        to: None,
        line: None,
        kind: NoteKind::Question,
        text: text.to_owned(),
    }
}

#[test]
fn a_note_added_is_read_back_after_reopening_the_session() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let added = open_with_data(&acme, &data)
        .add_review_note(&range(), question("Why can it return null?"))
        .unwrap();
    assert_eq!(added.status, NoteStatus::Open);
    assert_eq!(added.kind, NoteKind::Question);
    assert_eq!(added.node, id(REFRESH));
    assert_eq!(added.text, "Why can it return null?");

    let notes = open_with_data(&acme, &data).review_notes(&range()).unwrap();
    assert_eq!(notes, vec![added]);
}

#[test]
fn a_range_without_notes_is_empty_and_another_range_does_not_see_them() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data);
    assert!(session.review_notes(&range()).unwrap().is_empty());

    session.add_review_note(&range(), question("Why?")).unwrap();
    let other = RangeSpec::parse("main..feat/promo-codes").unwrap();
    assert!(session.review_notes(&other).unwrap().is_empty());
    assert_eq!(session.review_notes(&range()).unwrap().len(), 1);
}

#[test]
fn a_note_keeps_its_edge_and_its_diff_line() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data);
    let on_edge = session
        .add_review_note(
            &range(),
            NewReviewNote {
                node: id(COMPUTE_TOTAL),
                to: Some(id(DISCOUNT_FILE)),
                line: Some(15),
                kind: NoteKind::ToFix,
                text: "Check the rounding".to_owned(),
            },
        )
        .unwrap();

    let reopened = open_with_data(&acme, &data);
    let notes = reopened.review_notes(&range()).unwrap();
    assert_eq!(notes, vec![on_edge]);
    assert_eq!(notes[0].to, Some(id(DISCOUNT_FILE)));
    assert_eq!(notes[0].line, Some(15));
    assert_eq!(notes[0].kind, NoteKind::ToFix);
}

#[test]
fn ids_are_distinct_and_notes_come_back_in_creation_order() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data);
    let first = session.add_review_note(&range(), question("one")).unwrap();
    let second = session.add_review_note(&range(), question("two")).unwrap();
    assert_ne!(first.id, second.id);

    let texts: Vec<String> = session
        .review_notes(&range())
        .unwrap()
        .into_iter()
        .map(|n| n.text)
        .collect();
    assert_eq!(texts, ["one", "two"]);
}

#[test]
fn updating_a_note_settles_it_and_changes_its_text_and_kind() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data);
    let mut note = session.add_review_note(&range(), question("Why?")).unwrap();
    note.status = NoteStatus::Resolved;
    note.kind = NoteKind::Note;
    note.text = "Answered in the PR".to_owned();
    session.update_review_note(&range(), &note).unwrap();

    let reopened = open_with_data(&acme, &data);
    assert_eq!(reopened.review_notes(&range()).unwrap(), vec![note]);
}

#[test]
fn deleting_a_note_removes_only_that_one() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data);
    let first = session.add_review_note(&range(), question("one")).unwrap();
    let second = session.add_review_note(&range(), question("two")).unwrap();
    session.delete_review_note(&range(), first.id).unwrap();

    let reopened = open_with_data(&acme, &data);
    assert_eq!(reopened.review_notes(&range()).unwrap(), vec![second]);
}

#[test]
fn updating_or_deleting_an_unknown_note_is_note_not_found() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data);
    let mut ghost = session.add_review_note(&range(), question("x")).unwrap();
    session.delete_review_note(&range(), ghost.id).unwrap();

    ghost.text = "again".to_owned();
    let err = session.update_review_note(&range(), &ghost).unwrap_err();
    assert_eq!(err.code(), "note_not_found");
    let err = session.delete_review_note(&range(), ghost.id).unwrap_err();
    assert_eq!(err.code(), "note_not_found");
}

#[test]
fn notes_are_stored_under_state_review_next_to_the_seen_state() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    open_with_data(&acme, &data)
        .add_review_note(&range(), question("Why?"))
        .unwrap();
    let dir = data.path().join("state").join("review");
    let mut texts = Vec::new();
    for entry in std::fs::read_dir(&dir).unwrap() {
        texts.push(std::fs::read_to_string(entry.unwrap().path()).unwrap());
    }
    assert!(
        texts
            .iter()
            .any(|t| t.contains("Why?") && t.contains(RANGE)),
        "{texts:?}"
    );
}

#[test]
fn saving_the_seen_state_does_not_erase_the_notes() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data);
    let note = session.add_review_note(&range(), question("Why?")).unwrap();
    session
        .set_review_state(
            &range(),
            &relief_model::ReviewState {
                seen: vec![id(COMPUTE_TOTAL)],
            },
        )
        .unwrap();
    assert_eq!(session.review_notes(&range()).unwrap(), vec![note]);
    assert_eq!(
        session.review_state(&range()).unwrap().seen,
        vec![id(COMPUTE_TOTAL)]
    );
}

#[test]
fn without_a_data_dir_the_error_code_is_no_data_dir() {
    let (_acme, session) = acme();
    assert_eq!(
        session.review_notes(&range()).unwrap_err().code(),
        "no_data_dir"
    );
    assert_eq!(
        session
            .add_review_note(&range(), question("x"))
            .unwrap_err()
            .code(),
        "no_data_dir"
    );
}
