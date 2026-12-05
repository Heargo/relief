//! Seam 1: `JavaAdapter::index_file(path, bytes).imports`.
//!
//! `Import { specifier, names }` in source order. The specifier is what the import names,
//! without `import`, `static` and `;`, minus the member for a static import and minus the `.*`
//! of a wildcard:
//! - `import a.b.C;` is `a.b.C`, names `["C"]`;
//! - `import a.b.*;` is `a.b`, names `["*"]`;
//! - `import static a.b.C.m;` is `a.b.C`, names `["m"]`;
//! - `import static a.b.C.*;` is `a.b.C`, names `["*"]`.

use relief_lang_java::JavaAdapter;

fn imports(source: &str) -> Vec<(String, Vec<String>)> {
    JavaAdapter::new()
        .index_file("src/main/java/shop/App.java", source.as_bytes())
        .imports
        .iter()
        .map(|i| (i.specifier.clone(), i.names.clone()))
        .collect()
}

fn entry(specifier: &str, names: &[&str]) -> (String, Vec<String>) {
    (
        specifier.to_owned(),
        names.iter().map(|n| (*n).to_owned()).collect(),
    )
}

#[test]
fn a_simple_import_names_its_type() {
    assert_eq!(
        imports(
            "package shop;\n\nimport com.acme.core.Money;\nimport java.util.List;\n\nclass App {}\n"
        ),
        vec![
            entry("com.acme.core.Money", &["Money"]),
            entry("java.util.List", &["List"])
        ]
    );
}

#[test]
fn a_wildcard_import_names_its_package() {
    assert_eq!(
        imports("package shop;\n\nimport com.acme.core.*;\n\nclass App {}\n"),
        vec![entry("com.acme.core", &["*"])]
    );
}

#[test]
fn a_static_import_names_its_type_and_member() {
    assert_eq!(
        imports(
            "package shop;\n\nimport static com.acme.core.Money.zero;\nimport static com.acme.core.Maths.*;\n\nclass App {}\n"
        ),
        vec![
            entry("com.acme.core.Money", &["zero"]),
            entry("com.acme.core.Maths", &["*"])
        ]
    );
}
