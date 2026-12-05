//! The launch request of `relief` (`-s`, `-i`, `--direct`, `--repo`, positional range): validated
//! once, then resolved into the comparison of each repository from the names that exist in it.

use crate::AppError;

/// Comparison asked for one side of one repository: the names to try, in order.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
struct Names {
    source: Option<Vec<String>>,
    destination: Option<Vec<String>>,
}

/// What a launch request asks of one repository.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RepoLaunch {
    /// Nothing asked for this repository.
    Default,
    /// Compare `source` (`None` = the working tree) with `destination` (`None` = the default
    /// destination of the repository).
    Compare {
        source: Option<String>,
        destination: Option<String>,
        direct: bool,
    },
    /// A side was given and none of its names exists: the names tried.
    Missing(Vec<String>),
}

/// The options of the command line that choose what to compare.
#[derive(Debug, Clone, Default)]
pub struct LaunchRequest {
    range: Option<String>,
    common: Names,
    direct: bool,
    repos: Vec<(String, Names)>,
}

fn names(list: &str) -> Vec<String> {
    list.split(',')
        .map(str::trim)
        .filter(|n| !n.is_empty())
        .map(str::to_owned)
        .collect()
}

fn side(value: Option<&str>) -> Option<Vec<String>> {
    value.map(names).filter(|n| !n.is_empty())
}

fn bad(message: String) -> AppError {
    AppError::LaunchOptions(message)
}

fn parse_repo(raw: &str) -> Result<(String, Names), AppError> {
    let invalid = |why: &str| bad(format!("--repo '{raw}': {why} (NAME=SOURCE[:DESTINATION])"));
    let (name, rest) = raw.split_once('=').ok_or_else(|| invalid("missing '='"))?;
    if name.is_empty() {
        return Err(invalid("missing repository name"));
    }
    let (source, destination) = match rest.split_once(':') {
        Some((s, d)) => (side(Some(s)), side(Some(d))),
        None => (side(Some(rest)), None),
    };
    if source.is_none() && destination.is_none() {
        return Err(invalid("neither source nor destination"));
    }
    Ok((
        name.to_owned(),
        Names {
            source,
            destination,
        },
    ))
}

impl LaunchRequest {
    /// Validates the raw options; `repos` are the `--repo NAME=SOURCE[:DESTINATION]` values.
    pub fn new(
        range: Option<&str>,
        source: Option<&str>,
        into: Option<&str>,
        direct: bool,
        repos: &[&str],
    ) -> Result<Self, AppError> {
        if range.is_some() {
            for (given, option) in [
                (source.is_some(), "--source"),
                (into.is_some(), "--into"),
                (direct, "--direct"),
                (!repos.is_empty(), "--repo"),
            ] {
                if given {
                    return Err(bad(format!(
                        "a positional range cannot be combined with {option}"
                    )));
                }
            }
        }
        let mut parsed: Vec<(String, Names)> = Vec::new();
        for raw in repos {
            let (name, names) = parse_repo(raw)?;
            if parsed.iter().any(|(n, _)| *n == name) {
                return Err(bad(format!("--repo: '{name}' is given twice")));
            }
            parsed.push((name, names));
        }
        Ok(Self {
            range: range.map(str::to_owned),
            common: Names {
                source: side(source),
                destination: side(into),
            },
            direct,
            repos: parsed,
        })
    }

    /// The positional range as given.
    pub fn range(&self) -> Option<&str> {
        self.range.as_deref()
    }

    /// Nothing asked: no range, no option.
    pub fn is_empty(&self) -> bool {
        self.range.is_none()
            && self.common == Names::default()
            && !self.direct
            && self.repos.is_empty()
    }

    /// The repositories cited by `--repo`, in order.
    pub fn repo_names(&self) -> Vec<&str> {
        self.repos.iter().map(|(n, _)| n.as_str()).collect()
    }

    /// The comparison of `repo`, given which names `exists` in it.
    pub fn resolve(&self, repo: &str, exists: &dyn Fn(&str) -> bool) -> RepoLaunch {
        let cited = self.repos.iter().find(|(n, _)| n == repo).map(|(_, n)| n);
        let source = cited
            .and_then(|n| n.source.clone())
            .or_else(|| self.common.source.clone());
        let destination = cited
            .and_then(|n| n.destination.clone())
            .or_else(|| self.common.destination.clone());
        if source.is_none() && destination.is_none() {
            return RepoLaunch::Default;
        }
        let pick = |list: Option<Vec<String>>| -> Result<Option<String>, Vec<String>> {
            match list {
                None => Ok(None),
                Some(list) => match list.iter().find(|n| exists(n)) {
                    Some(found) => Ok(Some(found.clone())),
                    None => Err(list),
                },
            }
        };
        match (pick(source), pick(destination)) {
            (Ok(source), Ok(destination)) => RepoLaunch::Compare {
                source,
                destination,
                direct: self.direct,
            },
            (Err(missing), _) | (_, Err(missing)) => RepoLaunch::Missing(missing),
        }
    }
}
