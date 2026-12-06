---
title: 'Architecture rules'
description: 'Declare and check the allowed dependencies.'
---

Declare the forbidden dependencies; relief shows the ones a PR introduces.

![A violation selected: the offending arrow and its rule in the inspector](../../../assets/screens/en/rules-violation.png)

## Write the rules

Rules are declared in `relief.config.yaml`, at the root of the repository, versioned with the code:

```yaml
# relief.config.yaml
rules:
  - id: web-sans-db
    description: 'the front end never talks to the database directly'
    from: apps/web/**
    deny: packages/db/**
  - id: packages-sans-apps
    description: 'a shared library never depends on an app'
    from: packages/**
    deny: apps/**
```

| Field         | Role                                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------------------- |
| `id`          | Short name, unique                                                                                   |
| `description` | The sentence shown with a violation                                                                  |
| `from`        | The files concerned (glob)                                                                           |
| `deny`        | The files they must not depend on (glob)                                                             |
| `kinds`       | Optional: the kinds of dependencies checked (by default `imports`, `calls`, `references`, `renders`) |

In a glob, `*` stands for one path segment and `**` for any folders.

relief reads the file in the source of the comparison: the rules of a PR apply to that PR. If the file is invalid, relief gives the line and the column at fault.

## Read the violations

A dependency from a file of `from` to a file of `deny` is a violation:

- **introduced**: the PR adds it;
- **existing**: it was there before. It is debt, shown more quietly.

The **Architecture rules** section of the left bar gives the result of each rule.

![The Architecture rules section, on acme-shop](../../../assets/screens/en/rules-section.png)

- **Click a rule** to select the offending arrow: the inspector shows the rule and says whether the violation is introduced.
- On the map, an introduced violation is a red arrow marked `⚠ n`, and the boxes concerned carry the **⚠ archi** badge.
- **View the file** shows the `relief.config.yaml` read by relief.
- The **Architecture rules** layer of the **Layers** menu hides these marks.

Introduced violations also show in [Look at first](../review/#where-to-start).

## Other settings of the file

Ignore files, which then disappear from the map:

```yaml
exclude:
  - '**/generated/**'
  - '**/*.min.js'
```

Set the threshold of [logical coupling](../explore/#logical-coupling):

```yaml
co_change:
  min_commits: 3
```
