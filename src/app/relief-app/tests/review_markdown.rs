//! Seam 1 of ticket R10: `Session::review_markdown` on acme-shop.
//!
//! API expected: `Session::review_markdown(&RangeSpec, include_resolved: bool)
//! -> Result<String, AppError>`: assembles the review summary, the reading progress (files of
//! the reading order, a file with no changed symbol counts seen when its id is in the review
//! state) and the notes of the range, then formats them with a pure function. Resolved notes
//! are left out unless `include_resolved`. Error codes as the notes: `no_data_dir`.

mod common;

use common::*;
use relief_app::{DataDirEnv, RangeSpec, Session, SessionOptions};
use relief_model::{NewReviewNote, NodeId, NoteKind, NoteStatus, ReviewState};
use tempfile::TempDir;

fn open_with_data(acme: &Acme, data: &TempDir) -> Session {
    let mut opts: SessionOptions = options(Some(RangeSpec::parse(RANGE).unwrap()));
    opts.data_dir = Some(DataDirEnv {
        relief_cache_dir: Some(data.path().to_path_buf()),
        xdg_cache_home: None,
        home: None,
    });
    Session::open(&acme.path, opts).unwrap()
}

fn range() -> RangeSpec {
    RangeSpec::parse(RANGE).unwrap()
}

fn note(node: &str, line: Option<u32>, kind: NoteKind, text: &str) -> NewReviewNote {
    NewReviewNote {
        node: node.parse::<NodeId>().unwrap(),
        to: None,
        line,
        kind,
        text: text.to_owned(),
    }
}

/// Two open notes (a question with a line, a to-fix on a symbol) and a resolved note on a file;
/// the removed `legacyCoupon.ts` is seen.
fn reviewed(acme: &Acme, data: &TempDir) -> Session {
    let session = open_with_data(acme, data);
    session
        .add_review_note(
            &range(),
            note(
                REFRESH,
                Some(42),
                NoteKind::Question,
                "Why can it return null?",
            ),
        )
        .unwrap();
    session
        .add_review_note(
            &range(),
            note(COMPUTE_TOTAL, None, NoteKind::ToFix, "Round the cents"),
        )
        .unwrap();
    let mut done = session
        .add_review_note(
            &range(),
            note(DISCOUNT_FILE, None, NoteKind::Note, "Fixed already"),
        )
        .unwrap();
    done.status = NoteStatus::Resolved;
    session.update_review_note(&range(), &done).unwrap();
    session
        .set_review_state(
            &range(),
            &ReviewState {
                seen: vec![
                    "pkg:@acme/api/billing::file:apps/api/billing/legacyCoupon.ts::sym:applyLegacyCoupon"
                        .parse()
                        .unwrap(),
                ],
            },
        )
        .unwrap();
    session
}

#[test]
fn the_markdown_of_acme_shop_with_two_open_notes() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let markdown = reviewed(&acme, &data)
        .review_markdown(&range(), false)
        .unwrap();
    insta::assert_snapshot!(markdown, @r"
    # Review of main...feat/promo-codes

    Progress: 1/14 seen

    ## Signals

    - Breaking signature: `SessionStore.refresh` (apps/api/auth/session.ts), 3 direct callers, 6 transitive
    - New coupling: `apps/api/billing` -> `packages/shared/http`
    - New coupling: `apps/web/components` -> `packages/db/repos`
    - New coupling: `apps/web/components` -> `packages/shared/http`
    - New coupling: `apps/web/components` -> `apps/api/routes`
    - Introduced violation: `web-sans-db`, `validateCodeLocally` -> `findDiscountByCode`

    ## Notes

    ### apps/api/auth/session.ts

    - [ ] question `apps/api/auth/session.ts:42` `SessionStore.refresh`: Why can it return null?

    ### apps/api/billing/invoice.ts

    - [ ] to fix `apps/api/billing/invoice.ts` `computeTotal`: Round the cents
    ");
}

#[test]
fn resolved_notes_are_listed_checked_when_asked_for() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let markdown = reviewed(&acme, &data)
        .review_markdown(&range(), true)
        .unwrap();
    assert!(
        markdown.contains(
            "### apps/api/billing/discount.ts\n\n- [x] note `apps/api/billing/discount.ts`: Fixed already\n"
        ),
        "{markdown}"
    );
    assert!(markdown.contains("Why can it return null?"));
}

#[test]
fn without_a_data_folder_the_markdown_fails_like_the_notes() {
    let (_acme, session) = acme();
    let err = session.review_markdown(&range(), false).unwrap_err();
    assert_eq!(err.code(), "no_data_dir");
}
