//! Seam 1: `LanguageAdapter::link` of the Java adapter, on a small tree of files (no git).
//!
//! - `import a.b.C;` is an `imports` edge from the file to `<root>/a/b/C.java`, the source root
//!   being the path of a file minus its `package` (`src/main/java/com/acme/Foo.java` with
//!   `package com.acme;` has `src/main/java`); any root of the tree is tried;
//! - `import a.b.*;` goes to every file of the folder (not its sub-folders);
//! - `import static a.b.C.m;` goes to the file of `C`;
//! - an import without file is external, `pkg:external/<first two segments>`;
//! - a type of the same package used without import resolves to its file: `references` edge from
//!   the using symbol to the type symbol; a call `field.m()` on a field whose type resolves is
//!   a `calls` edge to `Type.m`.

use std::collections::{BTreeMap, HashMap, HashSet};

use relief_adapter_api::{LanguageAdapter, LinkContext};
use relief_lang_java::JavaAdapter;
use relief_model::{EdgeKind, Node, NodeId, NodeKind, Visibility};

fn file_id(path: &str) -> NodeId {
    NodeId::package("shop").file(path)
}

fn file_node(path: &str) -> Node {
    Node {
        id: file_id(path),
        kind: NodeKind::File,
        subkind: "file".to_owned(),
        parent: Some(NodeId::package("shop")),
        lang: Some("java".to_owned()),
        span: None,
        visibility: Visibility::Public,
        content_hash: String::new(),
        signature_hash: None,
        metrics: None,
        path: None,
        route: None,
        entry: false,
        entry_type: None,
        child_count: None,
        is_test: false,
        branch: None,
        labels: None,
    }
}

/// Edges `(kind, from, to)` of `from_path` once every file of `files` has been extracted.
fn link(files: &[(&str, &str)], from_path: &str) -> Vec<(EdgeKind, String, String)> {
    let adapter = JavaAdapter::new();
    let tree: BTreeMap<&str, &str> = files.iter().copied().collect();
    let paths: Vec<&str> = tree.keys().copied().collect();
    let mut ids = HashMap::new();
    let mut nodes = HashSet::new();
    for (path, source) in &tree {
        let node = file_node(path);
        ids.insert((*path).to_owned(), node.id.clone());
        nodes.insert(node.id.clone());
        for n in adapter.extract(&node, source.as_bytes()).nodes {
            nodes.insert(n.id);
        }
    }
    let read = |p: &str| tree.get(p).map(|c| c.as_bytes().to_vec());
    let package_dirs = BTreeMap::new();
    let routes = HashMap::new();
    let indexes = HashMap::new();
    let repo = NodeId::package("shop");
    let ctx = LinkContext {
        path: from_path,
        paths: &paths,
        read: &read,
        package_dirs: &package_dirs,
        files: &ids,
        nodes: &nodes,
        routes: &routes,
        repo: &repo,
        indexes: &indexes,
    };
    let out = adapter.link(&file_node(from_path), tree[from_path].as_bytes(), &ctx);
    out.edges
        .into_iter()
        .map(|e| (e.kind, e.from.to_string(), e.to.to_string()))
        .collect()
}

fn of_kind(edges: &[(EdgeKind, String, String)], kind: EdgeKind) -> Vec<(String, String)> {
    edges
        .iter()
        .filter(|(k, _, _)| *k == kind)
        .map(|(_, f, t)| (f.clone(), t.clone()))
        .collect()
}

const MONEY: &str = "src/main/java/com/acme/shop/core/Money.java";
const ITEM: &str = "src/main/java/com/acme/shop/core/Item.java";
const DEEP: &str = "src/main/java/com/acme/shop/core/money/Deep.java";
const CHECKOUT: &str = "src/main/java/com/acme/shop/web/Checkout.java";

fn tree<'a>(checkout: &'a str) -> Vec<(&'a str, &'a str)> {
    vec![
        (
            MONEY,
            "package com.acme.shop.core;\n\npublic class Money {\n    public static Money zero() { return null; }\n}\n",
        ),
        (
            ITEM,
            "package com.acme.shop.core;\n\npublic class Item {}\n",
        ),
        (
            DEEP,
            "package com.acme.shop.core.money;\n\npublic class Deep {}\n",
        ),
        (CHECKOUT, checkout),
    ]
}

fn imports_of(checkout: &str) -> Vec<(String, String)> {
    of_kind(&link(&tree(checkout), CHECKOUT), EdgeKind::Imports)
}

