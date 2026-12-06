---
title: 'Agents'
description: 'The Claude Code plugin: a review with relief once a feature is done.'
---

An agent that has just written a feature knows what it changed, what it doubts and what it did not test. The Claude Code plugin of relief makes it offer a review at the right time, then open relief on the right comparison with these points as [annotations](../review/#annotations-provided-at-launch).

## Install the plugin

relief must already be installed and on the `PATH` (see [Get started](../getting-started/)). Then, in Claude Code:

```
/plugin marketplace add Heargo/relief
/plugin install relief@relief
```

From a clone of the repository, give its path instead: `/plugin marketplace add ~/dev/relief`.

## What it does

When the agent has finished a feature on a branch (everything is committed, no task left in progress), the plugin makes it offer a review, in one question. It launches nothing without your agreement, and does not ask again for the same commit.

Once you agree, it writes the context of the change and five to ten points to review, its doubts and what it did not test first, then launches relief:

```bash
relief . -s feat/promo-codes -i main --by claude-code --annotations -
```

The annotations arrive in relief marked with their source, `claude-code`, apart from what relief computes: relief does not check them.

## On demand

`/relief-review [destination]` launches the same review without waiting for the end of the feature, including on uncommitted changes.

## Tune or turn off

- `RELIEF_INTO=develop`: the destination branch. By default, the default branch of the remote repository, otherwise `main` or `master`.
- `RELIEF_PLUGIN_AUTO=0`: turns the automatic offer off; `/relief-review` stays available.
- `/plugin uninstall relief@relief` removes the plugin.

The plugin only writes one marker per commit it offered a review for, in `.relief/state/plugin/`, ignored by git like the rest of `.relief/`.
