//! Seam 1 of ticket H05: Spring MVC routes in the Java adapter. A method of a
//! `@RestController`/`@Controller` carries `route: "VERB /prefix/path"` (subkind `route`); a
//! `@RequestMapping` method without `method` gives none; the framework applies only to files
//! importing `org.springframework.web.bind.annotation`; route methods are `route` entry points
//! and `main` of a `@SpringBootApplication` is a `main` entry point.

use std::collections::{BTreeMap, HashMap, HashSet};

use relief_adapter_api::{LanguageAdapter, LinkContext};
use relief_lang_java::{FileIndex, JavaAdapter};
use relief_model::{Node, NodeId, NodeKind, Visibility};

const PATH: &str = "src/main/java/shop/OrderController.java";

fn index(source: &str) -> FileIndex {
    JavaAdapter::new().index_file(PATH, source.as_bytes())
}

fn routes(index: &FileIndex) -> Vec<(String, String)> {
    index
        .symbols
        .iter()
        .filter_map(|s| s.route.clone().map(|r| (s.name.clone(), r)))
        .collect()
}

fn r(name: &str, route: &str) -> (String, String) {
    (name.to_owned(), route.to_owned())
}

const IMPORT: &str = "package shop;\n\nimport org.springframework.web.bind.annotation.*;\n\n";

fn controller(class_annotations: &str, body: &str) -> String {
    format!("{IMPORT}@RestController\n{class_annotations}public class C {{\n{body}\n}}\n")
}

#[test]
fn a_method_carries_the_route_of_its_controller_and_verb() {
    let src = controller(
        "@RequestMapping(\"/orders\")\n",
        "    @PostMapping(\"/{id}/pay\")\n    public void pay(@PathVariable String id) {}\n",
    );
    assert_eq!(
        routes(&index(&src)),
        vec![r("C.pay", "POST /orders/{id}/pay")]
    );
}

#[test]
fn the_route_method_has_the_route_subkind() {
    let src = controller(
        "@RequestMapping(\"/orders\")\n",
        "    @GetMapping\n    public void list() {}\n",
    );
    let idx = index(&src);
    let m = idx.symbols.iter().find(|s| s.name == "C.list").unwrap();
    assert_eq!(m.subkind, "route");
}

#[test]
fn a_verb_mapping_without_path_is_the_prefix_alone() {
    let src = controller(
        "@RequestMapping(\"/orders\")\n",
        "    @GetMapping\n    public void list() {}\n",
    );
    assert_eq!(routes(&index(&src)), vec![r("C.list", "GET /orders")]);
}

#[test]
fn request_mapping_with_path_array_and_method_is_a_route() {
    let src = controller(
        "@RequestMapping(\"/orders\")\n",
        "    @RequestMapping(path = {\"/x\"}, method = RequestMethod.PUT)\n    public void put() {}\n",
    );
    assert_eq!(routes(&index(&src)), vec![r("C.put", "PUT /orders/x")]);
}

#[test]
fn value_and_path_forms_give_the_prefix_and_the_path() {
    let src = controller(
        "@RequestMapping(value = \"/orders\")\n",
        "    @DeleteMapping(value = \"/{id}\")\n    public void a() {}\n\n    @PatchMapping(path = \"/{id}\")\n    public void b() {}\n",
    );
    assert_eq!(
        routes(&index(&src)),
        vec![
            r("C.a", "DELETE /orders/{id}"),
            r("C.b", "PATCH /orders/{id}")
        ]
    );
}

#[test]
fn slashes_are_normalised() {
    let src = controller(
        "@RequestMapping(\"orders/\")\n",
        "    @PutMapping(\"{id}/\")\n    public void a() {}\n",
    );
    assert_eq!(routes(&index(&src)), vec![r("C.a", "PUT /orders/{id}")]);
}

#[test]
fn a_controller_without_prefix_and_a_method_without_path_is_the_root() {
    let src = controller("", "    @GetMapping\n    public void root() {}\n");
    assert_eq!(routes(&index(&src)), vec![r("C.root", "GET /")]);
}

