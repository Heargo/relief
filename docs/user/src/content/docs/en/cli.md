---
title: 'CLI reference'
description: 'How to call relief.'
---

relief is a desktop app: you launch it on a repository and it opens its window.

## relief [path] [range]

`relief [PATH] [RANGE]` opens the map of the repository at `PATH` ; without `PATH`, `relief` opens the welcome screen (recent repositories, folder picker), not the current folder (`relief .`). With no range, the map shows the default comparison of the repository: the working tree against `main`, or the one saved with **Set as default**. A range is written `A...B` (against the merge base) or `A..B`.

## relief file.relief.json

`relief <name>.relief.json`, or `relief FOLDER` when the folder holds a `.relief.json` file, opens the multi-repository workspace (see [Get started](../getting-started/#workspace)). Its data is in the `.relief/` next to the file.

## Pick the comparison: --source, --into, --direct

To review a PR in one command, give the branch to review and the one it will be merged into:

```bash
relief ~/dev/shop                                         # default comparison of the repository
relief ~/dev/shop --source feat/order-total --into main   # the branch merged into main, from the common ancestor
relief ~/dev/shop -s feat/order-total -i develop --direct # direct diff (..)
relief . -i main                                          # without --source: the working tree against main
relief ~/dev/shop main...feat/order-total                 # the positional range still works
```

- `--source REF` (`-s`): the source, merged into the destination. Without it, the working tree.
- `--into REF` (`-i`): the destination. Without it, the default destination of the repository (`main`, or the one of **Set as default**).
- `--direct`: direct diff `destination..source`; by default, the comparison starts from the common ancestor (`destination...source`).
- A value of `-s` or `-i` can be a comma-separated list (`-i main,master`): in each repository, relief takes the first name that exists there.

These options only last for the session: nothing is written to `.relief/settings.json` or to the workspace file.

## Multi-repository: --repo

In a workspace, `-s` and `-i` apply to every repository. When branches have different names from one repository to the next, `--repo NAME=SOURCE[:DESTINATION]`, repeatable, gives the comparison of one repository (`NAME` is its name in the workspace):

```bash
relief ~/dev/platform -s feat/order-total -i main         # the same comparison for every repository
relief ~/dev/platform \
  --repo web=feat/order-total:main \
  --repo api=feature/ORD-142:develop \
  --repo infra=ord-142-db:master                          # one comparison per repository, different names
relief ~/dev/platform -s feat/order-total -i main \
  --repo api=feature/ORD-142:develop --repo infra=:master # common value + exceptions
relief ~/dev/platform -s feat/order-total,feature/ORD-142 -i main,master,develop
                                                          # fallback names: the first one that exists in each repository
```

`NAME=SOURCE` only changes the source, `NAME=:DESTINATION` only the destination; fallback lists are allowed. A repository where none of the given names exists keeps its default comparison: relief says so on standard error, one line per repository, and opens the workspace anyway.

## Annotations from an agent: --annotations, --by

An agent, a script or a CI job can open relief on the right comparison and hand it points to review. relief shows them **as annotations, with their source**, apart from what it computes itself, and does not check them. They last for the session, like `--source` and `--into`.

```bash
relief ~/dev/shop -s feat/promo-codes -i main --annotations review-142.json --by claude-code

relief ~/dev/shop -s feat/promo-codes -i main --by claude-code --annotations - <<'EOF'
{
  "summary": "Replaces the hard-coded WELCOME10 coupon with promo codes stored in the database…",
  "annotations": [
    { "at": "apps/api/auth/session.ts#SessionStore.refresh", "kind": "warning",
      "text": "refresh returns null: renewSubscriptions is not adapted yet." },
    { "at": "apps/web/components/PromoCodeInput.tsx", "lines": [1, 1], "kind": "question",
      "text": "Direct import of @acme/db from the front end?" },
    { "kind": "warning", "text": "Payment e2e tests not run." }
  ]
}
EOF

relief ~/dev/platform --repo acme-web=feat/promo-codes:main --repo acme-api=feature/ORD-142:develop \
  --annotations ord-142.json --by "ci · danger-bot"
# in ord-142.json: "at": "acme-api:apps/api/billing/discount.ts#applyDiscount"
```

- `--annotations FILE`: a JSON file; `-` reads standard input.
- `--by SOURCE`: who annotates. It replaces the `source` field of the file. A source is required: without `--by` or `source`, relief refuses the file.
- In the file: `source`, `summary` (optional, the context of the change), and `annotations`, an ordered list of:
  - `at` (optional): `path`, `path#Symbol` or `folder/`, from the root of the repository, on the source side; in a workspace, prefixed with `NAME:`, the name of the repository in the workspace. Without it, the annotation is about the whole change;
  - `lines` (optional): `[start, end]`, lines of the file on the source side;
  - `kind`: `review` (default), `question`, `warning` or `note`;
  - `text`: plain text.
- A target that relief cannot find keeps its annotation, marked as not found, and relief writes one line per annotation on standard error.
- Whether an annotation is handled is saved with the review progress of the comparison: relaunching with the same file finds it again.

## Options and environment

- `RELIEF_CACHE_DIR`: folder of relief's data, instead of `.relief/` at the root of the repository.
- `--version` prints the version.

## Exit code

If the repository cannot be opened (missing path, folder outside a git repository, invalid range), relief prints the error on standard error, opens no window and exits with code 2. The same goes for an inconsistent command line:

- a positional range with `-s`, `-i`, `--direct` or `--repo`;
- `--repo` on a single repository, naming a repository missing from the workspace, or given twice;
- on a single repository, none of the names of `-s` or `-i` exists;
- `-s`, `-i`, `--repo`, `--annotations` or `--by` without a path (the welcome screen takes no options);
- an unreadable or invalid annotations file, an annotation without a source, an unknown `kind`, an empty `text`, malformed `lines`, a `NAME:` prefix on a single repository, or `--by` without `--annotations`.
