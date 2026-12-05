//! Gradle detector: one system per project included by `settings.gradle[.kts]`, with its
//! dependencies. Textual reading of the build scripts, no evaluation.

use std::collections::{BTreeMap, BTreeSet};

use relief_adapter_api::{Detection, Detector};

use crate::pyproject::{Project, build};

/// Detector for Gradle builds; declines without a root `settings.gradle[.kts]`.
#[derive(Debug, Default, Clone, Copy)]
pub struct GradleDetector;

impl GradleDetector {
    pub fn new() -> Self {
        Self
    }
}

/// Contents of the quoted strings of `text`, each with the text just before its opening quote.
fn quoted(text: &str) -> Vec<(&str, &str)> {
    let mut found = Vec::new();
    let mut from = 0;
    let mut i = 0;
    while i < text.len() {
        let c = text.as_bytes()[i];
        if c != b'"' && c != b'\'' {
            i += 1;
            continue;
        }
        let Some(len) = text[i + 1..].find(c as char) else {
            break;
        };
        found.push((&text[from..i], &text[i + 1..i + 1 + len]));
        i += len + 2;
        from = i;
    }
    found
}

fn project_dir(path: &str) -> String {
    path.trim_start_matches(':').replace(':', "/")
}

fn included(settings: &str) -> Vec<String> {
    let mut out = Vec::new();
    for line in settings.lines() {
        let line = line.trim();
        let Some(rest) = line.strip_prefix("include") else {
            continue;
        };
        if !rest.starts_with(['(', ' ', '\t', '"', '\'']) {
            continue;
        }
        out.extend(quoted(rest).into_iter().map(|(_, q)| q.to_owned()));
    }
    out
}

/// `g` of a `"g:a:v"` coordinate.
fn group_of(coordinate: &str) -> Option<&str> {
    let mut parts = coordinate.split(':');
    let group = parts.next()?;
    let ok = |s: &str| !s.is_empty() && !s.contains(char::is_whitespace);
    (ok(group) && parts.next().is_some_and(ok) && parts.next().is_some()).then_some(group)
}

impl Detector for GradleDetector {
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
        let settings = ["settings.gradle.kts", "settings.gradle"]
            .into_iter()
            .find(|s| paths.contains(s))?;
        let text = String::from_utf8_lossy(&read_blob(settings).unwrap_or_default()).into_owned();
        // Project path (`:b:c`) -> (name, dir).
        let mut found: BTreeMap<String, (String, String)> = BTreeMap::new();
        for path in included(&text) {
            let dir = project_dir(&path);
            if dir.is_empty() {
                continue;
            }
            let name = dir.rsplit('/').next().unwrap_or(&dir).to_owned();
            found.insert(format!(":{dir}").replace('/', ":"), (name, dir));
        }
        let mut projects: BTreeMap<String, Project> = BTreeMap::new();
        for (name, dir) in found.values() {
            let mut dependencies = BTreeSet::new();
            for script in ["build.gradle.kts", "build.gradle"] {
                let manifest = format!("{dir}/{script}");
                if !paths.contains(&manifest.as_str()) {
                    continue;
                }
                let build_text =
                    String::from_utf8_lossy(&read_blob(&manifest).unwrap_or_default()).into_owned();
                for (before, content) in quoted(&build_text) {
                    if names_a_project(before) {
                        let key = format!(":{}", project_dir(content)).replace('/', ":");
                        if let Some((other, _)) = found.get(&key)
                            && other != name
                        {
                            dependencies.insert(other.clone());
                        }
                    } else if let Some(group) = group_of(content) {
                        dependencies.insert(group.to_owned());
                    }
                }
            }
            projects.insert(
                name.clone(),
                Project {
                    name: name.clone(),
                    dir: dir.clone(),
                    dependencies,
                },
            );
        }
        Some(build(
            "gradle",
            repo_name,
            paths,
            read_blob,
            known,
            &projects,
            Vec::new(),
        ))
    }
}

/// Whether the text before a quoted string ends with a `project(` or `project ` call, and not
/// with a longer name such as `subproject(`.
fn names_a_project(before: &str) -> bool {
    let head = before.trim_end();
    let head = head.strip_suffix('(').unwrap_or(head).trim_end();
    head.strip_suffix("project")
        .is_some_and(|rest| !rest.ends_with(|c: char| c.is_alphanumeric() || c == '_'))
}

#[cfg(test)]
mod tests {
    use super::names_a_project;

    #[test]
    fn only_a_project_call_names_a_project() {
        assert!(names_a_project("implementation(project("));
        assert!(names_a_project("implementation project "));
        assert!(!names_a_project("implementation(subproject("));
        assert!(!names_a_project("myproject("));
    }
}
