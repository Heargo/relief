---
title: 'Review a PR'
description: 'Overlay the diff on the map.'
---

relief overlays the diff on the map: what is added, modified, removed or moved, and the dependencies that appear or disappear.

![The map at file level, with the diff layer](../../../assets/screens/en/review-map.png)

A review takes four steps:

1. [pick what you compare](#pick-what-you-compare);
2. look at [where to start](#where-to-start);
3. follow the [reading order](#follow-the-reading-order), marking what you have seen;
4. check the [impact](#impact-radius) of what breaks.

The **Review the PR / Explore the repo** switch, at the top of the left bar, goes from review to [exploration](../explore/).

## Pick what you compare

The comparison reads like a pull request: the **source**, merged into the **destination**.

![The comparison control, with the list of destinations open](../../../assets/screens/en/review-compare.png)

- Click a side (or `h` for the source, `b` for the destination) to pick a branch, a tag or a commit. The source can also be the **working tree**.
- The arrow in the middle says how to compare: `···→` from the common ancestor, like a PR; `→` for a direct diff. A click switches.
- **⇄** swaps the two sides.
- **Set as default**, in the list of a side, keeps the comparison for the next time you open the repository.

Without any setting, relief compares the working tree to `main` (else `master`). This is how you review what you, or an agent, just wrote before committing: relief reloads the diff when its window gets the focus back.

From the terminal: `relief . --source my-branch --into main` (see the [CLI reference](../cli/)). In a [workspace](../workspace/#compare-each-repository), each repository has its own comparison.

## Read the diff on the map

Each box carries the colour of what it contains. The legend stays at the bottom left of the map.

| Colour      | Meaning                                         |
| ----------- | ----------------------------------------------- |
| Green       | **Added**                                       |
| Amber       | **Modified**                                    |
| Red, dotted | **Removed**                                     |
| Purple      | **Moved**; the old location stays drawn, dotted |

The bigger a change, the stronger the colour. A module takes the tint of what it contains: you spot the diff from afar, before zooming.

Arrows follow the same code: green for a **new dependency**, dotted red for a **removed dependency**. Unchanged arrows are hidden by default.

A node whose signature changes carries a badge:

| Badge             | Meaning                                                        |
| ----------------- | -------------------------------------------------------------- |
| **breaking API**  | A change that is incompatible for callers                      |
| **API**           | A change of the public signature, compatible                   |
| **internal sig.** | A signature change of a symbol that is not exported            |
| **format only**   | Only the formatting changes: the file leaves the reading order |

## The PR card

![The PR card at the top of the left bar](../../../assets/screens/en/review-card.png)

At the top of the left bar, it sums up the comparison: files touched, lines added and removed, commits, the split by status, and your progress ("0 / 14 seen").

## Where to start

### Look at first

![The Look at first section of the left bar](../../../assets/screens/en/review-signals.png)

The **Look at first** section lists what deserves your attention, most serious first:

- **breaking signatures**, with their number of callers;
- **violations** of [architecture rules](../rules/) that the PR introduces;
- **callers at risk**: code outside the diff that calls a breaking signature;
- **new couplings** between modules.

A click selects the element and frames it on the map.

### The overview

With nothing selected, the inspector shows the **Overview**: four tiles with counts, then the detail by group. A click on a tile filters the list; a click on a row selects its node.

![The overview, in the right panel](../../../assets/screens/en/review-overview.png)

Everything is computed from git and the code graph: nothing is written by an AI.

When three files or more make the same change, relief groups them in a single row (**Repeated changes**): you review the first one, and mark the group.

## Follow the reading order

The **Reading order** section sorts the changes so that you never read a call before what it calls.

![The Reading order section, in File mode](../../../assets/screens/en/review-reading-order.png)

Three modes: by **File** (the default), by **Symbol**, or by **Commit**. The pills of a row say why to read it: breaking signature, violation, new, moved…

### Mark as seen

The bar stuck at the bottom of the panel shows the current entry.

![The reading bar, at the bottom of the left bar](../../../assets/screens/en/review-reading-bar.png)

| Key | Action                                                 |
| --- | ------------------------------------------------------ |
| `n` | **Seen, next**: marks the entry and opens the next one |
| `p` | Go back to the previous entry, marking nothing         |
| `v` | Mark (or unmark) the selection                         |

On the map, what is seen is dimmed and each box shows "x/y seen". The progress is saved per comparison: you find it again the next time.

### Step by step

The **Step by step** box only keeps the current entry and its direct neighbours sharp; the rest of the map fades. Handy on a large PR.

### Replay commit by commit

In **Commit** mode, click a commit: the map only colours its changes, and the diff shows what this commit did. **See all the commits** goes back to the whole comparison.

![The Commit mode of the reading order, with a commit selected](../../../assets/screens/en/review-commits.png)

## Read the code of a change

Select a changed file or symbol: the inspector opens on its diff.

![The inspector of a changed symbol, Diff tab](../../../assets/screens/en/review-inspector.png)

- **Header**: the status, the `+` / `−` lines, and the actions **Mark seen**, **Seen, next** and **Center**.
- **Three figures**: direct callers, transitive callers, and callers without tests.
- **Four tabs**: **Diff**, **Impact**, **Dependencies** and **Details**. The tab you pick stays the same from one node to the next.

In the **Diff** tab:

- when the signature changes, relief shows the before, the after, and why the change is **breaking** or **compatible**;
- **Show N more lines** unfolds the code around the change; **Whole file** shows the entire file;
- once the panel is widened (`«`), you can switch to **Side by side**;
- a call or an import is a link: a click selects its target on the map.

## Impact radius

Select a node: relief computes everything that depends on it, step by step. On the map, the reached nodes get a dotted orange outline and the rest fades. The `i` key turns this highlight on or off.

![The Impact tab of the inspector, for SessionStore.refresh](../../../assets/screens/en/review-impact.png)

In the **Impact** tab:

- **Callers** or **Dependencies**: the direction of the computation;
- **via HTTP**: counts a call from the front end to an API route as a call;
- **Highlight depth**: how far the map highlights (`1`, `2`, `3` or `all`);
- the list by depth, each row marked **out of diff** and **tested** or **untested**.

### Stay oriented outside the diff

Following a caller, then the caller of the caller, you quickly leave the diff. The inspector says where you are, for example "Out of diff · caller 2 hops from `invoice.ts`".

- `r` goes back to the current reading entry.
- `v` marks a node outside the diff as **verified**: the impact list counts "4/8 callers verified".

## Layers

The **Layers** menu of the top bar sets what the map draws. It stays open while you flip several layers.

![The Layers menu of the top bar](../../../assets/screens/en/review-layers.png)

| Layer                   | Effect                                                           |
| ----------------------- | ---------------------------------------------------------------- |
| **Diff layer**          | Shows or hides the colours and the badges of the diff            |
| **Unchanged edges**     | Also shows the dependencies the diff does not touch              |
| **Tests**               | Draws the arrows that start from test files                      |
| **PR focus** (`f`)      | Only keeps the changed symbols and their direct neighbours sharp |
| **Impact radius** (`i`) | Highlights what depends on the selected node                     |
| **Architecture rules**  | Shows the [violations](../rules/)                                |
| **Annotations**         | Shows the [annotations](#annotations-provided-at-launch)         |

While the **Tests** layer is off, tested code carries a "tested by N" badge: click it to see its tests.

## Annotations provided at launch

An agent, a script or a CI job can launch relief with points to review (see [Agents](../agents/) and the [CLI reference](../cli/#annotations)). relief shows them apart, with their source: it does not check them.

![The Annotations section of the left bar](../../../assets/screens/en/review-annotations.png)

- The **Annotations** section gives the source, the **Context** of the change as the source describes it, then the annotations in the order given.
- A click on an annotation selects its target and opens its diff. Tick it once it is **handled**.
- On the map, a `❝ N` badge counts the unhandled annotations of a node. In the diff, an annotation that aims at lines shows under these lines.

![An annotation opened: its target on the map and in the inspector](../../../assets/screens/en/review-annotations-map.png)

## Review notes

Keep what you think while reading: **Add a note** in the inspector (or `c`) puts a note on the selected node or arrow. In the diff, the ✎ button shown when hovering a line puts it on that line.

![The form of a note](../../../assets/screens/en/review-note-form.png)

A note is a **note**, a **question** or a point **to fix**, open or resolved. The **Notes** section of the left bar lists them; on the map, a badge counts the open notes of a node.

![The Notes section of the left bar](../../../assets/screens/en/review-notes.png)

## Export the review

**Copy review**, at the bottom of the overview, copies a Markdown summary to paste in the PR: the comparison, your progress, the signals and your open notes with their `path:line`.
