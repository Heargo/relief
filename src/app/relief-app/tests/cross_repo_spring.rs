//! Seam 3 of ticket H05: a `fetch` of the web repository reaches a Spring MVC controller method
//! of another repository by an `http` edge (`shop-web` calls `fetch("/orders")`;
//! `shop-spring-api` declares `@RestController @RequestMapping("/orders")` + `@GetMapping` on
//! `OrderController.list`).

use std::fs;

use relief_app::{Session, SessionOptions, SnapshotRequest};
use relief_detect::default_detectors;
use relief_fixtures::Fixture;
use relief_lang_java::JavaAdapter;
use relief_lang_ts::TsAdapter;
use relief_model::EdgeKind;
use tempfile::TempDir;

const WEB_LOAD_ORDERS: &str = "repo:web/pkg:shop-web/src::file:src/OrderList.ts::sym:loadOrders";

#[test]
fn a_fetch_reaches_a_spring_controller_method_of_another_repository() {
    let dir = TempDir::new().unwrap();
    let root = dir.path();
    for repo in ["shop-spring-api", "shop-web"] {
        Fixture::load(repo)
            .unwrap()
            .build(&root.join(repo))
            .unwrap();
    }
    let ws = root.join("space");
    fs::create_dir(&ws).unwrap();
    fs::write(
        ws.join("s.relief.json"),
        r#"{ "repos": [
            { "name": "web", "path": "../shop-web", "source": "main", "destination": "main" },
            { "name": "api", "path": "../shop-spring-api", "source": "main", "destination": "main" }
        ] }"#,
    )
    .unwrap();
    let session = Session::open_workspace(
        &ws,
        SessionOptions {
            data_dir: None,
            range: None,
            detectors: default_detectors(),
            adapters: vec![Box::new(TsAdapter::new()), Box::new(JavaAdapter::new())],
        },
    )
    .unwrap();
    let response = session
        .snapshot(&SnapshotRequest {
            rev: "HEAD".into(),
            budget: None,
            expand: vec![],
        })
        .unwrap();
    let edges: Vec<(String, String)> = response
        .graph
        .edges()
        .iter()
        .filter(|e| e.kind == EdgeKind::Http)
        .map(|e| (e.from.to_string(), e.to.to_string()))
        .collect();
    assert_eq!(edges.len(), 1, "{edges:?}");
    assert_eq!(edges[0].0, WEB_LOAD_ORDERS);
    assert!(edges[0].1.starts_with("repo:api/"), "{}", edges[0].1);
    assert!(
        edges[0]
            .1
            .ends_with("::file:src/main/java/shop/OrderController.java::sym:OrderController.list"),
        "{}",
        edges[0].1
    );
}
