//! Seam 2 of ticket C05: the launch request applied to a session, on real refs. Workspace
//! `tests/fixtures/shop-space` (`web` has `feat/order-badge`, `api` has `feat/order-total`, both
//! have `main`; the file says web = feat/order-badge into main, api = feat/order-total into main)
//! and acme-shop (`main`, `feat/promo-codes`).
//!
//! API expected:
//! - `Session::open_with(path, options, &LaunchRequest) -> Result<Session, AppError>` and
//!   `Session::open_workspace_with(path, options, &LaunchRequest)`: like `open` / `open_workspace`
//!   with the launch request of `relief` applied (`SessionOptions` is left as it is, so that no
//!   existing literal changes). On a repository the opening range is the request's positional
//!   range, else `destination...source` (`..` with `direct`; the working tree is `WORKTREE`, the
//!   destination `main` or the default of the repository when absent). On a workspace the
//!   comparison of each repository goes through `set_repo_comparison(.., save = false)`.
//! - `Session::launch_warnings(&self) -> Vec<String>`: one line per workspace repository where no
//!   name given exists (it keeps its default comparison); the line names the repository and the
//!   names tried.
//! - Errors (`AppError`): on a repository, no name of `-s` / `-i` exists, or `--repo` is given; on
//!   a workspace, `--repo` names a repository that is not in it.
//! - Nothing is written in the workspace file nor in `.relief/settings.json`.

mod common;

use std::fs;
use std::path::{Path, PathBuf};

use common::{build, options};
use relief_app::{LaunchRequest, Session};
use relief_fixtures::Fixture;
use tempfile::TempDir;

struct Space {
    _dir: TempDir,
    ws: PathBuf,
}

fn space() -> Space {
    let dir = TempDir::new().unwrap();
    let root = dir.path().to_path_buf();
    for name in ["shop-api", "shop-web"] {
        Fixture::load(name)
            .unwrap()
            .build(&root.join(name))
            .unwrap();
    }
    let ws = root.join("shop-space");
    fs::create_dir(&ws).unwrap();
    fs::copy(
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../../tests/fixtures/shop-space/shop.relief.json"),
        ws.join("shop.relief.json"),
    )
    .unwrap();
    Space { _dir: dir, ws }
}

fn launch(source: Option<&str>, into: Option<&str>, direct: bool, repos: &[&str]) -> LaunchRequest {
    LaunchRequest::new(None, source, into, direct, repos).unwrap()
}

fn rows(session: &Session) -> Vec<(String, String, String)> {
    session
        .repo_comparisons()
        .into_iter()
        .map(|c| (c.name, c.source, c.destination))
        .collect()
}

fn row(name: &str, source: &str, destination: &str) -> (String, String, String) {
    (name.to_owned(), source.to_owned(), destination.to_owned())
}

#[test]
fn each_repository_of_a_workspace_opens_on_the_branch_that_exists_in_it() {
    let s = space();
    let request = launch(
        Some("feat/order-badge,feat/order-total"),
        Some("main"),
        false,
        &[],
    );
    let session = Session::open_workspace_with(&s.ws, options(None), &request).unwrap();
    assert_eq!(
        rows(&session),
        [
            row("web", "feat/order-badge", "main"),
            row("api", "feat/order-total", "main")
        ]
    );
    assert!(session.launch_warnings().is_empty());
}

#[test]
fn repo_options_set_one_comparison_per_repository() {
    let s = space();
    let request = launch(
        None,
        None,
        false,
        &["web=main:main", "api=feat/order-total:main"],
    );
    let session = Session::open_workspace_with(&s.ws, options(None), &request).unwrap();
    assert_eq!(
        rows(&session),
        [
            row("web", "main", "main"),
            row("api", "feat/order-total", "main")
        ]
    );
}

#[test]
fn a_repo_option_with_only_a_source_keeps_the_destination_of_the_file() {
    let s = space();
    let request = launch(None, None, false, &["web=main"]);
    let session = Session::open_workspace_with(&s.ws, options(None), &request).unwrap();
    assert_eq!(
        rows(&session),
        [
            row("web", "main", "main"),
            row("api", "feat/order-total", "main")
        ]
    );
}

#[test]
fn a_repository_without_the_branch_keeps_its_default_and_warns() {
    let s = space();
    let request = launch(Some("feat/order-badge"), Some("main"), false, &[]);
    let session = Session::open_workspace_with(&s.ws, options(None), &request).unwrap();
    assert_eq!(
        rows(&session),
        [
            row("web", "feat/order-badge", "main"),
            row("api", "feat/order-total", "main")
        ]
    );
    let warnings = session.launch_warnings();
    assert_eq!(warnings.len(), 1, "{warnings:?}");
    assert!(warnings[0].contains("api"), "{}", warnings[0]);
    assert!(warnings[0].contains("feat/order-badge"), "{}", warnings[0]);
}

#[test]
fn the_launch_options_write_nothing() {
    let s = space();
    let file = s.ws.join("shop.relief.json");
    let before = fs::read_to_string(&file).unwrap();
    let request = launch(None, None, false, &["web=main:main", "api=main:main"]);
    let session = Session::open_workspace_with(&s.ws, options(None), &request).unwrap();
    assert_eq!(rows(&session)[0], row("web", "main", "main"));
    assert_eq!(fs::read_to_string(&file).unwrap(), before);
    assert!(!s.ws.join(".relief/settings.json").exists());
    assert!(!s.ws.join("../shop-web/.relief/settings.json").exists());
}

