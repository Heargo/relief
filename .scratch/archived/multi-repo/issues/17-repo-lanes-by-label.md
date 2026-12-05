# K17 Couloirs par étiquette au niveau Dépôts

Status: resolved
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `workspace`

Maquette : `docs/product/maquette/index.html?ws=platform` (espace acme-platform, 10 dépôts). Validé par l'utilisateur le 2026-11-30 : avec beaucoup de dépôts, la carte devient vite illisible.

## Comportement

- Au premier niveau d'un espace de travail, les dépôts sont rangés en couloirs verticaux par étiquette : front | partagés (dépôt à plusieurs étiquettes) | back | ops · outils. Chaque couloir a son titre et son nombre de dépôts (« 3 sur 4 dépôts » quand certains sont masqués).
- Dépôt sans étiquette : un couloir « autres » à droite. Les dépendances externes restent à droite de tout.
- L'en-tête d'une boîte de dépôt montre ses étiquettes et sa branche ; petite (moins de 200 px à l'écran), seulement son nom, en plus petit, pour rester lisible.
- Le niveau « Dépôts » apparaît dans l'échelle des niveaux, au-dessus de Systèmes ; les touches de niveau suivent.
- Rangement à la main (U28) : l'ordre choisi s'applique à l'intérieur d'un couloir.

## Critères d'acceptation

- [x] Logique : affectation d'un dépôt à son couloir ; placement des couloirs.
- [x] e2e espace multidépôt : au niveau Dépôts, front à gauche, back à droite ; l'en-tête montre étiquette et branche.
- [x] Doc FR/EN.

## Baseline

`just test-summary` (2026-11-30, après U33) : cargo 906 passed, 0 failed ; web 1373 passed, 0 failed. Deux tests unitaires instables préexistants (`layout-optimize` « is deterministic », `diff-panel-text-change`).

## Seams

- **Logique** `src/ui/src/app/modules/map/helpers/repo-level.logic.ts` (ou un `repo-lanes.logic.ts` voisin, Vitest) : attrape l'affectation d'un dépôt à son couloir (front, partagés = plusieurs étiquettes, back, ops · outils, autres = sans étiquette), l'ordre des couloirs (externes à droite de tout), le titre « N sur M dépôts », l'ordre manuel (U28) appliqué dans un couloir, et l'en-tête compact sous 200 px. Rate le rendu réel.
- **e2e** `tests/e2e/tests/workspace-map.e2e.ts` sur l'espace multidépôt de fixture : au niveau Dépôts, front à gauche, back à droite, couloirs titrés ; l'en-tête d'une boîte de dépôt montre étiquette et branche ; le niveau « Dépôts » est dans l'échelle des niveaux, au-dessus de Systèmes. Rate les cas limites.

## Red

- Fichiers de test : `src/ui/src/app/modules/map/helpers/repo-lanes.logic.spec.ts`, `tests/e2e/tests/workspace-map.e2e.ts` (nouveau test), `tests/e2e/helpers/map-scene.ts` (type `SceneLane`, `Scene.lanes`)
- Lancer : `cd src/ui && npx ng test --watch=false --include src/app/modules/map/helpers/repo-lanes.logic.spec.ts` ; `cd tests/e2e && timeout 500 xvfb-run -a npx wdio run wdio.conf.ts --spec tests/workspace-map.e2e.ts`
- En échec : 2 fichiers
  - repo-lanes.logic.spec.ts (laneOf, repoLanes, laneCount, placeRepoLanes, repoHeader : 24 tests) — le module `repo-lanes.logic.ts` n'existe pas (ne compile pas)
  - workspace-map.e2e.ts « arranges the repositories in titled lanes, front left of back » — `repo:web` et `repo:api` ont le même `left` (empilés) et `scene().lanes` n'existe pas

## Green

- Fichiers : `src/ui/src/app/modules/map/helpers/repo-lanes.logic.ts` (nouveau), `layout.logic.ts`, `map-scene.logic.ts`, `components/map-canvas/map-painter.ts`, `components/map-canvas/map-canvas.component.ts`, `src/ui/public/i18n/{en,fr}.json`, `docs/user/src/content/docs/workspace.md`, `docs/user/src/content/docs/en/workspace.md`
- Changement : `repo-lanes.logic.ts` (laneOf, repoLanes, laneCount, placeRepoLanes, repoHeader) ; `layoutInput` range les dépôts d'un espace en couloirs (externes dans une colonne à droite, `MapLayout.lanes`) ; la scène expose `lanes` (titre, compte, rect) au niveau Dépôts seulement, le painter dessine fond et titre de couloir ; en-tête compact (nom seul, police réduite) sous 200 px.
- Suite : cargo 906 passed / 0 failed ; web 1392 passed / 0 failed (baseline 906 / 1373). e2e : workspace-map 4/5 (nouveau test vert), repo-labels, workspace-use-cases, left-panel-workspace, manual-layout verts ; multi-repo-journey 4/5. `just lint` propre.
- Questions ouvertes : résolues (voir Answer).

## Review

- Verdict : ship. Consider : `Math.max(total, laneTotals)` redondant (`laneTotals` suffit) et total calculé dans le composant (deux sources de vérité) ; pas de test unitaire du câblage scène/layout (en-tête compact, titre de couloir, externes à droite), seulement l'e2e ; `RepoBox` reconstruit à la main à deux endroits ; le test de compte réécrit `shop.relief.json` et le restaure dans `after`.

## Answer

- `repo-lanes.logic.ts` : `laneOf` (front, partagés = plusieurs couloirs, back, ops · outils, autres), `repoLanes` (ordre des couloirs, ordre manuel U28 dans un couloir, `shown`/`total`), `laneCount` (« N dépôts » / « N sur M dépôts »), `placeRepoLanes` (couloirs de gauche à droite, externes à droite de tout), `repoHeader` (compact sous 200 px : nom seul, plus petit).
- Branché dans `layoutInput` (`MapLayout.lanes`), la scène (`lanes` au niveau Dépôts) et le painter (fond et titre de couloir). Le total d'un couloir compte les dépôts masqués par le filtre par étiquette (`MapBusiness.laneTotals`, sur le graphe non filtré). Le niveau « Dépôts » existait déjà (K08) au-dessus de Systèmes.
- Tests existants adaptés par le red, car les dépôts sont maintenant côte à côte et le niveau 3 n'en cadre plus qu'un : `workspace-map` « shows the diff of both repositories on the same map », `multi-repo-journey` « reads the full stack change on one map », `repo-comparisons` « changes the source of one repository… » (descendre dans chaque dépôt).
- Vérifié : `just lint` propre, `just test-summary` cargo 906 / web 1392, `just e2e-summary` 242 passed, 1 skipped, 1 failed : `inspector-badge`, instable depuis R21 (Escape après un clic sur une ligne de l'onglet Dépendances), sans lien avec K17 et corrigé dans un commit à part.
- Doc `workspace` FR/EN. Captures de doc non régénérées (phase alpha).
- Laissé : `LANE_GAP` = 80 choisi sans maquette chiffrée ; les nœuds masqués à la main ne comptent pas dans le total, seul le filtre par étiquette.