fn from_checkout(to: &str) -> (String, String) {
    (format!("pkg:shop::file:{CHECKOUT}"), to.to_owned())
}

#[test]
fn a_simple_import_resolves_to_the_file_of_its_type() {
    let edges = imports_of(
        "package com.acme.shop.web;\n\nimport com.acme.shop.core.Money;\n\npublic class Checkout {}\n",
    );
    assert_eq!(
        edges,
        vec![from_checkout(&format!("pkg:shop::file:{MONEY}"))]
    );
}

#[test]
fn a_wildcard_import_resolves_to_the_files_of_the_folder() {
    let mut edges = imports_of(
        "package com.acme.shop.web;\n\nimport com.acme.shop.core.*;\n\npublic class Checkout {}\n",
    );
    edges.sort();
    assert_eq!(
        edges,
        vec![
            from_checkout(&format!("pkg:shop::file:{ITEM}")),
            from_checkout(&format!("pkg:shop::file:{MONEY}")),
        ]
    );
}

#[test]
fn a_static_import_resolves_to_the_file_of_its_type() {
    let edges = imports_of(
        "package com.acme.shop.web;\n\nimport static com.acme.shop.core.Money.zero;\n\npublic class Checkout {}\n",
    );
    assert_eq!(
        edges,
        vec![from_checkout(&format!("pkg:shop::file:{MONEY}"))]
    );
}

#[test]
fn an_import_without_file_is_external_by_its_first_two_segments() {
    let edges = imports_of(
        "package com.acme.shop.web;\n\nimport java.util.List;\nimport javax.persistence.Entity;\nimport org.springframework.web.bind.annotation.GetMapping;\n\npublic class Checkout {}\n",
    );
    assert_eq!(
        edges,
        vec![
            from_checkout("pkg:external/java.util"),
            from_checkout("pkg:external/javax.persistence"),
            from_checkout("pkg:external/org.springframework"),
        ]
    );
}

#[test]
fn the_source_root_of_another_module_is_known_too() {
    let files = vec![
        (
            "core/src/main/java/com/acme/core/Core.java",
            "package com.acme.core;\n\npublic class Core {}\n",
        ),
        (
            "billing/src/main/java/com/acme/billing/Bill.java",
            "package com.acme.billing;\n\nimport com.acme.core.Core;\n\npublic class Bill {}\n",
        ),
    ];
    let edges = link(&files, "billing/src/main/java/com/acme/billing/Bill.java");
    assert_eq!(
        of_kind(&edges, EdgeKind::Imports),
        vec![(
            "pkg:shop::file:billing/src/main/java/com/acme/billing/Bill.java".to_owned(),
            "pkg:shop::file:core/src/main/java/com/acme/core/Core.java".to_owned()
        )]
    );
}

#[test]
fn a_type_of_the_same_package_resolves_without_import() {
    let files = vec![
        (
            "src/main/java/com/acme/shop/core/Cart.java",
            "package com.acme.shop.core;\n\npublic class Cart {\n    private Money total;\n}\n",
        ),
        (
            MONEY,
            "package com.acme.shop.core;\n\npublic class Money {}\n",
        ),
    ];
    let edges = link(&files, "src/main/java/com/acme/shop/core/Cart.java");
    assert!(of_kind(&edges, EdgeKind::Imports).is_empty());
    assert_eq!(
        of_kind(&edges, EdgeKind::References),
        vec![(
            "pkg:shop::file:src/main/java/com/acme/shop/core/Cart.java::sym:Cart".to_owned(),
            format!("pkg:shop::file:{MONEY}::sym:Money")
        )]
    );
}

#[test]
fn a_call_on_a_typed_field_is_a_call_to_the_method_of_its_type() {
    let files = vec![
        (
            "src/main/java/com/acme/shop/data/Repo.java",
            "package com.acme.shop.data;\n\npublic class Repo {\n    public void save() {}\n}\n",
        ),
        (
            CHECKOUT,
            "package com.acme.shop.web;\n\nimport com.acme.shop.data.Repo;\n\npublic class Checkout {\n    private Repo repo;\n\n    public void run() {\n        repo.save();\n    }\n}\n",
        ),
    ];
    let edges = link(&files, CHECKOUT);
    assert_eq!(
        of_kind(&edges, EdgeKind::Calls),
        vec![(
            format!("pkg:shop::file:{CHECKOUT}::sym:Checkout.run"),
            "pkg:shop::file:src/main/java/com/acme/shop/data/Repo.java::sym:Repo.save".to_owned()
        )]
    );
}
