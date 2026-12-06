---
title: 'La carte'
description: 'Le dépôt vu comme une carte zoomable.'
---

![L'écran de la carte de relief](../../assets/screens/fr/map.png)

## L'écran

- **En haut** : les menus **Espace de travail**, **Calques**, **Paramètres** et **Aide**, puis la recherche.
- **À gauche** : votre parcours. La bascule **Relire la PR / Explorer le repo** choisit le mode ; dessous viennent les listes qui vous guident (signaux, ordre de lecture, points d'entrée…).
- **Au centre** : la carte.
- **À droite** : l'inspecteur, qui détaille ce que vous sélectionnez.

Le thème, la langue et la liste des raccourcis sont dans **Paramètres**.

### Ajuster les panneaux

- **Redimensionner** : glissez le bord d'un panneau. Un double-clic remet sa largeur par défaut.
- **Élargir** : le bouton `«` en haut de l'inspecteur l'agrandit pour lire du code.
- **Détacher** : le bouton ⧉ ouvre un panneau dans sa propre fenêtre, à poser sur un second écran (touches `j` pour le parcours, `d` pour l'inspecteur). La fenêtre détachée suit la principale ; la fermer remet le panneau en place.

## Se déplacer

| Geste                       | Effet                                     |
| --------------------------- | ----------------------------------------- |
| Glisser                     | Déplacer la carte                         |
| Molette, boutons `+` et `−` | Zoomer                                    |
| Double-clic sur une boîte   | La cadrer et l'ouvrir                     |
| Bouton `⤢`                  | Tout voir                                 |
| `Échap`                     | Désélectionner, puis remonter d'un niveau |

Une boîte s'ouvre d'elle-même quand elle devient assez grande à l'écran. Fermée, elle laisse deviner son contenu en silhouettes.

### Les niveaux

![Les boutons de niveau et de zoom, en bas à droite de la carte](../../assets/screens/fr/map-levels.png)

Les boutons en bas à droite, ou les touches `0` à `3`, vont droit à un niveau : **Système**, **Modules**, **Fichiers**, **Symboles**. Le code lui-même se lit dans l'inspecteur.

### La mini-carte

Dans un coin de la carte, elle montre tout le dépôt, le cadre de ce que vous voyez et les changements en points de couleur. Cliquez ou glissez dedans pour déplacer la vue ; son bouton la masque.

## Rechercher et se repérer

![Un symbole trouvé par la recherche, avec son fil d'Ariane](../../assets/screens/fr/map-search.png)

- **Rechercher** : `/`, puis une partie d'un nom de symbole, de fichier ou de module, ou un chemin. `Entrée` sélectionne le résultat et le cadre sur la carte.
- **Fil d'Ariane** : en haut à gauche de la carte, le chemin du nœud sélectionné. Un clic sur un ancêtre le sélectionne.
- **Précédent / suivant** : les deux flèches à gauche du fil d'Ariane, ou `Alt` + `←` / `→`, reviennent sur vos sélections, comme dans un navigateur.

## Inspecter un nœud

Cliquez une boîte : l'inspecteur la détaille.

![L'inspecteur d'un symbole](../../assets/screens/fr/map-inspector.png)

- **En-tête** : le type, le nom et le chemin. **Centrer** recadre le nœud sur la carte ; **Vue d'ensemble** (`Échap`) désélectionne.
- **Dépendances** : ce que le nœud utilise et ce qui l'utilise. Un clic sur une ligne sélectionne le nœud lié.
- **Détails** : ses métriques, son contenu et son code. Dans le code, un appel ou un import dont relief connaît la cible est un lien.

En relecture, l'inspecteur a aussi les onglets **Diff** et **Impact** : voir [Relire une PR](../review/#lire-le-code-dun-changement).

Sur la carte, les flèches du nœud sélectionné ressortent : les sortantes d'une couleur, les entrantes d'une autre. Le reste s'estompe.

## Lire les dépendances

Une flèche va de la boîte qui dépend vers celle dont elle dépend. Plus elle regroupe de liens (imports, appels, références), plus elle est épaisse.

- **Survolez** une flèche pour lire ses deux extrémités et son nombre de liens.
- **Cliquez-la** pour l'ouvrir dans l'inspecteur : ses liens un par un, et les endroits du code où le fichier source se sert de ce qu'il importe. Un clic sur une ligne ouvre le code à cet endroit.
- **Faisceaux** : quand plusieurs flèches entrent dans une boîte par le même côté, elles partagent un tronc qui porte leur nombre. Cliquez le tronc pour les lister.

![L'inspecteur d'une flèche : ses liens et leurs utilisations dans le code](../../assets/screens/fr/map-edge.png)

Les flèches sont agrégées au niveau affiché : au niveau Système, tous les liens de `apps/web` vers `packages/db` forment une seule flèche. Sélectionnez un fichier ou un symbole pour voir ses flèches descendre jusqu'aux symboles.

Trois interrupteurs du menu **Calques** règlent ce qui est dessiné :

| Interrupteur                         | Effet                                                             |
| ------------------------------------ | ----------------------------------------------------------------- |
| **Masquer les dépendances externes** | Retire les paquets tiers de la carte (actif par défaut)           |
| **Arêtes inchangées**                | En relecture, affiche aussi les flèches que le diff ne touche pas |
| **Étiquettes d'arête : toujours**    | Écrit le nombre de liens sur toutes les flèches                   |

### Pourquoi A dépend de B

Sélectionnez un premier nœud, puis `Maj` + clic sur un second : relief surligne le plus court chemin de dépendances du premier vers le second, et l'inspecteur le liste étape par étape. **Effacer le chemin** retire le surlignage.

## Ranger la carte

Le bloc **Affichage**, en bas de la barre de gauche, regroupe la disposition et les éléments masqués.

![Le bloc Affichage de la barre de gauche](../../assets/screens/fr/map-display.png)

- **Disposition** : **Moins de croisements** (par défaut) ordonne les boîtes pour que les flèches se croisent moins ; **Grille brute** les range par ordre alphabétique.
- **Ranger à la main** : glissez une boîte par son en-tête pour la déplacer parmi ses voisines, par exemple le front à gauche et l'API à droite. `Ctrl` + `Z` annule ; **Réinitialiser la disposition** revient à l'ordre automatique.
- **Masquer** : clic droit sur une boîte, puis **Masquer**, pour retirer un module généré ou d'outillage. La liste **Masqués** permet de le réafficher.

relief retient ces choix pour chaque dépôt.

## Carte de risque

Le calque **Carte de risque** du menu **Calques** colore chaque nœud selon son risque, en quatre teintes : voir [Hotspots](../explore/#hotspots--où-regarder-en-premier).

## Gros dépôts

Sur un gros dépôt, relief n'affiche pas tout d'un coup : les boîtes profondes restent fermées, avec le nombre de leurs enfants.

- Zoomer dans une boîte fermée charge son contenu.
- La recherche (`/`) couvre tout le dépôt, pas seulement ce qui est affiché.
- En relecture, la carte s'ouvre au niveau Fichiers, sur ce qui a changé.

## Raccourcis clavier

La touche `?` affiche cette liste dans l'application.

| Touche            | Action                                               |
| ----------------- | ---------------------------------------------------- |
| `0` à `3`         | Niveau : système, modules, fichiers, symboles        |
| `/`               | Rechercher                                           |
| `Échap`           | Désélectionner, puis remonter d'un niveau            |
| `Alt` + `←` / `→` | Sélection précédente / suivante                      |
| `n`               | Vu, suivant                                          |
| `p`               | Entrée précédente de l'ordre de lecture              |
| `v`               | Marquer la sélection comme vue                       |
| `r`               | Revenir à l'entrée de lecture en cours               |
| `c`               | Ajouter une note                                     |
| `h` / `b`         | Choisir la source / la destination de la comparaison |
| `f`               | Calque Focus PR                                      |
| `i`               | Calque Rayon d'impact                                |
| `j` / `d`         | Détacher ou rattacher le parcours / l'inspecteur     |
| `?`               | Afficher les raccourcis                              |
