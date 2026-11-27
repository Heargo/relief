//! Ticket R14, seam 1: `Session::code_references` on acme-shop (`main...feat/promo-codes`).
//!
//! Contract expected from green:
//! `Session::code_references(&self, request: &CodeReferencesRequest) -> Result<Vec<CodeReference>, AppError>`
//! with `CodeReferencesRequest { range: Option<RangeSpec>, side: Side, node: NodeId }` (a file or a
//! symbol, like `CodeRequest`) and `CodeReference { line: u32, column: u32, length: u32, target: NodeId }`:
//! `line` is the 1-based line in the file (not in the text of a symbol), `column` the 0-based char
//! offset of the identifier in that line, `length` its length in chars, `target` the node it
//! refers to. A symbol only has the references inside its span. Sorted by line then column.
//! The references come from the import edges of the graph and the usages of U20.

mod common;

use common::*;
use relief_app::{CodeReference, CodeReferencesRequest, RangeSpec, Side};
use relief_model::NodeId;

const POST_CHECKOUT: &str =
    "pkg:@acme/api/routes::file:apps/api/routes/checkout.ts::sym:postCheckout";
const CHECKOUT_FILE: &str = "pkg:@acme/api/routes::file:apps/api/routes/checkout.ts";
const CHARGE_CUSTOMER: &str =
    "pkg:@acme/api/billing::file:apps/api/billing/payment.ts::sym:chargeCustomer";
const FIND_DISCOUNT: &str =
    "pkg:@acme/db/repos::file:packages/db/repos/discountRepo.ts::sym:findDiscountByCode";

fn request(side: Side, node: &str) -> CodeReferencesRequest {
    CodeReferencesRequest {
        range: Some(RangeSpec::parse(RANGE).unwrap()),
        side,
        node: node.parse::<NodeId>().unwrap(),
    }
}

/// (line, column, length, target) of the references to one of `targets`.
fn rows(refs: &[CodeReference], targets: &[&str]) -> Vec<(u32, u32, u32, String)> {
    refs.iter()
        .filter(|r| targets.contains(&r.target.to_string().as_str()))
        .map(|r| (r.line, r.column, r.length, r.target.to_string()))
        .collect()
}

fn row(line: u32, column: u32, length: u32, target: &str) -> (u32, u32, u32, String) {
    (line, column, length, target.to_owned())
}

#[test]
fn a_symbol_lists_the_positions_of_the_symbols_it_calls() {
    let (_acme, session) = acme();
    let got = session
        .code_references(&request(Side::Head, POST_CHECKOUT))
        .unwrap();
    assert_eq!(
        rows(&got, &[COMPUTE_TOTAL, CHARGE_CUSTOMER, FIND_DISCOUNT]),
        vec![
            row(9, 13, 18, FIND_DISCOUNT),
            row(10, 16, 12, COMPUTE_TOTAL),
            row(12, 9, 14, CHARGE_CUSTOMER),
        ]
    );
}

#[test]
fn a_symbol_only_has_the_references_inside_its_span() {
    let (_acme, session) = acme();
    let got = session
        .code_references(&request(Side::Head, POST_CHECKOUT))
        .unwrap();
    // `requireAuth` (line 22) is used in registerCheckoutRoutes, not in postCheckout (7-13).
    assert!(got.iter().all(|r| (7..=13).contains(&r.line)), "{got:?}");
}

#[test]
fn a_file_lists_the_references_of_all_its_symbols() {
    let (_acme, session) = acme();
    let got = session
        .code_references(&request(Side::Head, CHECKOUT_FILE))
        .unwrap();
    assert_eq!(
        rows(&got, &[COMPUTE_TOTAL, CHARGE_CUSTOMER, FIND_DISCOUNT]),
        vec![
            row(9, 13, 18, FIND_DISCOUNT),
            row(10, 16, 12, COMPUTE_TOTAL),
            row(12, 9, 14, CHARGE_CUSTOMER),
            row(16, 18, 18, FIND_DISCOUNT),
        ]
    );
    assert!(
        got.windows(2)
            .all(|w| (w[0].line, w[0].column) <= (w[1].line, w[1].column))
    );
}

#[test]
fn the_base_side_gives_the_positions_in_the_base_file() {
    let (_acme, session) = acme();
    let got = session
        .code_references(&request(Side::Base, CHECKOUT_FILE))
        .unwrap();
    // base: `  let total = computeTotal(req.body.lines);` on line 8.
    assert_eq!(
        rows(&got, &[COMPUTE_TOTAL]),
        vec![row(8, 14, 12, COMPUTE_TOTAL)]
    );
}

#[test]
fn an_unknown_node_is_an_error() {
    let (_acme, session) = acme();
    let err = session.code_references(&request(Side::Head, "pkg:@acme/api::file:nope.ts"));
    assert!(err.is_err());
}
