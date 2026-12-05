//! Verdict on a change between two normalised Java signatures.
//!
//! Positional: Java has neither named arguments nor default values.

use relief_model::{SignatureReason, SignatureVerdict};

const MODIFIERS: &[&str] = &[
    "public",
    "protected",
    "private",
    "static",
    "final",
    "abstract",
    "synchronized",
    "native",
    "default",
    "strictfp",
];

const TYPE_KEYWORDS: &[&str] = &["class", "interface", "enum", "record", "@interface"];

struct Parsed {
    /// 0 private, 1 package, 2 protected, 3 public.
    rank: u8,
    ret: String,
    /// `(type, name)`.
    params: Vec<(String, String)>,
    throws: Vec<String>,
    is_type: bool,
}

fn verdict(breaking: bool, reason: SignatureReason) -> SignatureVerdict {
    SignatureVerdict {
        breaking,
        reason,
        equivalent: false,
    }
}

fn equivalent() -> SignatureVerdict {
    SignatureVerdict {
        breaking: false,
        reason: SignatureReason::Unspecified,
        equivalent: true,
    }
}

pub(crate) fn compare(before: &str, after: &str) -> SignatureVerdict {
    if before == after {
        return equivalent();
    }
    let (b, a) = (parse(before), parse(after));
    if a.rank < b.rank {
        return verdict(true, SignatureReason::VisibilityReduced);
    }
    if a.is_type || b.is_type {
        return verdict(true, SignatureReason::Unspecified);
    }
    for (old, new) in b.params.iter().zip(&a.params) {
        if old.0 != new.0 {
            return verdict(
                true,
                SignatureReason::ParamTypeChanged {
                    param: new.1.clone(),
                },
            );
        }
    }
    if let Some(added) = a.params.get(b.params.len()) {
        return verdict(
            true,
            SignatureReason::ParamRequiredAdded {
                param: added.1.clone(),
            },
        );
    }
    if b.params.len() > a.params.len() {
        return verdict(true, SignatureReason::ParamRemoved);
    }
    if b.ret != a.ret {
        return verdict(true, SignatureReason::ReturnChanged);
    }
    if a.throws.iter().any(|t| !b.throws.contains(t)) {
        return verdict(true, SignatureReason::Unspecified);
    }
    if a.rank > b.rank || a.throws != b.throws {
        return verdict(false, SignatureReason::Unspecified);
    }
    equivalent()
}

fn parse(sig: &str) -> Parsed {
    let open = sig.find('(').unwrap_or(sig.len());
    let head = &sig[..open];
    let words = split_top(head, |c| c.is_whitespace());
    let is_type = words.iter().any(|w| TYPE_KEYWORDS.contains(w));
    let rank = if words.contains(&"public") {
        3
    } else if words.contains(&"protected") {
        2
    } else if words.contains(&"private") {
        0
    } else {
        1
    };
    let rest: Vec<&str> = words
        .iter()
        .copied()
        .filter(|w| !MODIFIERS.contains(w))
        .collect();
    let ret = rest[..rest.len().saturating_sub(1)].join(" ");
    let after_open = sig.get(open + 1..).unwrap_or("");
    let (inside, tail) = split_params(after_open);
    let params = split_top(inside, |c| c == ',')
        .iter()
        .map(|p| p.trim())
        .filter(|p| !p.is_empty())
        .map(|p| {
            let parts = split_top(p, |c| c.is_whitespace());
            let parts: Vec<&str> = parts.into_iter().filter(|w| *w != "final").collect();
            match parts.split_last() {
                Some((name, ty)) => (ty.join(" "), (*name).to_owned()),
                None => (String::new(), String::new()),
            }
        })
        .collect();
    let throws = tail
        .trim()
        .strip_prefix("throws")
        .map(|t| {
            split_top(t, |c| c == ',')
                .iter()
                .map(|s| s.trim().to_owned())
                .filter(|s| !s.is_empty())
                .collect()
        })
        .unwrap_or_default();
    Parsed {
        rank,
        ret,
        params,
        throws,
        is_type,
    }
}

/// Splits `rest` (text after the opening parenthesis) at the matching `)`.
fn split_params(rest: &str) -> (&str, &str) {
    let mut depth = 0usize;
    for (i, c) in rest.char_indices() {
        match c {
            '(' | '[' | '<' => depth += 1,
            ')' if depth == 0 => return (&rest[..i], &rest[i + 1..]),
            ')' | ']' | '>' => depth = depth.saturating_sub(1),
            _ => {}
        }
    }
    (rest, "")
}

/// Splits at the characters `sep` accepts outside brackets and generics.
fn split_top(s: &str, sep: impl Fn(char) -> bool) -> Vec<&str> {
    let mut out = Vec::new();
    let (mut depth, mut start) = (0usize, 0);
    for (i, c) in s.char_indices() {
        match c {
            '(' | '[' | '<' => depth += 1,
            ')' | ']' | '>' => depth = depth.saturating_sub(1),
            c if sep(c) && depth == 0 => {
                if i > start {
                    out.push(&s[start..i]);
                }
                start = i + c.len_utf8();
            }
            _ => {}
        }
    }
    if start < s.len() {
        out.push(&s[start..]);
    }
    out
}
