//! Language adapter for Java (tree-sitter).

use std::collections::HashMap;

use relief_adapter_api::{Extraction, HttpCallSite, LanguageAdapter, LinkContext};
use relief_model::{Edge, Node, NodeKind, SignatureVerdict, Span, Visibility};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tree_sitter::{Language, Parser};

mod compare;
mod frameworks;
mod link;
mod refs;

pub use refs::Ref;

use refs::{Refs, Vars, typed_names};

type JNode<'a> = tree_sitter::Node<'a>;

/// A symbol declared in a file.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Symbol {
    /// `Type.method` for a member, `Outer.Inner` for a nested type; an overload after the
    /// first is suffixed `#<rank>`.
    pub name: String,
    pub subkind: String,
    pub visibility: Visibility,
    /// 1-based lines.
    pub span: Span,
    /// Hash of the tokens of the declaration (no whitespace, no comments).
    pub content_hash: String,
    pub signature_hash: Option<String>,
    /// Normalised signature text.
    pub signature: Option<String>,
    /// `"POST /orders"` for the handler of a route (subkind `route`).
    pub route: Option<String>,
    /// Entry point type (`route`, `main`) when the symbol is one.
    pub entry_type: Option<String>,
}

/// An import of a type, a package or a static member.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Import {
    /// The type (or package for a wildcard), without the static member.
    pub specifier: String,
    /// The imported type or static member; `"*"` for a wildcard.
    pub names: Vec<String>,
    /// `import static`.
    pub is_static: bool,
}

/// A client call with a literal path, from the enclosing symbol.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpCall {
    pub from: String,
    pub verb: Option<String>,
    /// Substitutions replaced by the path wildcard.
    pub path: String,
}

/// What the adapter keeps of a file for `http_calls`.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CallIndex {
    http_calls: Vec<HttpCall>,
}

/// Result of indexing one file.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileIndex {
    /// The `package` of the file.
    pub package: Option<String>,
    /// In source order, members right after their type.
    pub symbols: Vec<Symbol>,
    /// In source order.
    pub imports: Vec<Import>,
    /// Type uses and calls from the symbols, duplicates merged.
    pub refs: Vec<Ref>,
    /// Client calls with a literal path.
    pub http_calls: Vec<HttpCall>,
    pub warnings: Vec<String>,
}

/// Adapter for Java.
#[derive(Debug, Default, Clone, Copy)]
pub struct JavaAdapter;

impl JavaAdapter {
    pub fn new() -> Self {
        Self
    }

    /// Symbols and warnings of one file. Never fails: a file that does not
    /// parse yields its valid symbols and a warning naming the path.
    pub fn index_file(&self, path: &str, bytes: &[u8]) -> FileIndex {
        let language: Language = tree_sitter_java::LANGUAGE.into();
        let mut parser = Parser::new();
        if parser.set_language(&language).is_err() {
            return warn_only(path, "grammar unavailable");
        }
        let Some(tree) = parser.parse(bytes, None) else {
            return warn_only(path, "could not be parsed");
        };
        let root = tree.root_node();
        let mut warnings = Vec::new();
        if root.has_error() {
            let line = first_error(root).map_or(1, |n| n.start_position().row + 1);
            warnings.push(format!("{path}: syntax error at line {line}"));
        }
        let mut walker = Walker {
            bytes,
            symbols: Vec::new(),
            counts: HashMap::new(),
            refs: Refs::default(),
            frameworks: Vec::new(),
            imports: Vec::new(),
            http_calls: Vec::new(),
        };
        let mut package = None;
        let mut cursor = root.walk();
        for child in root.children(&mut cursor) {
            match child.kind() {
                "package_declaration" => package = package_name(child, bytes),
                "import_declaration" => {
                    walker.imports.extend(import_of(child, bytes));
                    walker.frameworks = frameworks::active(&walker.imports);
                }
                kind if is_type(kind) => walker.visit_type(child, None),
                _ => {}
            }
        }
        let Walker {
            symbols,
            refs,
            imports,
            http_calls,
            ..
        } = walker;
        let mut found = refs.out;
        found.retain(|r| symbols.iter().any(|s| s.name == r.from));
        FileIndex {
            package,
            symbols,
            imports,
            refs: found,
            http_calls,
            warnings,
        }
    }
}

