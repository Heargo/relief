---
title: "Règles d'architecture"
description: 'Déclarer et vérifier les dépendances permises.'
---

Déclarez les dépendances interdites ; relief montre celles qu'une PR introduit.

![Une violation sélectionnée : la flèche fautive et sa règle dans l'inspecteur](../../assets/screens/fr/rules-violation.png)

## Écrire les règles

Les règles se déclarent dans `relief.config.yaml`, à la racine du dépôt, versionné avec le code :

```yaml
# relief.config.yaml
rules:
  - id: web-sans-db
    description: 'le front ne parle jamais directement à la base'
    from: apps/web/**
    deny: packages/db/**
  - id: packages-sans-apps
    description: "une lib partagée ne dépend jamais d'une app"
    from: packages/**
    deny: apps/**
```

| Champ         | Rôle                                                                                                      |
| ------------- | --------------------------------------------------------------------------------------------------------- |
| `id`          | Nom court, unique                                                                                         |
| `description` | La phrase affichée avec une violation                                                                     |
| `from`        | Les fichiers concernés (glob)                                                                             |
| `deny`        | Les fichiers dont ils ne doivent pas dépendre (glob)                                                      |
| `kinds`       | Facultatif : les sortes de dépendances vérifiées (par défaut `imports`, `calls`, `references`, `renders`) |

Dans un glob, `*` remplace un segment de chemin et `**` n'importe quels dossiers.

relief lit le fichier dans la source de la comparaison : les règles d'une PR s'appliquent à cette PR. Si le fichier est invalide, relief donne la ligne et la colonne en cause.

## Lire les violations

Une dépendance d'un fichier de `from` vers un fichier de `deny` est une violation :

- **introduite** : c'est la PR qui l'ajoute ;
- **existante** : elle était là avant. C'est de la dette, montrée plus discrètement.

La section **Règles d'architecture** de la barre de gauche donne le bilan de chaque règle.

![La section Règles d'architecture, sur acme-shop](../../assets/screens/fr/rules-section.png)

- **Cliquez une règle** pour sélectionner la flèche fautive : l'inspecteur montre la règle et dit si la violation est introduite.
- Sur la carte, une violation introduite est une flèche rouge marquée `⚠ n`, et les boîtes concernées portent le badge **⚠ archi**.
- **Voir le fichier** affiche le `relief.config.yaml` lu par relief.
- Le calque **Règles d'architecture** du menu **Calques** masque ces marques.

Les violations introduites remontent aussi dans [À regarder d'abord](../review/#par-où-commencer).

## Autres réglages du fichier

Ignorer des fichiers, qui disparaissent alors de la carte :

```yaml
exclude:
  - '**/generated/**'
  - '**/*.min.js'
```

Régler le seuil du [couplage logique](../explore/#couplage-logique) :

```yaml
co_change:
  min_commits: 3
```
