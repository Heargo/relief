---
title: 'Review a PR'
description: 'Overlay the diff on the map.'
---

Overlay the diff on the map: what is added, modified, removed or moved, and the dependencies that appear or disappear.

![The map at the Files level, with the diff layer](../../../assets/screens/en/review-map.png)

## Review the PR

At the top of the left sidebar, the repository name and the current branch say where you are. Below, the **Review the PR / Explore the repo** switch picks the mode: review or exploration. On, the map carries the diff of the chosen range. Off, it is the repository map alone, without any diff mark, and the comparison control is hidden.

## Pick a commit range

In **Review the PR** mode, in the left sidebar under the switch, the comparison reads like a pull request: **source** _merged into_ **destination**, followed by the number of commits in the range. The map shows what the source changes compared with the destination, since their common ancestor (range `destination...source`). Each side (keys `h` for the source and `b` for the destination) opens a list with a filter field, shortcuts (destination: `main`, `HEAD~1`, the latest tag; source: **Working tree**, `HEAD`) and three tabs, **Branches**, **Tags** and **Commits**. The Commits tab shows the history of the source, with the commits of the range highlighted and the other end marked BASE or HEAD. Arrows, `Enter`, `Tab` (next tab) and `Esc` work from the keyboard.

- **Default comparison**: without configuration, the source is the **Working tree** and the destination `main` (else `master`, else the current branch). **Set as default** keeps the current source and destination in `.relief/settings.json`; relief reads them back the next time it opens the repository. A range given at launch (`relief . A...B`) takes precedence and does not overwrite the saved choice.
- **Reading line**: at the top left of the map, a sentence says what the map shows and which commit really serves as the base, for example "what feat/promo-codes changes compared with main, since their common ancestor 4e1a9c2". It shows when the review opens, when you come back to it and at each change of range, then fades after 5 seconds or at the first gesture on the map. It comes back when hovering the comparison control.
- **`···→` / `→`**: the arrow between the source and the destination says how they are compared. `···→` starts from their common ancestor (range `destination...source`); `→` is a direct diff of the two trees (`destination..source`). A click on the arrow switches from one to the other. It is disabled when the source is the working tree.
- **⇄** swaps the source and the destination. It is disabled when the source is the working tree, which is always on the changes side.

Picking a source or a destination reloads the diff.

- **In the URL**: the range is kept in the `?range=` parameter. A link to `/?range=main...feat/promo-codes` reopens the same review.
- **At launch**: `relief . main...feat/promo-codes` opens that range directly. Without a range, the map shows the saved default comparison, by default the working tree against `main`.
- The diff follows the chosen range; the map itself keeps the repository as relief opened it.

## Compare each repository of a workspace

In a workspace, the range selector is replaced by one comparison per repository. Under the Review / Explore toggle, the **Comparisons per repository** button turns the left panel into a menu: one line per repository, `source` **merged into** `destination`, with the same pickers as for a single repository (the branches offered are those of that repository). Click a side to choose another branch, or the working tree for the source.

- A change only reads that repository again; the others are kept as they are, and the map and the diff follow.
- The change lasts for the session. **Set as default** on a line writes that repository's comparison in the workspace file (`source` and `destination`), where relief reads it back the next time.
- The **Back to the panel** button brings the usual panel back. The button is only in the Review mode of a workspace.

## Review changes in progress

Without a range (`relief .`), relief opens the saved default comparison, by default the working tree against `main`: that is how to review what an AI agent just wrote, before committing. When the range touches the working tree or the index, the **Reload** entry of the Settings menu reads the repository again, and relief also reloads by itself when its window gets the focus back. The selection, the zoom level and the "seen" state are kept; a node that disappeared is simply deselected. Ranges between two commits do not change and do not reload.

## Read the diff layer

Each box (system, module, file, symbol) carries the state of what it contains.

| Colour              | Meaning                                         |
| ------------------- | ----------------------------------------------- |
| Green               | **Added**                                       |
| Amber               | **Modified**                                    |
| Red, dashed outline | **Removed**                                     |
| Violet              | **Moved**; the old location stays drawn, dashed |

