//! The command line of `relief`, parsed without any window.

use std::ffi::OsString;
use std::io::Read;
use std::path::PathBuf;

use clap::Parser;
use relief_app::{AppError, LaunchBrief, LaunchRequest};

const EXAMPLES: &str = "\
Examples:
  Single repository:
    relief ~/dev/shop --source feat/order-total --into main
    relief . -i main                  the working tree against main
    relief ~/dev/shop main...feat/order-total

  Workspace (a .relief.json file or its folder), one comparison per repository:
    relief ~/dev/platform -s feat/order-total -i main
    relief ~/dev/platform --repo web=feat/order-total:main --repo api=feature/ORD-142:develop
    relief ~/dev/platform -s feat/order-total,feature/ORD-142 -i main,master,develop

  Annotations from an agent or a script (a JSON file, or `-` for the standard input):
    relief ~/dev/shop -s feat/promo-codes -i main --annotations review-142.json --by claude-code
    relief ~/dev/shop -s feat/promo-codes -i main --by claude-code --annotations - <<'EOF'
    { \"summary\": \"Replaces the WELCOME10 coupon.\",
      \"annotations\": [
        { \"at\": \"apps/api/auth/session.ts#SessionStore.refresh\", \"kind\": \"warning\",
          \"text\": \"refresh returns null.\" },
        { \"at\": \"apps/web/components/PromoCodeInput.tsx\", \"lines\": [1, 1], \"text\": \"Direct import of @acme/db?\" },
        { \"kind\": \"note\", \"text\": \"Payment e2e not run.\" } ] }
    EOF
    in a workspace, `at` starts with the repository name: acme-api:apps/api/billing/discount.ts#applyDiscount";

/// Opens the map of a git repository.
#[derive(Parser, Debug)]
#[command(name = "relief", version, after_help = EXAMPLES)]
pub struct Cli {
    /// Repository, or workspace (`<name>.relief.json` or its folder), to open; without it, relief starts on the welcome screen.
    pub path: Option<PathBuf>,
    /// Git range to compare (`A...B` or `A..B`), the short form of `--source` / `--into`; without it, the default comparison of the repository (the working tree against `main`, or the saved one). Cannot be combined with the options below.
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
    /// JSON file of the annotations to show on the map (`-` reads the standard input): `source`, `summary`, and a list of `at` (path, path#Symbol or folder/), `lines`, `kind` (review, question, warning, note), `text`. Needs `--by` or a `source` in the file.
    #[arg(long, value_name = "FILE")]
    pub annotations: Option<PathBuf>,
    /// Who gives the annotations (an agent, a CI job); replaces the `source` of the file.
    #[arg(long, value_name = "SOURCE")]
    pub by: Option<String>,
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

    /// The annotations of `--annotations`, read from the file or from `stdin`, parsed with `--by`;
    /// `received_at` is the instant of the launch. Refused without a path to open, or with `--by`
    /// alone.
    pub fn launch_brief(
        &self,
        stdin: &mut dyn Read,
        received_at: &str,
    ) -> Result<Option<LaunchBrief>, AppError> {
        if self.path.is_none() && (self.annotations.is_some() || self.by.is_some()) {
            return Err(AppError::LaunchOptions(
                "--annotations and --by need a path to open".to_owned(),
            ));
        }
        let Some(file) = &self.annotations else {
            if self.by.is_some() {
                return Err(AppError::LaunchOptions(
                    "--by needs --annotations".to_owned(),
                ));
            }
            return Ok(None);
        };
        let (origin, text) = if file.as_os_str() == "-" {
            let mut text = String::new();
            stdin.read_to_string(&mut text).map_err(|e| {
                AppError::LaunchOptions(format!("cannot read the standard input: {e}"))
            })?;
            ("stdin".to_owned(), text)
        } else {
            let text = std::fs::read_to_string(file).map_err(|e| {
                AppError::LaunchOptions(format!("cannot read {}: {e}", file.display()))
            })?;
            (file.display().to_string(), text)
        };
        LaunchBrief::parse(&text, self.by.as_deref(), &origin, received_at).map(Some)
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
