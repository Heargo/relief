---
name: relief-review
description: Open a review of the current change in relief (a zoomable map of the repository with the diff on top), with your own points to check as annotations. Use when a feature, fix or task is finished and the user agrees to review it, or when asked to review the branch in relief.
---

# Review a change in relief

relief opens a window on a comparison (source branch into destination branch). You hand it the points to check as annotations, shown with their source `claude-code`.

## 1. Ask first

Opening a window is visible to the user. Ask in one question whether to open the review, and launch nothing before they agree.

## 2. Check that nothing is left

Before proposing, make sure nothing remains to do: what the user asked for in this session, unchecked criteria of the ticket or spec, `TODO` left in the diff, known failing tests. If something remains, say so in one line and stop.

## 3. Write the annotations

From what you know of the session, write:

- `summary`: the intent of the change, in a few sentences.
- 5 to 10 annotations, doubts and what was not tested first. `kind` is `review` (default), `question`, `warning` or `note`.
- `at` anchors a point: `path#Symbol`, `path` or `folder/`, from the repository root, on the source side. `lines` is `[start, end]` in the file on the source side. Leave `at` out for a point about the whole change.
- `text` is plain text, no Markdown.

```json
{
  "summary": "Replaces the hard-coded WELCOME10 coupon with promo codes stored in the database, validated at checkout.",
  "annotations": [
    { "at": "apps/api/auth/session.ts#SessionStore.refresh", "kind": "warning",
      "text": "refresh returns null when the session expired: renewSubscriptions is not adapted yet." },
    { "at": "apps/web/components/PromoCodeInput.tsx", "lines": [1, 1], "kind": "question",
      "text": "Direct import of @acme/db from the front end: should this go through the API?" },
    { "at": "apps/api/billing/discount.ts#applyDiscount", "kind": "review",
      "text": "Percentage and fixed codes share one branch; check the rounding of fixed amounts." },
    { "at": "apps/api/billing/discount.ts", "lines": [10, 24], "kind": "question",
      "text": "Expired codes are rejected silently. Is a message to the customer expected?" },
    { "kind": "warning", "text": "Payment end-to-end tests were not run." },
    { "kind": "note", "text": "The WELCOME10 migration is idempotent and can be re-run." }
  ]
}
```

## 4. Launch

Run relief in the background (it keeps the terminal while the window is open), with the JSON on standard input:

```bash
relief <root> -s <branch> -i <destination> --by claude-code --annotations - <<'EOF'
{ ...the JSON above... }
EOF
```

`<root>` is the repository root, `<branch>` the current branch, `<destination>` `$RELIEF_INTO`, else the default branch of the remote, else `main` or `master`.

## 5. Read standard error

relief writes one line per annotation it could not place on standard error, as soon as it launches, for example `annotation 3: target not found: apps/api/billing/discount.ts#applyDiscount`. Fix the target (check the path and the symbol on the source side), stop the first relief process (otherwise two windows stay open), then launch again. An error with exit code 2 (repository, range or file refused) is shown to the user as is.
