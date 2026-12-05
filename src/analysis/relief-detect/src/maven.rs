//! Maven detector: one system per leaf `<module>` of the root `pom.xml` (a single system
//! for a pom without modules), with its dependencies. Textual reading, no evaluation.

use std::collections::{BTreeMap, BTreeSet};

use relief_adapter_api::{Detection, Detector};

use crate::pyproject::{Project, build};

/// Detector for Maven projects; declines without a root `pom.xml`.
#[derive(Debug, Default, Clone, Copy)]
pub struct MavenDetector;

impl MavenDetector {
    pub fn new() -> Self {
        Self
    }
}

/// Text of every `<tag>...</tag>` element of `text`.
fn elements<'a>(text: &'a str, tag: &str) -> Vec<&'a str> {
    let (open, close) = (format!("<{tag}>"), format!("</{tag}>"));
    let mut found = Vec::new();
    let mut rest = text;
    while let Some(start) = rest.find(&open) {
        let after = &rest[start + open.len()..];
        let Some(end) = after.find(&close) else { break };
        found.push(&after[..end]);
        rest = &after[end + close.len()..];
    }
    found
}

/// `text` without its `<tag>...</tag>` elements.
fn without(text: &str, tag: &str) -> String {
    let (open, close) = (format!("<{tag}>"), format!("</{tag}>"));
    let mut out = String::new();
    let mut rest = text;
    while let Some(start) = rest.find(&open) {
        out.push_str(&rest[..start]);
        let after = &rest[start..];
        match after.find(&close) {
            Some(end) => rest = &after[end + close.len()..],
            None => return out,
        }
    }
    out.push_str(rest);
    out
}

fn first(text: &str, tag: &str) -> Option<String> {
    elements(text, tag)
        .first()
        .map(|t| t.trim().to_owned())
        .filter(|t| !t.is_empty())
}

struct Pom {
    artifact: Option<String>,
    modules: Vec<String>,
    /// `(groupId, artifactId)` of the declared dependencies.
    dependencies: Vec<(String, String)>,
}

fn parse(text: &str) -> Pom {
    let own = without(&without(text, "parent"), "dependencyManagement");
    let own = without(&without(&own, "build"), "profiles");
    let head = without(&own, "dependencies");
    let dependencies = elements(&own, "dependencies")
        .into_iter()
        .flat_map(|block| elements(block, "dependency"))
        .filter_map(|d| Some((first(d, "groupId")?, first(d, "artifactId")?)))
        .collect();
    Pom {
        artifact: first(&head, "artifactId"),
        modules: elements(&own, "modules")
            .into_iter()
            .flat_map(|block| elements(block, "module"))
            .map(|m| m.trim().trim_end_matches("/pom.xml").to_owned())
            .collect(),
        dependencies,
    }
}

fn join(dir: &str, sub: &str) -> String {
    let sub = sub.trim_start_matches("./").trim_end_matches('/');
    match (dir.is_empty(), sub) {
        (true, _) => sub.to_owned(),
        (_, "") => dir.to_owned(),
        _ => format!("{dir}/{sub}"),
    }
}

impl Detector for MavenDetector {
    fn detect(
        &self,
        repo_name: &str,
        paths: &[&str],
        read_blob: &dyn Fn(&str) -> Option<Vec<u8>>,
    ) -> Option<Detection> {
        self.detect_with(repo_name, paths, read_blob, &|_| None)
    }

    fn detect_with(
        &self,
        repo_name: &str,
        paths: &[&str],
        read_blob: &dyn Fn(&str) -> Option<Vec<u8>>,
        known: &dyn Fn(&str) -> Option<String>,
    ) -> Option<Detection> {
        if !paths.contains(&"pom.xml") {
            return None;
        }
        let mut leaves: Vec<(String, String, Pom)> = Vec::new();
        let mut warnings = Vec::new();
        let mut pending = vec![String::new()];
        let mut seen = BTreeSet::new();
        while let Some(dir) = pending.pop() {
            let manifest = join(&dir, "pom.xml");
            if !seen.insert(manifest.clone()) {
                continue;
            }
            if !paths.contains(&manifest.as_str()) {
                warnings.push(format!("missing {manifest}"));
                continue;
            }
            let text =
                String::from_utf8_lossy(&read_blob(&manifest).unwrap_or_default()).into_owned();
            let pom = parse(&text);
            if pom.modules.is_empty() {
                let name = pom
                    .artifact
                    .clone()
                    .unwrap_or_else(|| if dir.is_empty() { repo_name } else { &dir }.to_owned());
                leaves.push((name, dir, pom));
            } else {
                pending.extend(pom.modules.iter().map(|m| join(&dir, m)));
            }
        }
        let names: BTreeSet<&str> = leaves.iter().map(|(n, _, _)| n.as_str()).collect();
        let projects: BTreeMap<String, Project> = leaves
            .iter()
            .map(|(name, dir, pom)| {
                let dependencies = pom
                    .dependencies
                    .iter()
                    .filter_map(|(group, artifact)| {
                        if names.contains(artifact.as_str()) {
                            (artifact != name).then(|| artifact.clone())
                        } else {
                            Some(group.clone())
                        }
                    })
                    .collect();
                (
                    name.clone(),
                    Project {
                        name: name.clone(),
                        dir: dir.clone(),
                        dependencies,
                    },
                )
            })
            .collect();
        Some(build(
            "maven", repo_name, paths, read_blob, known, &projects, warnings,
        ))
    }
}
