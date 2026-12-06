//! Seam 3 of ticket C07 (binary side): `--annotations` and `--by` that are refused exit with code
//! 2 and a message on stderr, before any window (no display needed). `--annotations -` reads the
//! standard input.

use assert_cmd::Command;
use predicates::prelude::*;
use relief_fixtures::Fixture;
use tempfile::TempDir;

fn desktop() -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_relief"));
    cmd.env_remove("DISPLAY").env_remove("WAYLAND_DISPLAY");
    cmd
}

fn acme() -> (TempDir, std::path::PathBuf) {
    let dir = TempDir::new().unwrap();
    let path = dir.path().join("acme");
    Fixture::load("acme-shop").unwrap().build(&path).unwrap();
    (dir, path)
}

fn file(dir: &TempDir, content: &str) -> std::path::PathBuf {
    let path = dir.path().join("review.json");
    std::fs::write(&path, content).unwrap();
    path
}

#[test]
fn invalid_json_on_stdin_exits_with_code_2_and_the_position() {
    let (_dir, path) = acme();
    desktop()
        .arg(&path)
        .args(["--annotations", "-", "--by", "claude-code"])
        .write_stdin("{\n  \"annotations\": [\n  oops\n}")
        .assert()
        .code(2)
        .stderr(predicate::str::contains("line 3"));
}

#[test]
fn a_file_without_source_and_without_by_exits_with_code_2() {
    let (dir, path) = acme();
    let brief = file(&dir, r#"{"annotations":[{"text":"x"}]}"#);
    desktop()
        .arg(&path)
        .arg("--annotations")
        .arg(&brief)
        .assert()
        .code(2)
        .stderr(predicate::str::contains("source"));
}

#[test]
fn stdin_without_source_is_refused_after_being_read() {
    let (_dir, path) = acme();
    desktop()
        .arg(&path)
        .args(["--annotations", "-"])
        .write_stdin(r#"{"annotations":[{"text":"x"}]}"#)
        .assert()
        .code(2)
        .stderr(predicate::str::contains("source"));
}

#[test]
fn an_unreadable_file_exits_with_code_2() {
    let (dir, path) = acme();
    desktop()
        .arg(&path)
        .arg("--annotations")
        .arg(dir.path().join("missing.json"))
        .args(["--by", "claude-code"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("missing.json"));
}

#[test]
fn an_unknown_kind_exits_with_code_2() {
    let (dir, path) = acme();
    let brief = file(&dir, r#"{"annotations":[{"kind":"praise","text":"x"}]}"#);
    desktop()
        .arg(&path)
        .arg("--annotations")
        .arg(&brief)
        .args(["--by", "claude-code"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("praise"));
}

#[test]
fn by_without_annotations_exits_with_code_2() {
    let (_dir, path) = acme();
    desktop()
        .arg(&path)
        .args(["--by", "claude-code"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("--annotations"));
}

#[test]
fn annotations_without_a_path_exit_with_code_2() {
    let (dir, _path) = acme();
    let brief = file(&dir, r#"{"source":"s","annotations":[]}"#);
    desktop()
        .arg("--annotations")
        .arg(&brief)
        .assert()
        .code(2)
        .stderr(predicate::str::contains("path"));
}

#[test]
fn by_without_a_path_exits_with_code_2() {
    desktop()
        .args(["--by", "claude-code"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("path"));
}

#[test]
fn a_repository_prefix_on_a_single_repository_exits_with_code_2() {
    let (dir, path) = acme();
    let brief = file(
        &dir,
        r#"{"annotations":[{"at":"acme-web:apps/web/pages/Checkout.tsx","text":"x"}]}"#,
    );
    desktop()
        .arg(&path)
        .arg("--annotations")
        .arg(&brief)
        .args(["--by", "claude-code"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("acme-web"));
}

#[test]
fn the_help_shows_the_annotations_example_with_the_standard_input() {
    desktop()
        .arg("--help")
        .assert()
        .success()
        .stdout(predicate::str::contains("--annotations"))
        .stdout(predicate::str::contains("--by"))
        .stdout(predicate::str::contains("--annotations -"));
}
