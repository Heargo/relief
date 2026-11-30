# R23 Aligner visuellement les deux panneaux latéraux sur la maquette

Status: ready-for-agent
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

- [ ] Captures de l'app (relecture et exploration ; à 1280 et 1024 px ; acme-shop et le dépôt relief lui-même, gros diff), comparées à la même vue de la maquette, sans écart de structure dans les deux panneaux. Les captures et la liste des écarts restants (avec la raison de chacun) sont jointes au ticket.
- [ ] Les doublons listés plus haut ont disparu, et chaque élément de « À garder » est toujours là (e2e) ; e2e : le panneau gauche a, dans cet ordre, en-tête, bascule, carte de la PR, « À regarder d'abord », ordre de lecture, Affichage.
- [ ] e2e : une ligne d'ordre de lecture et une ligne de la vue d'ensemble ne dépassent pas une hauteur fixée (pas de retour à la ligne) sur le dépôt relief.
- [ ] `just e2e-summary` vert, thèmes clair et sombre vérifiés sur capture.
- [ ] Doc `review` FR/EN ajustée si un libellé ou un bloc a changé.

## Note pour l'orchestrateur

L'étape 7 du workflow (vérification visuelle) est ici le critère principal, pas une formalité. Prendre soi-même les captures de l'app (WebdriverIO `saveScreenshot` sous `xvfb-run`) et de la maquette (navigateur intégré), les comparer, et renvoyer les écarts au green avant la review.
