//! Seam 1: `JavaAdapter::index_file(path, bytes).refs`.
//!
//! `Ref { from, name, kind, weight }` as in `relief-lang-python`, duplicates merged into `weight`
//! in order of first occurrence; `from` is the enclosing symbol (the type for `extends`,
//! `implements` and field types, `Type.method` inside a method):
//! - `extends`, `implements`, field, parameter and return types, `new T()` are `References` named
//!   after the type; `String`, `Object` and primitives give none; type arguments
//!   (`List<Item>`) are references to `Item`;
//! - `m()` and `this.m()` in a method of `Cart` are `Calls` named `Cart.m`; `T.m()` (receiver
//!   starting with an upper-case letter) is `T.m`; `f.m()` where `f` is a field or a parameter
//!   of type `Repo` is `Repo.m`; other receivers are ignored (no `var` inference).

use relief_lang_java::{FileIndex, JavaAdapter};
use relief_model::EdgeKind;

fn index(source: &str) -> FileIndex {
    JavaAdapter::new().index_file("src/main/java/shop/Cart.java", source.as_bytes())
}

fn refs(index: &FileIndex, kind: EdgeKind) -> Vec<(String, String, u32)> {
    index
        .refs
        .iter()
        .filter(|r| r.kind == kind)
        .map(|r| (r.from.clone(), r.name.clone(), r.weight))
        .collect()
}

fn r(from: &str, name: &str, weight: u32) -> (String, String, u32) {
    (from.to_owned(), name.to_owned(), weight)
}

#[test]
fn extends_and_implements_are_references_from_the_type() {
    let index =
        index("package shop;\n\npublic class Cart extends Base implements Priced, Auditable {}\n");
    assert_eq!(
        refs(&index, EdgeKind::References),
        vec![
            r("Cart", "Base", 1),
            r("Cart", "Priced", 1),
            r("Cart", "Auditable", 1)
        ]
    );
}

#[test]
fn field_types_are_references_from_the_type() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    private Repo repo;\n    private Money total;\n    private String name;\n    private int count;\n    private Object lock;\n}\n",
    );
    assert_eq!(
        refs(&index, EdgeKind::References),
        vec![r("Cart", "Repo", 1), r("Cart", "Money", 1)]
    );
}

#[test]
fn return_and_parameter_types_are_references_in_source_order() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    public Money total(Item item, Discount d, int n, String code) {\n        return null;\n    }\n}\n",
    );
    assert_eq!(
        refs(&index, EdgeKind::References),
        vec![
            r("Cart.total", "Money", 1),
            r("Cart.total", "Item", 1),
            r("Cart.total", "Discount", 1)
        ]
    );
}

#[test]
fn type_arguments_are_references() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    public void add(List<Item> items) {}\n}\n",
    );
    let names: Vec<String> = refs(&index, EdgeKind::References)
        .into_iter()
        .map(|(_, name, _)| name)
        .collect();
    assert!(names.contains(&"Item".to_owned()), "{names:?}");
    assert!(!names.contains(&"String".to_owned()));
}

#[test]
fn new_is_a_reference_and_repeats_are_merged() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    public void reset() {\n        new Money(1);\n        new Money(2);\n        new Item();\n    }\n}\n",
    );
    assert_eq!(
        refs(&index, EdgeKind::References),
        vec![r("Cart.reset", "Money", 2), r("Cart.reset", "Item", 1)]
    );
}

#[test]
fn plain_and_this_calls_target_the_enclosing_type() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    public void a() {\n        load();\n        this.load();\n        this.save();\n    }\n}\n",
    );
    assert_eq!(
        refs(&index, EdgeKind::Calls),
        vec![r("Cart.a", "Cart.load", 2), r("Cart.a", "Cart.save", 1)]
    );
}

#[test]
fn a_static_call_keeps_the_type_as_receiver() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    public long a() {\n        return Maths.round(1);\n    }\n}\n",
    );
    assert_eq!(
        refs(&index, EdgeKind::Calls),
        vec![r("Cart.a", "Maths.round", 1)]
    );
}

#[test]
fn a_call_on_a_typed_field_or_parameter_targets_its_type() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    private Repo repo;\n\n    public void a(Mailer mailer) {\n        repo.save();\n        mailer.send();\n    }\n}\n",
    );
    assert_eq!(
        refs(&index, EdgeKind::Calls),
        vec![r("Cart.a", "Repo.save", 1), r("Cart.a", "Mailer.send", 1)]
    );
}

#[test]
fn a_call_on_an_untyped_receiver_is_ignored() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    public void a() {\n        var x = make();\n        x.go();\n        unknown.go();\n    }\n}\n",
    );
    assert_eq!(
        refs(&index, EdgeKind::Calls),
        vec![r("Cart.a", "Cart.make", 1)]
    );
}

#[test]
fn calls_in_a_nested_type_target_the_nested_type() {
    let index = index(
        "package shop;\n\npublic class Outer {\n    static class Inner {\n        public void go() {\n            this.stop();\n        }\n    }\n}\n",
    );
    assert_eq!(
        refs(&index, EdgeKind::Calls),
        vec![r("Outer.Inner.go", "Outer.Inner.stop", 1)]
    );
}
