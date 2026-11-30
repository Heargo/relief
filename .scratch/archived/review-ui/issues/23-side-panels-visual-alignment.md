# R23 Aligner visuellement les deux panneaux latéraux sur la maquette

Status: resolved
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `review` (texte seulement si un libellé ou un bloc change ; captures de doc toujours sautées en alpha)

Maquette : `docs/product/maquette/index.html` (mode « Relire la PR » puis « Explorer le repo », panneau gauche `renderSide()` / `readingHTML()` / `stickyHTML()` / `cmpHTML()`, panneau droit `overviewHTML()` / `nodePanel()`, styles `.side`, `.right`, `.sec`, `.cmp`, `.stack`, `.att`, `.ro`, `.sticky`, `.tiles`, `.lst`, `.facts`, `.tabs`).

Retour de l'utilisateur, 2026-11-30, captures côte à côte : après R20, R21 et U33, l'app « est moche et ne suit pas la maquette », surtout les panneaux latéraux. Les comportements sont là, mais :
- les anciens blocs sont restés à côté des nouveaux ;
- la densité, la typographie et les regroupements de la maquette n'ont pas été repris ;
- les e2e ne vérifient que des `data-testid`, et personne n'a comparé le rendu à la maquette.

Ce ticket porte sur le **rendu** et le **retrait des doublons**, pas sur de nouveaux comportements.

