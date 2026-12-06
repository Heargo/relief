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

At the end of each turn of the agent, the plugin runs a quick check, without any network access. It stays silent until all of this is true:

- `relief` is on the `PATH` and the folder is a git repository;
- the current branch is not the destination branch and has at least one commit more than it;
- everything is committed;
- the task list of the agent has no pending or in-progress task left;
- the review has not already been offered for this commit.

The agent then checks by itself that nothing is left to do for the feature, the fix or the task in progress: what you asked for, the criteria of the ticket, the `TODO`s left in the diff, the tests it knows are failing. If something is left, it says so in one line. Otherwise, it offers you the review, in one question, without launching anything.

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