impl LanguageAdapter for JavaAdapter {
    fn name(&self) -> &str {
        "java"
    }

    fn version(&self) -> u32 {
        3
    }

    fn handles(&self, lang: &str) -> bool {
        lang == "java"
    }

    /// Linking reads nothing but the paths of the tree.
    fn link_input(
        &self,
        _path: &str,
        _paths: &[&str],
        _read: &dyn Fn(&str) -> Option<Vec<u8>>,
    ) -> bool {
        false
    }

    /// A file that is gone is seen through the edges that point to it; a new one may be
    /// what an import or a same-package type now resolves to.
    fn link_affected(
        &self,
        _path: &str,
        index: Option<&str>,
        _ctx: &LinkContext<'_>,
        added: &std::collections::HashSet<String>,
        routes_changed: bool,
    ) -> bool {
        if !added.is_empty() {
            return true;
        }
        routes_changed
            && index
                .and_then(|j| serde_json::from_str::<CallIndex>(j).ok())
                .is_none_or(|i| !i.http_calls.is_empty())
    }

    fn symbol_signatures(&self, path: &str, bytes: &[u8]) -> Vec<(String, String)> {
        if !path.ends_with(".java") {
            return Vec::new();
        }
        self.index_file(path, bytes)
            .symbols
            .into_iter()
            .filter_map(|s| Some((s.name, s.signature?)))
            .collect()
    }

    fn compare_signatures(&self, before: &str, after: &str) -> SignatureVerdict {
        compare::compare(before, after)
    }

    fn extract(&self, file: &Node, bytes: &[u8]) -> Extraction {
        self.extract_indexed(file, bytes).0
    }

    fn extract_indexed(&self, file: &Node, bytes: &[u8]) -> (Extraction, Option<String>) {
        let id = file.id.to_string();
        let path = id.split_once("::file:").map_or(id.as_str(), |(_, p)| p);
        let index = self.index_file(path, bytes);
        let calls = CallIndex {
            http_calls: index.http_calls,
        };
        let nodes = index
            .symbols
            .into_iter()
            .map(|s| Node {
                id: file.id.clone().symbol(&s.name),
                kind: NodeKind::Symbol,
                subkind: s.subkind,
                parent: Some(file.id.clone()),
                lang: file.lang.clone(),
                span: Some(s.span),
                visibility: s.visibility,
                content_hash: s.content_hash,
                signature_hash: s.signature_hash,
                metrics: None,
                path: None,
                route: s.route,
                entry: false,
                entry_type: None,
                child_count: None,
                is_test: false,
                branch: None,
                labels: None,
            })
            .collect();
        let extraction = Extraction {
            nodes,
            edges: Vec::<Edge>::new(),
            warnings: index.warnings,
            entries: Vec::new(),
        };
        (extraction, serde_json::to_string(&calls).ok())
    }

    fn http_calls(&self, file: &Node, index: Option<&str>) -> Vec<HttpCallSite> {
        let Some(index) = index.and_then(|json| serde_json::from_str::<CallIndex>(json).ok())
        else {
            return Vec::new();
        };
        index
            .http_calls
            .into_iter()
            .map(|c| HttpCallSite {
                from: file.id.clone().symbol(&c.from),
                verb: c.verb,
                path: c.path,
            })
            .collect()
    }

    fn link(&self, file: &Node, bytes: &[u8], ctx: &LinkContext<'_>) -> Extraction {
        let index = self.index_file(ctx.path, bytes);
        link::link(file, &index, ctx)
    }
}

