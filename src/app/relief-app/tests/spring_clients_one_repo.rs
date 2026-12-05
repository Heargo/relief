//! Seam 2 of ticket H06: in one Maven repository (`spring-services`), the `RestClient` call and
//! the `@FeignClient` method of `billing` reach the routes of `orders-api` by `http` edges.

use relief_app::{Session, SessionOptions, SnapshotRequest};
use relief_detect::default_detectors;
use relief_fixtures::Fixture;
use relief_lang_java::JavaAdapter;
use relief_model::EdgeKind;
use tempfile::TempDir;

#[test]
fn billing_calls_reach_the_orders_api_routes() {
    let dir = TempDir::new().unwrap();
    let repo = dir.path().join("spring-services");
    Fixture::load("spring-services")
        .unwrap()
        .build(&repo)
        .unwrap();
    let session = Session::open(
        &repo,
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
            rev: "HEAD".into(),
            budget: None,
            expand: vec![],
        })
        .unwrap();
    let mut edges: Vec<(String, String)> = response
        .graph
        .edges()
        .iter()
        .filter(|e| e.kind == EdgeKind::Http)
        .map(|e| (e.from.to_string(), e.to.to_string()))
        .collect();
    edges.sort();
    assert_eq!(edges.len(), 2, "{edges:?}");
    assert!(
        edges[0].0.ends_with(
            "::file:billing/src/main/java/com/acme/billing/OrdersClient.java::sym:OrdersClient.get"
        ),
        "{edges:?}"
    );
    assert!(
        edges[0].1.ends_with("::file:orders-api/src/main/java/com/acme/orders/OrderController.java::sym:OrderController.get"),
        "{edges:?}"
    );
    assert!(
        edges[1].0.ends_with("::file:billing/src/main/java/com/acme/billing/PaymentGateway.java::sym:PaymentGateway.charge"),
        "{edges:?}"
    );
    assert!(
        edges[1].1.ends_with("::file:orders-api/src/main/java/com/acme/orders/OrderController.java::sym:OrderController.pay"),
        "{edges:?}"
    );
}