- **Intensity**: the bigger a change, the stronger the colour. Three degrees: up to 5 lines, up to 20 lines, beyond.
- **Tinted containers**: a module or a system takes the tint of its descendants, so you can spot where the diff is from afar, before zooming in.
- **Moved**: a moved file (renamed, for example `apps/web/utils/format.ts` to `packages/shared/money/format.ts`) shows once as moved, with its old location dashed. It is not counted as an addition plus a removal.
- **Format only**: a file carries the "format only" badge when its text is the same on both sides once the blanks (spaces, tabs, line breaks) are removed, or when a language relief analyses sees no symbol or link changed in it (comments then count for nothing). A file in a language relief does not analyse whose text really changes, a comment included, is not "format only": it stays visible as changed, with its text diff.

### Signature badges

A file or symbol whose public signature changes carries a badge:

- **breaking API**: a change incompatible for callers (removed parameter, different return type...).
- **API**: a change to the public signature that stays compatible with existing callers.
- **internal sig.**: a signature change on an internal, non-exported symbol.
- **format only**: see above.

### Dependencies

- **New**: green, animated.
- **Removed**: red, dashed.
- **Unchanged**: grey. The "Unchanged edges" layer hides them to keep only the dependencies the diff touches.

New and vanished couplings are shown as relief's core reports them: a new or removed arrow. The [Signals](#signals) section lists them between modules.

Calls from the front end to the API are dependencies too: a call through `fetch` or a wrapper (`httpPost("/checkout", ...)`) with a literal path is linked to the server route declared by `app.<verb>` or `router.<verb>`. The `:id` and `${...}` parameters act as wildcards. When the verb is unknown, the edge is marked heuristic. A `fetch` on a URL held in a variable produces no edge.

### The legend

A legend at the bottom left of the map recalls the colours: Added, Modified, Removed, Moved, New dependency, Removed dependency, Unchanged.

## The PR card

![The PR card at the top of the left sidebar](../../../assets/screens/en/review-card.png)

Under the Review / Explore switch, the **PR card** summarises the range:

- the comparison control, one frame in three boxes: **Source · merged**, the arrow (`···→`), **Destination**, and the swap button ⇄; **Set as default** is in the menu of a side;
- the number of files touched and the lines added (+) and removed (−) on the left, the number of commits of the range on the right;
- a stacked bar of the changed symbols by status, with its legend ("8 added · 9 modified…");
- the progress of the review (bar and "0 / 14 seen").

The sidebar is titled **My journey** while you review the PR, and **Exploration** in exploration mode. A bar stuck at the bottom of the sidebar shows the current entry of the reading order, with **Skip** and **✓ Seen, next** (`n`). The **Display** block (layout) is folded until you open it; the layers stay in the Layers menu.

## Overview: structural changes

![The structural changes, in the right panel](../../../assets/screens/en/review-overview.png)

With nothing selected, the right panel opens on **four tiles**: breaking signatures, violations introduced, new couplings, callers at risk, each with its count. A click on a tile keeps only that group in the list below; a second click removes the filter.

Below, the list gives what the PR changes, computed from the graph by relief's core (no AI summary):

- **Modified signatures**: each symbol whose signature changes, with a **breaking** or **compatible** badge, and its number of direct and transitive callers (for example "3 direct callers · 6 transitive").
- **Rule violations introduced**: the dependencies the range adds that a rule of `relief.config.yaml` forbids (see [Architecture rules](../rules/)). The violations that already existed on the base are listed apart, under **Rule violations already existing**. Without rules, these groups do not show.
- **Out of the diff, calls a breaking signature**: symbols the PR does not touch but which directly call a breaking signature, with a **tested** or **no test** badge. On acme-shop, `requireAuth` (tested) and `renewSubscriptions` (untested) call `SessionStore.refresh`.
- **Repeated changes**: three or more files that make the same change (same imports added or removed, same symbols added or removed) form a single row, for example "4 files: adds imports → src/util/helpers.ts". The ▸ button unfolds the list of the files of the group; clicking a file selects it.

Under the groups, a discreet **Format only** line names the files whose change is only formatting; added, removed and moved files are in the reading order. **Copy review** stays at the bottom of the overview.

Clicking a row selects its node and frames it on the map.

On the map, the first file of a group of repeated changes (the representative) stays normal and carries "×4 identical"; the other members are faded and their changed edges are folded into those of the representative, with a counter. Selecting a member unfolds it: its edges and badge come back.

