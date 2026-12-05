//! Seam 1 of ticket C05 (app side, no git): the launch request of `relief` (`-s`, `-i`,
//! `--direct`, `--repo`, positional range) validated, then resolved into the comparison of each
//! repository from the names that exist in it.
//!
//! API expected:
//! - `LaunchRequest::new(range: Option<&str>, source: Option<&str>, into: Option<&str>,
//!   direct: bool, repos: &[&str]) -> Result<LaunchRequest, AppError>`: `repos` are the raw
//!   `--repo NAME=SOURCE[:DESTINATION]` values. Errors (message names the option at fault): a
//!   positional `range` with `source`, `into`, `direct` or `repos`; a `--repo` without `=`, with
//!   an empty name, with neither source nor destination, or naming the same repository twice.
//! - `LaunchRequest::range(&self) -> Option<&str>`: the positional range as given.
//! - `LaunchRequest::is_empty(&self) -> bool`: nothing asked (no range, no option).
//! - `LaunchRequest::repo_names(&self) -> Vec<&str>`: the repositories cited by `--repo`.
//! - `LaunchRequest::resolve(&self, repo: &str, exists: &dyn Fn(&str) -> bool) -> RepoLaunch`:
//!   a value of `-s` / `-i` / `--repo` is a comma-separated list, the first name for which
//!   `exists` holds is taken. `--repo` replaces the common value of the sides it gives; the
//!   other side keeps the common value.
//! - `RepoLaunch::{ Default, Compare { source: Option<String>, destination: Option<String>,
//!   direct: bool }, Missing(Vec<String>) }`: `Default` = nothing asked for this repository (or
//!   only a positional range); `Compare` with `source: None` = the working tree, `destination:
//!   None` = the default destination of the repository; `Missing` = a side was given and none of
//!   its names exists (the names tried, in order).

use relief_app::{LaunchRequest, RepoLaunch};

fn request(
    source: Option<&str>,
    into: Option<&str>,
    direct: bool,
    repos: &[&str],
) -> LaunchRequest {
    LaunchRequest::new(None, source, into, direct, repos).unwrap()
}

fn compare(source: Option<&str>, destination: Option<&str>, direct: bool) -> RepoLaunch {
    RepoLaunch::Compare {
        source: source.map(str::to_owned),
        destination: destination.map(str::to_owned),
        direct,
    }
}

fn all(_: &str) -> bool {
    true
}

fn error(
    range: Option<&str>,
    source: Option<&str>,
    into: Option<&str>,
    direct: bool,
    repos: &[&str],
) -> String {
    LaunchRequest::new(range, source, into, direct, repos)
        .err()
        .expect("the request must be refused")
        .to_string()
}

#[test]
fn nothing_asked_is_empty_and_leaves_every_repository_alone() {
    let r = request(None, None, false, &[]);
    assert!(r.is_empty());
    assert_eq!(r.resolve("web", &all), RepoLaunch::Default);
}

#[test]
fn a_positional_range_alone_is_kept_as_it_is() {
    let r = LaunchRequest::new(Some("main...feat/x"), None, None, false, &[]).unwrap();
    assert!(!r.is_empty());
    assert_eq!(r.range(), Some("main...feat/x"));
    assert_eq!(r.resolve("web", &all), RepoLaunch::Default);
}

#[test]
fn source_and_into_apply_to_every_repository() {
    let r = request(Some("feat/order-total"), Some("main"), false, &[]);
    assert!(!r.is_empty());
    let expected = compare(Some("feat/order-total"), Some("main"), false);
    assert_eq!(r.resolve("web", &all), expected);
    assert_eq!(r.resolve("api", &all), expected);
}

#[test]
fn source_alone_keeps_the_default_destination() {
    let r = request(Some("feat/order-total"), None, false, &[]);
    assert_eq!(
        r.resolve("web", &all),
        compare(Some("feat/order-total"), None, false)
    );
}

#[test]
fn into_alone_compares_the_working_tree() {
    let r = request(None, Some("main"), false, &[]);
    assert_eq!(r.resolve("web", &all), compare(None, Some("main"), false));
}

#[test]
fn direct_is_carried_to_the_comparison() {
    let r = request(Some("feat/order-total"), Some("develop"), true, &[]);
    assert_eq!(
        r.resolve("web", &all),
        compare(Some("feat/order-total"), Some("develop"), true)
    );
}

#[test]
fn a_repo_option_gives_its_own_comparison_with_different_names() {
    let r = request(
        None,
        None,
        false,
        &[
            "web=feat/order-total:main",
            "api=feature/ORD-142:develop",
            "infra=ord-142-db:master",
        ],
    );
    assert_eq!(r.repo_names(), ["web", "api", "infra"]);
    assert_eq!(
        r.resolve("web", &all),
        compare(Some("feat/order-total"), Some("main"), false)
    );
    assert_eq!(
        r.resolve("api", &all),
        compare(Some("feature/ORD-142"), Some("develop"), false)
    );
    assert_eq!(
        r.resolve("infra", &all),
        compare(Some("ord-142-db"), Some("master"), false)
    );
}

