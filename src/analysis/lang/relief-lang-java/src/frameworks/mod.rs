//! Framework modules of the Java adapter: each recognises the routes and entry points of one
//! framework, in the files that import its package.

use std::collections::HashMap;

use crate::{Import, JNode, text};

mod spring;

/// A framework the adapter knows how to read.
pub(crate) trait JavaFramework {
    /// Whether the framework applies to a file with these imports.
    fn applies(&self, imports: &[Import]) -> bool;
    /// `"VERB /path"` when `method` of `class` is a route handler.
    fn route(&self, class: JNode<'_>, method: JNode<'_>, bytes: &[u8]) -> Option<String>;
    /// Whether `method` of `class` is the `main` entry point of an application.
    fn is_main(&self, class: JNode<'_>, method: JNode<'_>, bytes: &[u8]) -> bool;
    /// `(verb, path)` of the HTTP calls made by `method` of `class`. `types` are the declared
    /// types of the fields and parameters in scope.
    fn http_calls(
        &self,
        _imports: &[Import],
        _class: JNode<'_>,
        _method: JNode<'_>,
        _bytes: &[u8],
        _types: &HashMap<String, String>,
    ) -> Vec<(Option<String>, String)> {
        Vec::new()
    }
}

/// The single list of frameworks.
const FRAMEWORKS: [&dyn JavaFramework; 1] = [&spring::Spring];

/// The frameworks that apply to a file with these imports.
pub(crate) fn active(imports: &[Import]) -> Vec<&'static dyn JavaFramework> {
    FRAMEWORKS
        .iter()
        .copied()
        .filter(|f| f.applies(imports))
        .collect()
}

/// An annotation of a declaration: its simple name and its argument list, if any.
pub(super) struct Annotation<'a> {
    pub name: &'a str,
    pub args: Option<JNode<'a>>,
}

/// The annotations of a class or method declaration.
pub(super) fn annotations<'a>(decl: JNode<'a>, bytes: &'a [u8]) -> Vec<Annotation<'a>> {
    let mut cursor = decl.walk();
    let Some(modifiers) = decl.children(&mut cursor).find(|c| c.kind() == "modifiers") else {
        return Vec::new();
    };
    let mut c = modifiers.walk();
    modifiers
        .children(&mut c)
        .filter(|m| matches!(m.kind(), "annotation" | "marker_annotation"))
        .filter_map(|m| {
            let name = text(m.child_by_field_name("name")?, bytes);
            Some(Annotation {
                name: name.rsplit('.').next().unwrap_or(name),
                args: m.child_by_field_name("arguments"),
            })
        })
        .collect()
}

impl<'a> Annotation<'a> {
    /// The value of the argument `key` (`value` also answers to an unnamed argument).
    pub fn arg(&self, key: &str, bytes: &[u8]) -> Option<JNode<'a>> {
        let args = self.args?;
        let mut cursor = args.walk();
        for child in args.named_children(&mut cursor) {
            if child.kind() == "element_value_pair" {
                let k = child.child_by_field_name("key")?;
                if text(k, bytes) == key {
                    return child.child_by_field_name("value");
                }
            } else if key == "value" && !matches!(child.kind(), "line_comment" | "block_comment") {
                return Some(child);
            }
        }
        None
    }
}

/// First string literal in `node` (a literal or an array of literals), unquoted.
pub(super) fn first_string(node: JNode<'_>, bytes: &[u8]) -> Option<String> {
    if node.kind() == "string_literal" {
        return Some(text(node, bytes).trim_matches('"').to_owned());
    }
    let mut cursor = node.walk();
    node.named_children(&mut cursor)
        .find_map(|c| first_string(c, bytes))
}
