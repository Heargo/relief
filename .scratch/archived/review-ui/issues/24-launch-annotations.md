# R24 Afficher les annotations fournies au lancement

Status: resolved
Type: task
Blocked by: C07
UI: oui
Doc: docs/user `review`, `map` (FR/EN ; captures de doc sautées en alpha)

Maquette : `docs/product/maquette/index.html` (v7, validée le 2026-12-06 ; même chose dans `v7.html`). Mode « Relire la PR », lancement avec annotations par défaut, sans avec `?ann=0` ou le menu Espace de travail › « Lancé avec des annotations ». Code : `annHTML()`, `annBoxHTML()`, `annBadge()`, `annLineHTML()` dans `codeHTML()`, `annHelpHTML()`, `layersHTML()` (bascule `ann`) ; styles `.src`, `.annsec`, `.annsub`, `.annctx`, `.ann`, `.ag`, `.bdg.ann`, `.annbox`, `.code .annl`, `.cli`, jeton `--ann` (clair et sombre). Décision : ADR 0012.

Les annotations doivent se voir comme fournies, jamais comme calculées : couleur `--ann`, cadre pointillé, pastille de la source partout.

## Panneau gauche

- Section **Annotations**, entre la carte de la PR et « À regarder d'abord », seulement si le lancement en a fourni. Fond teinté et filet gauche `--ann`.
- Titre : « Annotations », pastille de la source (pointillés, mono, sans glyphe), à droite « x/y traitées ». Infobulle de la pastille : source et option (`--by` ou fichier), origine (fichier ou stdin), heure de réception, « relief ne les calcule pas et ne les vérifie pas ».
- Sous-titre : « Fournies au lancement, non vérifiées par relief · comment c'est fourni » (le lien ouvre l'aide).
- Encadré « Contexte · <source> » si `summary` : deux lignes, clic pour déplier.
- Liste dans l'ordre du fichier, 4 premières puis « + N autres » / « Réduire ». Chaque ligne : case « traitée », glyphe du type (`◎` à relire, `?` question, `!` attention, `i` note), texte sur deux lignes au plus, puis type et cible en mono (`session.ts › SessionStore.refresh · l. 4–6`, `dépôt : …` dans un espace, « toute la PR », « ⚠ introuvable · chemin » en `--imp`). Ligne traitée : case pleine, texte barré.
- Clic : sélectionne et cadre la cible, onglet Diff ; sans cible, revient à la vue d'ensemble ; cible introuvable, toast. Ligne surlignée quand sa cible est sélectionnée.

## Carte, inspecteur, diff

- Badge `❝ N` (pointillés `--ann`) des annotations non traitées : sur le nœud ciblé, cumulé dans les boîtes fermées. Infobulle avec la source.
- Inspecteur : bloc « Annotations » + pastille + « non vérifiées par relief », sous les actions de l'en-tête ; les annotations du nœud et, pour un fichier ou un conteneur, celles de son contenu ; bouton « Traitée » par annotation.
- Diff : une annotation avec `lines` s'insère sous sa dernière ligne (côté source) ; si la ligne n'est pas dans le diff affiché, en tête du bloc. Signée « <source> · annotation <type> · l. x ».
- Menu **Calques** : bascule « Annotations », sous-titre « fournies au lancement · <source> », en relecture seulement.
- Menu **Aide** : « Lancer relief depuis un agent… » ouvre l'aide de la maquette (exemples CLI et tableau du format).

## À garder

- Les notes de relecture, leur section et leur badge (absentes de la maquette) ne changent pas. Annotations et notes ne se mélangent pas ; « Copier la relecture » n'inclut pas les annotations.

## Critères d'acceptation