#[test]
fn a_repo_option_naming_a_repository_outside_the_workspace_is_an_error() {
    let s = space();
    let request = launch(None, None, false, &["nope=main:main"]);
    let err = Session::open_workspace_with(&s.ws, options(None), &request)
        .err()
        .expect("unknown repository");
    assert!(err.to_string().contains("nope"), "{err}");
}

#[test]
fn a_repository_opens_on_source_merged_into_destination() {
    let acme = build(|_| {});
    let request = launch(Some("feat/promo-codes"), Some("main"), false, &[]);
    let session = Session::open_with(&acme.path, options(None), &request).unwrap();
    assert_eq!(
        session.meta().range.as_deref(),
        Some("main...feat/promo-codes")
    );
}

#[test]
fn direct_gives_a_two_dot_range() {
    let acme = build(|_| {});
    let request = launch(Some("feat/promo-codes"), Some("main"), true, &[]);
    let session = Session::open_with(&acme.path, options(None), &request).unwrap();
    assert_eq!(
        session.meta().range.as_deref(),
        Some("main..feat/promo-codes")
    );
}

#[test]
fn without_source_the_working_tree_is_compared_with_the_destination() {
    let acme = build(|_| {});
    let request = launch(None, Some("main"), false, &[]);
    let session = Session::open_with(&acme.path, options(None), &request).unwrap();
    assert_eq!(session.meta().range.as_deref(), Some("main...WORKTREE"));
}

#[test]
fn without_into_the_default_destination_of_the_repository_is_used() {
    let acme = build(|_| {});
    let request = launch(Some("feat/promo-codes"), None, false, &[]);
    let session = Session::open_with(&acme.path, options(None), &request).unwrap();
    assert_eq!(
        session.meta().range.as_deref(),
        Some("main...feat/promo-codes")
    );
}

#[test]
fn fallback_names_pick_the_first_one_that_exists_in_a_repository() {
    let acme = build(|_| {});
    let request = launch(
        Some("nope,feat/promo-codes"),
        Some("master,main"),
        false,
        &[],
    );
    let session = Session::open_with(&acme.path, options(None), &request).unwrap();
    assert_eq!(
        session.meta().range.as_deref(),
        Some("main...feat/promo-codes")
    );
}

#[test]
fn the_positional_range_still_opens_the_repository() {
    let acme = build(|_| {});
    let request =
        LaunchRequest::new(Some("main...feat/promo-codes"), None, None, false, &[]).unwrap();
    let session = Session::open_with(&acme.path, options(None), &request).unwrap();
    assert_eq!(
        session.meta().range.as_deref(),
        Some("main...feat/promo-codes")
    );
}

#[test]
fn a_repository_where_no_name_exists_is_an_error() {
    let acme = build(|_| {});
    for request in [
        launch(Some("nope,nada"), Some("main"), false, &[]),
        launch(Some("feat/promo-codes"), Some("nope"), false, &[]),
    ] {
        let err = Session::open_with(&acme.path, options(None), &request)
            .err()
            .expect("no such ref");
        assert!(err.to_string().contains("nope"), "{err}");
    }
}

#[test]
fn a_repo_option_on_a_single_repository_is_an_error() {
    let acme = build(|_| {});
    let request = launch(None, None, false, &["web=main:main"]);
    let err = Session::open_with(&acme.path, options(None), &request)
        .err()
        .expect("--repo needs a workspace");
    assert!(err.to_string().contains("workspace"), "{err}");
}

#[test]
fn the_launch_options_do_not_write_the_settings_of_the_repository() {
    let acme = build(|_| {});
    let request = launch(Some("feat/promo-codes"), Some("main"), false, &[]);
    Session::open_with(&acme.path, options(None), &request).unwrap();
    assert!(!acme.path.join(".relief/settings.json").exists());
}

/// Workspace and `--direct`: `main` of `api` gets a commit that `feat/order-total` lacks, so that
/// `main..feat/order-total` (direct) shows `src/extra.ts` as removed while `main...feat/order-total`
/// does not.
///
/// API expected: `Session::open_workspace_with(.., &request with direct = true)` makes the diff of
/// each repository a direct one (`destination..source`), seen through `Session::diff(&DiffRequest
/// ::default())`; the existing `diff.nodes` ids are enough.
#[test]
fn direct_applies_to_every_repository_of_a_workspace() {
    let s = space();
    let api = s.ws.join("../shop-api");
    let git = |args: &[&str]| {
        let out = std::process::Command::new("git")
            .arg("-C")
            .arg(&api)
            .args(["-c", "user.name=t", "-c", "user.email=t@t"])
            .args(args)
            .output()
            .unwrap();
        assert!(
            out.status.success(),
            "{args:?}: {}",
            String::from_utf8_lossy(&out.stderr)
        );
    };
    git(&["checkout", "-q", "main"]);
    fs::write(api.join("src/extra.ts"), "export const extra = 1;\n").unwrap();
    git(&["add", "src/extra.ts"]);
    git(&["commit", "-q", "-m", "feat: extra on main"]);
    let ids = |direct: bool| -> Vec<String> {
        let request = launch(
            Some("feat/order-badge,feat/order-total"),
            Some("main"),
            direct,
            &[],
        );
        let session = Session::open_workspace_with(&s.ws, options(None), &request).unwrap();
        session
            .diff(&relief_app::DiffRequest::default())
            .unwrap()
            .diff
            .nodes
            .iter()
            .map(|c| c.id.to_string())
            .collect()
    };
    assert!(!ids(false).iter().any(|i| i.contains("file:src/extra.ts")));
    assert!(ids(true).iter().any(|i| i.contains("file:src/extra.ts")));
}
