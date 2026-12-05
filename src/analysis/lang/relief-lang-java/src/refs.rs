//! Syntactic references of a file: type uses and calls, from the enclosing symbol.

use std::collections::HashMap;

use relief_model::EdgeKind;
use serde::Serialize;

use crate::{JNode, text};

/// A reference from a symbol of the file to a name, duplicates merged.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Ref {
    /// Enclosing symbol (`Type.method` for a method).
    pub from: String,
    /// Target as written: a type, or `Type.method` for a call.
    pub name: String,
    pub kind: EdgeKind,
    /// Number of occurrences.
    pub weight: u32,
}

/// Types that never resolve to a file of the project.
const BUILTIN_TYPES: &[&str] = &[
    "String",
    "Object",
    "var",
    "Integer",
    "Long",
    "Short",
    "Byte",
    "Double",
    "Float",
    "Boolean",
    "Character",
    "Number",
    "Void",
    "Math",
    "System",
];

/// Variables of a scope with their declared type name.
pub(crate) type Vars = HashMap<String, String>;

#[derive(Default)]
pub(crate) struct Refs {
    pub out: Vec<Ref>,
    /// Fields of the enclosing types, innermost last.
    pub fields: Vec<Vars>,
    /// Type variables in scope.
    pub tvars: Vec<String>,
}

impl Refs {
    pub fn push(&mut self, from: &str, name: String, kind: EdgeKind) {
        match self
            .out
            .iter_mut()
            .find(|r| r.from == from && r.name == name && r.kind == kind)
        {
            Some(r) => r.weight += 1,
            None => self.out.push(Ref {
                from: from.to_owned(),
                name,
                kind,
                weight: 1,
            }),
        }
    }

    /// References of `node` (types and calls), attributed to `from`; `owner` is the
    /// enclosing type and `params` the typed parameters of the enclosing method.
    pub fn walk(&mut self, node: JNode<'_>, bytes: &[u8], from: &str, owner: &str, params: &Vars) {
        match node.kind() {
            "line_comment" | "block_comment" | "modifiers" => return,
            "type_identifier" => {
                let name = text(node, bytes);
                if !BUILTIN_TYPES.contains(&name) && !self.tvars.iter().any(|t| t == name) {
                    self.push(from, name.to_owned(), EdgeKind::References);
                }
                return;
            }
            "scoped_type_identifier" => {
                let name: String = text(node, bytes).split_whitespace().collect();
                self.push(from, name, EdgeKind::References);
                return;
            }
            "method_invocation" => {
                if let Some(name) = self.call_name(node, bytes, owner, params) {
                    self.push(from, name, EdgeKind::Calls);
                }
            }
            _ => {}
        }
        let mut cursor = node.walk();
        for child in node.children(&mut cursor) {
            self.walk(child, bytes, from, owner, params);
        }
    }

    fn call_name(
        &self,
        call: JNode<'_>,
        bytes: &[u8],
        owner: &str,
        params: &Vars,
    ) -> Option<String> {
        let method = text(call.child_by_field_name("name")?, bytes);
        let Some(object) = call.child_by_field_name("object") else {
            return Some(format!("{owner}.{method}"));
        };
        match object.kind() {
            "this" => Some(format!("{owner}.{method}")),
            "identifier" => {
                let recv = text(object, bytes);
                self.type_of(recv, params, true)
                    .or_else(|| {
                        let upper = recv.chars().next().is_some_and(char::is_uppercase);
                        (upper && !BUILTIN_TYPES.contains(&recv)).then(|| recv.to_owned())
                    })
                    .map(|ty| format!("{ty}.{method}"))
            }
            "field_access" => {
                let on_this = object.child_by_field_name("object")?.kind() == "this";
                let field = text(object.child_by_field_name("field")?, bytes);
                let ty = on_this.then(|| self.type_of(field, params, false))??;
                Some(format!("{ty}.{method}"))
            }
            _ => None,
        }
    }

    fn type_of(&self, name: &str, params: &Vars, with_params: bool) -> Option<String> {
        let param = with_params.then(|| params.get(name)).flatten();
        param
            .or_else(|| self.fields.iter().rev().find_map(|f| f.get(name)))
            .filter(|t| !BUILTIN_TYPES.contains(&t.as_str()))
            .cloned()
    }
}

/// The type name a declaration names: `Repo` for `Repo`, `List<Item>` and `a.Repo`.
pub(crate) fn simple_type(node: JNode<'_>, bytes: &[u8]) -> Option<String> {
    match node.kind() {
        "type_identifier" => Some(text(node, bytes).to_owned()),
        "scoped_type_identifier" => Some(text(node, bytes).split_whitespace().collect()),
        "generic_type" => simple_type(node.named_child(0)?, bytes),
        _ => None,
    }
}

/// `name -> type` of the declarators of a field, or of the parameters of a method.
pub(crate) fn typed_names(node: JNode<'_>, bytes: &[u8], out: &mut Vars) {
    match node.kind() {
        "field_declaration" | "local_variable_declaration" => {
            let Some(ty) = node
                .child_by_field_name("type")
                .and_then(|t| simple_type(t, bytes))
            else {
                return;
            };
            let mut cursor = node.walk();
            for decl in node.children_by_field_name("declarator", &mut cursor) {
                if let Some(name) = decl.child_by_field_name("name") {
                    out.insert(text(name, bytes).to_owned(), ty.clone());
                }
            }
        }
        "formal_parameter" => {
            let ty = node
                .child_by_field_name("type")
                .and_then(|t| simple_type(t, bytes));
            if let (Some(ty), Some(name)) = (ty, node.child_by_field_name("name")) {
                out.insert(text(name, bytes).to_owned(), ty);
            }
        }
        _ => {
            let mut cursor = node.walk();
            for child in node.children(&mut cursor) {
                if matches!(child.kind(), "formal_parameter" | "formal_parameters") {
                    typed_names(child, bytes, out);
                }
            }
        }
    }
}
