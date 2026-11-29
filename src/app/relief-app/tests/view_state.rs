//! Seam 1 of ticket U27: `Session::view_state` / `set_view_state` on acme-shop.
//!
//! API expected:
//! - `relief_model::ViewState { version: u32, hidden: Vec<NodeId> }` (Default, Clone, PartialEq,
//!   Debug); `ViewState::default()` is `version: 1` (`ViewState::VERSION`) and nothing hidden;
//! - `Session::view_state() -> Result<ViewState, AppError>` (the default state when nothing was
//!   saved yet; no range: hidden nodes count for every range);
//! - `Session::set_view_state(&ViewState) -> Result<(), AppError>` (the last write wins);
//! - the file is `<data>/state/view.json`, a versioned object: unknown fields (U28 adds `order`)
//!   are ignored when reading, and a missing `hidden` reads as empty;
//! - error code `no_data_dir` without a data folder.

mod common;

use std::fs;

use common::*;
use relief_app::{DataDirEnv, RangeSpec, Session, SessionOptions};
use relief_model::{NodeId, ViewState};
use tempfile::TempDir;

const DB: &str = "pkg:@acme/db";

fn open_with_data(acme: &Acme, data: &TempDir, range: &str) -> Session {
    let mut opts: SessionOptions = options(Some(RangeSpec::parse(range).unwrap()));
    opts.data_dir = Some(DataDirEnv {
        relief_cache_dir: Some(data.path().to_path_buf()),
        xdg_cache_home: None,
        home: None,
    });
    Session::open(&acme.path, opts).unwrap()
}

fn state(ids: &[&str]) -> ViewState {
    ViewState {
        hidden: ids.iter().map(|i| i.parse::<NodeId>().unwrap()).collect(),
        ..ViewState::default()
    }
}

#[test]
fn the_hidden_nodes_are_read_back_after_reopening_the_session() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let saved = state(&[DB, INVOICE_FILE]);
    open_with_data(&acme, &data, RANGE)
        .set_view_state(&saved)
        .unwrap();
    assert_eq!(
        open_with_data(&acme, &data, RANGE).view_state().unwrap(),
        saved
    );
}

#[test]
fn nothing_saved_reads_as_the_default_state() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let read = open_with_data(&acme, &data, RANGE).view_state().unwrap();
    assert_eq!(read, ViewState::default());
    assert!(read.hidden.is_empty());
}

#[test]
fn the_state_does_not_depend_on_the_range() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    open_with_data(&acme, &data, RANGE)
        .set_view_state(&state(&[DB]))
        .unwrap();
    let other = open_with_data(&acme, &data, "main..feat/promo-codes");
    assert_eq!(other.view_state().unwrap(), state(&[DB]));
}

#[test]
fn the_last_write_wins_and_an_empty_list_shows_everything_again() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data, RANGE);
    session.set_view_state(&state(&[DB, INVOICE_FILE])).unwrap();
    session.set_view_state(&state(&[INVOICE_FILE])).unwrap();
    assert_eq!(session.view_state().unwrap(), state(&[INVOICE_FILE]));
    session.set_view_state(&ViewState::default()).unwrap();
    assert!(session.view_state().unwrap().hidden.is_empty());
}

#[test]
fn the_file_is_state_view_json_a_versioned_object() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    open_with_data(&acme, &data, RANGE)
        .set_view_state(&state(&[DB]))
        .unwrap();
    let text = fs::read_to_string(data.path().join("state").join("view.json")).unwrap();
    let json: serde_json::Value = serde_json::from_str(&text).unwrap();
    assert_eq!(json["version"], 1, "{text}");
    assert_eq!(json["hidden"], serde_json::json!([DB]), "{text}");
}

#[test]
fn unknown_fields_are_ignored_when_reading() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data, RANGE);
    fs::create_dir_all(data.path().join("state")).unwrap();
    fs::write(
        data.path().join("state").join("view.json"),
        format!(r#"{{"version":1,"hidden":["{DB}"],"order":["a","b"],"future":{{"x":1}}}}"#),
    )
    .unwrap();
    assert_eq!(session.view_state().unwrap(), state(&[DB]));
}

#[test]
fn without_a_data_dir_the_error_code_is_no_data_dir() {
    let (_acme, session) = acme();
    assert_eq!(session.view_state().unwrap_err().code(), "no_data_dir");
    assert_eq!(
        session.set_view_state(&state(&[DB])).unwrap_err().code(),
        "no_data_dir"
    );
}
