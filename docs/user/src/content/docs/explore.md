---
title: 'Explorer un repo'
description: 'Comprendre un dépôt inconnu.'
---

Le bouton **Explorer le repo**, en haut de la barre de gauche, montre le dépôt tel qu'il est, sans diff. Trois questions guident la découverte : par où le code commence, ce qu'il traverse, et où sont les risques.

## Par où le code commence

La section **Points d'entrée** liste les portes du dépôt.

![La section Points d'entrée, en exploration](../../assets/screens/fr/explore-entry-points.png)

| Groupe      | Ce que relief y range                           |
| ----------- | ----------------------------------------------- |
| **Routes**  | Les routes HTTP déclarées                       |
| **Pages**   | Les composants sous un dossier `pages/`         |
| **Jobs**    | Les fonctions exportées sous un dossier `jobs/` |
| **Scripts** | Les packages qui déclarent des `scripts`        |
| **Main**    | Le `main` d'une application Spring Boot         |

Les frameworks reconnus sont listés dans [À propos](../about/#langages-supportés).

## Suivre un flux

Cliquez un point d'entrée : relief trace tout ce dont il dépend, de proche en proche, jusqu'aux paquets externes. Les nœuds atteints sont surlignés, le reste s'estompe, et l'onglet **Impact** de l'inspecteur les liste par profondeur.

![Le flux de POST /checkout tracé sur la carte](../../assets/screens/fr/explore-flow.png)

C'est le [rayon d'impact](../review/#rayon-dimpact), dans le sens **Dépendances**. Dans le sens **Appelants**, il répond à l'autre question : qu'est-ce que je casse si je touche à ceci ?

## Hotspots : où regarder en premier

La section **Hotspots** liste les six symboles les plus risqués du dépôt.

![La section Hotspots, en exploration](../../assets/screens/fr/explore-hotspots.png)

Le risque combine trois mesures :

- **churn** : le nombre de commits des 90 derniers jours qui touchent le symbole ;
- **complexité** : le nombre de chemins dans son code (`if`, boucles, `&&`…) ;
- **tests** : un symbole qu'aucun test n'atteint compte double.

L'onglet **Détails** d'un nœud donne ses métriques. Le calque **Carte de risque** du menu **Calques** colore toute la carte selon ce risque.

## Couplage logique

Certains fichiers changent souvent ensemble sans dépendre l'un de l'autre dans le code : un schéma et ses migrations, un fichier et sa doc. Le calque **Couplage logique** du menu **Calques** les relie en pointillés.

Il vient de l'historique git, pas du code : il marche sur n'importe quel dépôt, quel que soit le langage. Deux fichiers sont couplés quand au moins 2 commits des 90 derniers jours les modifient ensemble ; le seuil se règle dans [`relief.config.yaml`](../rules/#autres-réglages-du-fichier).

## Chercher

La recherche (`/`) marche comme en relecture : voir [Rechercher et se repérer](../map/#rechercher-et-se-repérer).
