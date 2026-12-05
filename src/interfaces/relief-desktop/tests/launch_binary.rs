//! Seam 2 of ticket C05 (binary side): the launch options that are refused exit with code 2 and a
//! message on stderr, before any window (no display needed).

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

#[test]
fn a_range_with_source_exits_with_code_2() {
    let (_dir, path) = acme();
    desktop()
        .arg(&path)
        .args(["main...feat/promo-codes", "-s", "feat/promo-codes"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("range"));
}

#[test]
fn repo_on_a_single_repository_exits_with_code_2() {
    let (_dir, path) = acme();
    desktop()
        .arg(&path)
        .args(["--repo", "web=main:main"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("workspace"));
}

#[test]
fn a_source_that_exists_nowhere_exits_with_code_2() {
    let (_dir, path) = acme();
    desktop()
        .arg(&path)
        .args(["-s", "nope-branch", "-i", "main"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("nope-branch"));
}

#[test]
fn options_without_a_path_exit_with_code_2() {
    desktop()
        .args(["-s", "feat/x"])
        .assert()
        .code(2)
        .stderr(predicate::str::contains("path"));
}
