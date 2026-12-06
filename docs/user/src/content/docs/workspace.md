---
title: 'Espace de travail'
description: 'Lire plusieurs dépôts ensemble : créer un espace, y ajouter des dépôts, les étiqueter, les comparer, suivre les flèches entre dépôts.'
---

Un espace de travail regroupe plusieurs dépôts (un front, une API, une bibliothèque partagée) pour relire sur une seule carte un changement qui les traverse.

![Un espace de deux dépôts, web et api, au niveau Dépôts](../../assets/screens/fr/workspace-map.png)

## Créer un espace

1. Lancez `relief` sans argument.
2. Sur l'écran d'accueil, cliquez **Créer un espace de travail…** et choisissez un dossier.
3. Dans le menu **Espace de travail**, **Ajouter un dépôt à l'espace…** : répétez pour chaque dépôt.

relief crée dans ce dossier un fichier `<nom>.relief.json` ([son format](#le-fichier-despace)) et un dossier `.relief/`. Il n'écrit rien dans vos dépôts.

Vous avez déjà un dépôt ouvert ? **Espace de travail** › **Ouvrir ce dépôt comme espace de travail** crée l'espace autour de lui.

Pour rouvrir un espace : **Ouvrir un espace de travail…**, les récents de l'accueil, ou `relief ~/code/boutique` depuis le terminal.

## La carte d'un espace

La carte gagne un niveau **Dépôts** au-dessus des autres : chaque dépôt est une boîte avec son nom, sa branche et ses étiquettes. Un double-clic entre dans le dépôt.

Deux sortes de flèches relient les dépôts :

- un **import de paquet** : un dépôt importe un paquet qu'un autre dépôt de l'espace publie ;
- un **appel HTTP** : un appel comme `fetch("/orders")` est relié à la route `GET /orders` déclarée dans un autre dépôt.

Cliquez une flèche pour lister ses liens. La recherche (`/`), le code, le diff et l'[impact](../review/#rayon-dimpact) couvrent tous les dépôts : un changement de route atteint ses appelants dans les autres dépôts.

## Étiqueter les dépôts

En haut de la barre de gauche, chaque dépôt a un bouton **+** : choisissez `front`, `back`, `ops` ou `tools`. Au niveau **Dépôts**, la carte range alors les dépôts en couloirs par étiquette.

**Filtrer par étiquette**, dans le bloc **Affichage**, ne garde que les dépôts des étiquettes choisies.

## Comparer chaque dépôt

Chaque dépôt a sa propre comparaison : par défaut, son arbre de travail contre `main`. Le bouton **Comparaisons par dépôt** les liste, une ligne par dépôt.

![Le menu Comparaisons par dépôt, une ligne par dépôt](../../assets/screens/fr/workspace-comparisons.png)

- Cliquez un côté pour choisir une autre branche : seul ce dépôt est relu.
- **Définir par défaut** garde la comparaison de la ligne dans le fichier d'espace.

Depuis le terminal, une seule commande règle tous les dépôts : voir [Plusieurs dépôts](../cli/#plusieurs-dépôts).

## Voir ce qui change

En relecture, relief classe les dépôts : **touchés** (ils ont des changements), **liés** (aucun changement, mais une flèche vers un dépôt touché) ou **sans lien**.

![Un espace en relecture : web est touché, api est lié](../../assets/screens/fr/workspace-scope.png)

- La carte montre par défaut les dépôts touchés et liés. Un dépôt lié a un bord en pointillés.
- Le sélecteur **Sur la carte** change la portée : **Touchés**, **+ liés** ou **Tous**.
- Un clic sur un dépôt de la liste le cadre.

L'ordre de lecture et les signaux portent sur l'ensemble. En mode **Commit**, les commits sont listés dépôt par dépôt : il n'y a pas d'ordre commun entre dépôts.

## Le fichier d'espace

`<nom>.relief.json` se versionne et s'écrit à la main :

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

| Champ                     | Rôle                                                               |
| ------------------------- | ------------------------------------------------------------------ |
| `name`                    | Nom du dépôt dans l'espace, unique (par défaut, celui du dossier)  |
| `path`                    | Dossier du dépôt, relatif au fichier ou absolu                     |
| `labels` (dépôt)          | Ses étiquettes, facultatif                                         |
| `source`, `destination`   | Sa comparaison par défaut (`WORKTREE` et `main` si absents)        |
| `labels` (premier niveau) | Vos propres étiquettes, en plus de `front`, `back`, `ops`, `tools` |

## Limites

- Les [règles d'architecture](../rules/) ne sont pas évaluées dans un espace.
- Il n'y a pas de comparaison commune : elle se règle dépôt par dépôt.
