//! Seam 2 of ticket H01: a `fetch` of the web repository reaches a NestJS controller method of
//! another repository by an `http` edge (`shop-web` calls `fetch("/orders")`; `shop-nest-api`
//! declares `@Controller('orders')` + `@Get()` on `OrdersController.list`).

use std::fs;

use relief_app::{Session, SnapshotRequest};
use relief_fixtures::Fixture;
use relief_model::EdgeKind;
use tempfile::TempDir;

mod common;
use common::options;

const WEB_LOAD_ORDERS: &str = "repo:web/pkg:shop-web/src::file:src/OrderList.ts::sym:loadOrders";

#[test]
fn a_fetch_reaches_a_nest_controller_method_of_another_repository() {
    let dir = TempDir::new().unwrap();
    let root = dir.path();
    for repo in ["shop-nest-api", "shop-web"] {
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
            { "name": "api", "path": "../shop-nest-api", "source": "main", "destination": "main" }
        ] }"#,
    )
    .unwrap();
    let session = Session::open_workspace(&ws, options(None)).unwrap();
    let response = session
        .snapshot(&SnapshotRequest {
            rev: "HEAD".into(),
            budget: None,
            expand: vec![],
        })
        .unwrap();
    let edges: Vec<String> = response
        .graph
        .edges()
        .iter()
        .filter(|e| e.kind == EdgeKind::Http)
        .map(|e| format!("{} -> {}", e.from, e.to))
        .collect();
    assert_eq!(
        edges,
        vec![format!(
            "{WEB_LOAD_ORDERS} -> repo:api/pkg:shop-nest-api/src::file:src/orders.controller.ts::sym:OrdersController.list"
        )]
    );
}
