//! Seam 1 of ticket R13: `shortest_path` on in-memory snapshots.
//!
//! API expected: `relief_diff::shortest_path(&GraphSnapshot, from: &NodeId, to: &NodeId,
//! &ImpactOptions) -> Option<Reached>`: the shortest path following the edges of `impact`
//! (same `follow_http` setting) in their own direction, in the representation of `impact`
//! (`node` = `to`, `via` = the path from `from` included to `to` excluded, `depth` = hops,
//! `kind` = last edge). `None` when `to` is not reached.

use relief_diff::{ImpactOptions, shortest_path};
use relief_model::EdgeKind;
use relief_model::testing::GraphBuilder;

fn opts(follow_http: bool) -> ImpactOptions {
    ImpactOptions {
        max_depth: 8,
        follow_http,
    }
}

#[test]
fn a_chain_gives_every_step_from_the_start_to_the_target() {
    let mut g = GraphBuilder::new("head");
    let p = g.package("@acme/api");
    let f = g.file(&p, "src/lib.ts");
    let (a, b, c, d) = (
        g.symbol(&f, "a"),
        g.symbol(&f, "b"),
        g.symbol(&f, "c"),
        g.symbol(&f, "d"),
    );
    g.edge(&a, &b, EdgeKind::Calls);
    g.edge(&b, &c, EdgeKind::Imports);
    g.edge(&c, &d, EdgeKind::Calls);
    let snap = g.build();

    let path = shortest_path(&snap, &a, &d, &opts(true)).unwrap();

    assert_eq!(path.node, d);
    assert_eq!(path.via, [a, b, c]);
    assert_eq!(path.depth, 3);
    assert_eq!(path.kind, EdgeKind::Calls);
}

#[test]
fn edges_are_followed_in_their_direction_only() {
    let mut g = GraphBuilder::new("head");
    let p = g.package("@acme/api");
    let f = g.file(&p, "src/lib.ts");
    let (a, b) = (g.symbol(&f, "a"), g.symbol(&f, "b"));
    g.edge(&a, &b, EdgeKind::Calls);
    let snap = g.build();

    assert!(shortest_path(&snap, &a, &b, &opts(true)).is_some());
    assert_eq!(shortest_path(&snap, &b, &a, &opts(true)), None);
}

#[test]
fn the_shorter_of_two_routes_wins() {
    let mut g = GraphBuilder::new("head");
    let p = g.package("@acme/api");
    let f = g.file(&p, "src/lib.ts");
    let (a, b, c, x, d) = (
        g.symbol(&f, "a"),
        g.symbol(&f, "b"),
        g.symbol(&f, "c"),
        g.symbol(&f, "x"),
        g.symbol(&f, "d"),
    );
    g.edge(&a, &c, EdgeKind::Calls);
    g.edge(&c, &x, EdgeKind::Calls);
    g.edge(&x, &d, EdgeKind::Calls);
    g.edge(&a, &b, EdgeKind::Calls);
    g.edge(&b, &d, EdgeKind::Calls);
    let snap = g.build();

    let path = shortest_path(&snap, &a, &d, &opts(true)).unwrap();

    assert_eq!(path.via, [a, b]);
    assert_eq!(path.depth, 2);
}

#[test]
fn http_edges_are_followed_only_when_asked() {
    let mut g = GraphBuilder::new("head");
    let p = g.package("@acme/api");
    let f = g.file(&p, "src/lib.ts");
    let (a, b) = (g.symbol(&f, "a"), g.symbol(&f, "b"));
    g.edge(&a, &b, EdgeKind::Http);
    let snap = g.build();

    let path = shortest_path(&snap, &a, &b, &opts(true)).unwrap();
    assert_eq!(path.kind, EdgeKind::Http);
    assert_eq!(shortest_path(&snap, &a, &b, &opts(false)), None);
}

#[test]
fn unconnected_or_unknown_symbols_have_no_path() {
    let mut g = GraphBuilder::new("head");
    let p = g.package("@acme/api");
    let f = g.file(&p, "src/lib.ts");
    let (a, b, lonely) = (g.symbol(&f, "a"), g.symbol(&f, "b"), g.symbol(&f, "lonely"));
    g.edge(&a, &b, EdgeKind::Calls);
    let snap = g.build();
    let unknown = "pkg:@acme/api::file:src/lib.ts::sym:ghost".parse().unwrap();

    assert_eq!(shortest_path(&snap, &a, &lonely, &opts(true)), None);
    assert_eq!(shortest_path(&snap, &a, &unknown, &opts(true)), None);
}

#[test]
fn a_call_cycle_terminates() {
    let mut g = GraphBuilder::new("head");
    let p = g.package("@acme/api");
    let f = g.file(&p, "src/lib.ts");
    let (a, b, c, z) = (
        g.symbol(&f, "a"),
        g.symbol(&f, "b"),
        g.symbol(&f, "c"),
        g.symbol(&f, "z"),
    );
    g.edge(&a, &b, EdgeKind::Calls);
    g.edge(&b, &c, EdgeKind::Calls);
    g.edge(&c, &a, EdgeKind::Calls);
    let snap = g.build();

    assert_eq!(shortest_path(&snap, &a, &z, &opts(true)), None);
    assert_eq!(
        shortest_path(&snap, &a, &c, &opts(true)).unwrap().via,
        [a, b]
    );
}
