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

À la fin de chaque tour de l'agent, le plugin fait une vérification rapide, sans réseau. Il ne dit rien tant que tout ceci n'est pas vrai :

- `relief` est sur le `PATH` et le dossier est un dépôt git ;
- la branche courante n'est pas la branche de destination et a au moins un commit de plus qu'elle ;
- tout est commité ;
- la liste de tâches de l'agent n'a plus de tâche en attente ou en cours ;
- la revue n'a pas déjà été proposée pour ce commit.

L'agent vérifie alors lui-même qu'il ne reste rien à faire pour la feature, le correctif ou la tâche en cours : ce que vous avez demandé, les critères du ticket, les `TODO` laissés dans le diff, les tests qu'il sait en échec. S'il reste quelque chose, il le dit en une ligne. Sinon, il vous propose la revue, en une question, sans rien lancer.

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