fn warn_only(path: &str, reason: &str) -> FileIndex {
    FileIndex {
        warnings: vec![format!("{path}: {reason}")],
        ..FileIndex::default()
    }
}

fn first_error(node: JNode<'_>) -> Option<JNode<'_>> {
    if node.is_error() || node.is_missing() {
        return Some(node);
    }
    let mut cursor = node.walk();
    node.children(&mut cursor)
        .filter(|c| c.has_error())
        .find_map(first_error)
}

pub(crate) fn text<'a>(node: JNode<'_>, bytes: &'a [u8]) -> &'a str {
    std::str::from_utf8(&bytes[node.byte_range()]).unwrap_or("")
}

fn compact(node: JNode<'_>, bytes: &[u8]) -> String {
    text(node, bytes).split_whitespace().collect()
}

fn is_type(kind: &str) -> bool {
    matches!(
        kind,
        "class_declaration"
            | "interface_declaration"
            | "enum_declaration"
            | "record_declaration"
            | "annotation_type_declaration"
    )
}

fn package_name(node: JNode<'_>, bytes: &[u8]) -> Option<String> {
    let mut cursor = node.walk();
    node.children(&mut cursor)
        .find(|c| matches!(c.kind(), "scoped_identifier" | "identifier"))
        .map(|n| compact(n, bytes))
}

fn import_of(node: JNode<'_>, bytes: &[u8]) -> Option<Import> {
    let mut cursor = node.walk();
    let children: Vec<JNode<'_>> = node.children(&mut cursor).collect();
    let is_static = children.iter().any(|c| c.kind() == "static");
    let wildcard = children.iter().any(|c| c.kind() == "asterisk");
    let name = compact(
        *children
            .iter()
            .find(|c| matches!(c.kind(), "scoped_identifier" | "identifier"))?,
        bytes,
    );
    if wildcard {
        return Some(Import {
            specifier: name,
            names: vec!["*".to_owned()],
            is_static,
        });
    }
    let (head, last) = name.rsplit_once('.').unwrap_or(("", name.as_str()));
    if is_static {
        Some(Import {
            specifier: head.to_owned(),
            names: vec![last.to_owned()],
            is_static,
        })
    } else {
        Some(Import {
            names: vec![last.to_owned()],
            specifier: name,
            is_static,
        })
    }
}

struct Walker<'a> {
    bytes: &'a [u8],
    symbols: Vec<Symbol>,
    /// Declarations met so far by base name, to rank overloads.
    counts: HashMap<String, usize>,
    refs: Refs,
    /// Frameworks active in the file.
    frameworks: Vec<&'static dyn frameworks::JavaFramework>,
    imports: Vec<Import>,
    http_calls: Vec<HttpCall>,
}

