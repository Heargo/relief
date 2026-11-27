//! Seam 1 of ticket R13: `shortest_path` on the real acme-shop graph, head of
//! `main...feat/promo-codes`.
//!
//! Gap with the ticket: `SessionStore` (the class) is reached by nothing; the real
//! target is its method `SessionStore.refresh`, reached from `CheckoutPage` only through
//! the `http` edge `useCheckoutTotals -> postCheckout`.

use std::path::Path;

use relief_diff::{ImpactOptions, shortest_path};
use relief_fixtures::Fixture;
use relief_git::GitSource;
use relief_index::Indexer;
use relief_lang_ts::TsAdapter;
use relief_model::GraphSnapshot;
use tempfile::TempDir;

const CHECKOUT_PAGE: &str =
    "pkg:@acme/web/pages::file:apps/web/pages/Checkout.tsx::sym:CheckoutPage";
const USE_TOTALS: &str =
    "pkg:@acme/web/pages::file:apps/web/pages/Checkout.tsx::sym:useCheckoutTotals";
const POST_CHECKOUT: &str =
    "pkg:@acme/api/routes::file:apps/api/routes/checkout.ts::sym:postCheckout";
const CHARGE: &str = "pkg:@acme/api/billing::file:apps/api/billing/payment.ts::sym:chargeCustomer";
const REFRESH: &str = "pkg:@acme/api/auth::file:apps/api/auth/session.ts::sym:SessionStore.refresh";
const SESSION_STORE: &str = "pkg:@acme/api/auth::file:apps/api/auth/session.ts::sym:SessionStore";

fn head() -> (GraphSnapshot, TempDir) {
    let dir = TempDir::new().unwrap();
    Fixture::load("acme-shop")
        .unwrap()
        .build(Path::new(dir.path()))
        .unwrap();
    let source = GitSource::open(dir.path()).unwrap();
    let commit = source.resolve("feat/promo-codes").unwrap();
    let graph = Indexer::new("acme-shop")
        .with_detectors(relief_detect::default_detectors())
        .with_adapter(Box::new(TsAdapter::new()))
        .snapshot(&source, &commit)
        .unwrap()
        .graph;
    (graph, dir)
}

fn opts(follow_http: bool) -> ImpactOptions {
    ImpactOptions {
        max_depth: 8,
        follow_http,
    }
}

#[test]
fn checkout_page_reaches_session_refresh_in_five_steps_through_http() {
    let (head, _dir) = head();

    let path = shortest_path(
        &head,
        &CHECKOUT_PAGE.parse().unwrap(),
        &REFRESH.parse().unwrap(),
        &opts(true),
    )
    .unwrap();

    let via: Vec<String> = path.via.iter().map(ToString::to_string).collect();
    assert_eq!(via, [CHECKOUT_PAGE, USE_TOTALS, POST_CHECKOUT, CHARGE]);
    assert_eq!(path.node.to_string(), REFRESH);
    assert_eq!(path.depth, 4);
}

#[test]
fn without_http_the_checkout_page_does_not_reach_the_session() {
    let (head, _dir) = head();

    let path = shortest_path(
        &head,
        &CHECKOUT_PAGE.parse().unwrap(),
        &REFRESH.parse().unwrap(),
        &opts(false),
    );

    assert_eq!(path, None);
}

#[test]
fn there_is_no_path_the_other_way() {
    let (head, _dir) = head();

    let back = shortest_path(
        &head,
        &REFRESH.parse().unwrap(),
        &CHECKOUT_PAGE.parse().unwrap(),
        &opts(true),
    );

    assert_eq!(back, None);
}

#[test]
fn the_session_store_class_itself_is_not_reached_from_the_checkout_page() {
    let (head, _dir) = head();

    let path = shortest_path(
        &head,
        &CHECKOUT_PAGE.parse().unwrap(),
        &SESSION_STORE.parse().unwrap(),
        &opts(true),
    );

    assert_eq!(path, None);
}
