# C06 Espace de travail temporaire depuis plusieurs dossiers

Status: needs-info
Type: task
Blocked by: C05
UI: non
Doc: docs/user `cli`, `workspace` (FR/EN)

Proposé à l'utilisateur le 2026-11-30 avec C05, sans réponse encore : faut-il pouvoir ouvrir plusieurs dépôts ensemble sans créer de fichier `.relief.json` ?

## Comportement proposé

```bash
relief ~/dev/web ~/dev/api -s feat/order-total -i main
relief ~/dev/web=feat/order-total:main ~/dev/api=feature/ORD-142:develop
```

- Plusieurs chemins de dépôts ouvrent un espace de travail temporaire, nommé d'après les dossiers ; rien n'est écrit sur le disque (ni fichier d'espace, ni données d'espace).
- `CHEMIN=SOURCE[:DESTINATION]` donne la comparaison d'un dépôt, avec les mêmes règles que `--repo` de C05.
- Le menu **Espace de travail** propose d'enregistrer cet espace (crée le `.relief.json`).

## À trancher avec l'utilisateur

- Le veut-il, ou les espaces avec fichier suffisent-ils ?
- Où vont les index des dépôts d'un espace temporaire (`.relief/` de chaque dépôt, comme en monodépôt ?).

## Critères d'acceptation

À écrire une fois les points ci-dessus tranchés.
