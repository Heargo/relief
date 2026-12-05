//! Seam 1 of ticket C05 (desktop side): the command line of `relief`, parsed without any window.
//!
//! API expected: `relief_desktop::Cli`, the clap `Parser` of the binary, with public fields
//! `path: Option<PathBuf>`, `range: Option<String>`, `source: Option<String>` (`-s`, `--source`),
//! `into: Option<String>` (`-i`, `--into`), `direct: bool` (`--direct`), `repo: Vec<String>`
//! (`--repo NAME=SOURCE[:DESTINATION]`, repeatable), and
//! `Cli::launch_request(&self) -> Result<relief_app::LaunchRequest, relief_app::AppError>`: the
//! request of `relief_app`, or an error when `-s` / `-i` / `--direct` / `--repo` come without a
//! path (the welcome screen takes no option) or the request is refused (range mixed with
//! options, malformed or repeated `--repo`). `relief --help` (error kind `DisplayHelp`) lists the
//! options, gives an "Examples" section with one single-repository and one workspace example.

use std::path::PathBuf;

use relief_desktop::Cli;

fn parse(args: &[&str]) -> Cli {
    Cli::try_parse_from(std::iter::once("relief").chain(args.iter().copied())).unwrap()
}

#[test]
fn the_old_form_path_and_range_still_parses() {
    let cli = parse(&["/tmp/shop", "main...feat/x"]);
    assert_eq!(cli.path, Some(PathBuf::from("/tmp/shop")));
    assert_eq!(cli.range.as_deref(), Some("main...feat/x"));
    let request = cli.launch_request().unwrap();
    assert_eq!(request.range(), Some("main...feat/x"));
}

#[test]
fn no_argument_is_the_welcome_screen_with_an_empty_request() {
    let cli = parse(&[]);
    assert_eq!(cli.path, None);
    assert!(cli.launch_request().unwrap().is_empty());
}

#[test]
fn short_and_long_options_parse() {
    let short = parse(&["/tmp/shop", "-s", "feat/x", "-i", "develop", "--direct"]);
    let long = parse(&[
        "/tmp/shop",
        "--source",
        "feat/x",
        "--into",
        "develop",
        "--direct",
    ]);
    for cli in [short, long] {
        assert_eq!(cli.source.as_deref(), Some("feat/x"));
        assert_eq!(cli.into.as_deref(), Some("develop"));
        assert!(cli.direct);
        assert!(cli.launch_request().is_ok());
    }
}

#[test]
fn repo_is_repeatable_and_keeps_the_order() {
    let cli = parse(&[
        "/tmp/platform",
        "--repo",
        "web=feat/order-total:main",
        "--repo",
        "infra=:master",
    ]);
    assert_eq!(cli.repo, ["web=feat/order-total:main", "infra=:master"]);
    assert_eq!(cli.launch_request().unwrap().repo_names(), ["web", "infra"]);
}

#[test]
fn options_without_a_path_are_refused() {
    for args in [
        vec!["-s", "feat/x"],
        vec!["-i", "main"],
        vec!["--direct"],
        vec!["--repo", "web=main"],
    ] {
        let message = parse(&args)
            .launch_request()
            .err()
            .expect("needs a path")
            .to_string();
        assert!(message.contains("path"), "{args:?}: {message}");
    }
}

#[test]
fn a_range_with_options_is_refused() {
    let cli = parse(&["/tmp/shop", "main...feat/x", "-i", "main"]);
    assert!(cli.launch_request().is_err());
}

#[test]
fn the_help_describes_the_options_with_examples() {
    let help = Cli::try_parse_from(["relief", "--help"])
        .err()
        .expect("help stops the parsing")
        .to_string();
    for needle in [
        "--source",
        "--into",
        "--direct",
        "--repo",
        "NAME=SOURCE[:DESTINATION]",
        "Examples",
    ] {
        assert!(help.contains(needle), "{needle} missing from:\n{help}");
    }
}
