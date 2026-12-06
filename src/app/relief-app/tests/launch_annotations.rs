//! Seam 2 of ticket C07: a session opened with a `LaunchBrief` resolves the annotations on the
//! source side of the comparison. Fixtures: acme-shop (`main...feat/promo-codes`) and the
//! workspace `tests/fixtures/shop-space` (`web` = `shop-web` on `feat/order-badge`).
//!
//! API expected:
//! - `Session::open_with_brief(path, options, &LaunchRequest, LaunchBrief) -> Result<Session,
//!   AppError>` and `Session::open_workspace_with_brief(..)` (same arguments): like `open_with` /
//!   `open_workspace_with`, with the brief attached.
//! - `Session::launch_brief(&self) -> Option<LaunchBrief>`: the brief with each target resolved
//!   (`AnnotationTarget::Node { at, id }`, `id` = the node of the source snapshot: file, symbol,
//!   method, folder) or left `Unresolved { at }`, and each `done` state.
//! - `Session::launch_warnings()` gets one line per unresolved annotation:
//!   `annotation <index>: target not found: <at>`.
//! - `Session::set_annotation_done(&self, index: u32, done: bool) -> Result<(), AppError>`: kept
//!   in the review state folder of the comparison, by fingerprint (source, `at`, `text`); needs a
//!   data folder (`AppError::NoDataDir` otherwise).
//! - In a workspace `at` is prefixed by the repository name (`web:src/OrderList.ts`); an unknown
//!   repository leaves the annotation unresolved. In a single repository a `NAME:` prefix is
//!   not resolved here (the binary refuses it before).

mod common;

use std::fs;
use std::path::{Path, PathBuf};

use common::{Acme, RANGE, REFRESH, build, options};
use relief_app::{
    AnnotationTarget, DataDirEnv, LaunchBrief, LaunchRequest, Session, SessionOptions,
};
use relief_fixtures::Fixture;
use tempfile::TempDir;

fn brief(json: &str) -> LaunchBrief {
    LaunchBrief::parse(json, Some("claude-code"), "stdin", "2026-12-06T10:00:00Z").unwrap()
}

fn request() -> LaunchRequest {
    LaunchRequest::new(None, Some("feat/promo-codes"), Some("main"), false, &[]).unwrap()
}

fn with_data(data: &TempDir) -> SessionOptions {
    let mut opts = options(None);
    opts.data_dir = Some(DataDirEnv {
        relief_cache_dir: Some(data.path().to_path_buf()),
        xdg_cache_home: None,
        home: None,
    });
    opts
}

fn open(acme: &Acme, data: &TempDir, json: &str) -> Session {
    Session::open_with_brief(&acme.path, with_data(data), &request(), brief(json)).unwrap()
}

fn targets(session: &Session) -> Vec<AnnotationTarget> {
    session
        .launch_brief()
        .unwrap()
        .annotations
        .into_iter()
        .map(|a| a.target)
        .collect()
}

fn node(at: &str, id: &str) -> AnnotationTarget {
    AnnotationTarget::Node {
        at: at.to_owned(),
        id: id.parse().unwrap(),
    }
}

const FORMS: &str = r#"{"annotations":[
  {"at":"apps/api/billing/discount.ts","text":"file"},
  {"at":"apps/api/billing/invoice.ts#computeTotal","text":"function"},
  {"at":"apps/api/auth/session.ts#SessionStore.refresh","kind":"warning","text":"method"},
  {"at":"apps/api/billing/","text":"folder"},
  {"at":"apps/web/components/PromoCodeInput.tsx","lines":[1,1],"kind":"question","text":"lines"},
  {"text":"whole PR"}
]}"#;

#[test]
fn every_form_of_target_resolves_on_the_source_side() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open(&acme, &data, FORMS);
    assert_eq!(
        targets(&session),
        [
            node(
                "apps/api/billing/discount.ts",
                "pkg:@acme/api/billing::file:apps/api/billing/discount.ts"
            ),
            node(
                "apps/api/billing/invoice.ts#computeTotal",
                "pkg:@acme/api/billing::file:apps/api/billing/invoice.ts::sym:computeTotal"
            ),
            node("apps/api/auth/session.ts#SessionStore.refresh", REFRESH),
            node("apps/api/billing/", "pkg:@acme/api/billing"),
            node(
                "apps/web/components/PromoCodeInput.tsx",
                "pkg:@acme/web/components::file:apps/web/components/PromoCodeInput.tsx"
            ),
            AnnotationTarget::Pr,
        ]
    );
    assert!(session.launch_warnings().is_empty());
    let brief = session.launch_brief().unwrap();
    assert_eq!(brief.annotations[4].lines, Some([1, 1]));
    assert_eq!(brief.annotations[2].source, "claude-code");
}

#[test]
fn a_target_that_exists_only_on_the_destination_side_is_not_resolved() {
    // legacyCoupon.ts exists on main and is deleted by the PR: absent from the source side.
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open(
        &acme,
        &data,
        r#"{"annotations":[{"at":"apps/api/billing/legacyCoupon.ts","text":"gone"}]}"#,
    );
    assert_eq!(
        targets(&session),
        [AnnotationTarget::Unresolved {
            at: "apps/api/billing/legacyCoupon.ts".to_owned()
        }]
    );
}

