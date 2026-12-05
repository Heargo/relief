//! Seam 2 of ticket R13: the `Session::path` use case on the acme-shop fixture
//! (`main...feat/promo-codes`), by the public API only.
//!
//! API expected: `relief_app::PathRequest { range: Option<RangeSpec>, from: NodeId, to: NodeId,
//! follow_http: bool }` and `Session::path(&PathRequest) -> Result<PathResponse, AppError>`,
//! `PathResponse { path: Option<Vec<NodeId>> }` (every step from `from` to `to` included, `None`
//! when not connected). A file or a module endpoint stands for the symbols below it: the
//! shortest path from any of them to any of them. An unknown node is `AppError::UnknownNode`.

mod common;

use common::*;
use relief_app::{AppError, PathRequest, RangeSpec};
use relief_model::NodeId;

const CHECKOUT_PAGE: &str =
    "pkg:@acme/web/pages::file:apps/web/pages/Checkout.tsx::sym:CheckoutPage";
const USE_TOTALS: &str =
    "pkg:@acme/web/pages::file:apps/web/pages/Checkout.tsx::sym:useCheckoutTotals";
const POST_CHECKOUT: &str =
    "pkg:@acme/api/routes::file:apps/api/routes/checkout.ts::sym:postCheckout";
const CHARGE: &str = "pkg:@acme/api/billing::file:apps/api/billing/payment.ts::sym:chargeCustomer";
const CHECKOUT_FILE: &str = "pkg:@acme/web/pages::file:apps/web/pages/Checkout.tsx";
const SESSION_FILE: &str = "pkg:@acme/api/auth::file:apps/api/auth/session.ts";
const WEB_PAGES: &str = "pkg:@acme/web/pages";
const API_AUTH: &str = "pkg:@acme/api/auth";

fn request(from: &str, to: &str, follow_http: bool) -> PathRequest {
    PathRequest {
        range: Some(RangeSpec::parse(RANGE).unwrap()),
        from: from.parse::<NodeId>().unwrap(),
        to: to.parse::<NodeId>().unwrap(),
        follow_http,
    }
}

fn ids(path: &Option<Vec<NodeId>>) -> Vec<String> {
    path.as_ref()
        .expect("a path")
        .iter()
        .map(ToString::to_string)
        .collect()
}

#[test]
fn checkout_page_reaches_session_refresh_step_by_step_through_http() {
    let (_acme, session) = acme();
    let got = session
        .path(&request(CHECKOUT_PAGE, REFRESH, true))
        .unwrap();
    assert_eq!(
        ids(&got.path),
        [CHECKOUT_PAGE, USE_TOTALS, POST_CHECKOUT, CHARGE, REFRESH]
    );
}

#[test]
fn without_http_there_is_no_path() {
    let (_acme, session) = acme();
    let got = session
        .path(&request(CHECKOUT_PAGE, REFRESH, false))
        .unwrap();
    assert_eq!(got.path, None);
}

#[test]
fn there_is_no_path_the_other_way() {
    let (_acme, session) = acme();
    let got = session
        .path(&request(REFRESH, CHECKOUT_PAGE, true))
        .unwrap();
    assert_eq!(got.path, None);
}

#[test]
fn between_two_files_the_path_goes_from_a_symbol_of_one_to_a_symbol_of_the_other() {
    let (_acme, session) = acme();
    let got = session
        .path(&request(CHECKOUT_FILE, SESSION_FILE, true))
        .unwrap();
    let path = ids(&got.path);
    assert_eq!(path.len(), 4);
    assert!(
        path[0].starts_with(&format!("{CHECKOUT_FILE}::sym:")),
        "{path:?}"
    );
    assert_eq!(path[1..], [POST_CHECKOUT, CHARGE, REFRESH]);
}

#[test]
fn between_two_modules_the_path_goes_from_a_symbol_of_one_to_a_symbol_of_the_other() {
    let (_acme, session) = acme();
    let got = session.path(&request(WEB_PAGES, API_AUTH, true)).unwrap();
    let path = ids(&got.path);
    assert!(path.len() >= 2, "{path:?}");
    assert!(path[0].starts_with(&format!("{WEB_PAGES}::")), "{path:?}");
    assert!(
        path[path.len() - 1].starts_with(&format!("{API_AUTH}::")),
        "{path:?}"
    );
    assert!(path.iter().all(|id| id.contains("::sym:")), "{path:?}");
}

#[test]
fn an_unknown_node_is_an_unknown_node_error() {
    let (_acme, session) = acme();
    let err = session
        .path(&request("pkg:nope", REFRESH, true))
        .unwrap_err();
    assert!(matches!(err, AppError::UnknownNode(_)), "{err:?}");
}
