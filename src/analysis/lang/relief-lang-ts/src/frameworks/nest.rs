//! NestJS: `@Controller('prefix')` on a class, `@Get|Post|Put|Patch|Delete('path')` on a method.

use super::{TsFramework, TsNode, text};
use crate::Import;
use crate::http::Route;

pub(super) struct Nest;

const VERBS: [&str; 5] = ["Get", "Post", "Put", "Patch", "Delete"];

impl TsFramework for Nest {
    fn applies(&self, imports: &[Import]) -> bool {
        imports.iter().any(|i| i.specifier == "@nestjs/common")
    }

    fn routes(&self, root: TsNode<'_>, bytes: &[u8]) -> Vec<Route> {
        let mut out = Vec::new();
        walk(root, bytes, &mut out);
        out
    }
}

fn walk(node: TsNode<'_>, bytes: &[u8], out: &mut Vec<Route>) {
    if matches!(
        node.kind(),
        "class_declaration" | "class" | "abstract_class_declaration"
    ) {
        class(node, bytes, out);
    }
    let mut cursor = node.walk();
    for child in node.children(&mut cursor) {
        walk(child, bytes, out);
    }
}

fn decorators<'a>(node: TsNode<'a>) -> Vec<TsNode<'a>> {
    let mut cursor = node.walk();
    node.children(&mut cursor)
        .filter(|c| c.kind() == "decorator")
        .collect()
}

/// `(name, first argument)` of a decorator call such as `@Get(':id')`.
fn call<'a>(decorator: TsNode<'a>, bytes: &[u8]) -> Option<(String, Option<TsNode<'a>>)> {
    let expr = decorator.named_child(0)?;
    if expr.kind() != "call_expression" {
        return None;
    }
    let name = text(expr.child_by_field_name("function")?, bytes).to_owned();
    let args = expr.child_by_field_name("arguments")?;
    Some((name, args.named_child(0)))
}

fn string(node: TsNode<'_>, bytes: &[u8]) -> Option<String> {
    if !matches!(node.kind(), "string" | "template_string") {
        return None;
    }
    let raw = text(node, bytes);
    raw.get(1..raw.len().checked_sub(1)?).map(str::to_owned)
}

fn class_name(node: TsNode<'_>, bytes: &[u8]) -> Option<String> {
    Some(text(node.child_by_field_name("name")?, bytes).to_owned())
}

fn prefix(arg: Option<TsNode<'_>>, bytes: &[u8]) -> Option<String> {
    let Some(arg) = arg else {
        return Some(String::new());
    };
    if arg.kind() == "object" {
        let mut cursor = arg.walk();
        for pair in arg.named_children(&mut cursor) {
            if pair.kind() == "pair"
                && let Some(key) = pair.child_by_field_name("key")
                && text(key, bytes).trim_matches(['"', '\'']) == "path"
            {
                return string(pair.child_by_field_name("value")?, bytes);
            }
        }
        return Some(String::new());
    }
    string(arg, bytes)
}

fn class(node: TsNode<'_>, bytes: &[u8], out: &mut Vec<Route>) {
    let mut decos = decorators(node);
    if let Some(parent) = node.parent().filter(|p| p.kind() == "export_statement") {
        decos.extend(decorators(parent));
    }
    let Some(controller) = decos.into_iter().find_map(|d| match call(d, bytes) {
        Some((name, arg)) if name == "Controller" => Some(prefix(arg, bytes)),
        _ => None,
    }) else {
        return;
    };
    let (Some(controller), Some(class_name), Some(body)) = (
        controller,
        class_name(node, bytes),
        node.child_by_field_name("body"),
    ) else {
        return;
    };
    let mut pending: Vec<TsNode<'_>> = Vec::new();
    let mut cursor = body.walk();
    for member in body.children(&mut cursor) {
        match member.kind() {
            "decorator" => pending.push(member),
            "method_definition" => {
                pending.extend(decorators(member));
                let name = member
                    .child_by_field_name("name")
                    .map(|n| text(n, bytes).trim_start_matches('#').to_owned());
                let verb = pending.iter().find_map(|d| match call(*d, bytes) {
                    Some((n, arg)) if VERBS.contains(&n.as_str()) => Some((n, arg)),
                    _ => None,
                });
                if let (Some(name), Some((verb, arg))) = (name, verb) {
                    let tail = arg.and_then(|a| string(a, bytes)).unwrap_or_default();
                    out.push(Route {
                        handler: format!("{class_name}.{name}"),
                        route: format!(
                            "{} {}",
                            verb.to_ascii_uppercase(),
                            join(&controller, &tail)
                        ),
                    });
                }
                pending.clear();
            }
            "comment" => {}
            _ => pending.clear(),
        }
    }
}

fn join(prefix: &str, tail: &str) -> String {
    let parts: Vec<&str> = [prefix, tail]
        .iter()
        .flat_map(|p| p.split('/'))
        .filter(|p| !p.is_empty())
        .collect();
    format!("/{}", parts.join("/"))
}