## The inspector of a node

Selecting a node replaces the overview with the inspector:

- **Header**: the type, name, path, status (added, modified, removed, moved, unchanged), the `+` / `−` lines, and the actions **Mark seen**, **Seen, next** and **Center** (frames the node on the map).
- **Three figures**: direct callers, transitive callers, callers without a test.
- **Four tabs**, each with its count: **Diff**, **Impact**, **Dependencies** and **Details** (metrics, content, code). Only the chosen tab is shown.

The chosen tab **stays the same from one node to the next**, one remembered per mode: **Diff** by default in review, **Details** in exploration. The "where am I" line, the way back to the reading entry, **Add a note** and the rules stay above the tabs. The detached inspector window only has Dependencies and Details.

## Signals

![The Signals section of the left sidebar](../../../assets/screens/en/review-signals.png)

In the left sidebar, the **Look at first** section counts and lists, by decreasing gravity (breaking signature, introduced violation, caller at risk outside the diff, new coupling between modules). The first four are shown; **+ N more** unfolds the others. Clicking a signal selects and frames its element. Violations that already existed and removed couplings stay as discreet lines below. It lists:

- breaking signatures, with "N transitive callers · M without tests";
- new couplings between modules (+) and removed ones (−), for example `apps/web/components → packages/db/repos`. HTTP edges count too: on acme-shop, `apps/web/components → apps/api/routes` is added, making 4 new couplings;
- files ignored because only their formatting changes;
- the rule violations introduced by the range, then those that already existed (marked "existing"), each with the id of its rule.

Clicking a signature, a violation or an ignored file selects the node concerned.

## Layers

The **Layers** menu of the top bar (`Alt` + `L`), between Workspace and Settings, groups the display switches, some with a shortcut. It stays open while you flip several layers; `Esc` or a click outside closes it. In review:

- **Diff layer**: shows or hides the colours, badges, counters and the added or removed edges. Removed nodes stay drawn, without a mark.
- **Unchanged edges**: hides or shows the dependencies the diff does not touch. In review they are hidden by default (those of the selected node stay visible); in exploration they are shown. Your choice is remembered for each mode.
- **Tests**: off by default, the edges that start at a test file (a file under a `test`, `tests`, `__tests__`, `e2e` or `spec` folder, or named `*.test.*`, `*.spec.*` or `*.e2e.*`, and the modules that hold only tests) are not drawn, so that the code reads first. The test boxes stay on the map, dimmed. What they test carries a badge "tested by N" ("tested by N, M new" when reviewing a diff). Click the badge, or select a test, to draw its edges; switch the layer on to draw them all. Your choice is remembered.
- **PR focus** (key `f`): only the changed symbols and their direct neighbours (what they call and what calls them) stay sharp, with the boxes that hold them; the rest is faded. On acme-shop, `CheckoutPage` stays sharp, `LoginPage` (two hops from the nearest change) is faded.
- **Impact radius** (key `i`): see [Impact radius](#impact-radius).

![The Layers menu of the top bar](../../../assets/screens/en/review-layers.png)

## Read the code

![The structural diff of SessionStore.refresh, breaking signature](../../../assets/screens/en/review-diff-panel.png)

In "Review the PR" mode, selecting a changed symbol or file (click it on the map, or press `/` to search) opens its **structural diff** in the right panel:

- **Unified diff**: the removed (−) and added (+) lines between the base and the head of the chosen range, with the file's line numbers on both sides. An added symbol only has added lines, a removed symbol only removed lines. For a moved file, the base is read at its old location.
- **One block per symbol**: for a file, each symbol gets its own block, with its status (added, modified, removed, moved).
- **Format only**: for a "format only" file, the text diff is hidden ("58 text diff lines hidden: only the formatting changes"). The **Show the text diff anyway** button shows it. A changed file with no changed symbol (a language relief does not analyse) shows the text diff of the whole file straight away.
- **Signature**: when the signature changes, the panel shows the before and after, the **breaking** or **compatible** badge, the reason (for example "Return type widened (null possible)") and whether the symbol is part of the **public API** or **internal**.
- **expand** / **collapse**: the header button widens the right panel to read long lines.
- **Highlighting**: the diff is colored like the code in the node panel, keeping the green or red background of added and removed lines.
- **Context**: **Show N more lines above** and **below** each hunk unfold the code around the change; **Whole file** shows the entire file.
- **Side by side** / **Unified**: in the header of the widened panel, this choice is remembered. Side by side, the base is on the left and the head on the right.
- **Clickable identifiers**: in the diff and in the node panel's code, a call, a JSX render or an import whose target relief knows is a link. A click selects and frames the target on the map; `Ctrl` + click (`Cmd` on macOS) adds it to the history (arrows left of the breadcrumbs, `Alt` + `←` / `→`) without leaving what you are reading.

## Impact radius

Select a node (click it, or search with `/`): relief computes everything that depends on it, directly or step by step. On the map, reached nodes get a dashed orange outline, the rest is dimmed and the edges of the path turn orange. A closed box that contains reached nodes shows "⚡ n".

The **Impact radius** layer in the Layers menu (key `i`) turns this highlighting on or off.

In the node panel, the impact section gives:

- the direction: **Callers** (what depends on this node) or **Dependencies** (what it depends on);
- the **via HTTP** box, checked by default and remembered: a front-end call to an API route counts as a call. Unchecked, the impact stops at the boundary between services;
- the **Highlight depth** (`1`, `2`, `3` or `all`, remembered): the map only highlights the nodes reached up to that depth, and their outline fades with distance (direct callers are the strongest). The list is folded beyond it and says how many are left ("12 more at 3 hops and beyond"); the total count does not change;
- the count, the number of nodes without tests and the number of services reached;
- the list by depth ("Direct", "At 2 hops"…), each row marked **via HTTP**, **out of diff** (the range does not change the node) and **tested** or **no test**.

On acme-shop, `SessionStore.refresh` has 8 transitive callers via HTTP, 6 without.

![The Impact radius section of the panel, for SessionStore.refresh](../../../assets/screens/en/review-impact.png)

### Stay oriented outside the diff

Following a caller, then the caller's caller, quickly takes you out of the diff. In review, the inspector says where you are: **In the diff**, or for example "Out of the diff · caller 2 hops from `invoice.ts` (3/14)", the distance being counted from the current reading entry (the last one picked in the reading order, or with `n` / `p`).

**Back to entry 3/14** (the `r` key) selects and frames that entry again. Selecting an out-of-diff node from the impact list keeps the entry's radius shown.

An out-of-diff node is marked **verified** with `v`, like "seen" for a node of the diff. The impact list ticks it and counts "4/8 callers verified"; on the map it is dimmed with the "verified" badge. "Verified" is saved with "seen" but does not count in the diff's "x/y seen" progress.

## Reading order

The **Reading order** section lists the changes in the order to read them: a file comes after the files it depends on, so you never read a call before what it calls. Ties follow the path. Files that only change by their formatting and the old locations of moved files are left out.

Three modes:

- **File** (default): one changed file per row;
- **Symbol**: one changed function, class or type per row;
- **Commit**: the commits of the range, oldest first (see below).

In File mode the rows are grouped by system (`apps/api`, `packages/db`). Each row has a status dot, the file name alone with its folder below (the full path is the tooltip) and pills saying why to read it: breaking or changed signature, violation, new, removed, moved, and the number of lines added and removed. On acme-shop, the PR has 14 files, or 22 symbols.

A group of repeated changes is a single entry in the reading order, in File mode: the row of the representative carries "×4". When you mark the representative as seen, the section offers to mark the whole group.

![The Reading order section, in File mode](../../../assets/screens/en/review-reading-order.png)

## Read step by step

The **Step by step** checkbox, in the header of the Reading order section keeps only the current element and its direct neighbours sharp (what it calls and what calls it, with the boxes holding them). Everything else on the map, arrows included, fades to 10 %. The current element is the entry you just opened, else the first unseen entry; its row is marked in the list.

The **←** and **→** buttons (or the `p` and `n` keys, `n` also marking the entry seen) move to the previous or next entry, and the camera frames it and its neighbours. The setting is not kept from one session to the next. Turned off, the map goes back to normal and the selection stays.

## Replay commit by commit

In **Commit** mode, each row is a commit of the range: short SHA, message, "x/y seen" and, if any, the number of files without a structural change (formatting only). The files of the selected commit show below it, in reading order.

Click a commit to replay it: the map colors only its changes (nodes and edges) and frames its files. The diff panel then shows what that commit changed, even when several commits touch a file. Click the commit again, or **See all the commits**, to go back to the whole range. `n` marks the current commit's files seen, then moves to the next commit; `p` goes back to the previous one without marking anything.

"Seen" is the same as in File and Symbol modes: what you mark in a commit is seen everywhere.

![The Commit mode of the reading order, with a commit selected](../../../assets/screens/en/review-commits.png)

## Mark as seen

Tick a row's box, or use **Mark seen** and **Seen, next** in the inspector, or the bar at the bottom of the sidebar. With the keyboard:

- `n` ("Seen, next") marks the current entry seen, then opens the next unseen one; with no current entry, it opens the first unseen one;
- `p` goes back to the previous entry, without marking anything;
- `v` marks the selected entry seen (or unmarks it).

"Seen" is tracked by symbol. Marking a file marks all its changed symbols, and a file is seen when all its changed symbols are. If the file also changes outside its symbols (an import, for example), that part is one more entry to mark. So, in Symbol mode, marking `computeTotal` does not mark the whole of `invoice.ts`.

The progress ("1 / 14 seen") shows in the PR card. On the map, seen nodes are dimmed and boxes show "x/y seen".

The progress is saved per repository and per range in `.relief/state/review/` at the root of the repository (one file per range): it survives closing relief. For a bare or read-only repository, it goes to `~/.cache/relief/`. If no folder is available, relief says so and keeps the progress in memory until it closes.

## Annotations provided at launch

An agent, a script or a CI job can launch relief with points to review (`--annotations` and `--by`, see the [CLI reference](../cli/#annotations-from-an-agent-annotations-by)). relief shows them **as annotations, with their source**, in a colour of their own and a dashed frame: they are never mixed with the signals it computes, the reading order or your notes. relief does not check them.

The **Annotations** section of the left sidebar comes right after the PR card. Its title carries the source chip (for example `claude-code`) and the "x/y handled" counter; the tooltip of the chip gives the source, the origin (a file or standard input) and the time they were received. Below, the **Context** frame sums up the change as the source describes it (a click unfolds it), then the list of annotations in the order given: the first four, and **+ N more** for the rest.

Each row has a "handled" box, a kind (**to review**, **question**, **warning** or **note**), its text and its target: a file, a symbol, a folder, with the lines if any; "whole PR" without a target; "⚠ not found" when the path does not exist in the comparison. A click selects and frames the target, on the Diff tab.

Elsewhere:

- on the map, a dashed `❝ N` badge counts the annotations of a node that are not handled yet; it rolls up into collapsed boxes;
- in the inspector, an **Annotations** block under the header lists those of the node and of its content, each with its **Handled** button;
- in the diff, an annotation that targets lines is inserted under the last one, signed with its source; if that line is not displayed, it goes at the top of the block.

The **Annotations** switch of the **Layers** menu hides them. The "handled" state is saved with the "seen" progress of the comparison. **Copy review** leaves annotations out: they are not yours. The **Help** menu › **Launch relief from an agent…** recalls the command and the format.

## Review notes

Keep what you think while reading. In the inspector, **Add a note** (or the `c` key) opens a small form on the selected node (symbol, file, module) or on the selected edge. In the diff panel, the ✎ button that shows when hovering a line (or `c` on the hovered line) puts the note on the hunk's node, with the line number as a marker.

A note has a kind: **note**, **question** or **to fix**, and a state: open or settled.

On the map, a badge on the node counts its open notes, in the color of the most serious kind (to fix, then question, then note). It rolls up into collapsed boxes, like "x/y seen".

The **Notes** section of the left sidebar lists the notes, filterable by kind and state; a click selects and frames the node. A note whose node has gone (after a working-tree reload, for example) stays listed, marked "node gone".

Notes are saved with the "seen" progress, per repository and per range, in `.relief/state/review/`.

## Export the review

With nothing selected, **Copy review**, at the bottom of the overview in the right panel, copies a Markdown summary to the clipboard, ready to paste into the PR: the range, the progress ("1/14 seen"), the signals (breaking signatures, new couplings, introduced violations) and the open notes, grouped by file, each with `path:line`, its kind and its symbol. Settled notes are left out. The button shows "Copied" for a moment.