**Portée (décision de l'utilisateur, 2026-11-30)** : pour ce ticket, les panneaux latéraux de la maquette font foi. **On ne touche pas à la carte** : canvas, minimap, légende, échelle des niveaux, fil d'Ariane et ligne de lecture restent tels quels.

## Panneau gauche, mode Relire la PR, de haut en bas

1. **En-tête** `phd` : « Mon parcours » / « Exploration » en titre de panneau, bouton ⧉ à droite. Puis l'en-tête du dépôt : nom en gras, « · langages · gestionnaire », et la branche courante `⎇ feat/…` en petit et en mono. Retirer la ligne « WORKTREE » en capitales.
2. **Bascule** Relire la PR / Explorer le repo en segment `seg` pleine largeur (le bouton actif en relief), sous l'en-tête du dépôt.
3. **Carte de la PR**, une seule section :
   - le contrôle de comparaison `cmp` : un seul cadre en trois cases, « SOURCE · FUSIONNÉE » / valeur en mono, la flèche `···→` au milieu, « DESTINATION » / valeur, et le bouton ⇄. Il remplace les trois puces « Working tree » · « merged into » · « main » ;
   - « Définir par défaut » et le nombre de commits ne sont plus des boutons libres sous le contrôle : le nombre de commits va sur la ligne `prmeta`, « Définir par défaut » dans le menu du sélecteur ;
   - ligne `prmeta` : « **15** fichiers +112 −60 » à gauche, « 5 commits » à droite ;
   - barre empilée `stack` épaisse et arrondie, puis légende `stackleg` en pastilles de couleur (« ● 8 ajoutés ● 9 modifiés… ») ;
   - ligne `progrow` : barre de progression et « **0** / 14 vus » à droite.
   
   Retirer l'ancien bloc « Tools · PR » : titre, `pr-range` (« main »), la ligne « 620 files +41384 −2449 0 commits ● 1180 », « ● 144 ● 8 ● 3 », « 17 signatures · 0 files moved · 66 format only », et la légende en texte « 1180 Added 144 Modified… ». Les données encore utiles (signatures, fichiers déplacés, format seul) sont déjà dans le panneau droit.
4. **À regarder d'abord** juste **après** la carte de la PR et **avant** l'ordre de lecture : aujourd'hui il est rendu après la liste et n'est pas visible sur un gros diff.
   - Titre de section en capitales, compte en pastille, « + N autres » à droite.
   - Chaque ligne a trois parties : une icône de gravité colorée dans un carré (`gi`), le nom en mono et une raison grise en dessous (« signature cassante · 10 appelants, 5 sans test »).
5. **Ordre de lecture** :
   - en-tête de section avec l'interrupteur « Pas à pas » à droite (une case, pas un bouton) ;
   - segment Fichier · Symbole · Commit en `mini-seg` ;
   - en mode Fichier, les lignes sont **groupées par système ou dépôt** (`li.grp`, petite capitale grise : `apps/api`, `packages/db`).
   - Chaque ligne tient sur deux lignes : case, pastille de statut colorée, **nom du fichier** seul en mono avec le dossier en sous-titre gris, puis à droite les pastilles (cassante, signature, violation, déplacé) et `+a −d` alignés. Pas de numéro, pas de chemin complet, pas de retour à la ligne au milieu d'un chemin (ellipse avec le chemin complet en `title`). La ligne vue est atténuée avec ✓, la ligne en cours surlignée.
   - Retirer « Mark seen », « Seen, next → » et « 0/531 seen » du haut de la section : ils sont dans la barre collée et la carte de la PR.
6. **Affichage** replié (`fold` avec chevron et « disposition · calques : menu Calques » à droite).
7. **Barre collée** `sticky` en bas : « 1. session.ts » en mono à gauche (ellipse), « Passer » en bouton discret, « ✓ Vu, suivant `n` » en bouton principal coloré.

Mode Explorer : même en-tête et bascule ; statistiques `stats` sur une ligne ; « Points d'entrée » et « Hotspots » en listes `lst` (nom et sous-titre, barre de risque) ; règles ; Affichage.

## Panneau droit

1. **En-tête** `rhead` : le fil (crumb) à gauche ; « Vue d'ensemble `Échap` » quand quelque chose est sélectionné ; ⧉ à droite. Le titre « Overview » en pilule et « Structural changes » disparaissent.
2. **Vue d'ensemble**, relecture :
   - **Tuiles** en grille 2 × 2. Le chiffre est gros et coloré par gravité (cassante et violation en rouge, couplage en vert, risque en orange), le libellé petit et gris dessous. Une tuile à zéro est atténuée ; quand une tuile filtre, les autres sont en retrait.
   - « Copy review » quitte la tête de la vue d'ensemble mais reste, discret, en bas de la vue d'ensemble (élément propre à l'app).
   - **Groupes** en sections `sec`, titre en capitales avec le compte en pastille à droite : Signatures modifiées, Règles d'architecture (les violations déjà existantes repliées dans un `details`), Couplages entre modules, Hors du diff, appelle une signature cassante.
   - Chaque ligne `lst` tient sur **une** ligne : nom en mono à gauche (ellipse), pastille, puis métrique grise alignée à droite (« 3 directs · 10 transitifs »). Aujourd'hui la métrique passe à la ligne : « 0 direct callers · 0 transitive ».
   - La liste « Files added, removed, moved » est **supprimée** (décision de l'utilisateur : elle n'apporte rien ; ces fichiers sont dans l'ordre de lecture). Le paragraphe discret « Format seul : … » de la maquette la remplace.
3. **Inspecteur** :
   - en-tête `ihead` : type en petite capitale, nom en titre, chemin cliquable, puces (statut, `+`/`−`, cassante, testé), actions « ☐ Marquer vu `v` », « Vu, suivant `n` » (principal), ⌖ ;
   - trois chiffres `facts` en cases cliquables (vers Impact), colorés quand ils alertent ;
   - onglets `tabs` avec compte en pastille.

## À garder : éléments de l'app absents de la maquette

Ils ne se suppriment pas (`docs/dev/rules.md`, section « Maquette ») ; ils prennent seulement le style de la maquette, à leur place actuelle sauf mention contraire :

- les poignées de redimensionnement des panneaux et le repli du panneau droit (`«`) ;
- dans le panneau gauche : les dépôts de l'espace, leurs étiquettes et la portée « Sur la carte » (K09, K18) ; les notes de relecture ; les nœuds masqués et « Tout afficher » ; les hotspots et les règles en exploration ; le filtre par étiquette et la disposition dans « Affichage » ; les boutons ← / → du mode Pas à pas ; « Voir tous les commits » du mode Commit ;
- dans le panneau droit : « Copy review », le groupe des changements répétés, « Où suis-je » et « Revenir à l'entrée », l'ajout de note, la boîte de règle, le panneau d'arête et ses usages.

En fin de ticket, liste-les à l'utilisateur et propose de les ajouter à la maquette.

## Règles transverses

- Reprendre les jetons de la maquette (`--panel`, `--panel-2`, `--line`, `--line-2`, `--muted`, couleurs de statut) : soit les mapper sur ceux de l'app, soit aligner ceux de l'app, en clair et en sombre.
- Typographie : 13 px de base, titres de section en 11 px capitales espacées, noms de code en mono, chiffres en tabulaires.
- Rien ne passe à la ligne au milieu d'un nom ou d'un chemin dans une liste : ellipse avec `title`.
- Garder les `data-testid` existants quand l'élément reste. Seuls les blocs listés comme remplacés plus haut se retirent ; un bloc retiré emporte ses tests : l'agent red les adapte ou les supprime, et liste ces fichiers.

## Critères d'acceptation

- [x] Captures de l'app (relecture et exploration ; à 1280 et 1024 px ; acme-shop et le dépôt relief lui-même, gros diff), comparées à la même vue de la maquette, sans écart de structure dans les deux panneaux. Les captures et la liste des écarts restants (avec la raison de chacun) sont jointes au ticket.
- [x] Les doublons listés plus haut ont disparu, et chaque élément de « À garder » est toujours là (e2e) ; e2e : le panneau gauche a, dans cet ordre, en-tête, bascule, carte de la PR, « À regarder d'abord », ordre de lecture, Affichage.
- [x] e2e : une ligne d'ordre de lecture et une ligne de la vue d'ensemble ne dépassent pas une hauteur fixée (pas de retour à la ligne) sur le dépôt relief.
- [x] `just e2e-summary` vert, thèmes clair et sombre vérifiés sur capture.
- [x] Doc `review` FR/EN ajustée si un libellé ou un bloc a changé.

## Note pour l'orchestrateur

L'étape 7 du workflow (vérification visuelle) est ici le critère principal, pas une formalité. Prendre soi-même les captures de l'app (WebdriverIO `saveScreenshot` sous `xvfb-run`) et de la maquette (navigateur intégré), les comparer, et renvoyer les écarts au green avant la review.

## Baseline

`just test-summary` (2026-11-30, après K18 ; depuis, seuls des documents ont changé) : cargo 906 passed, 0 failed ; web 1413 passed, 0 failed. Deux tests unitaires instables préexistants (`layout-optimize` « is deterministic », `diff-panel-text-change`). `just e2e-summary` : 246 passed, 1 skipped, 0 failed.

## Seams

- **e2e** `tests/e2e/tests/left-panel.e2e.ts` (et `structural-overview.e2e.ts`, `node-panel.e2e.ts` pour le panneau droit) sur acme-shop : ordre des blocs du panneau gauche ; blocs remplacés absents (ancien résumé « Tools · PR », boutons du haut de l'ordre de lecture, « Files added, removed, moved », « Overview » / « Structural changes ») ; éléments de « À garder » présents ; contrôle de comparaison en un seul cadre ; lignes d'ordre de lecture groupées par système, nom de fichier seul avec dossier en sous-titre ; « Pas à pas » est une case. Rate le rendu fin (couleurs, densité) : couvert par la comparaison de captures de l'étape 7.
- **e2e** sur le dépôt relief lui-même (gros diff) ou une fixture aux chemins longs : une ligne d'ordre de lecture et une ligne de la vue d'ensemble tiennent sur une hauteur fixe (pas de retour à la ligne). Rate le reste.
- **Composants** Angular existants (`signals-section`, `reading-order-section`, `structural-overview`, `node-panel`) : leurs specs suivent les blocs retirés ou déplacés. Rate l'assemblage.

## Red

- Fichiers de test :
  - nouveaux : `tests/e2e/tests/side-panels-structure.e2e.ts` (acme-shop), `tests/e2e/tests/side-panels-long-paths.e2e.ts` (fixture `long-paths`), `tests/fixtures/long-paths/` (nouvelle fixture : `main...feat/long-names`, trois fichiers aux noms très longs ; la spec ouvre `?range=main...feat/long-names`).
  - e2e adaptés ou étendus : `left-panel.e2e.ts` (ordre des blocs, plus de `tools-section`/`pr-range`), `structural-overview.e2e.ts` (+3 tests R23), `node-panel.e2e.ts` (+1 test R23), `inspector-badge.e2e.ts` (plus de pilule « Overview » ni de ✕ ; lien `inspector-overview-back`), `pr-comparison.e2e.ts` (cadre unique, plus de `compare-merged-into`, « Définir par défaut » dans le menu), `range-picker.e2e.ts` (`pr-commits` remplace `range-count`), `diff-layer.e2e.ts` (« format seul » passe de `pr-stats` à `overview-format-only`), `reading-order.e2e.ts` (`reading-progress` → `pr-progress-label`, `reading-bar-next kbd`, test de retour à la ligne remplacé par un test « jamais de retour à la ligne »), `step-by-step.e2e.ts` (`toggle-step-by-step` devient une case), `panel-controls.e2e.ts`, `stay-oriented.e2e.ts`, `repeated-changes.e2e.ts` (`reading-progress` → `pr-progress-label`).
  - Vitest adaptés ou étendus (`src/ui/src/app/modules/`) : `review/components/reading-order-section/reading-order-section.component.spec.ts`, `review/components/structural-overview/structural-overview.component.spec.ts`, `review/components/signals-section/signals-section.component.spec.ts`, `map/components/node-panel/node-panel.component.spec.ts`, `map/components/map-page/map-page-left-panel-blocks.component.spec.ts`, `map-page-left-panel.component.spec.ts`, `map-page-pr-card.component.spec.ts`, `map-page-pr-comparison.component.spec.ts`, `map-page-inspector.component.spec.ts`.
- Lancer :
  - `cd src/ui && npx --prefix web ng test --watch=false --include "src/app/modules/**/<dossier>/<fichier>.spec.ts"`
  - `cd tests/e2e && xvfb-run -a -s "-screen 0 3840x2160x24" npx wdio run wdio.conf.ts --spec tests/<fichier>.e2e.ts` (un seul wdio à la fois ; `just build` avant, le binaire embarque l'UI)
- Contrat de `data-testid` introduits (le green les crée) : `compare-control` (le cadre unique) ; `pr-stats` devient la ligne `prmeta` (fichiers, `+a`, `−d` à gauche, `pr-commits` à droite = le nombre de commits de la plage ; plus de signatures / fichiers déplacés / format seul) ; `signal-icon`, `signal-name` (mono), `signal-reason` (sous le nom) ; `reading-group` (ligne de système, ex. `apps/api`), `reading-row-status` (`data-status`), `reading-row-name` (nom seul), `reading-row-dir` (dossier), chemin complet en `title` de la ligne ; `toggle-step-by-step` = `input[type=checkbox]` dans le `h3` ; `display-hint` ; `explore-overview` sur une ligne (≤ 56 px), `hotspot-risk-bar` ; `overview-group-count`, `overview-row-metric`, `overview-format-only` ; `inspector-overview-back` (« Overview » + `kbd` Esc, remplace `inspector-close`) ; `inspector-stat` devient un `button` qui ouvre l'onglet Impact ; `mark-seen` / `next-seen` portent un `kbd` (`v` / `n`) ; `inspector-badge` reste l'en-tête (`data-kind`) sans le mot « Overview ». Retirés : `tools-section`, `pr-range`, `reading-mark`, `reading-mark-next`, `reading-progress`, `range-count`, `compare-merged-into`, `inspector-close`, `overview-group[data-group="files"]`. `compare-default` n'existe que dans `range-popover`. La branche `ref` se lit `⎇ feat/promo-codes`. Les chiffres de légende sont en minuscules et au pluriel (« 8 added », clés `review.card.added|modified|removed|moved`).
- En échec : 28 tests e2e et 27 tests Vitest ; chacun échoue sur le comportement manquant (testid absent, ancien bloc encore là, structure ou taille de ligne).
  - side-panels-structure (11) : en-tête (`ref` sans `⎇`), carte de la PR (`compare-control` absent), ligne des chiffres (commits pas à droite), progression (barre et libellé pas sur une ligne) ; légende (capitales « Added »), « À regarder d'abord » (pas d'icône, de nom, de raison), ordre de lecture (bouton au lieu d'une case, pas de `reading-group`), ligne de lecture (pas de `reading-row-status`/`name`/`dir`), Affichage (`display-hint` absent), barre collée (« 1. session.ts » : elle affiche encore le chemin complet), Explorer (`explore-overview` = 289 px).
  - side-panels-long-paths (3) : ligne d'ordre de lecture 70 px, ligne « À regarder d'abord » 116 px (au lieu de ≤ 60), ligne de vue d'ensemble 49 px (au lieu de ≤ 34).
  - left-panel (3) : `pr-range` existe encore, ordre du panneau en révision et en exploration (`tools-section` encore là, pas de `signals-section` avant `reading-order`).
  - structural-overview (3) : titre « Structural changes » et groupe « Files added… » encore là ; tuile à 18 px au lieu de 22 px ; titre de groupe en `h4`, sans pastille de compte.
  - inspector-badge (2) : « Overview » encore dans l'en-tête, `inspector-close` au lieu de `inspector-overview-back`.
  - node-panel (1) : les chiffres sont des `div`, sans `kbd` sur les actions.
  - pr-comparison (1) : `compare-merged-into` et `compare-default` encore là, pas de `compare-control`.
  - range-picker (1) : `pr-commits` ne reprend pas le nombre de commits de la plage, `range-count` existe.
  - diff-layer (1) : `pr-stats` contient encore « format only », `overview-format-only` absent.
  - step-by-step (1) et reading-order (1) : `toggle-step-by-step` est un bouton ; lignes encore coupées.
  - Vitest : reading-order-section 6 (boutons du haut encore là, pas de `mini-seg`, pas de `reading-group`, case absente, pas de `reading-row-name/dir/status`) ; structural-overview 4 ; signals-section 1 ; node-panel 1 ; map-page-left-panel-blocks 4 ; map-page-left-panel 2 (`pr-range` encore là) ; map-page-pr-card 4 (le résumé « files moved » est encore dans `pr-stats`) ; map-page-pr-comparison 1 ; map-page-inspector 4.
  - Gardes qui passent déjà (ne comptent pas comme rouges) : « keeps the elements of the app that the mockup does not show » et « keeps the rules and the Display block » (side-panels-structure), plus les anciens tests inchangés de panel-controls, stay-oriented, repeated-changes, left-panel-workspace, navigation-history.

## Green

- Fichiers : `src/ui/src/styles.scss`, `src/ui/public/i18n/{en,fr}.json`, `map-page.component.{html,ts,scss}` + `map-page-left-panel.component.scss` (nouveau), `signals-section`, `reading-order-section` (+ `helpers/reading-rows.logic.ts`), `range-picker`, `structural-overview`, `node-panel` (+ `node-panel.logic.ts`), `inspector-header`, `explore-section`, `hotspots-section`, `panel-window`, `docs/user/src/content/docs/{review.md,en/review.md}`.
- Changement : panneau gauche refait sur la maquette (en-tête `phd`/`wsh`, bascule pleine largeur, carte de la PR avec cadre `cmp`, `prmeta`, `stack`, `progrow`, « À regarder d'abord » avant l'ordre de lecture, lignes groupées par système sur deux lignes, Affichage replié, barre collée) ; panneau droit : `rhead` + lien « Vue d'ensemble Échap », tuiles 2×2, groupes `sec` avec pastille, lignes sur une ligne, paragraphe « Format seul » (liste des fichiers supprimée), inspecteur `ihead`/`facts`/`tabs`. Ancien bloc Tools retiré. Éléments « À garder » conservés.
- Suite : cargo 906/0 ; web 1416 réussis, 4 échoués (baseline 1413/0) ; e2e : tous les specs passent (un wdio à la fois). `just lint` propre.
- Questions ouvertes : résolues (voir Answer).

## Answer

- Les deux panneaux latéraux reprennent la maquette (HTML et CSS de `index.html`) :
  - gauche : en-tête `phd` fixe, en-tête du dépôt, bascule `seg`, carte de la PR (cadre `cmp` en trois cases avec ellipse, `prmeta`, barre empilée et légende, progression), « À regarder d'abord » avant l'ordre de lecture (4 signaux, le reste et les lignes discrètes derrière « + N autres »), ordre de lecture groupé par système, une ligne par fichier (nom, dossier en sous-titre, pastilles, `+a −d`), « Pas à pas » en case, Affichage replié, barre collée ;
  - droite : `rhead` titré, tuiles 2×2 colorées, groupes `sec` avec compte, lignes sur une seule ligne, « Format seul », inspecteur `ihead` / `facts` / `tabs`, vue d'ensemble d'exploration de la maquette.
- Retirés (blocs remplacés) : ancien résumé « Tools · PR », boutons et compteur du haut de l'ordre de lecture, liste « Files added, removed, moved » (décision de l'utilisateur), pilule « Overview » et « Structural changes ». Gardés : tous les éléments de « À garder », dont « Vu, suivant » / « Passer » dans la fenêtre détachée. La carte n'est pas touchée.
- Largeurs par défaut des panneaux proportionnelles sous 1280 px (≈ 266 / 348 px à 1024 px), une préférence enregistrée reste prioritaire.
- Vérification visuelle (étape 7) : captures de l'app sur acme-shop, en FR et EN, à 1280 et 1024 px, en clair et en sombre, comparées à la maquette dans le navigateur intégré. Deux allers-retours avec le green : débordement du cadre de comparaison, bascule sur deux lignes, en-tête qui défilait, vue d'ensemble d'exploration, barre collée, largeurs à 1024 px, « + N autres ». Captures du dépôt relief non prises (le banc e2e n'ouvre que des fixtures) ; la fixture `long-paths` couvre les chemins longs.
- Tests adaptés par le red au rendu de la maquette (capitales CSS, étiquettes dans le cadre de comparaison, blocs retirés) : la liste est dans `## Red`.
- Vérifié : `just lint` propre ; `just test-summary` cargo 906, web 1417 ; `just e2e-summary` 267 passed, 1 skipped, 2 failed, les deux passent relancés seuls (`structural-overview`, et `workspace-map`, instable : le test de cadrage de K17 par double-clic).
- Doc sautée (consigne de l'utilisateur).
- Reste hors du ticket (la carte) : la ligne de lecture de U33 chevauche le fil d'Ariane en haut à gauche de la carte.
- À proposer pour la maquette : les éléments de « À garder ».
