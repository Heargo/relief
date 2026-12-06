---
title: 'Relire une PR'
description: 'Superposer le diff à la carte.'
---

relief superpose le diff à la carte : ce qui est ajouté, modifié, supprimé ou déplacé, et les dépendances qui apparaissent ou disparaissent.

![La carte au niveau Fichiers, avec le calque de diff](../../assets/screens/fr/review-map.png)

Une relecture tient en quatre gestes :

1. [choisir ce qu'on compare](#choisir-ce-quon-compare) ;
2. regarder [par où commencer](#par-où-commencer) ;
3. suivre l'[ordre de lecture](#suivre-lordre-de-lecture) en marquant ce qui est vu ;
4. vérifier l'[impact](#rayon-dimpact) de ce qui casse.

La bascule **Relire la PR / Explorer le repo**, en haut de la barre de gauche, passe de la relecture à l'[exploration](../explore/).

## Choisir ce qu'on compare

La comparaison se lit comme une pull request : la **source**, fusionnée dans la **destination**.

![Le contrôle de comparaison, avec la liste des destinations ouverte](../../assets/screens/fr/review-compare.png)

- Cliquez un côté (ou `h` pour la source, `b` pour la destination) pour choisir une branche, un tag ou un commit. La source peut aussi être l'**arbre de travail**.
- La flèche du milieu dit comment comparer : `···→` depuis l'ancêtre commun, comme une PR ; `→` en diff direct. Un clic bascule.
- **⇄** inverse les deux côtés.
- **Définir par défaut**, dans la liste d'un côté, garde la comparaison pour la prochaine ouverture du dépôt.

Sans réglage, relief compare l'arbre de travail à `main` (sinon `master`). C'est le moyen de relire ce que vous, ou un agent, venez d'écrire avant de commiter : relief recharge le diff quand sa fenêtre reprend le focus.

Depuis le terminal : `relief . --source ma-branche --into main` (voir la [référence CLI](../cli/)). Dans un [espace de travail](../workspace/#comparer-chaque-dépôt), chaque dépôt a sa propre comparaison.

## Lire le diff sur la carte

Chaque boîte porte la couleur de ce qu'elle contient. La légende reste en bas à gauche de la carte.

| Couleur          | Signification                                                 |
| ---------------- | ------------------------------------------------------------- |
| Vert             | **Ajouté**                                                    |
| Ambre            | **Modifié**                                                   |
| Rouge, pointillé | **Supprimé**                                                  |
| Violet           | **Déplacé** ; l'ancien emplacement reste dessiné en pointillé |

Plus un changement est gros, plus la couleur est marquée. Un module prend la teinte de ce qu'il contient : on repère le diff de loin, avant de zoomer.

Les flèches suivent le même code : vert pour une **nouvelle dépendance**, rouge pointillé pour une **dépendance retirée**. Les flèches inchangées sont masquées par défaut.

Un nœud dont la signature change porte un badge :

| Badge            | Signification                                                         |
| ---------------- | --------------------------------------------------------------------- |
| **API cassée**   | Changement incompatible pour les appelants                            |
| **API**          | Changement de signature publique, compatible                          |
| **sig. interne** | Changement de signature d'un symbole non exporté                      |
| **format seul**  | Seule la mise en forme change : le fichier sort de l'ordre de lecture |

## La carte de la PR

![La carte de la PR en haut de la barre de gauche](../../assets/screens/fr/review-card.png)

En haut de la barre de gauche, elle résume la comparaison : fichiers touchés, lignes ajoutées et supprimées, commits, répartition par statut, et votre progression (« 0 / 14 vus »).

## Par où commencer

### À regarder d'abord

![La section À regarder d'abord de la barre de gauche](../../assets/screens/fr/review-signals.png)

La section **À regarder d'abord** liste ce qui mérite votre attention, du plus grave au moins grave :

- les **signatures cassantes**, avec leur nombre d'appelants ;
- les **violations** de [règles d'architecture](../rules/) que la PR introduit ;
- les **appelants à risque** : du code hors du diff qui appelle une signature cassante ;
- les **nouveaux couplages** entre modules.

Un clic sélectionne l'élément et le cadre sur la carte.

### La vue d'ensemble

Sans sélection, l'inspecteur montre la **Vue d'ensemble** : quatre tuiles chiffrées, puis le détail par groupe. Un clic sur une tuile filtre la liste ; un clic sur une ligne sélectionne son nœud.

![La vue d'ensemble, dans le panneau de droite](../../assets/screens/fr/review-overview.png)

Tout est calculé depuis git et le graphe du code : rien n'est rédigé par une IA.

Quand trois fichiers ou plus font le même changement, relief les regroupe en une seule ligne (**Changements répétitifs**) : vous relisez le premier, et vous marquez le groupe.

## Suivre l'ordre de lecture

La section **Ordre de lecture** range les changements pour qu'on ne lise jamais un appel avant ce qu'il appelle.

![La section Ordre de lecture, en mode Fichier](../../assets/screens/fr/review-reading-order.png)

Trois modes : par **Fichier** (par défaut), par **Symbole**, ou par **Commit**. Les pastilles d'une ligne disent pourquoi la lire : signature cassante, violation, nouveau, déplacé…

### Marquer comme vu

La barre collée en bas du panneau montre l'entrée en cours.

![La barre de lecture, en bas de la barre de gauche](../../assets/screens/fr/review-reading-bar.png)

| Touche | Action                                                 |
| ------ | ------------------------------------------------------ |
| `n`    | **Vu, suivant** : marque l'entrée et ouvre la suivante |
| `p`    | Revenir à l'entrée précédente, sans rien marquer       |
| `v`    | Marquer (ou décocher) la sélection                     |

Sur la carte, ce qui est vu s'atténue et chaque boîte affiche « x/y vus ». La progression est enregistrée par comparaison : vous la retrouvez à la prochaine ouverture.

### Pas à pas

La case **Pas à pas** ne garde nets que l'entrée en cours et ses voisins directs ; le reste de la carte s'estompe. Pratique sur une grosse PR.

### Rejouer commit par commit

En mode **Commit**, cliquez un commit : la carte ne colore que ses changements, et le diff montre ce que ce commit a fait. **Voir tous les commits** revient à toute la comparaison.

![Le mode Commit de l'ordre de lecture, avec un commit sélectionné](../../assets/screens/fr/review-commits.png)

## Lire le code d'un changement

Sélectionnez un fichier ou un symbole changé : l'inspecteur s'ouvre sur son diff.

![L'inspecteur d'un symbole changé, onglet Diff](../../assets/screens/fr/review-inspector.png)

- **En-tête** : le statut, les lignes `+` / `−`, et les actions **Marquer vu**, **Vu, suivant** et **Centrer**.
- **Trois chiffres** : appelants directs, transitifs, et sans test.
- **Quatre onglets** : **Diff**, **Impact**, **Dépendances** et **Détails**. L'onglet choisi reste le même d'un nœud à l'autre.

Dans l'onglet **Diff** :

- quand la signature change, relief montre l'avant, l'après, et pourquoi le changement est **cassant** ou **compatible** ;
- **Afficher N lignes de plus** déplie le code autour du changement ; **Tout le fichier** montre le fichier entier ;
- une fois le panneau élargi (`«`), vous pouvez passer en **Côte à côte** ;
- un appel ou un import est un lien : un clic sélectionne sa cible sur la carte.

## Rayon d'impact

Sélectionnez un nœud : relief calcule tout ce qui dépend de lui, de proche en proche. Sur la carte, les nœuds atteints ont un contour orange pointillé et le reste s'estompe. La touche `i` active ou coupe ce surlignage.

![L'onglet Impact de l'inspecteur, pour SessionStore.refresh](../../assets/screens/fr/review-impact.png)

Dans l'onglet **Impact** :

- **Appelants** ou **Dépendances** : le sens du calcul ;
- **via HTTP** : compte un appel du front vers une route de l'API comme un appel ;
- **Profondeur surlignée** : jusqu'où la carte surligne (`1`, `2`, `3` ou `tout`) ;
- la liste par profondeur, chaque ligne marquée **hors diff** et **testé** ou **sans test**.

### Ne pas se perdre hors du diff

En suivant un appelant, puis l'appelant de l'appelant, on sort vite du diff. L'inspecteur dit où vous êtes, par exemple « Hors diff · appelant à 2 sauts de `invoice.ts` ».

- `r` revient à l'entrée de lecture en cours.
- `v` marque un nœud hors diff comme **vérifié** : la liste d'impact compte « 4/8 appelants vérifiés ».

## Calques

Le menu **Calques** de la barre du haut règle ce que dessine la carte. Il reste ouvert pendant que vous basculez plusieurs calques.

![Le menu Calques de la barre du haut](../../assets/screens/fr/review-layers.png)

| Calque                    | Effet                                                           |
| ------------------------- | --------------------------------------------------------------- |
| **Calque de diff**        | Affiche ou masque les couleurs et les badges du diff            |
| **Arêtes inchangées**     | Affiche aussi les dépendances que le diff ne touche pas         |
| **Tests**                 | Trace les flèches qui partent des fichiers de test              |
| **Focus PR** (`f`)        | Ne garde nets que les symboles changés et leurs voisins directs |
| **Rayon d'impact** (`i`)  | Surligne ce qui dépend du nœud sélectionné                      |
| **Règles d'architecture** | Affiche les [violations](../rules/)                             |
| **Annotations**           | Affiche les [annotations](#annotations-fournies-au-lancement)   |

Tant que le calque **Tests** est coupé, le code testé porte un badge « testé par N » : cliquez-le pour voir ses tests.

## Annotations fournies au lancement

Un agent, un script ou une CI peut lancer relief avec des points à relire (voir [Agents](../agents/) et la [référence CLI](../cli/#annotations)). relief les affiche à part, avec leur source : il ne les vérifie pas.

![La section Annotations de la barre de gauche](../../assets/screens/fr/review-annotations.png)

- La section **Annotations** donne la source, le **Contexte** du changement tel qu'elle le décrit, puis les annotations dans l'ordre fourni.
- Un clic sur une annotation sélectionne sa cible et ouvre son diff. Cochez-la une fois **traitée**.
- Sur la carte, un badge `❝ N` compte les annotations non traitées d'un nœud. Dans le diff, une annotation qui vise des lignes s'affiche sous ces lignes.

![Une annotation ouverte : sa cible sur la carte et dans l'inspecteur](../../assets/screens/fr/review-annotations-map.png)

## Notes de relecture

Gardez ce que vous pensez en lisant : **Ajouter une note** dans l'inspecteur (ou `c`) pose une note sur le nœud ou la flèche sélectionnés. Dans le diff, le bouton ✎ au survol d'une ligne la pose sur cette ligne.

![Le formulaire d'une note](../../assets/screens/fr/review-note-form.png)

Une note est une **note**, une **question** ou un point **à corriger**, ouverte ou réglée. La section **Notes** de la barre de gauche les liste ; sur la carte, un badge compte les notes ouvertes d'un nœud.

![La section Notes de la barre de gauche](../../assets/screens/fr/review-notes.png)

## Exporter la relecture

**Copier la relecture**, en bas de la vue d'ensemble, copie un résumé Markdown à coller dans la PR : la comparaison, votre progression, les signaux et vos notes ouvertes avec leur `chemin:ligne`. Le texte est en anglais, pour tous les relecteurs.
