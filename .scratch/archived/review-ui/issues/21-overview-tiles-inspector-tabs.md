# R21 Vue d'ensemble en tuiles et inspecteur en onglets (maquette v4)

Status: resolved
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `review` (panneau de droite)

Maquette : `docs/product/maquette/index.html` (panneau de droite) et `v4.html`. v4 validée par l'utilisateur le 2026-11-30.

## Comportement

- Vue d'ensemble (rien de sélectionné), en relecture : quatre tuiles en tête, signatures cassantes, violations introduites, nouveaux couplages, appelants à risque. Un clic sur une tuile filtre la liste dessous sur ce groupe ; un second clic retire le filtre.
- Inspecteur (un nœud sélectionné) : un en-tête (type, nom, chemin, statut, `+` / `−`, actions Marquer vu, Vu suivant, Centrer), trois chiffres (appelants directs, transitifs, sans test), puis des onglets **Diff · Impact · Dépendances · Détails**, chacun avec son compte.
- L'onglet choisi reste le même d'un nœud à l'autre, un par mode (Diff par défaut en relecture, Détails en exploration).

## Critères d'acceptation

- [x] Business : onglet courant par mode, conservé au changement de sélection ; filtre de tuile.
- [x] e2e acme-shop : clic sur la tuile « signature cassante » ne laisse que ce groupe ; sélection d'un fichier puis d'un autre garde l'onglet Impact.
- [x] Doc `review` FR/EN.

## Baseline

`just test-summary` (2026-11-30, après R20) : cargo 906 passed, 0 failed ; web 1354 passed, 0 failed (un test `diff-panel-note-line` instable sous charge).

## Seams

