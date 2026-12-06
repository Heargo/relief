---
title: 'Agents'
description: 'Le plugin Claude Code : une revue avec relief en fin de feature.'
---

Un agent qui vient d'écrire une feature sait ce qu'il a changé, ce dont il doute et ce qu'il n'a pas testé. Le plugin Claude Code de relief lui fait proposer une revue au bon moment, puis ouvrir relief sur la bonne comparaison avec ces points en [annotations](../review/#annotations-fournies-au-lancement).

## Installer le plugin

relief doit déjà être installé et sur le `PATH` (voir [Commencer](../getting-started/)). Puis, dans Claude Code :

```
/plugin marketplace add Heargo/relief
/plugin install relief@relief
```

Depuis un clone du dépôt, donnez son chemin à la place : `/plugin marketplace add ~/dev/relief`.

## Ce qu'il fait

Quand l'agent a fini une feature sur une branche (tout est commité, plus aucune tâche en cours), le plugin lui fait proposer une revue, en une question. Il ne lance rien sans votre accord, et ne repose pas la question pour le même commit.

Sur votre accord, il écrit le contexte du changement et cinq à dix points à relire, ses doutes et ce qu'il n'a pas testé en tête, puis lance relief :

```bash
relief . -s feat/promo-codes -i main --by claude-code --annotations -
```

Les annotations arrivent dans relief marquées de leur source, `claude-code`, à part de ce que relief calcule : relief ne les vérifie pas.

## À la demande

`/relief-review [destination]` lance la même revue sans attendre la fin de la feature, y compris sur des changements non commités.

## Régler ou désactiver

- `RELIEF_INTO=develop` : la branche de destination. Par défaut, la branche par défaut du dépôt distant, sinon `main` ou `master`.
- `RELIEF_PLUGIN_AUTO=0` : coupe la proposition automatique ; `/relief-review` reste disponible.
- `/plugin uninstall relief@relief` retire le plugin.

Le plugin ne pose qu'un marqueur par commit proposé, dans `.relief/state/plugin/`, ignoré par git comme le reste de `.relief/`.
