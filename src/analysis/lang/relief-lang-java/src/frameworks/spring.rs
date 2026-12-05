//! Spring MVC: `@RestController`/`@Controller` classes, `@RequestMapping` prefixes and
//! `@GetMapping`-style or `@RequestMapping(method = …)` handlers.

use std::collections::HashMap;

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

    fn http_calls(
        &self,
        imports: &[Import],
        class: JNode<'_>,
        method: JNode<'_>,
        bytes: &[u8],
        types: &HashMap<String, String>,
    ) -> Vec<(Option<String>, String)> {
        if !imports.iter().any(|i| {
            CLIENT_PACKAGES
                .iter()
                .any(|p| i.specifier == *p || i.specifier.starts_with(&format!("{p}.")))
        }) {
            return Vec::new();
        }
        let mut out = Vec::new();
        if let Some(feign) = annotations(class, bytes)
            .iter()
            .find(|a| a.name == "FeignClient")
        {
            let prefix = feign
                .arg("path", bytes)
                .and_then(|v| first_string(v, bytes))
                .unwrap_or_default();
            let call = annotations(method, bytes)
                .iter()
                .find_map(|a| Some((verb_of(a, bytes)?, path_of(a, bytes).unwrap_or_default())));
            if let Some((verb, path)) = call {
                out.push((Some(verb), template(&join(&prefix, &path))));
            }
        }
        let mut types = types.clone();
        let mut stack = vec![method];
        while let Some(node) = stack.pop() {
            let mut cursor = node.walk();
            let mut children: Vec<JNode<'_>> = node.children(&mut cursor).collect();
            if node.kind() == "local_variable_declaration"
                && let Some(ty) = node.child_by_field_name("type")
            {
                {
                    let ty = text(ty, bytes);
                    let mut c = node.walk();
                    for d in node.children_by_field_name("declarator", &mut c) {
                        if let Some(n) = d.child_by_field_name("name") {
                            types.insert(text(n, bytes).to_owned(), ty.to_owned());
                        }
                    }
                }
            }
            if node.kind() == "method_invocation" {
                out.extend(client_call(node, bytes, &types));
            }
            children.reverse();
            stack.extend(children);
        }
        out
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

/// Packages whose import marks a file as making Spring HTTP calls.
const CLIENT_PACKAGES: [&str; 3] = [
    "org.springframework.web.client",
    "org.springframework.web.reactive.function.client",
    "org.springframework.cloud.openfeign",
];

/// Verb of a `RestTemplate` method, from its name.
fn template_verb(name: &str) -> Option<&'static str> {
    Some(match name {
        "getForObject" | "getForEntity" => "GET",
        "postForObject" | "postForEntity" | "postForLocation" => "POST",
        "put" => "PUT",
        "delete" => "DELETE",
        _ if name.starts_with("patch") => "PATCH",
        _ => return None,
    })
}

/// A `RestTemplate` call or the `.uri(...)` of a `RestClient`/`WebClient` chain.
fn client_call(
    call: JNode<'_>,
    bytes: &[u8],
    types: &HashMap<String, String>,
) -> Option<(Option<String>, String)> {
    let name = text(call.child_by_field_name("name")?, bytes);
    let object = call.child_by_field_name("object")?;
    let args = call.child_by_field_name("arguments")?;
    let mut cursor = args.walk();
    let args: Vec<JNode<'_>> = args.named_children(&mut cursor).collect();
    let url = args
        .first()
        .filter(|a| a.kind() == "string_literal")
        .map(|a| text(*a, bytes).trim_matches('"'))?;
    let verb = if name == "uri" {
        if object.kind() != "method_invocation" {
            return None;
        }
        let verb = text(object.child_by_field_name("name")?, bytes);
        if !matches!(verb, "get" | "post" | "put" | "patch" | "delete") {
            return None;
        }
        verb.to_ascii_uppercase()
    } else {
        let strict = name == "exchange" || !name.contains("For");
        if strict
            && receiver(object, bytes)
                .and_then(|r| types.get(r))
                .map(String::as_str)
                != Some("RestTemplate")
        {
            return None;
        }
        if name == "exchange" {
            let method = args.get(1)?;
            text(*method, bytes)
                .rsplit('.')
                .next()?
                .to_ascii_uppercase()
        } else {
            template_verb(name)?.to_owned()
        }
    };
    Some((Some(verb), template(&absolute_path(url))))
}

/// The path of an absolute URL; anything else unchanged. Query string removed.
fn absolute_path(url: &str) -> String {
    let rest = match url.split_once("://") {
        Some((_, rest)) => rest.find('/').map_or("", |i| &rest[i..]),
        None => url,
    };
    rest.split('?').next().unwrap_or("").to_owned()
}

/// `{id}` variables replaced by the path wildcard.
fn template(path: &str) -> String {
    let mut out = String::new();
    let mut depth = 0;
    for c in path.chars() {
        match c {
            '{' => {
                if depth == 0 {
                    out.push(relief_adapter_api::PATH_WILDCARD);
                }
                depth += 1;
            }
            '}' if depth > 0 => depth -= 1,
            _ if depth == 0 => out.push(c),
            _ => {}
        }
    }
    out
}

/// The variable a call is made on: `name` or `this.name`.
fn receiver<'a>(object: JNode<'_>, bytes: &'a [u8]) -> Option<&'a str> {
    match object.kind() {
        "identifier" => Some(text(object, bytes)),
        "field_access" if text(object.child_by_field_name("object")?, bytes) == "this" => {
            Some(text(object.child_by_field_name("field")?, bytes))
        }
        _ => None,
    }
}
