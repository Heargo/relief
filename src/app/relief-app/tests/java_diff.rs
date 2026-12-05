//! Seam 2 of ticket L02: `Session::diff` on the java-shop fixture (`main...feat/currency`), with
//! the Java adapter declared as the composition root does. Neither `relief-diff` nor
//! `relief-app` knows Java: the breaking signature, the move and the format-only file must come
//! out of the contract alone.

use relief_app::{DiffRequest, RangeSpec, Session, SessionOptions};
use relief_detect::default_detectors;
use relief_fixtures::Fixture;
use relief_lang_java::JavaAdapter;
use serde_json::Value;
use tempfile::TempDir;

fn diff() -> Value {
    let dir = TempDir::new().unwrap();
    let path = dir.path().join("java-shop");
    Fixture::load("java-shop").unwrap().build(&path).unwrap();
    let session = Session::open(
        &path,
        SessionOptions {
            data_dir: None,
            range: Some(RangeSpec::parse("main...feat/currency").unwrap()),
            detectors: default_detectors(),
            adapters: vec![Box::new(JavaAdapter::new())],
        },
    )
    .unwrap();
    let response = session
        .diff(&DiffRequest {
            range: None,
            budget: None,
            expand: vec![],
        })
        .unwrap();
    serde_json::to_value(&response).unwrap()
}

fn node<'a>(diff: &'a Value, suffix: &str) -> &'a Value {
    diff["diff"]["nodes"]
        .as_array()
        .unwrap()
        .iter()
        .find(|n| n["id"].as_str().is_some_and(|id| id.ends_with(suffix)))
        .unwrap_or_else(|| panic!("no changed node ending with `{suffix}`"))
}

#[test]
fn the_new_parameter_is_a_breaking_signature() {
    let diff = diff();
    let change = node(
        &diff,
        "::file:src/main/java/com/acme/shop/billing/PriceCalculator.java::sym:PriceCalculator.total",
    );
    assert_eq!(change["status"], "modified");
    let signature = &change["signature"];
    assert_eq!(signature["breaking"], true);
    assert_eq!(signature["before"], "public Money total(List<Item> items)");
    assert_eq!(
        signature["after"],
        "public Money total(List<Item> items, String currency)"
    );
    assert_eq!(signature["reason"]["code"], "paramRequiredAdded");
    assert_eq!(signature["reason"]["param"], "currency");
}

#[test]
fn the_moved_type_keeps_its_symbol_as_moved() {
    let diff = diff();
    let change = node(
        &diff,
        "::file:src/main/java/com/acme/shop/core/money/Money.java::sym:Money",
    );
    assert_eq!(change["status"], "moved");
    assert!(
        change["from"]
            .as_str()
            .unwrap()
            .ends_with("::file:src/main/java/com/acme/shop/core/Money.java::sym:Money")
    );
}

#[test]
fn a_reformatted_file_is_format_only() {
    let diff = diff();
    let paths: Vec<&str> = diff["formatOnlyPaths"]
        .as_array()
        .unwrap()
        .iter()
        .map(|p| p.as_str().unwrap())
        .collect();
    assert_eq!(paths, vec!["src/main/java/com/acme/shop/core/Item.java"]);
}

#[test]
fn the_diff_of_java_shop() {
    insta::assert_json_snapshot!("java_shop_diff", diff());
}
