//! Seam 1: `JavaAdapter::index_file` on two sources, comparing the hashes of `Calc.run`.

use relief_lang_java::{JavaAdapter, Symbol};

fn symbol(source: &str) -> Symbol {
    JavaAdapter::new()
        .index_file("src/main/java/shop/Calc.java", source.as_bytes())
        .symbols
        .into_iter()
        .find(|s| s.name == "Calc.run")
        .expect("symbol `Calc.run`")
}

const BASE: &str = "package shop;\n\npublic class Calc {\n    public int run(int x) {\n        return add(x, 1);\n    }\n}\n";

#[test]
fn a_comment_only_change_keeps_the_hash() {
    let after = "package shop;\n\npublic class Calc {\n    /** Adds one. */\n    public int run(int x) {\n        // add one\n        return add(x, 1); // done\n    }\n}\n";
    assert_eq!(symbol(BASE).content_hash, symbol(after).content_hash);
}

#[test]
fn a_reformatting_keeps_both_hashes() {
    let after = "package shop;\npublic class Calc\n{\n  public int run( int x )\n  {\n    return add(x,1);\n  }\n}\n";
    let (a, b) = (symbol(BASE), symbol(after));
    assert_eq!(a.content_hash, b.content_hash);
    assert_eq!(a.signature_hash, b.signature_hash);
}

#[test]
fn a_body_change_changes_content_hash_but_not_signature_hash() {
    let after = BASE.replace("add(x, 1)", "add(x, 2)");
    let (a, b) = (symbol(BASE), symbol(&after));
    assert_ne!(a.content_hash, b.content_hash);
    assert_eq!(a.signature_hash, b.signature_hash);
    assert!(a.signature_hash.is_some());
}

#[test]
fn a_new_parameter_changes_the_signature_hash() {
    let after = BASE.replace("run(int x)", "run(int x, int y)");
    assert_ne!(symbol(BASE).signature_hash, symbol(&after).signature_hash);
}

#[test]
fn a_new_return_type_or_throws_changes_the_signature_hash() {
    let returns = BASE.replace("public int run", "public long run");
    let throws = BASE.replace("run(int x)", "run(int x) throws IOException");
    assert_ne!(symbol(BASE).signature_hash, symbol(&returns).signature_hash);
    assert_ne!(symbol(BASE).signature_hash, symbol(&throws).signature_hash);
}
