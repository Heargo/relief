# Reprise : intégrer les maquettes v3 à v6 dans la maquette interactive

Demande (2026-11-30) : les maquettes `docs/product/maquette/v3.html` à `v6.html` ne sont pas dans la maquette interactive `index.html`, et l'app en diverge. D'abord corriger la maquette interactive, puis aligner l'app.

## Fait dans `docs/product/maquette/index.html` (non commité, pas encore testé)

- CSS ajouté avant `</style>` : v3 (`.cmp`, `.rside`, `.rmenu`, `.readline`), v4 (`.phd`, `.pscroll`, `.pill`, `.prmeta`, `.stack`, `.att`, nouvelle grille `.ro li`, `.sticky`, `.fold`, `.rhead`, `.tiles`, `.ihead`, `.facts`, `.tabs`, `.dep2`), v5 (`.grip`, `.dragph`, `.droptarget`, `.dragghost`, `.manualtag`, `.newtag`, `.crumbs .perso`, `.undo`), v6 (`.det-l` / `.det-r`, `.rail`, `.detbtn`, `.sync`, `body.detached`).
- HTML : sélecteur `#refsel` retiré de la barre du haut ; `#readline` et `#undo` ajoutés dans la carte ; aide : glisser un en-tête, Ctrl Z, `j` / `d`.
- JS v5 fait : `ORDER` (localStorage `relief.order`), `applyOrder`, `placeTopManual`, `placeTop`, `doLayout` qui applique l'ordre ; puces dans `nodeContent` ; `dragph` / `droptarget` dans `nodeClass` ; arêtes de la boîte glissée masquées dans `renderEdges` ; « Disposition personnelle · Réinitialiser » dans `renderCrumbs` ; bloc glisser (`BOXDRAG`, `startBoxDrag`, `moveBoxDrag`, `endBoxDrag`, `animateRelayout`, `undoMove`, `resetOrder`, `showUndo`) dans le mousedown/mousemove/mouseup de la carte ; le mouseup appelle `hideReadline()`.

## Écrit mais PAS encore collé dans index.html

Copiés dans `.scratch/left.js` et `.scratch/right.js` (aussi dans le scratchpad de la session) :
- `/tmp/claude-1000/-home-hugo-dev-relief/58704b5a-280c-4323-ae6e-e1dcdd651497/scratchpad/left.js` : remplace dans index.html tout le bloc de `function alerts(){` jusqu'à la ligne juste avant `function setMode(m){` (contient signaux v4, comparaison v3 `RANGE`/`cmpHTML`/`showReadline`, ordre de lecture + barre collée, `renderSide`, `rulesHTML`, `layoutHTML` avec « Réinitialiser la disposition », `setLayout`, `layersHTML`, `onSideClick`, `onSideHover`, `fitFiles`). Garder `prStats` (au-dessus d'`alerts`).
- `.../scratchpad/right.js` : remplace de `function renderRight(){` jusqu'à juste avant le commentaire `RELECTURE : vu / suivant` (vue d'ensemble en tuiles, inspecteur en onglets Diff / Impact / Dépendances / Détails, `edgePanel`, `onRightClick`, puis v6 `DET`, `detach`, `reattach` avec `window.open`). Garder `codeHTML`, `placeholder`, `fineIO`, `edgeRow` (au-dessus de `renderRight`).

## Reste à faire

1. Coller left.js et right.js aux bons endroits (script Python par marqueurs).
2. Supprimer la ligne `$('#refsel').onchange=...` (l'élément n'existe plus : sinon erreur JS).
3. Transformer le gestionnaire `window.addEventListener('keydown', …)` en fonction nommée `onKey(e)` (utilisée par la fenêtre détachée) ; `n` = « Vu, suivant » (`seenAndNext()`, choix v4), `p` = précédent ; retirer les alias `j`/`k` ; `j` = détacher / rattacher le parcours, `d` = l'inspecteur ; Ctrl+Z = `undoMove()`.
4. `computeFocus` : si `STEP` (case « Pas à pas ») et un nœud sélectionné, `FOCUS` = l'élément en cours et ses voisins directs.
5. `setMode` : `showReadline()` en relecture, `hideReadline()` en exploration ; à l'init, appeler `showReadline()` après `refresh()`.
6. Vérifier dans le navigateur (console sans erreur, les quatre parcours v3 à v6, thème clair et sombre), puis commiter `docs(product): …`.
7. Ensuite : comparer l'app à la maquette mise à jour et écrire des tickets pour les écarts. v4 n'a pas de ticket ni de validation enregistrée. Choix faits ici, à faire valider : le contrôle de v3 est placé dans la carte de la PR (panneau gauche) comme dans l'app ; les calques sont dans « Affichage » replié ; `n` marque vu puis avance (v4, différent de l'app actuelle).
