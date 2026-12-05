//! Seam 1: `JavaAdapter::index_file(path, bytes) -> FileIndex`, symbols.
//!
//! Same contract as `relief-lang-python`: `FileIndex.symbols` in source order. Types
//! (`class`, `interface`, `enum`, `record`, `@interface`) are named after their identifier
//! (`Outer.Inner` when nested); methods and constructors are `Type.method` and `Type.Type`
//! (`method` / `constructor` subkinds). `public` and `protected` are public, package-private
//! and `private` are internal; an interface member without modifier is public. An overload
//! after the first takes the suffix `#<n>` (its rank among the declarations of that name in
//! the file, from 2): `PriceCalculator.total`, `PriceCalculator.total#2`. Fields, locals,
//! lambdas and anonymous classes are not symbols.
//! `Symbol.signature` is the header on one line, without annotations, body or `;`.

use relief_lang_java::{FileIndex, JavaAdapter};
use relief_model::Visibility;

fn index(source: &str) -> FileIndex {
    JavaAdapter::new().index_file("src/main/java/shop/Cart.java", source.as_bytes())
}

fn summary(index: &FileIndex) -> Vec<(String, String, Visibility)> {
    index
        .symbols
        .iter()
        .map(|s| (s.name.clone(), s.subkind.clone(), s.visibility))
        .collect()
}

fn t(name: &str, subkind: &str, visibility: Visibility) -> (String, String, Visibility) {
    (name.to_owned(), subkind.to_owned(), visibility)
}

#[test]
fn types_and_their_members_are_symbols_with_their_subkind() {
    let index = index(
        "package shop;\n\n\
         public class Cart {\n    public Cart() {}\n    public long total() { return 0; }\n}\n\n\
         public interface Priced {\n    long cents();\n}\n\n\
         public enum Color {\n    RED, GREEN;\n    public String label() { return name(); }\n}\n\n\
         public record Point(int x, int y) {\n    public int sum() { return x + y; }\n}\n",
    );
    assert_eq!(
        summary(&index),
        vec![
            t("Cart", "class", Visibility::Public),
            t("Cart.Cart", "constructor", Visibility::Public),
            t("Cart.total", "method", Visibility::Public),
            t("Priced", "interface", Visibility::Public),
            t("Priced.cents", "method", Visibility::Public),
            t("Color", "enum", Visibility::Public),
            t("Color.label", "method", Visibility::Public),
            t("Point", "record", Visibility::Public),
            t("Point.sum", "method", Visibility::Public),
        ]
    );
}

#[test]
fn an_annotation_type_is_a_symbol() {
    let index = index("package shop;\n\npublic @interface Audited {\n    String value();\n}\n");
    assert!(index.symbols.iter().any(|s| s.name == "Audited"));
}

#[test]
fn visibility_follows_the_modifiers() {
    let index = index(
        "package shop;\n\n\
         public class Cart {\n    public void a() {}\n    protected void b() {}\n    void c() {}\n    private void d() {}\n}\n\n\
         class Helper {}\n",
    );
    assert_eq!(
        summary(&index),
        vec![
            t("Cart", "class", Visibility::Public),
            t("Cart.a", "method", Visibility::Public),
            t("Cart.b", "method", Visibility::Public),
            t("Cart.c", "method", Visibility::Internal),
            t("Cart.d", "method", Visibility::Internal),
            t("Helper", "class", Visibility::Internal),
        ]
    );
}

#[test]
fn nested_types_are_named_after_their_outer_type_in_source_order() {
    let index = index(
        "package shop;\n\n\
         public class Outer {\n    public void a() {}\n    static class Inner {\n        public void go() {}\n    }\n    public void b() {}\n}\n",
    );
    assert_eq!(
        summary(&index),
        vec![
            t("Outer", "class", Visibility::Public),
            t("Outer.a", "method", Visibility::Public),
            t("Outer.Inner", "class", Visibility::Internal),
            t("Outer.Inner.go", "method", Visibility::Public),
            t("Outer.b", "method", Visibility::Public),
        ]
    );
}

