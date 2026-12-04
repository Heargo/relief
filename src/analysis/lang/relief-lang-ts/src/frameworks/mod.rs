//! Framework modules of the TS adapter: each recognises the routes of one framework, in the
//! files that import its package (Express, the generic form, needs no import).

use crate::Import;
use crate::http::Route;

mod express;
mod nest;

type TsNode<'a> = tree_sitter::Node<'a>;

/// A framework the adapter knows how to read.
pub(crate) trait TsFramework {
    /// Whether the framework applies to a file with these imports.
    fn applies(&self, imports: &[Import]) -> bool;
    /// Routes declared in the file.
    fn routes(&self, root: TsNode<'_>, bytes: &[u8]) -> Vec<Route>;
}

/// The single list of frameworks.
const FRAMEWORKS: [&dyn TsFramework; 2] = [&express::Express, &nest::Nest];

pub(crate) fn routes(root: TsNode<'_>, bytes: &[u8], imports: &[Import]) -> Vec<Route> {
    FRAMEWORKS
        .iter()
        .filter(|f| f.applies(imports))
        .flat_map(|f| f.routes(root, bytes))
        .collect()
}

pub(super) fn text<'a>(node: TsNode<'_>, bytes: &'a [u8]) -> &'a str {
    std::str::from_utf8(&bytes[node.byte_range()]).unwrap_or("")
}
