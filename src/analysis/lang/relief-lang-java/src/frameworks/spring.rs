//! Spring MVC: `@RestController`/`@Controller` classes, `@RequestMapping` prefixes and
//! `@GetMapping`-style or `@RequestMapping(method = …)` handlers.

use super::{Annotation, JavaFramework, annotations, first_string};
use crate::{Import, JNode, text};

/// Web annotations (routes) and Boot ones (`@SpringBootApplication`) both live under it.
const PACKAGE: &str = "org.springframework";

pub(super) struct Spring;

impl JavaFramework for Spring {
    fn applies(&self, imports: &[Import]) -> bool {
        imports
            .iter()
            .any(|i| i.specifier == PACKAGE || i.specifier.starts_with(&format!("{PACKAGE}.")))
    }

    fn route(&self, class: JNode<'_>, method: JNode<'_>, bytes: &[u8]) -> Option<String> {
        let class_annotations = annotations(class, bytes);
        if !class_annotations
            .iter()
            .any(|a| matches!(a.name, "RestController" | "Controller"))
        {
            return None;
        }
        let prefix = class_annotations
            .iter()
            .find(|a| a.name == "RequestMapping")
            .and_then(|a| path_of(a, bytes))
            .unwrap_or_default();
        let (verb, path) = annotations(method, bytes)
            .iter()
            .find_map(|a| Some((verb_of(a, bytes)?, path_of(a, bytes).unwrap_or_default())))?;
        Some(format!("{verb} {}", join(&prefix, &path)))
    }

    fn is_main(&self, class: JNode<'_>, method: JNode<'_>, bytes: &[u8]) -> bool {
        method
            .child_by_field_name("name")
            .is_some_and(|n| text(n, bytes) == "main")
            && annotations(class, bytes)
                .iter()
                .any(|a| a.name == "SpringBootApplication")
    }
}

/// The verb of a mapping annotation; `None` for anything else or a `@RequestMapping`
/// without `method`.
fn verb_of(a: &Annotation<'_>, bytes: &[u8]) -> Option<String> {
    let fixed = match a.name {
        "GetMapping" => "GET",
        "PostMapping" => "POST",
        "PutMapping" => "PUT",
        "DeleteMapping" => "DELETE",
        "PatchMapping" => "PATCH",
        "RequestMapping" => {
            let value = a.arg("method", bytes)?;
            let raw = text(value, bytes);
            let name = raw
                .trim_matches(|c: char| !c.is_alphanumeric() && c != '.')
                .split(|c: char| !c.is_alphanumeric() && c != '.')
                .next()?;
            return Some(name.rsplit('.').next()?.to_ascii_uppercase());
        }
        _ => return None,
    };
    Some(fixed.to_owned())
}

fn path_of(a: &Annotation<'_>, bytes: &[u8]) -> Option<String> {
    let value = a.arg("value", bytes).or_else(|| a.arg("path", bytes))?;
    first_string(value, bytes)
}

/// `/a/b` from two path fragments, empty segments dropped.
fn join(prefix: &str, path: &str) -> String {
    let segments: Vec<&str> = prefix
        .split('/')
        .chain(path.split('/'))
        .filter(|s| !s.is_empty())
        .collect();
    format!("/{}", segments.join("/"))
}