impl Walker<'_> {
    fn visit_type(&mut self, decl: JNode<'_>, outer: Option<(&str, bool)>) {
        let Some(name_node) = decl.child_by_field_name("name") else {
            return;
        };
        let simple = text(name_node, self.bytes);
        let full = match outer {
            Some((o, _)) => format!("{o}.{simple}"),
            None => simple.to_owned(),
        };
        let interface_like = matches!(
            decl.kind(),
            "interface_declaration" | "annotation_type_declaration"
        );
        let first = !self.counts.contains_key(&full);
        if first && !decl.has_error() {
            let subkind = match decl.kind() {
                "class_declaration" => "class",
                "enum_declaration" => "enum",
                "record_declaration" => "record",
                _ => "interface",
            };
            let default = if outer.is_some_and(|(_, public)| public) {
                Visibility::Public
            } else {
                Visibility::Internal
            };
            self.counts.insert(full.clone(), 1);
            self.push_symbol(&full, subkind, decl, default);
        }

        let tvars = type_var_names(decl, self.bytes);
        let tvars_len = self.refs.tvars.len();
        self.refs.tvars.extend(tvars);
        let body = decl.child_by_field_name("body");
        let mut fields = Vars::new();
        if let Some(body) = body {
            for member in members(body) {
                typed_names(member, self.bytes, &mut fields);
            }
        }
        self.refs.fields.push(fields);

        let mut cursor = decl.walk();
        for child in decl.children(&mut cursor) {
            if Some(child.id()) == body.map(|b| b.id()) || child.id() == name_node.id() {
                continue;
            }
            self.refs
                .walk(child, self.bytes, &full, &full, &Vars::new());
        }
        if let Some(body) = body {
            for member in members(body) {
                match member.kind() {
                    "method_declaration"
                    | "constructor_declaration"
                    | "compact_constructor_declaration" => {
                        self.visit_method(member, decl, &full, interface_like);
                    }
                    kind if is_type(kind) => self.visit_type(member, Some((&full, interface_like))),
                    _ => self
                        .refs
                        .walk(member, self.bytes, &full, &full, &Vars::new()),
                }
            }
        }
        self.refs.fields.pop();
        self.refs.tvars.truncate(tvars_len);
    }

    fn visit_method(
        &mut self,
        decl: JNode<'_>,
        class: JNode<'_>,
        owner: &str,
        interface_like: bool,
    ) {
        let Some(name_node) = decl.child_by_field_name("name") else {
            return;
        };
        let name = text(name_node, self.bytes);
        let constructor = decl.kind() != "method_declaration";
        let base = format!("{owner}.{name}");
        let rank = self.counts.entry(base.clone()).or_insert(0);
        *rank += 1;
        let unique = if *rank > 1 {
            format!("{base}#{rank}")
        } else {
            base
        };
        let default = if interface_like {
            Visibility::Public
        } else {
            Visibility::Internal
        };
        if !decl.has_error() {
            let subkind = if constructor { "constructor" } else { "method" };
            self.push_symbol(&unique, subkind, decl, default);
            if !constructor {
                self.tag_framework(class, decl);
            }
        }
        let mut params = Vars::new();
        if let Some(formal) = decl.child_by_field_name("parameters") {
            typed_names(formal, self.bytes, &mut params);
        }
        if !decl.has_error() && !constructor {
            let mut types: Vars = self
                .refs
                .fields
                .iter()
                .flatten()
                .map(|(k, v)| (k.clone(), v.clone()))
                .collect();
            types.extend(params.clone());
            for f in &self.frameworks {
                for (verb, path) in f.http_calls(&self.imports, class, decl, self.bytes, &types) {
                    self.http_calls.push(HttpCall {
                        from: unique.clone(),
                        verb,
                        path,
                    });
                }
            }
        }
        let tvars = type_var_names(decl, self.bytes);
        let tvars_len = self.refs.tvars.len();
        self.refs.tvars.extend(tvars);
        let mut cursor = decl.walk();
        for child in decl.children(&mut cursor) {
            self.refs.walk(child, self.bytes, &unique, owner, &params);
        }
        self.refs.tvars.truncate(tvars_len);
    }

    fn push_symbol(&mut self, name: &str, subkind: &str, decl: JNode<'_>, default: Visibility) {
        let visibility = visibility_of(decl, self.bytes, default);
        let body = decl.child_by_field_name("body");
        let signature = render(&tokens(decl, self.bytes, body, true));
        let content = hash(&tokens(decl, self.bytes, None, false).join("\u{1}"));
        self.symbols.push(Symbol {
            name: name.to_owned(),
            subkind: subkind.to_owned(),
            visibility,
            span: Span {
                start_line: decl.start_position().row as u32 + 1,
                end_line: decl.end_position().row as u32 + 1,
            },
            content_hash: content,
            signature_hash: Some(hash(&signature)),
            signature: Some(signature),
            route: None,
            entry_type: None,
        });
    }

    /// Marks the symbol just pushed as a route or a `main` according to the active frameworks.
    fn tag_framework(&mut self, class: JNode<'_>, method: JNode<'_>) {
        let route = self
            .frameworks
            .iter()
            .find_map(|f| f.route(class, method, self.bytes));
        let main = self
            .frameworks
            .iter()
            .any(|f| f.is_main(class, method, self.bytes));
        let Some(symbol) = self.symbols.last_mut() else {
            return;
        };
        if let Some(route) = route {
            "route".clone_into(&mut symbol.subkind);
            symbol.route = Some(route);
            symbol.entry_type = Some("route".to_owned());
        } else if main {
            symbol.entry_type = Some("main".to_owned());
        }
    }
}

