//! Seam 1: the Java signature comparator (`LanguageAdapter::compare_signatures`) on normalised
//! signature texts as `index_file` produces them. Positional: Java has no named arguments and
//! no default values. Breaking: parameter added, removed or retyped, return type changed,
//! `throws` widened, visibility reduced. Compatible: visibility widened, `throws` narrowed,
//! parameter renamed.

use relief_adapter_api::LanguageAdapter;
use relief_lang_java::JavaAdapter;
use relief_model::SignatureReason;

fn verdict(before: &str, after: &str) -> (bool, SignatureReason) {
    let v = JavaAdapter::new().compare_signatures(before, after);
    (v.breaking, v.reason)
}

#[test]
fn an_added_parameter_is_breaking() {
    assert_eq!(
        verdict(
            "public Money total(List<Item> items)",
            "public Money total(List<Item> items, String currency)"
        ),
        (
            true,
            SignatureReason::ParamRequiredAdded {
                param: "currency".to_owned()
            }
        )
    );
}

#[test]
fn a_removed_parameter_is_breaking() {
    assert_eq!(
        verdict("public void f(int a, int b)", "public void f(int a)"),
        (true, SignatureReason::ParamRemoved)
    );
}

#[test]
fn a_retyped_parameter_is_breaking() {
    assert_eq!(
        verdict("public void f(int a)", "public void f(long a)"),
        (
            true,
            SignatureReason::ParamTypeChanged {
                param: "a".to_owned()
            }
        )
    );
}

#[test]
fn a_comma_inside_a_generic_does_not_split_a_parameter() {
    assert_eq!(
        verdict(
            "public void f(Map<String, Item> m, int n)",
            "public void f(Map<String, Money> m, int n)"
        ),
        (
            true,
            SignatureReason::ParamTypeChanged {
                param: "m".to_owned()
            }
        )
    );
}

#[test]
fn a_renamed_parameter_is_compatible() {
    let v = JavaAdapter::new().compare_signatures("public void f(int a)", "public void f(int b)");
    assert!(!v.breaking);
}

#[test]
fn a_changed_return_type_is_breaking() {
    assert_eq!(
        verdict("public Money f()", "public BigDecimal f()"),
        (true, SignatureReason::ReturnChanged)
    );
}

#[test]
fn a_widened_throws_is_breaking_and_a_narrowed_one_is_not() {
    assert!(verdict("public void f()", "public void f() throws IOException").0);
    assert!(
        verdict(
            "public void f() throws IOException",
            "public void f() throws IOException, SQLException"
        )
        .0
    );
    assert!(!verdict("public void f() throws IOException", "public void f()").0);
}

#[test]
fn a_reduced_visibility_is_breaking() {
    assert_eq!(
        verdict("public void f()", "private void f()"),
        (true, SignatureReason::VisibilityReduced)
    );
    assert_eq!(
        verdict("public void f()", "protected void f()"),
        (true, SignatureReason::VisibilityReduced)
    );
}

#[test]
fn a_widened_visibility_is_compatible() {
    assert!(!verdict("private void f()", "public void f()").0);
    assert!(!verdict("void f()", "protected void f()").0);
}

#[test]
fn identical_signatures_are_equivalent() {
    let v = JavaAdapter::new().compare_signatures("public int f(int a)", "public int f(int a)");
    assert!(!v.breaking);
    assert!(v.equivalent);
}

#[test]
fn the_adapter_handles_java_files_only() {
    let adapter = JavaAdapter::new();
    assert!(adapter.handles("java"));
    assert!(!adapter.handles("py"));
    assert_eq!(adapter.name(), "java");
}
