---
title: 'The map'
description: 'The repository seen as a zoomable map.'
---

![The relief map screen](../../../assets/screens/en/map.png)

## The screen

- **At the top**: the **Workspace**, **Layers**, **Settings** and **Help** menus, then the search field.
- **On the left**: your journey. The **Review the PR / Explore the repo** switch picks the mode; below it come the lists that guide you (signals, reading order, entry points…).
- **In the center**: the map.
- **On the right**: the inspector, which details what you select.

The theme, the language and the list of shortcuts are in **Settings**.

### Adjust the panels

- **Resize**: drag the edge of a panel. A double-click restores its default width.
- **Widen**: the `«` button at the top of the inspector enlarges it to read code.
- **Detach**: the ⧉ button opens a panel in its own window, to put on a second screen (keys `j` for the journey, `d` for the inspector). The detached window follows the main one; closing it puts the panel back.

## Move around

| Gesture                    | Effect                         |
| -------------------------- | ------------------------------ |
| Drag                       | Move the map                   |
| Wheel, `+` and `−` buttons | Zoom                           |
| Double-click on a box      | Frame it and open it           |
| `⤢` button                 | See everything                 |
| `Esc`                      | Deselect, then go up one level |

A box opens by itself when it gets large enough on screen. Closed, it hints at its content with silhouettes.

### The levels

![The level and zoom buttons, at the bottom right of the map](../../../assets/screens/en/map-levels.png)

The buttons at the bottom right, or the keys `0` to `3`, go straight to a level: **System**, **Modules**, **Files**, **Symbols**. The code itself is read in the inspector.

### The minimap

In a corner of the map, it shows the whole repository, the frame of what you see and the changes as coloured dots. Click or drag in it to move the view; its button hides it.

## Search and find your way

![A symbol found by search, with its breadcrumbs](../../../assets/screens/en/map-search.png)

- **Search**: `/`, then part of the name of a symbol, a file or a module, or a path. `Enter` selects the result and frames it on the map.
- **Breadcrumbs**: at the top left of the map, the path of the selected node. A click on an ancestor selects it.
- **Back / forward**: the two arrows left of the breadcrumbs, or `Alt` + `←` / `→`, go back through your selections, as in a browser.

## Inspect a node

Click a box: the inspector details it.

![The inspector of a symbol](../../../assets/screens/en/map-inspector.png)

- **Header**: the type, the name and the path. **Center** frames the node on the map; **Overview** (`Esc`) deselects.
- **Dependencies**: what the node uses and what uses it. A click on a row selects the linked node.
- **Details**: its metrics, its content and its code. In the code, a call or an import whose target relief knows is a link.

In review, the inspector also has the **Diff** and **Impact** tabs: see [Review a PR](../review/#read-the-code-of-a-change).

On the map, the arrows of the selected node stand out: outgoing ones in one colour, incoming ones in another. The rest fades.

## Read the dependencies

An arrow goes from the box that depends to the one it depends on. The more links it groups (imports, calls, references), the thicker it is.

- **Hover** an arrow to read its two ends and its number of links.
- **Click it** to open it in the inspector: its links one by one, and the places in the code where the source file uses what it imports. A click on a line opens the code there.
- **Bundles**: when several arrows enter a box by the same side, they share a trunk that carries their count. Click the trunk to list them.

![The inspector of an arrow: its links and their usages in the code](../../../assets/screens/en/map-edge.png)

Arrows are aggregated at the level shown: at the System level, all the links from `apps/web` to `packages/db` form a single arrow. Select a file or a symbol to see its arrows go down to the symbols.

Three switches of the **Layers** menu set what is drawn:

| Switch                         | Effect                                                    |
| ------------------------------ | --------------------------------------------------------- |
| **Hide external dependencies** | Removes third-party packages from the map (on by default) |
| **Unchanged edges**            | In review, also shows the arrows the diff does not touch  |
| **Edge labels: always**        | Writes the number of links on every arrow                 |

### Why A depends on B

Select a first node, then `Shift` + click a second one: relief highlights the shortest dependency path from the first to the second, and the inspector lists it step by step. **Clear the path** removes the highlight.

## Arrange the map

The **Display** block, at the bottom of the left bar, groups the layout and the hidden elements.

![The Display block of the left bar](../../../assets/screens/en/map-display.png)

- **Layout**: **Fewer crossings** (the default) orders the boxes so that arrows cross less; **Raw grid** sorts them alphabetically.
- **Arrange by hand**: drag a box by its header to move it among its neighbours, for example the front end on the left and the API on the right. `Ctrl` + `Z` undoes; **Reset layout** goes back to the automatic order.
- **Hide**: right-click a box, then **Hide**, to remove a generated or tooling module. The **Hidden** list lets you show it again.

relief remembers these choices for each repository.

## Risk map

The **Risk map** layer of the **Layers** menu colours each node by its risk, in four shades: see [Hotspots](../explore/#hotspots-where-to-look-first).

## Large repositories

On a large repository, relief does not show everything at once: deep boxes stay closed, with the number of their children.

- Zooming into a closed box loads its content.
- Search (`/`) covers the whole repository, not only what is shown.
- In review, the map opens at the Files level, on what changed.

## Keyboard shortcuts

The `?` key shows this list in the app.

| Key               | Action                                              |
| ----------------- | --------------------------------------------------- |
| `0` to `3`        | Level: system, modules, files, symbols              |
| `/`               | Search                                              |
| `Esc`             | Deselect, then go up one level                      |
| `Alt` + `←` / `→` | Previous / next selection                           |
| `n`               | Seen, next                                          |
| `p`               | Previous entry of the reading order                 |
| `v`               | Mark the selection as seen                          |
| `r`               | Go back to the current reading entry                |
| `c`               | Add a note                                          |
| `h` / `b`         | Pick the source / the destination of the comparison |
| `f`               | PR focus layer                                      |
| `i`               | Impact radius layer                                 |
| `j` / `d`         | Detach or reattach the journey / the inspector      |
| `?`               | Show the shortcuts                                  |