/// Members of a type body (the declarations of an enum sit one level down).
fn members(body: JNode<'_>) -> Vec<JNode<'_>> {
    let mut out = Vec::new();
    let mut cursor = body.walk();
    for child in body.children(&mut cursor) {
        if child.kind() == "enum_body_declarations" {
            let mut c = child.walk();
            out.extend(child.children(&mut c));
        } else {
            out.push(child);
        }
    }
    out
}

fn type_var_names(decl: JNode<'_>, bytes: &[u8]) -> Vec<String> {
    let mut out = Vec::new();
    let mut cursor = decl.walk();
    for child in decl.children(&mut cursor) {
        if child.kind() != "type_parameters" {
            continue;
        }
        let mut c = child.walk();
        for param in child.children(&mut c) {
            if let Some(name) = param
                .named_child(0)
                .filter(|n| n.kind() == "type_identifier")
            {
                out.push(text(name, bytes).to_owned());
            }
        }
    }
    out
}

fn visibility_of(decl: JNode<'_>, bytes: &[u8], default: Visibility) -> Visibility {
    let mut cursor = decl.walk();
    let Some(modifiers) = decl.children(&mut cursor).find(|c| c.kind() == "modifiers") else {
        return default;
    };
    let mut c = modifiers.walk();
    for token in modifiers.children(&mut c) {
        match text(token, bytes) {
            "public" | "protected" => return Visibility::Public,
            "private" => return Visibility::Internal,
            _ => {}
        }
    }
    default
}

/// Leaf tokens of `node` without comments, without the subtree `skip` and, for a signature,
/// without annotations and semicolons.
fn tokens(node: JNode<'_>, bytes: &[u8], skip: Option<JNode<'_>>, signature: bool) -> Vec<String> {
    fn walk(node: JNode<'_>, bytes: &[u8], skip: Option<usize>, sig: bool, out: &mut Vec<String>) {
        let kind = node.kind();
        if Some(node.id()) == skip || matches!(kind, "line_comment" | "block_comment") {
            return;
        }
        if sig && matches!(kind, "annotation" | "marker_annotation") {
            return;
        }
        if node.child_count() == 0 {
            if !(sig && kind == ";") {
                out.push(text(node, bytes).to_owned());
            }
            return;
        }
        let mut cursor = node.walk();
        for child in node.children(&mut cursor) {
            walk(child, bytes, skip, sig, out);
        }
    }
    let mut out = Vec::new();
    walk(node, bytes, skip.map(|n| n.id()), signature, &mut out);
    out
}

/// Joins tokens with spaces, tightening around punctuation.
fn render(tokens: &[String]) -> String {
    let mut out = String::new();
    let mut previous: Option<&str> = None;
    for token in tokens {
        let after_modifier = previous.is_some_and(|p| {
            matches!(
                p,
                "public" | "protected" | "private" | "static" | "final" | "abstract" | "default"
            )
        });
        let tight_before = matches!(
            token.as_str(),
            "," | ")" | "(" | ">" | "." | "[" | "]" | "..."
        ) || (token == "<" && !after_modifier);
        let tight_after = previous.is_some_and(|p| matches!(p, "(" | "<" | "." | "["));
        if previous.is_some() && !tight_before && !tight_after {
            out.push(' ');
        }
        out.push_str(token);
        previous = Some(token);
    }
    out
}

fn hash(input: &str) -> String {
    Sha256::digest(input.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}
