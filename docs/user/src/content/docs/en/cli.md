---
title: 'CLI reference'
description: 'How to call relief.'
---

relief is a desktop app: you launch it on a repository and it opens its window.

```bash
relief                  # the welcome screen
relief PATH [options]   # a repository, or a workspace
```

`PATH` is a git repository, a `<name>.relief.json` file or the folder that holds it ([workspace](../workspace/)). For the current folder: `relief .`.

## Pick the comparison

Give the branch to review and the one it will be merged into:

```bash
relief ~/dev/shop                                         # default comparison of the repository
relief ~/dev/shop --source feat/order-total --into main   # the branch, merged into main
relief ~/dev/shop -s feat/order-total -i develop --direct # direct diff
relief . -i main                                          # the working tree against main
```

| Option                | Role                         | Without it                                               |
| --------------------- | ---------------------------- | -------------------------------------------------------- |
| `--source REF` (`-s`) | What you review              | The working tree                                         |
| `--into REF` (`-i`)   | Where it will be merged      | `main`, or the destination saved with **Set as default** |
| `--direct`            | Direct diff of the two sides | Comparison from the common ancestor, like a PR           |

- A value of `-s` or `-i` can be a list (`-i main,master`): relief takes the first name that exists.
- These options only last for the session: nothing is saved.

### Short form: a git range

`relief PATH RANGE` also takes a git range instead of the options:

```bash
relief ~/dev/shop main...feat/order-total   # same as -s feat/order-total -i main
relief ~/dev/shop main..feat/order-total    # the same, with --direct
```

A range cannot be combined with `-s`, `-i`, `--direct` or `--repo`.

## Several repositories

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

`NAME=SOURCE` only changes the source, `NAME=:DESTINATION` only the destination. A repository where none of the given names exists keeps its default comparison: relief says so on standard error and opens the workspace anyway.

## Annotations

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

| Option               | Role                                                          |
| -------------------- | ------------------------------------------------------------- |
| `--annotations FILE` | A JSON file; `-` reads standard input                         |
| `--by SOURCE`        | Who annotates. Required, unless the file has a `source` field |

The file holds `source`, `summary` (optional, the context of the change) and `annotations`, an ordered list:

| Field   | Value                                                                      |
| ------- | -------------------------------------------------------------------------- |
| `text`  | The text of the annotation                                                 |
| `kind`  | `review` (default), `question`, `warning` or `note`                        |
| `at`    | Optional: `path`, `path#Symbol` or `folder/`. Without it: the whole change |
| `lines` | Optional: `[start, end]`, lines of the file on the source side             |

In a workspace, `at` starts with the name of the repository: `acme-api:apps/api/billing/discount.ts`.

A target that is not found keeps its annotation, marked as such. Whether an annotation is handled is saved with the review progress: relaunching with the same file finds it again.

## Options and environment

- `RELIEF_CACHE_DIR`: folder of relief's data, instead of `.relief/` at the root of the repository.
- `--version` prints the version.

## Exit code

When relief cannot open what you ask for, it prints the error on standard error, opens no window and exits with code 2:

- missing path, folder outside a git repository, branch or range not found;
- inconsistent options: a range with `-s` or `-i`, `--repo` outside a workspace, an option without a path, `--by` without `--annotations`;
- an unreadable or invalid annotations file, or one without a source.