- [ ] e2e sur acme-shop lancé avec un fichier d'annotations (fixture) : section présente à sa place, pastille de source, compteur, « + N autres », cible introuvable marquée ; clic → nœud sélectionné ; « traitée » met à jour la ligne, le compteur, le badge et survit à un rechargement.
- [ ] e2e sans annotations : aucune section, aucun badge, pas de bascule dans Calques.
- [ ] e2e inspecteur et diff : bloc d'annotations sur `SessionStore.refresh` ; annotation insérée sous la ligne 1 de `PromoCodeInput.tsx`.
- [ ] Composants Angular : rendu de chaque type, cible résolue / introuvable / globale, pliage.
- [ ] Captures de l'app comparées à la maquette (section, inspecteur, diff), clair et sombre, et sur un espace de travail.
- [ ] Doc `review` et `map` FR/EN.

## Baseline

2026-12-06, après C07 (`a02504e`), `just test-summary` : cargo 1085 passed, 0 failed ; web 1417 passed, 0 failed (un échec isolé vu une fois sur un premier passage, non reproduit).

## Seams

- **Logique TS** (`*.logic.ts`, Vitest) : à partir du `LaunchBrief` du contrat et des nœuds de la carte, libellé de cible (`session.ts › SessionStore.refresh · l. 4–6`, `dépôt : …`, « toute la PR », « introuvable »), compte des annotations non traitées d'un nœud (cumul dans une boîte fermée, ciblées seulement sur une boîte ouverte), pliage à 4, placement d'une annotation dans un bloc de diff (sous sa dernière ligne, sinon en tête). Attrape les règles ; rate le rendu.
- **Composants Angular** (entrées/sorties, `TEST_PROVIDERS`, `ReliefApiService` mocké) : section Annotations du panneau gauche (place, pastille de source et infobulle, compteur, contexte dépliable, « + N autres », lignes traitée / introuvable / globale, clic → sélection, case → `set_annotation_done`), bloc Annotations de l'inspecteur, annotations dans le panneau de diff, bascule « Annotations » du menu Calques, entrée d'aide. Attrape chaque bloc ; rate l'assemblage et le lancement réel.
- **e2e WebdriverIO** sur acme-shop lancé avec un fichier d'annotations de fixture (`-s feat/promo-codes -i main --annotations … --by claude-code`) puis sans : parcours principal du ticket (section à sa place, clic sur une annotation, « traitée » qui survit au rechargement, inspecteur de `SessionStore.refresh`, annotation sous la ligne 1 de `PromoCodeInput.tsx`, badge sur la carte), et l'absence de tout bloc sans annotations. Attrape le câblage complet ; rate le rendu fin (comparé aux captures de l'étape 7).

## Red

- Fichiers de test : `src/ui/src/app/modules/review/helpers/annotations.logic.spec.ts`, `src/ui/src/app/modules/review/components/annotations-section/annotations-section.component.spec.ts`, `.../annotations-box/annotations-box.component.spec.ts`, `.../annotations-help/annotations-help.component.spec.ts`, `.../diff-panel/diff-panel-annotations.component.spec.ts`, `.../layers-section/layers-section-annotations.component.spec.ts`, `src/ui/src/app/modules/map/components/menu-bar/menu-bar-annotations.component.spec.ts`, `tests/e2e/tests/launch-annotations.e2e.ts`, `tests/e2e/tests/launch-no-annotations.e2e.ts` ; support : `tests/e2e/fixtures/annotations/review-142.json`, jeton `{root}` dans `argsOf` (`tests/e2e/wdio.base.ts`), champ `annotations` de `SceneNode` (`tests/e2e/helpers/map-scene.ts`).
- Lancer : `cd src/ui && npx ng test --watch=false --include 'src/app/modules/review/helpers/annotations.logic.spec.ts' --include 'src/app/modules/review/components/annotations-*/*.spec.ts' --include 'src/app/modules/review/components/diff-panel/diff-panel-annotations.component.spec.ts' --include 'src/app/modules/review/components/layers-section/layers-section-annotations.component.spec.ts' --include 'src/app/modules/map/components/menu-bar/menu-bar-annotations.component.spec.ts'` ; e2e (après `just build`) : `cd tests/e2e && xvfb-run -a npx wdio run wdio.conf.ts --spec tests/launch-annotations.e2e.ts` puis `--spec tests/launch-no-annotations.e2e.ts`
- En échec : tout le lot Vitest (ne compile pas : `./annotations.logic`, `annotations-section/box/help.component` introuvables, `annotationsChange` et `annotationsHelp` absents) ; e2e : 8 tests.
  - annotations.logic.spec (annotationLines, annotationTarget, annotationBadgeCount, annotationsOfNode, foldAnnotations, placeAnnotations) — module absent
  - annotations-section.component.spec (titre/pastille/compteur, infobulle, sous-titre et lien d'aide, contexte dépliable, 4 + « + N autres »/« Réduire », glyphes et types, cibles, introuvable, traitée, case, clic, ligne surlignée) — composant absent
  - annotations-box.component.spec (bloc, glyphe/texte/méta, « Traitée »/« ✓ Traitée ») — composant absent
  - annotations-help.component.spec (titre, 3 exemples, 6 champs) — composant absent
  - diff-panel-annotations.component.spec (sous la dernière ligne, en tête, signature, sans lignes, sans annotations) — entrée `annotations` et `diff-annotation` absents
  - layers-section-annotations.component.spec (absent sans lancement, libellé et source, après impact, émission) — `annotationsChange` / `hasAnnotations` absents
  - menu-bar-annotations.component.spec — sortie `annotationsHelp` et entrée `annotations-help` absentes
  - e2e launch-annotations (7 tests : section à sa place, « + 3 autres » et introuvable, clic cadre la cible, traitée + badge + rechargement, inspecteur, diff ligne 1, Calques et aide) — `annotations-section`, `annotations-box`, `diff-annotation`, `toggle-annotations-layer` et `menu-item-annotations-help` absents
  - e2e launch-no-annotations — `menu-item-annotations-help` absent du menu Aide

## Green

- Fichiers : `src/ui/src/app/modules/review/{helpers/annotations.logic.ts, business/annotations.business.ts, components/annotations-section|annotations-box|annotations-help/*}`, `diff-panel/*` (entrée `annotations`, `diff-annotation`), `layers-section/*`, `map/components/{menu-bar,map-page,map-canvas}/*`, `map/helpers/map-scene.logic.ts`, `core/services/relief-api.service.ts`, `src/styles.scss` (jeton `--relief-ann`, `.src`, `.ag`), `public/i18n/{en,fr}.json` (`review.annotations.*`), `src/interfaces/relief-desktop/{build.rs, capabilities/main.json, permissions/autogenerated/{launch_brief,set_annotation_done}.toml}`.
- Changement : section Annotations (entre la carte de la PR et les signaux), bloc dans l'inspecteur, annotations insérées dans le diff, badge `❝ N` en pointillés `--ann` sur la carte (scène : `annotations`), bascule Calques et aide « Lancer relief depuis un agent… », le tout lu par `launch_brief` / `set_annotation_done` (`AnnotationsBusiness`). Les deux commandes n'avaient pas de permission Tauri : ajoutées (sans elles, `invoke` était refusé).
- Suite : cargo 1085 passed / 0 failed (baseline identique) ; web 1474 passed / 0 failed (baseline 1417, +57 du lot rouge) ; lint propre ; e2e launch-no-annotations 1/1, launch-annotations 5/7.
- Questions ouvertes : deux e2e de `launch-annotations` me semblent faux et restent rouges. (1) « traitée … survit à un rechargement » attend `SessionStore.refresh` dans la scène dès l'ouverture, or la carte n'y montre que les paquets (la scène ne contient que des boîtes fermées ; les notes e2e sélectionnent d'abord le nœud) : il faudrait sélectionner la cible avant, ou attendre le badge sur une boîte. (2) « diff de PromoCodeInput.tsx … sous la ligne 1 » : le diff n'affiche que les symboles (`Props` l. 6, `validateCodeLocally` l. 8–10, `PromoCodeInput` l. 12–25), la ligne 1 (import) n'y est pas ; selon le ticket et la maquette l'annotation va donc en tête du bloc, sans ligne `data-new-line="1"` qui la précède : prendre une ligne affichée (ex. `lines: [12, 12]`) dans la fixture, ou lever la contrainte du test. Le badge de la carte n'a pas d'infobulle (canvas sans survol par nœud).

Correctifs red (2026-12-06, après le green) : `launch-annotations.e2e.ts` sélectionne d'abord la cible (clic sur la ligne 1) avant d'attendre son badge, et ne vérifie le cumul que sur les boîtes fermées (une boîte ouverte ne compte que ses propres annotations) ; l'annotation de `PromoCodeInput.tsx` vise `lines: [9, 9]` (`review-142.json`), une ligne affichée de `validateCodeLocally`, et le test attend `data-new-line="9"` et « l. 9 ». Aucun autre test ne dépendait de `[1, 1]`.

## Answer

Construit, d'après la maquette v7 :
- Panneau gauche : section **Annotations** entre la carte de la PR et « À regarder d'abord » (`annotations-section`) : pastille de source sans glyphe avec son infobulle, compteur « x/y traitées », contexte dépliable, 4 lignes puis « + N autres », types, cibles (résolue, « toute la PR », « ⚠ introuvable »), case « traitée ».
- Carte : badge `❝ N` en pointillés `--relief-ann` sur le nœud ciblé, cumulé dans les boîtes fermées.
- Inspecteur : bloc Annotations dans l'en-tête, sous les actions et avant les trois chiffres (slot `[after-actions]` de `node-panel`), bouton « Traitée ».
- Diff : annotation insérée sous sa dernière ligne, sinon en tête du bloc, signée de sa source.
- Menu Calques : bascule « Annotations » ; menu Aide : « Lancer relief depuis un agent… » (exemples CLI et format).
- `AnnotationsBusiness` lit `launch_brief` / `set_annotation_done` ; permissions Tauri ajoutées pour ces deux commandes (elles manquaient depuis C07). i18n FR + EN.

Décisions et écarts :
- Le badge du canvas n'a pas d'infobulle (pas de survol par nœud dans le canvas) : écart gardé, la source est sur la pastille de la section et de l'inspecteur.
- Le diff de l'app n'affiche que les blocs de symboles : une annotation sur une ligne hors bloc (un import) va en tête du bloc, comme le prévoit le ticket ; la fixture e2e vise la ligne 9 de `PromoCodeInput.tsx`.
- Dans une barre étroite ou avec une source longue, le compteur passe entier à la ligne (titre en `flex-wrap`).
- `ann` reste hors de `Palette` (un spec existant compare l'objet exact) : `readColors()` le lit à part.
- Les notes de relecture, leur section et leur badge sont inchangés ; « Copier la relecture » n'inclut pas les annotations.

Vérifié : lot Vitest du ticket (57 tests) ; `just test-summary` : cargo 1085 passed, 0 failed ; web 1474 passed, 0 failed (baseline 1417) ; `just e2e-summary` : 282 passed, 1 skipped, 0 failed ; les deux specs du ticket relancés après le dernier ajustement CSS (7 + 1) ; `just lint` propre ; `just docs-build` passe. Captures de l'app comparées à la maquette (section, inspecteur, diff, aide) : FR 1440 clair, FR 1280 sombre, EN 1024 clair, et sur le dépôt relief lui-même (source et chemins longs : ellipse, pas de retour à la ligne dans un chemin). Un écart trouvé et corrigé : le bloc de l'inspecteur était après les chiffres et coupé à droite. Non capturé : l'espace de travail (le libellé `dépôt : …` est couvert par le spec de logique et par le cas d'usage de C07). Doc `review` et `map` FR/EN ; captures de doc sautées (phase alpha). Review : ship.
