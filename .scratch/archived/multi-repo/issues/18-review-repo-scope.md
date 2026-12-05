# K18 En relecture, les dépôts touchés et ceux qui y sont liés

Status: resolved
Type: task
Blocked by: K17
UI: oui
Doc: docs/user `workspace`

Maquette : `docs/product/maquette/index.html?ws=platform`. Validé par l'utilisateur le 2026-11-30.

## Comportement

- Chaque dépôt de l'espace a un état face au changement : **touché** (au moins un changement dans sa plage), **lié** (aucun changement, mais une arête vers un dépôt touché), **sans lien**.
- En relecture, la carte montre par défaut les touchés et les liés ; les sans lien ne prennent pas de place, la carte se resserre. Un sélecteur « Sur la carte : Touchés · + liés · Tous » change la portée (retenu par espace). En exploration, tous les dépôts sont montrés.
- Un dépôt lié a un bord en pointillés et le badge « lié au changement ».
- Panneau gauche, sous l'en-tête de l'espace : les dépôts groupés **Touchés · N** (branche, `+` / `−`, fichiers), **Liés · N** (la raison : type d'arête, dépôt touché, symboles), **Sans lien · N** (replié). Un clic sur un dépôt le cadre ; masqué, il passe la portée à Tous puis le cadre.
- Le filtre par étiquette (K09) se combine avec la portée.

## Critères d'acceptation

- [x] Logique : état touché / lié / sans lien ; dépôts visibles pour une portée et des étiquettes.
- [x] e2e espace multidépôt : en relecture, un dépôt sans lien n'est pas sur la carte et figure replié dans le panneau ; « Tous » l'affiche.
- [x] Doc FR/EN.

## Baseline

`just test-summary` (2026-11-30, après K17 et le correctif `03bf417`) : cargo 906 passed, 0 failed ; web 1392 passed, 0 failed. Deux tests unitaires instables préexistants (`layout-optimize` « is deterministic », `diff-panel-text-change`).

## Seams

- **Logique** `src/ui/src/app/modules/map/helpers/repo-lanes.logic.ts` ou un `repo-scope.logic.ts` voisin (Vitest) : attrape l'état touché / lié / sans lien d'un dépôt (avec la raison d'un lié : type d'arête, dépôt touché, symboles), les dépôts visibles pour une portée (Touchés · + liés · Tous) combinée aux étiquettes (K09), et « en exploration, tous ». Rate le rendu.
- **Business** de la portée (`TestBed`, `ReliefApiService` mocké ; business existant de l'espace ou nouveau) : portée par défaut « + liés » en relecture, retenue par espace ; clic sur un dépôt masqué → portée Tous puis cadrage. Rate l'affichage.
- **e2e** `tests/e2e/tests/workspace-map.e2e.ts` ou `left-panel-workspace.e2e.ts` sur l'espace multidépôt : en relecture, un dépôt sans lien n'est pas sur la carte et figure replié dans « Sans lien · N » du panneau ; « Tous » l'affiche ; un dépôt lié a le badge « lié au changement ».

## Red

- Fichiers de test : `src/ui/src/app/modules/map/helpers/repo-scope.logic.spec.ts`, `src/ui/src/app/modules/map/business/map-repo-scope.business.spec.ts`, `tests/e2e/tests/review-repo-scope.e2e.ts` ; fixtures `tests/fixtures/shop-scope/shop.relief.json` (web touché, api lié, docs sans lien) et `tests/fixtures/shop-docs/` ; champ `dashed?` ajouté à `SceneNode` dans `tests/e2e/helpers/map-scene.ts`. Aucun test existant rendu obsolète : `shop-space` n'a que des dépôts touchés, intact.
- Symboles attendus : `repo-scope.logic.ts` exporte `repoStatuses(graph, diff|null)` (`{id, name, branch, labels, state: 'touched'|'linked'|'unlinked', files, linesAdded, linesRemoved, links: {kind, repo, symbols}[]}`) et `visibleRepoIds(statuses, {scope, labels, review})` ; `MapBusiness` : `repoScope()` (défaut `'linked'`, clé retenue par `setRepoName`), `setRepoScope`, `repoStatuses()`, `focusRepo(id)`. `data-testid` e2e : `repo-scope-touched|linked|all` (`aria-pressed`), `repo-group-touched|linked|unlinked`, `repo-scope-row` ; scène : badge « linked to the change » et `dashed`.
- Lancer : `cd src/ui && npx ng test --watch=false --include src/app/modules/map/helpers/repo-scope.logic.spec.ts` ; idem `--include src/app/modules/map/business/map-repo-scope.business.spec.ts` ; `cd tests/e2e && timeout 400 xvfb-run -a -s "-screen 0 3840x2160x24" npx wdio run wdio.conf.ts --spec tests/review-repo-scope.e2e.ts`
- En échec : 3 fichiers (tous les tests qu'ils contiennent) :
  - `repo-scope.logic.spec.ts` (10 tests) — ne compile pas : `./repo-scope.logic` n'existe pas.
  - `map-repo-scope.business.spec.ts` (9 tests) — ne compile pas : `repoScope`, `setRepoScope`, `repoStatuses`, `focusRepo` absents de `MapBusiness`.
  - `review-repo-scope.e2e.ts` : « shows the touched and linked repositories, and folds the unlinked one » — `repo-scope-linked` introuvable ; « shows the unlinked repository with "All"… » — `repo-scope-all` introuvable ; « switches the scope to All and frames a hidden repository » — `repo-group-unlinked` introuvable.
- Note : tant que ces deux specs Vitest ne compilent pas, `ng test` entier échoue à la compilation (baseline web 1392 inchangée une fois les symboles créés).

## Green

- Fichiers : `src/ui/src/app/modules/map/helpers/repo-scope.logic.ts` (nouveau), `business/map.business.ts`, `helpers/map-scene.logic.ts`, `components/map-canvas/{map-canvas.component.ts,map-painter.ts}`, `components/map-page/map-page.component.{ts,html,scss}`, `src/ui/public/i18n/{en,fr}.json`, `docs/user/src/content/docs/{,en/}workspace.md`
- Changement : `repoStatuses` / `visibleRepoIds` / `filterReposByIds` (touché, lié, sans lien ; portée + étiquettes ; exploration = tous). `MapBusiness` : `repoScope` (défaut `linked`, clé `relief.repoScope.<espace>`), `setRepoScope`, `repoStatuses`, `focusRepo`, `linkedRepos` ; `show()` filtre par l'ensemble visible (remplace le filtre d'étiquettes seul), `setDiff` / `setReviewMode` réaffichent si l'ensemble change. Scène : `dashed` + badge « linked to the change » ; panneau gauche : sélecteur `.seg` et groupes Touchés / Liés / Sans lien (lignes `role="button"`, hors `<button>`).
- Suite : cargo 906/0 (= baseline) ; web 1411 réussis + 1 échec déterministe (`picking a hidden repository switches the scope to All and frames it`), contre 1392/0 en baseline ; e2e multidépôt (`review-repo-scope`, `workspace-map`, `repo-labels`, `multi-repo-journey`, `workspace-use-cases`, `left-panel-workspace`, `repo-comparisons`, `panel-controls`) tous verts. Un second échec web vu une fois (instable préexistant) n’est pas reproduit.
- Questions ouvertes : résolues (voir Answer).

## Review

- Verdict : ship
- Must fix : aucun
- Consider :
  - map-page.component.html (lignes `li.scope-row`) — `role="button"` sur un `li` dans un `ul` casse la sémantique de liste, et Espace n'active pas la ligne (seulement Entrée, alors que `group-head` gère les deux) — ajouter `(keydown.space)` avec `preventDefault`, ou envelopper un `<button>` dans le `li`.
  - repo-filter.logic.ts — `filterReposByLabels` n'est plus appelé que par son spec (remplacé par `filterReposByIds`) — supprimer le fichier et son spec.
  - map.business.ts `repoSignature()` — construit une chaîne jointe par `|` pour comparer deux ensembles — comparer les ensembles directement.
  - map-painter.ts — un badge est reconnu « déjà écrit » quand `t()` renvoie la clé : fragile ; préférer un champ distinct dans `SceneNode`.

## Answer

- `repo-scope.logic.ts` : `repoStatuses` (touché, lié avec sa raison — type d'arête, dépôt touché, symboles —, sans lien ; branche, `+`/`−`, fichiers), `visibleRepoIds` (portée Touchés · + liés · Tous combinée aux étiquettes K09 ; exploration = tous), `filterReposByIds`.
- `MapBusiness` : `repoScope` (défaut « + liés », retenu par espace), `setRepoScope`, `repoStatuses`, `focusRepo` (un dépôt masqué passe la portée à Tous puis est cadré). `show()` filtre par l'ensemble visible ; sans diff touchant un dépôt, la carte montre tout. Le total « N sur M » de K17 compte aussi les dépôts masqués par la portée.
- Carte : bord en pointillés et badge « lié au changement » sur un dépôt lié. Panneau gauche : sélecteur « Sur la carte » et groupes Touchés · Liés · Sans lien (replié), lignes activables à la souris, Entrée et Espace.
- Fixtures ajoutées par le red : `tests/fixtures/shop-scope` (web touché, api lié, docs sans lien) et `shop-docs`. Test business corrigé par le red (coordonnées monde converties par la caméra).
- Vérifié : `just lint` propre, `just test-summary` cargo 906 / web 1413, `just e2e-summary` 246 passed, 1 skipped, 0 failed. Review « ship ».
- Doc `workspace` FR/EN. Captures de doc non régénérées (phase alpha).
- Consider laissés : `repo-filter.logic.ts` (`filterReposByLabels`) n'est plus appelé que par son spec ; `repoSignature()` compare des ensembles par chaîne jointe ; le painter devine qu'un badge est déjà traduit quand `t()` renvoie la clé.