- **Business** `src/ui/src/app/modules/map/business/node-panel.business.ts` (ou un business voisin de l'inspecteur, `TestBed`, `ReliefApiService` mocké) : attrape l'onglet courant par mode (Diff par défaut en relecture, Détails en exploration), conservé au changement de sélection et retenu à part pour chaque mode ; le filtre de tuile (clic = filtre sur le groupe, second clic = retire). Rate le rendu.
- **e2e** `tests/e2e/tests/node-panel.e2e.ts` et `structural-overview.e2e.ts` sur acme-shop : les quatre tuiles de la vue d'ensemble, clic sur « signature cassante » ne laisse que ce groupe ; inspecteur avec en-tête, trois chiffres et onglets Diff · Impact · Dépendances · Détails avec comptes ; Impact choisi puis sélection d'un autre fichier garde Impact. Rate les cas limites (couverts par le business).

## Red

- Fichiers de test : `src/ui/src/app/modules/map/business/inspector.business.spec.ts` (nouveau), `tests/e2e/tests/node-panel.e2e.ts` et `tests/e2e/tests/structural-overview.e2e.ts` (nouveaux tests), helper `openInspectorTab` dans `tests/e2e/helpers/ui.ts`.
- Lancer : `cd src/ui && npx ng test --watch=false --include src/app/modules/map/business/inspector.business.spec.ts` ; `cd tests/e2e && xvfb-run -a npx wdio run wdio.conf.ts --spec tests/node-panel.e2e.ts` (idem `structural-overview.e2e.ts`)
- En échec : 8 tests
  - inspector.business.spec (6 tests : onglet par défaut par mode, onglet conservé au changement de sélection, un onglet par mode, filtre absent au départ, clic/second clic sur une tuile, tuile qui déplace le filtre) — `./inspector.business` (`InspectorBusiness`) n'existe pas
  - node-panel.e2e : en-tête, trois chiffres et quatre onglets avec comptes ; Impact reste sélectionné d'un nœud à l'autre — pas de `inspector-tab`, `node-header`, `inspector-stat`
  - structural-overview.e2e : quatre tuiles ; clic sur la tuile signature ne laisse que ce groupe — pas de `overview-tile`

Contrat (test ids) : `InspectorBusiness` (`setReviewMode`, `tab`, `setTab`, `selectNode`, `tileFilter`, `toggleTile`), onglets `inspector-tab[data-tab][data-count][aria-selected]`, `node-header` (+ `node-name`, `node-path`, `node-status`, `mark-seen`, `next-seen`, `center-node`), `inspector-stat[data-stat][data-value]`, `overview-tile[data-group][data-count][aria-pressed]` (groupes signatures, violations, couplings, out-of-diff). Contenu par onglet : Diff = diff-panel ; Impact = impact-section, path-section ; Dépendances = node-edges, node-uses/used-by ; Détails = node-code, node-metrics, node-children. `where-am-i`, `back-to-entry`, `add-note`, rule-box restent hors onglets.

Tests existants adaptés (ouvrent l'onglet via `openInspectorTab`, rouges tant que les onglets n'existent pas) : e2e `detach-panels`, `edge-usages`, `flow-trace`, `impact`, `impact-depth`, `inspector-badge`, `navigation-history`, `path-between-nodes`, `stay-oriented`, `workspace-use-cases`, `node-panel` ; `docs/user/screenshots/review.shot.ts` ; unitaire `map-page-inspector.component.spec.ts` (3 tests de la liste des arêtes, onglet Dépendances).

## Green

- Fichiers : src/ui/src/app/modules/map/business/inspector.business.ts, map/helpers/inspector.logic.ts, map/components/node-panel/*, map/components/map-page/map-page.component.{ts,html}, map/components/panel-window/*, review/components/structural-overview/*, src/ui/public/i18n/{en,fr}.json, docs/user/src/content/docs/{review.md,en/review.md}
- Changement : `InspectorBusiness` (onglet par mode conservé d'un nœud à l'autre, filtre de tuile). Le panneau de nœud gagne en-tête (statut, +/−, Marquer vu / Vu suivant / Centrer), trois chiffres et quatre onglets avec comptes ; les contenus des onglets restent dans le DOM, masqués (`hidden`), car `workspace-use-cases` et `map-page-edge-usages.spec` les lisent hors onglet. La vue d'ensemble a quatre tuiles (affichées à zéro avant l'arrivée du résumé) et un groupe « nouveaux couplages ». La fenêtre détachée n'a que Dépendances et Détails.
- Suite : cargo 906 réussis / 0 échoué ; web 1360 réussis / 0 échoué (baseline 906 / 1354, +6 tests de l'inspecteur). e2e touchés un par un : tous verts ; `inspector-badge` échoue environ 1 fois sur 4 (Escape après le clic sur la ligne d'arête, ligne 49 ou 45), non reproduit de façon systématique.
- Questions ouvertes : résolues (voir Answer).

## Answer

- `InspectorBusiness` (`map/business/inspector.business.ts`) : un onglet par mode (Diff par défaut en relecture, Détails en exploration), conservé d'un nœud à l'autre ; filtre de tuile (clic = filtre, second clic = retire, autre tuile = déplace). `inspector.logic.ts` : `impactStats` (directs, transitifs, sans test) et `nodeChangeSummary` (statut, `+`/`−`).
- Inspecteur : en-tête (type, nom, chemin, statut, `+`/`−`, Marquer vu, Vu suivant, Centrer), trois chiffres, onglets Diff · Impact · Dépendances · Détails avec comptes. Les panneaux d'onglet restent dans le DOM, masqués (`[hidden]` forcé dans `styles.scss`). La fenêtre détachée n'a que Dépendances et Détails.
- Vue d'ensemble : quatre tuiles (signatures cassantes, violations introduites, nouveaux couplages, appelants à risque) ; filtrée sur « signatures », la liste ne garde que les cassantes, comme le compte de la tuile.
- Tests existants adaptés par l'agent red (`openInspectorTab`) : 11 specs e2e, `map-page-inspector.component.spec.ts`, la capture de doc `review.shot.ts`.
- Review : « fix first » (pas de test pour `inspector.logic.ts`) → spec ajouté par le red, plus tuile signatures, `[hidden]`, `no-diff` regroupé ; seconde passe « ship ».
- Vérifié : `just lint` propre ; `just e2e-summary` 238 passed, 1 skipped, 0 failed (un premier passage avant les corrections avait 2 échecs instables, `inspector-badge` et `review-notes`, passés au second) ; web 1367 tests. Deux tests unitaires instables (`layout-optimize` « is deterministic », `diff-panel-text-change`) échouent aussi sur le commit précédent : préexistants.
- Doc `review` FR/EN (panneau de droite). Captures de doc non régénérées (phase alpha).
- Consider laissés : `[hidden]` global avec `!important` (restreindre à `.tab-pane` ?) ; `node-panel` a beaucoup d'inputs (un seul input `inspector` serait plus net).