#[test]
fn repositories_not_cited_by_repo_keep_their_default_without_a_common_value() {
    let r = request(None, None, false, &["api=feature/ORD-142:develop"]);
    assert_eq!(r.resolve("web", &all), RepoLaunch::Default);
}

#[test]
fn repo_exceptions_replace_the_common_value_for_their_repository_only() {
    let r = request(
        Some("feat/order-total"),
        Some("main"),
        false,
        &["api=feature/ORD-142:develop"],
    );
    assert_eq!(
        r.resolve("web", &all),
        compare(Some("feat/order-total"), Some("main"), false)
    );
    assert_eq!(
        r.resolve("api", &all),
        compare(Some("feature/ORD-142"), Some("develop"), false)
    );
}

#[test]
fn a_repo_with_only_a_source_keeps_the_common_destination() {
    let r = request(Some("a"), Some("main"), false, &["api=feature/ORD-142"]);
    assert_eq!(
        r.resolve("api", &all),
        compare(Some("feature/ORD-142"), Some("main"), false)
    );
}

#[test]
fn a_repo_with_only_a_destination_keeps_the_common_source() {
    let r = request(
        Some("feat/order-total"),
        Some("main"),
        false,
        &["infra=:master"],
    );
    assert_eq!(
        r.resolve("infra", &all),
        compare(Some("feat/order-total"), Some("master"), false)
    );
}

#[test]
fn a_repo_with_only_a_destination_and_no_common_source_compares_the_working_tree() {
    let r = request(None, None, false, &["infra=:master"]);
    assert_eq!(
        r.resolve("infra", &all),
        compare(None, Some("master"), false)
    );
}

#[test]
fn a_fallback_list_takes_the_first_name_that_exists_in_each_repository() {
    let r = request(
        Some("feat/order-total,feature/ORD-142"),
        Some("main,master,develop"),
        false,
        &[],
    );
    let web = |n: &str| ["feat/order-total", "main"].contains(&n);
    let api = |n: &str| ["feature/ORD-142", "develop"].contains(&n);
    let infra = |n: &str| ["feature/ORD-142", "feat/order-total", "master", "develop"].contains(&n);
    assert_eq!(
        r.resolve("web", &web),
        compare(Some("feat/order-total"), Some("main"), false)
    );
    assert_eq!(
        r.resolve("api", &api),
        compare(Some("feature/ORD-142"), Some("develop"), false)
    );
    assert_eq!(
        r.resolve("infra", &infra),
        compare(Some("feat/order-total"), Some("master"), false)
    );
}

#[test]
fn a_fallback_list_works_in_a_repo_option() {
    let r = request(
        None,
        None,
        false,
        &["api=feature/ORD-142,feat/x:develop,main"],
    );
    let api = |n: &str| ["feat/x", "main"].contains(&n);
    assert_eq!(
        r.resolve("api", &api),
        compare(Some("feat/x"), Some("main"), false)
    );
}

#[test]
fn a_repository_where_no_source_name_exists_is_missing() {
    let r = request(Some("feat/a,feat/b"), Some("main"), false, &[]);
    let none_of_them = |n: &str| n == "main";
    assert_eq!(
        r.resolve("web", &none_of_them),
        RepoLaunch::Missing(vec!["feat/a".to_owned(), "feat/b".to_owned()])
    );
}

#[test]
fn a_repository_where_no_destination_name_exists_is_missing() {
    let r = request(Some("feat/a"), Some("main,master"), false, &[]);
    let only_source = |n: &str| n == "feat/a";
    assert_eq!(
        r.resolve("web", &only_source),
        RepoLaunch::Missing(vec!["main".to_owned(), "master".to_owned()])
    );
}

#[test]
fn a_repo_option_with_no_existing_name_is_missing_too() {
    let r = request(None, None, false, &["infra=ord-142-db:master"]);
    let none = |_: &str| false;
    assert!(matches!(r.resolve("infra", &none), RepoLaunch::Missing(_)));
}

#[test]
fn a_positional_range_cannot_be_mixed_with_the_options() {
    for (source, into, direct, repos) in [
        (Some("feat/x"), None, false, vec![]),
        (None, Some("main"), false, vec![]),
        (None, None, true, vec![]),
        (None, None, false, vec!["api=feat/x:main"]),
    ] {
        let message = error(Some("main...feat/x"), source, into, direct, &repos);
        assert!(message.contains("range"), "{message}");
    }
}

#[test]
fn a_malformed_repo_option_is_refused() {
    for bad in ["web", "=feat/x", "web=", "web=:", ""] {
        let message = error(None, None, None, false, &[bad]);
        assert!(message.contains("--repo"), "{bad}: {message}");
    }
}

#[test]
fn a_repository_cited_twice_is_refused() {
    let message = error(
        None,
        None,
        None,
        false,
        &["web=a:main", "api=b:main", "web=c"],
    );
    assert!(message.contains("web"), "{message}");
}