#[test]
fn overloads_after_the_first_are_suffixed_in_file_order() {
    let index = index(
        "package shop;\n\n\
         public class PriceCalculator {\n\
         \x20   public Money total(List<Item> items) { return null; }\n\
         \x20   public Money total(List<Item> items, String currency) { return null; }\n\
         \x20   public Money total(List<Item> items, String currency, int scale) { return null; }\n}\n",
    );
    let names: Vec<&str> = index.symbols.iter().map(|s| s.name.as_str()).collect();
    assert_eq!(
        names,
        vec![
            "PriceCalculator",
            "PriceCalculator.total",
            "PriceCalculator.total#2",
            "PriceCalculator.total#3"
        ]
    );
    assert_eq!(
        index.symbols[2].signature.as_deref(),
        Some("public Money total(List<Item> items, String currency)")
    );
}

#[test]
fn overloaded_constructors_are_suffixed_too() {
    let index = index(
        "package shop;\n\npublic class Cart {\n    public Cart() {}\n    public Cart(String id) {}\n}\n",
    );
    let names: Vec<&str> = index.symbols.iter().map(|s| s.name.as_str()).collect();
    assert_eq!(names, vec!["Cart", "Cart.Cart", "Cart.Cart#2"]);
}

#[test]
fn fields_locals_lambdas_and_anonymous_classes_are_not_symbols() {
    let index = index(
        "package shop;\n\n\
         public class Job {\n    private int n = 1;\n    private Runnable r = new Runnable() {\n        public void run() {}\n    };\n\n    public void go() {\n        Runnable x = () -> {};\n    }\n}\n",
    );
    let names: Vec<&str> = index.symbols.iter().map(|s| s.name.as_str()).collect();
    assert_eq!(names, vec!["Job", "Job.go"]);
}

#[test]
fn span_is_one_based_and_covers_the_declaration() {
    let index = index("package shop;\n\npublic class Cart {\n    void a() {}\n}\n");
    let span = index.symbols[0].span;
    assert_eq!((span.start_line, span.end_line), (3, 5));
    let method = index.symbols[1].span;
    assert_eq!((method.start_line, method.end_line), (4, 4));
}

#[test]
fn signature_is_one_line_without_annotations_or_body() {
    let index = index(
        "package shop;\n\n\
         public class Cart {\n    @Override\n    @Deprecated\n    public Money total(\n        List<Item> items,\n        String currency\n    ) throws PricingException {\n        return null;\n    }\n\n    public Cart(String id) {}\n}\n",
    );
    let sig = |name: &str| {
        index
            .symbols
            .iter()
            .find(|s| s.name == name)
            .unwrap()
            .signature
            .clone()
    };
    assert_eq!(
        sig("Cart.total").as_deref(),
        Some("public Money total(List<Item> items, String currency) throws PricingException")
    );
    assert_eq!(sig("Cart.Cart").as_deref(), Some("public Cart(String id)"));
}

#[test]
fn an_interface_method_signature_has_no_semicolon() {
    let index = index(
        "package shop;\n\npublic interface Priced {\n    Money total(List<Item> items);\n}\n",
    );
    assert_eq!(
        index.symbols[1].signature.as_deref(),
        Some("Money total(List<Item> items)")
    );
}

#[test]
fn a_syntax_error_keeps_the_valid_symbols_and_warns() {
    let index = index(
        "package shop;\n\nclass Ok {\n    void ok() {}\n}\n\nclass Broken {\n    void x( {\n}\n",
    );
    assert!(index.symbols.iter().any(|s| s.name == "Ok.ok"));
    assert_eq!(index.warnings.len(), 1);
}

#[test]
fn a_clean_file_has_no_warning() {
    assert!(index("package shop;\n\nclass Ok {}\n").warnings.is_empty());
}
