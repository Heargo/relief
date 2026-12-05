//! Linking of a Java file: imports to files or external packages, references and calls to
//! symbols, resolved by scope (the file, its imports, its package).

use std::collections::HashMap;

use relief_adapter_api::{
    EntryPoint, Extraction, LinkContext, http_edge, path_matches, verb_matches,
};
use relief_model::{Edge, EdgeKind, Node, NodeId, NodeKind, Precision, Visibility};

use crate::{FileIndex, Import};

const EXTERNAL_GROUP: &str = "external";

struct Linker<'a> {
    ctx: &'a LinkContext<'a>,
    /// Source root of the linked file (its path minus its `package`).
    root: Option<String>,
    java_paths: Vec<&'a str>,
    cache: HashMap<String, Option<String>>,
}

pub(crate) fn link(file: &Node, index: &FileIndex, ctx: &LinkContext<'_>) -> Extraction {
    let mut linker = Linker {
        ctx,
        root: source_root(ctx.path, index.package.as_deref()),
        java_paths: ctx
            .paths
            .iter()
            .copied()
            .filter(|p| p.ends_with(".java"))
            .collect(),
        cache: HashMap::new(),
    };
    let mut out = Extraction::default();
    for r in &index.refs {
        let from = file.id.clone().symbol(&r.from);
        let Some(to) = linker
            .resolve_ref(file, index, &r.name)
            .filter(|t| *t != from)
        else {
            continue;
        };
        push_edge(&mut out, from, to, r.kind);
    }
    for import in &index.imports {
        let files = linker.import_files(import);
        if files.is_empty() {
            let to = external_node(&external_name(&import.specifier), ctx, &mut out);
            push_edge(&mut out, file.id.clone(), to, EdgeKind::Imports);
        }
        for path in files {
            if let Some(to) = ctx.files.get(&path) {
                push_edge(&mut out, file.id.clone(), to.clone(), EdgeKind::Imports);
            }
        }
    }
    link_http(file, index, ctx, &mut out);
    for s in &index.symbols {
        if let Some(entry_type) = &s.entry_type {
            out.entries.push(EntryPoint {
                node: file.id.clone().symbol(&s.name),
                entry_type: entry_type.clone(),
            });
        }
    }
    out
}

/// The path of the file minus its package folders; `None` when they do not match.
fn source_root(path: &str, package: Option<&str>) -> Option<String> {
    let dir = path.rsplit_once('/').map_or("", |(dir, _)| dir);
    let Some(package) = package else {
        return Some(dir.to_owned());
    };
    let rel = package.replace('.', "/");
    if dir == rel {
        Some(String::new())
    } else {
        dir.strip_suffix(&format!("/{rel}")).map(str::to_owned)
    }
}

fn join(base: &str, rest: &str) -> String {
    if base.is_empty() {
        rest.to_owned()
    } else {
        format!("{base}/{rest}")
    }
}

