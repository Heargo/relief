//! Express: `app.post("/x", handler)`.

use super::{TsFramework, TsNode};
use crate::Import;
use crate::http::{self, Found, Route};

pub(super) struct Express;

impl TsFramework for Express {
    fn applies(&self, _imports: &[Import]) -> bool {
        true
    }

    fn routes(&self, root: TsNode<'_>, bytes: &[u8]) -> Vec<Route> {
        let mut out = Vec::new();
        walk(root, bytes, &mut out);
        out
    }
}

fn walk(node: TsNode<'_>, bytes: &[u8], out: &mut Vec<Route>) {
    if node.kind() == "call_expression"
        && let Some(Found::Route(route)) = http::inspect(node, bytes)
    {
        out.push(route);
    }
    let mut cursor = node.walk();
    for child in node.children(&mut cursor) {
        walk(child, bytes, out);
    }
}