#[test]
fn a_plain_controller_annotation_is_enough() {
    let src = format!(
        "{IMPORT}@Controller\n@RequestMapping(\"/pages\")\npublic class C {{\n    @GetMapping(\"/home\")\n    public String home() {{ return \"\"; }}\n}}\n"
    );
    assert_eq!(routes(&index(&src)), vec![r("C.home", "GET /pages/home")]);
}

#[test]
fn a_request_mapping_method_without_verb_is_no_route() {
    let src = controller(
        "@RequestMapping(\"/orders\")\n",
        "    @RequestMapping(\"/x\")\n    public void any() {}\n",
    );
    assert_eq!(routes(&index(&src)), vec![]);
}

#[test]
fn the_same_code_without_the_spring_import_has_no_route() {
    let src = "package shop;\n\n@RestController\n@RequestMapping(\"/orders\")\npublic class C {\n    @GetMapping\n    public void list() {}\n}\n";
    let idx = index(src);
    assert_eq!(routes(&idx), vec![]);
    let m = idx.symbols.iter().find(|s| s.name == "C.list").unwrap();
    assert_eq!(m.subkind, "method");
}

#[test]
fn the_extracted_node_carries_the_route() {
    let src = controller(
        "@RequestMapping(\"/orders\")\n",
        "    @GetMapping\n    public void list() {}\n",
    );
    let node = file_node(PATH);
    let out = JavaAdapter::new().extract(&node, src.as_bytes());
    let list = out
        .nodes
        .iter()
        .find(|n| n.id.to_string().ends_with("::sym:C.list"))
        .unwrap();
    assert_eq!(list.route.as_deref(), Some("GET /orders"));
}

fn file_node(path: &str) -> Node {
    Node {
        id: NodeId::package("shop").file(path),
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

/// Entry points `(node id, type)` found when linking `source`.
fn entries(path: &str, source: &str) -> Vec<(String, String)> {
    let adapter = JavaAdapter::new();
    let node = file_node(path);
    let paths = vec![path];
    let mut ids = HashMap::new();
    ids.insert(path.to_owned(), node.id.clone());
    let mut nodes: HashSet<NodeId> = HashSet::new();
    nodes.insert(node.id.clone());
    for n in adapter.extract(&node, source.as_bytes()).nodes {
        nodes.insert(n.id);
    }
    let read = |_: &str| Some(source.as_bytes().to_vec());
    let package_dirs = BTreeMap::new();
    let routes = HashMap::new();
    let indexes = HashMap::new();
    let repo = NodeId::package("shop");
    let ctx = LinkContext {
        path,
        paths: &paths,
        read: &read,
        package_dirs: &package_dirs,
        files: &ids,
        nodes: &nodes,
        routes: &routes,
        repo: &repo,
        indexes: &indexes,
    };
    adapter
        .link(&node, source.as_bytes(), &ctx)
        .entries
        .into_iter()
        .map(|e| (e.node.to_string(), e.entry_type))
        .collect()
}

#[test]
fn route_methods_are_route_entry_points() {
    let src = controller(
        "@RequestMapping(\"/orders\")\n",
        "    @GetMapping\n    public void list() {}\n\n    public void helper() {}\n",
    );
    assert_eq!(
        entries(PATH, &src),
        vec![(
            format!("pkg:shop::file:{PATH}::sym:C.list"),
            "route".to_owned()
        )]
    );
}

#[test]
fn main_of_a_spring_boot_application_is_a_main_entry_point() {
    let path = "src/main/java/shop/ShopApplication.java";
    let src = "package shop;\n\nimport org.springframework.boot.autoconfigure.SpringBootApplication;\n\n@SpringBootApplication\npublic class ShopApplication {\n    public static void main(String[] args) {}\n}\n";
    assert_eq!(
        entries(path, src),
        vec![(
            format!("pkg:shop::file:{path}::sym:ShopApplication.main"),
            "main".to_owned()
        )]
    );
}
