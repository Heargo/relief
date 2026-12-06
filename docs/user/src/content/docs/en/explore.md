---
title: 'Explore a repo'
description: 'Understand an unfamiliar repository.'
---

The **Explore the repo** button, at the top of the left bar, shows the repository as it is, without a diff. Three questions guide the discovery: where the code starts, what it goes through, and where the risks are.

## Where the code starts

The **Entry points** section lists the doors of the repository.

![The Entry points section, in explore mode](../../../assets/screens/en/explore-entry-points.png)

| Group       | What relief puts there                        |
| ----------- | --------------------------------------------- |
| **Routes**  | The declared HTTP routes                      |
| **Pages**   | The components under a `pages/` folder        |
| **Jobs**    | The functions exported under a `jobs/` folder |
| **Scripts** | The packages that declare `scripts`           |
| **Main**    | The `main` of a Spring Boot application       |

The recognised frameworks are listed in [About](../about/#supported-languages).

## Follow a flow

Click an entry point: relief traces everything it depends on, step by step, down to external packages. The reached nodes are highlighted, the rest fades, and the **Impact** tab of the inspector lists them by depth.

![The flow of POST /checkout traced on the map](../../../assets/screens/en/explore-flow.png)

This is the [impact radius](../review/#impact-radius), in the **Dependencies** direction. In the **Callers** direction, it answers the other question: what do I break if I touch this?

## Hotspots: where to look first

The **Hotspots** section lists the six riskiest symbols of the repository.

![The Hotspots section, in explore mode](../../../assets/screens/en/explore-hotspots.png)

The risk combines three measures:

- **churn**: the number of commits of the last 90 days that touch the symbol;
- **complexity**: the number of paths in its code (`if`, loops, `&&`…);
- **tests**: a symbol that no test reaches counts double.

The **Details** tab of a node gives its metrics. The **Risk map** layer of the **Layers** menu colours the whole map by this risk.

## Logical coupling

Some files often change together without depending on each other in the code: a schema and its migrations, a file and its doc. The **Logical coupling** layer of the **Layers** menu links them with dotted lines.

It comes from the git history, not from the code: it works on any repository, whatever the language. Two files are coupled when at least 2 commits of the last 90 days modify them together; the threshold is set in [`relief.config.yaml`](../rules/#other-settings-of-the-file).

## Search

Search (`/`) works as in review: see [Search and find your way](../map/#search-and-find-your-way).