impl Linker<'_> {
    /// The file of the type `rel` (`a/b/C.java`): under the root of the linked file, else under
    /// any other source root of the tree.
    fn locate(&mut self, rel: &str) -> Option<String> {
        if let Some(found) = self.cache.get(rel) {
            return found.clone();
        }
        let own = join(self.root.as_deref().unwrap_or(""), rel);
        let found = if self.ctx.files.contains_key(&own) {
            Some(own)
        } else {
            let suffix = format!("/{rel}");
            self.java_paths
                .iter()
                .find(|p| **p == rel || p.ends_with(&suffix))
                .map(|p| (*p).to_owned())
        };
        self.cache.insert(rel.to_owned(), found.clone());
        found
    }

    /// Files an import points to; empty when it is external.
    fn import_files(&mut self, import: &Import) -> Vec<String> {
        let wildcard = import.names.iter().any(|n| n == "*");
        let path = import.specifier.replace('.', "/");
        if wildcard && !import.is_static {
            let suffix = format!("/{path}");
            let mut files: Vec<String> = self
                .java_paths
                .iter()
                .filter(|p| {
                    let dir = p.rsplit_once('/').map_or("", |(dir, _)| dir);
                    dir == path || dir.ends_with(&suffix)
                })
                .map(|p| (*p).to_owned())
                .collect();
            files.sort();
            return files;
        }
        self.locate(&format!("{path}.java")).into_iter().collect()
    }

    /// The file declaring the type `name`, as seen from the linked file.
    fn type_file(&mut self, index: &FileIndex, name: &str) -> Option<String> {
        let explicit = index
            .imports
            .iter()
            .find(|i| !i.is_static && i.names == [name] && i.specifier.ends_with(name));
        if let Some(import) = explicit {
            return self.locate(&format!("{}.java", import.specifier.replace('.', "/")));
        }
        if let Some(package) = &index.package
            && let Some(found) = self.locate(&format!("{}/{name}.java", package.replace('.', "/")))
        {
            return Some(found);
        }
        for import in index.imports.iter().filter(|i| !i.is_static) {
            if import.names.iter().any(|n| n == "*") {
                let rel = format!("{}/{name}.java", import.specifier.replace('.', "/"));
                if let Some(found) = self.locate(&rel) {
                    return Some(found);
                }
            }
        }
        None
    }

    fn resolve_ref(&mut self, file: &Node, index: &FileIndex, name: &str) -> Option<NodeId> {
        let local = file.id.clone().symbol(name);
        if self.ctx.nodes.contains(&local) {
            return Some(local);
        }
        let recv = name.split_once('.').map_or(name, |(r, _)| r);
        let path = self.type_file(index, recv)?;
        let id = self.ctx.files.get(&path)?.clone().symbol(name);
        self.ctx.nodes.contains(&id).then_some(id)
    }
}

/// The first two segments of a package: `org.springframework`.
fn external_name(specifier: &str) -> String {
    specifier.split('.').take(2).collect::<Vec<_>>().join(".")
}

fn push_edge(out: &mut Extraction, from: NodeId, to: NodeId, kind: EdgeKind) {
    let edge = Edge {
        from,
        to,
        kind,
        precision: Precision::Syntactic,
        heuristic: false,
        count: None,
    };
    if !out.edges.contains(&edge) {
        out.edges.push(edge);
    }
}

/// Id of the external node `name`, pushing it (and the group) into `out`.
fn external_node(name: &str, ctx: &LinkContext<'_>, out: &mut Extraction) -> NodeId {
    let group = NodeId::package(EXTERNAL_GROUP);
    let id = NodeId::package(&format!("{EXTERNAL_GROUP}/{name}"));
    let make = |id: &NodeId, kind, subkind: &str, parent: &NodeId| Node {
        id: id.clone(),
        kind,
        subkind: subkind.to_owned(),
        parent: Some(parent.clone()),
        lang: None,
        span: None,
        visibility: Visibility::Public,
        content_hash: String::new(),
        signature_hash: None,
        metrics: None,
        path: None,
        route: None,
        entry: false,
        entry_type: None,
        child_count: None,
        is_test: false,
        branch: None,
        labels: None,
    };
    out.nodes
        .push(make(&group, NodeKind::Module, "external-group", ctx.repo));
    out.nodes
        .push(make(&id, NodeKind::External, "external", &group));
    id
}

/// `http` edges from the client calls of `index` to the routes of the repository.
fn link_http(file: &Node, index: &FileIndex, ctx: &LinkContext<'_>, out: &mut Extraction) {
    let mut targets: Vec<(&NodeId, &String)> = ctx.routes.iter().collect();
    targets.sort_by_key(|(id, _)| id.to_string());
    for call in &index.http_calls {
        let from = file.id.clone().symbol(&call.from);
        for (to, route) in &targets {
            let Some((verb, path)) = route.split_once(' ') else {
                continue;
            };
            if *to == &from
                || !verb_matches(call.verb.as_deref(), verb)
                || !path_matches(path, &call.path)
            {
                continue;
            }
            let edge = http_edge(from.clone(), (*to).clone(), call.verb.as_deref());
            if !out.edges.contains(&edge) {
                out.edges.push(edge);
            }
        }
    }
}
