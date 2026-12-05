//! Seam 2 of ticket L03: `Session::snapshot` on the Maven multi-module fixture `java-modules`
//! with the Java adapter declared: one system per Maven module, Java packages as modules, and
//! the `shop-api` import of `shop-core` seen as an edge between the two systems.

use relief_app::{Session, SessionOptions, SnapshotRequest};
use relief_detect::default_detectors;
use relief_fixtures::Fixture;
use relief_lang_java::JavaAdapter;
use serde_json::Value;
use tempfile::TempDir;

fn graph() -> Value {
    let dir = TempDir::new().unwrap();
    let path = dir.path().join("java-modules");
    Fixture::load("java-modules").unwrap().build(&path).unwrap();
    let session = Session::open(
        &path,
        SessionOptions {
            data_dir: None,
            range: None,
            detectors: default_detectors(),
            adapters: vec![Box::new(JavaAdapter::new())],
        },
    )
    .unwrap();
    let response = session
        .snapshot(&SnapshotRequest {
            rev: "HEAD".to_owned(),
            budget: None,
            expand: vec![],
        })
        .unwrap();
    serde_json::to_value(&response.graph).unwrap()
}

fn find<'a>(graph: &'a Value, id: &str) -> &'a Value {
    graph["nodes"]
        .as_array()
        .unwrap()
        .iter()
        .find(|n| n["id"] == id)
        .unwrap_or_else(|| panic!("no node {id}"))
}

#[test]
fn each_maven_module_is_a_system() {
    let graph = graph();
    for id in ["pkg:shop-api", "pkg:shop-core"] {
        let system = find(&graph, id);
        assert_eq!(system["parent"], "pkg:java-modules");
        assert!(
            system["kind"] == "service" || system["kind"] == "package",
            "{system}"
        );
    }
}

#[test]
fn java_packages_are_the_modules_of_a_system() {
    let graph = graph();
    let modules: Vec<(&str, &str)> = graph["nodes"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|n| n["kind"] == "module" && n["path"].is_string())
        .filter_map(|n| Some((n["id"].as_str()?, n["path"].as_str()?)))
        .filter(|(_, p)| p.ends_with("com/acme/shop/api") || p.ends_with("com/acme/shop/core"))
        .collect();
    assert_eq!(modules.len(), 2, "{modules:?}");
    assert!(modules.iter().any(|(id, p)| id.starts_with("pkg:shop-api/")
        && *p == "shop-api/src/main/java/com/acme/shop/api"));
    assert!(
        modules
            .iter()
            .any(|(id, p)| id.starts_with("pkg:shop-core/")
                && *p == "shop-core/src/main/java/com/acme/shop/core")
    );
}

#[test]
fn the_import_of_shop_core_by_shop_api_is_an_edge_between_the_two_systems() {
    let graph = graph();
    let edges: Vec<(&str, &str)> = graph["edges"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|e| e["kind"] == "imports")
        .map(|e| (e["from"].as_str().unwrap(), e["to"].as_str().unwrap()))
        .collect();
    assert!(
        edges.iter().any(|(from, to)| {
            from.starts_with("pkg:shop-api/")
                && from
                    .ends_with("::file:shop-api/src/main/java/com/acme/shop/api/OrderService.java")
                && to.starts_with("pkg:shop-core/")
                && to.ends_with(
                    "::file:shop-core/src/main/java/com/acme/shop/core/PriceCalculator.java",
                )
        }),
        "{edges:#?}"
    );
    let depends: Vec<(&str, &str)> = graph["edges"]
        .as_array()
        .unwrap()
        .iter()
        .filter(|e| e["kind"] == "depends_on")
        .map(|e| (e["from"].as_str().unwrap(), e["to"].as_str().unwrap()))
        .collect();
    assert!(
        depends.contains(&("pkg:shop-api", "pkg:shop-core")),
        "{depends:#?}"
    );
}
