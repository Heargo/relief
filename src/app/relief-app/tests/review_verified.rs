//! Seam 1 of ticket R11: a node outside the diff marked "verified" is stored like a seen one
//! (same `ReviewState.seen`), read back after reopening the `Session`, and never enters the
//! reading order, so it cannot count in the diff's "x/y seen" progress.
//!
//! API expected: unchanged (`Session::set_review_state` / `review_state` /
//! `reading_order`), on acme-shop `main...feat/promo-codes`.

mod common;

use common::*;
use relief_app::{DataDirEnv, RangeSpec, ReadingOrderRequest, Session, SessionOptions};
use relief_diff::Granularity;
use relief_model::{NodeId, ReviewState};
use tempfile::TempDir;

/// A caller of `SessionStore.refresh` that the range does not touch.
const RENEW: &str = "pkg:@acme/api/jobs::file:apps/api/jobs/renewals.ts::sym:renewSubscriptions";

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

fn state(ids: &[&str]) -> ReviewState {
    ReviewState {
        seen: ids.iter().map(|i| i.parse::<NodeId>().unwrap()).collect(),
    }
}

#[test]
fn a_verified_node_outside_the_diff_is_read_back_after_reopening() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let saved = state(&[REFRESH, RENEW]);
    open_with_data(&acme, &data)
        .set_review_state(&range(), &saved)
        .unwrap();

    let reopened = open_with_data(&acme, &data);
    assert_eq!(reopened.review_state(&range()).unwrap(), saved);
}

#[test]
fn a_verified_node_is_not_an_entry_of_the_reading_order() {
    let acme = build(|_| {});
    let data = TempDir::new().unwrap();
    let session = open_with_data(&acme, &data);
    session
        .set_review_state(&range(), &state(&[RENEW]))
        .unwrap();

    for granularity in [Granularity::File, Granularity::Symbol] {
        let order = session
            .reading_order(&ReadingOrderRequest {
                range: Some(range()),
                granularity,
            })
            .unwrap();
        assert!(
            order.items.iter().all(|i| i.id.to_string() != RENEW),
            "{granularity:?}"
        );
    }
}