#[test]
fn a_missing_target_stays_listed_unresolved_with_a_warning_line() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open(
        &acme,
        &data,
        r#"{"annotations":[
            {"text":"fine"},
            {"at":"apps/web/hooks/usePromo.ts","text":"missing file"},
            {"at":"apps/api/billing/invoice.ts#nope","text":"missing symbol"}
        ]}"#,
    );
    let brief = session.launch_brief().unwrap();
    assert_eq!(brief.annotations.len(), 3);
    assert_eq!(
        targets(&session)[1..],
        [
            AnnotationTarget::Unresolved {
                at: "apps/web/hooks/usePromo.ts".to_owned()
            },
            AnnotationTarget::Unresolved {
                at: "apps/api/billing/invoice.ts#nope".to_owned()
            }
        ]
    );
    assert_eq!(
        session.launch_warnings(),
        [
            "annotation 2: target not found: apps/web/hooks/usePromo.ts",
            "annotation 3: target not found: apps/api/billing/invoice.ts#nope"
        ]
    );
}

#[test]
fn done_survives_a_reopening_with_the_same_file() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let json = r#"{"annotations":[
        {"at":"apps/api/auth/session.ts","text":"first"},
        {"text":"second"}]}"#;
    let session = open(&acme, &data, json);
    assert!(
        session
            .launch_brief()
            .unwrap()
            .annotations
            .iter()
            .all(|a| !a.done)
    );
    session.set_annotation_done(2, true).unwrap();
    let done = |s: &Session| -> Vec<bool> {
        s.launch_brief()
            .unwrap()
            .annotations
            .iter()
            .map(|a| a.done)
            .collect()
    };
    assert_eq!(done(&session), [false, true]);

    let reopened = open(&acme, &data, json);
    assert_eq!(done(&reopened), [false, true]);

    reopened.set_annotation_done(2, false).unwrap();
    assert_eq!(done(&open(&acme, &data, json)), [false, false]);
}

#[test]
fn done_is_attached_to_the_annotation_not_to_its_position() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    open(
        &acme,
        &data,
        r#"{"annotations":[{"text":"first"},{"text":"second"}]}"#,
    )
    .set_annotation_done(1, true)
    .unwrap();

    // Same texts in another order, plus a new first annotation: "first" is done wherever it is.
    let reopened = open(
        &acme,
        &data,
        r#"{"annotations":[{"text":"new"},{"text":"second"},{"text":"first"}]}"#,
    );
    let done: Vec<(String, bool)> = reopened
        .launch_brief()
        .unwrap()
        .annotations
        .into_iter()
        .map(|a| (a.text, a.done))
        .collect();
    assert_eq!(
        done,
        [
            ("new".to_owned(), false),
            ("second".to_owned(), false),
            ("first".to_owned(), true)
        ]
    );
}

#[test]
fn done_without_a_data_folder_is_refused() {
    let acme = build(|_| {});
    let mut opts = options(None);
    opts.data_dir = None;
    let session = Session::open_with_brief(
        &acme.path,
        opts,
        &LaunchRequest::new(Some(RANGE), None, None, false, &[]).unwrap(),
        brief(r#"{"annotations":[{"text":"x"}]}"#),
    )
    .unwrap();
    assert_eq!(
        session.set_annotation_done(1, true).unwrap_err().code(),
        "no_data_dir"
    );
}

#[test]
fn a_session_without_a_brief_has_none() {
    let acme = build(|_| {});
    let session = Session::open_with(&acme.path, options(None), &request()).unwrap();
    assert!(session.launch_brief().is_none());
}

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

#[test]
fn in_a_workspace_a_prefixed_target_resolves_in_its_repository() {
    let s = space();
    let session = Session::open_workspace_with_brief(
        &s.ws,
        options(None),
        &LaunchRequest::default(),
        brief(
            r#"{"annotations":[
                {"at":"web:src/OrderList.ts","text":"file"},
                {"at":"web:src/OrderList.ts#renderOrders","text":"symbol"},
                {"text":"whole PR"}]}"#,
        ),
    )
    .unwrap();
    assert_eq!(
        targets(&session),
        [
            node(
                "web:src/OrderList.ts",
                "repo:web/pkg:shop-web/src::file:src/OrderList.ts"
            ),
            node(
                "web:src/OrderList.ts#renderOrders",
                "repo:web/pkg:shop-web/src::file:src/OrderList.ts::sym:renderOrders"
            ),
            AnnotationTarget::Pr,
        ]
    );
    assert!(session.launch_warnings().is_empty());
}

#[test]
fn in_a_workspace_an_unknown_repository_leaves_the_annotation_unresolved() {
    let s = space();
    let session = Session::open_workspace_with_brief(
        &s.ws,
        options(None),
        &LaunchRequest::default(),
        brief(r#"{"annotations":[{"at":"billing:src/orders.ts","text":"nobody"}]}"#),
    )
    .unwrap();
    assert_eq!(
        targets(&session),
        [AnnotationTarget::Unresolved {
            at: "billing:src/orders.ts".to_owned()
        }]
    );
    assert_eq!(
        session.launch_warnings(),
        ["annotation 1: target not found: billing:src/orders.ts"]
    );
}
