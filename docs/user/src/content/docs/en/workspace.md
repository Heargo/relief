---
title: 'Workspace'
description: 'Read several repositories together: create a workspace, add repositories to it, label them, compare them, follow the arrows between repositories.'
---

A workspace groups several repositories (a front end, an API, a shared library) to review on a single map a change that crosses them.

![A workspace of two repositories, web and api, at the Repos level](../../../assets/screens/en/workspace-map.png)

## Create a workspace

1. Run `relief` without an argument.
2. On the welcome screen, click **Create a workspace…** and choose a folder.
3. In the **Workspace** menu, **Add a repository to the workspace…**: repeat for each repository.

relief creates in this folder a `<name>.relief.json` file ([its format](#the-workspace-file)) and a `.relief/` folder. It writes nothing in your repositories.

A repository is already open? **Workspace** › **Open this repository as a workspace** creates the workspace around it.

To reopen a workspace: **Open a workspace…**, the recents of the welcome screen, or `relief ~/code/shop` from the terminal.

## The map of a workspace

The map gets a **Repos** level above the others: each repository is a box with its name, its branch and its labels. A double-click goes into the repository.

Two kinds of arrows link repositories:

- a **package import**: a repository imports a package that another repository of the workspace publishes;
- an **HTTP call**: a call such as `fetch("/orders")` is linked to the `GET /orders` route declared in another repository.

Click an arrow to list its links. Search (`/`), the code, the diff and the [impact](../review/#impact-radius) cover every repository: a route change reaches its callers in the other repositories.

## Label the repositories

At the top of the left bar, each repository has a **+** button: pick `front`, `back`, `ops` or `tools`. At the **Repos** level, the map then arranges the repositories in lanes by label.

**Filter by label**, in the **Display** block, only keeps the repositories of the labels you pick.

## Compare each repository

Each repository has its own comparison: by default, its working tree against `main`. The **Comparisons per repository** button lists them, one row per repository.

![The Comparisons per repository menu, one row per repository](../../../assets/screens/en/workspace-comparisons.png)

- Click a side to pick another branch: only this repository is read again.
- **Set as default** keeps the comparison of the row in the workspace file.

From the terminal, a single command sets every repository: see [Several repositories](../cli/#several-repositories).

## See what changes

In review, relief sorts the repositories: **touched** (they have changes), **linked** (no change, but an arrow to a touched repository) or **unlinked**.

![A workspace in review: web is touched, api is linked](../../../assets/screens/en/workspace-scope.png)

- The map shows the touched and linked repositories by default. A linked repository has a dotted border.
- The **On the map** selector changes the scope: **Touched**, **+ linked** or **All**.
- A click on a repository of the list frames it.

The reading order and the signals cover the whole workspace. In **Commit** mode, commits are listed repository by repository: there is no common order between repositories.

## The workspace file

`<name>.relief.json` can be versioned and written by hand:

```json
{
  "labels": ["qa"],
  "repos": [
    {
      "name": "api",
      "path": "../api",
      "labels": ["back"],
      "source": "WORKTREE",
      "destination": "main"
    }
  ]
}
```

| Field                   | Role                                                                          |
| ----------------------- | ----------------------------------------------------------------------------- |
| `name`                  | Name of the repository in the workspace, unique (by default, its folder name) |
| `path`                  | Folder of the repository, relative to the file or absolute                    |
| `labels` (repository)   | Its labels, optional                                                          |
| `source`, `destination` | Its default comparison (`WORKTREE` and `main` when absent)                    |
| `labels` (top level)    | Your own labels, on top of `front`, `back`, `ops`, `tools`                    |

## Limits

- [Architecture rules](../rules/) are not evaluated in a workspace.
- There is no common comparison: it is set repository by repository.
