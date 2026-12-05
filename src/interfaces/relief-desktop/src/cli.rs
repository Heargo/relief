//! The command line of `relief`, parsed without any window.

use std::ffi::OsString;
use std::path::PathBuf;

use clap::Parser;
use relief_app::{AppError, LaunchRequest};

const EXAMPLES: &str = "\
Examples:
  Single repository:
    relief ~/dev/shop --source feat/order-total --into main
    relief . -i main                  the working tree against main
    relief ~/dev/shop main...feat/order-total

  Workspace (a .relief.json file or its folder), one comparison per repository:
    relief ~/dev/platform -s feat/order-total -i main
    relief ~/dev/platform --repo web=feat/order-total:main --repo api=feature/ORD-142:develop
    relief ~/dev/platform -s feat/order-total,feature/ORD-142 -i main,master,develop";

/// Opens the map of a git repository.
#[derive(Parser, Debug)]
#[command(name = "relief", version, after_help = EXAMPLES)]
pub struct Cli {
    /// Repository, or workspace (`<name>.relief.json` or its folder), to open; without it, relief starts on the welcome screen.
    pub path: Option<PathBuf>,
    /// Range shown by default (`A...B` or `A..B`); HEAD against the working tree when absent. Cannot be combined with the options below.
    pub range: Option<String>,
    /// Source of the comparison, merged into the destination; the working tree when absent. A comma-separated list takes, in each repository, the first name that exists.
    #[arg(short = 's', long)]
    pub source: Option<String>,
    /// Destination of the comparison; the default destination of the repository (`main`) when absent. A comma-separated list takes the first name that exists.
    #[arg(short = 'i', long)]
    pub into: Option<String>,
    /// Direct diff `destination..source`, instead of from the common ancestor (`...`).
    #[arg(long)]
    pub direct: bool,
    /// Comparison of one repository of a workspace, replacing `-s` / `-i` for it; repeatable. `NAME=SOURCE` changes only the source, `NAME=:DESTINATION` only the destination.
    #[arg(long, value_name = "NAME=SOURCE[:DESTINATION]")]
    pub repo: Vec<String>,
}

impl Cli {
    /// Like `Parser::try_parse_from`, without importing the trait.
    pub fn try_parse_from<I, T>(args: I) -> Result<Self, clap::Error>
    where
        I: IntoIterator<Item = T>,
        T: Into<OsString> + Clone,
    {
        <Self as Parser>::try_parse_from(args)
    }

    /// The launch request of `relief_app`; refused without a path (the welcome screen takes no
    /// option) or when the options contradict each other.
    pub fn launch_request(&self) -> Result<LaunchRequest, AppError> {
        if self.path.is_none()
            && (self.source.is_some()
                || self.into.is_some()
                || self.direct
                || !self.repo.is_empty())
        {
            return Err(AppError::LaunchOptions(
                "--source, --into, --direct and --repo need a path to open".to_owned(),
            ));
        }
        let repos: Vec<&str> = self.repo.iter().map(String::as_str).collect();
        LaunchRequest::new(
            self.range.as_deref(),
            self.source.as_deref(),
            self.into.as_deref(),
            self.direct,
            &repos,
        )
    }
}
