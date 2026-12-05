# R12 Profondeur du rayon d'impact sur la carte

Status: resolved
Type: task
Blocked by: R04
UI: oui
Doc: docs/user `review` (rayon d'impact)

Spec: `../spec.md` (Phase 13)

## Constat

Le rayon d'impact surligne tous les appelants transitifs d'un coup ; sur un symbole très utilisé, toute la carte est orange et on ne sait plus par où commencer.

## À faire

- Un sélecteur de profondeur dans la section d'impact (`1`, `2`, `3`, `tout`, mémorisé comme « via HTTP ») qui borne ce que la carte surligne ; la liste garde toutes les profondeurs, celles au-delà repliées (« 12 de plus à 3 sauts et au-delà »).
- Le contour des nœuds atteints s'atténue avec la profondeur (direct plus marqué).

## Critères d'acceptation

- [x] Test de la logique (`impact.logic`) : profondeur 1 sur `SessionStore.refresh` ne marque que les appelants directs.
- [x] e2e acme-shop : profondeur 1 puis `tout` change le nombre de nœuds surlignés.

## Baseline

Après R11 (2026-11-27) : cargo 858 passed, 0 failed ; web 1201 passed, 0 failed ; e2e 207 passed, 1 skipped, 0 failed.

## Seams

1. **Logique TS `impact.logic`** (Vitest) : profondeur bornée (`1`, `2`, `3`, `tout`) qui décide quels nœuds la carte surligne, le repli de la liste au-delà (« n de plus à k sauts et au-delà ») et l'intensité du contour selon la profondeur : attrape les règles ; rate le rendu.
2. **e2e WebdriverIO acme-shop** : profondeur 1 puis `tout` sur `SessionStore.refresh` change le nombre de nœuds surlignés (API de scène) ; le choix est mémorisé : attrape le parcours ; rate le détail visuel du contour.

## Red

- Fichiers de test : `src/ui/src/app/modules/review/helpers/impact.logic.spec.ts` (nouveau `describe('impact depth bound (R12)')`), `tests/e2e/tests/impact-depth.e2e.ts`
- Lancer : `cd src/ui && npx --prefix web ng test --watch=false --include src/app/modules/review/helpers/impact.logic.spec.ts` ; `cd tests/e2e && xvfb-run -a npx wdio run wdio.conf.ts --spec tests/impact-depth.e2e.ts`
- API attendue (impact.logic) : `impactMarks(graph, seed, response, depth: 1|2|3|'all' = 'all')`, `foldedBeyond(reached, depth) -> {count, from} | null`, `outlineIntensity(marks, id) -> number` (1 pour direct, décroît, >0 ; 0 si non atteint). e2e : testids `impact-depth` (`data-depth`), `impact-depth-1|2|3|all`, `impact-folded`.
- En échec : 10 tests (9 Vitest, 1 e2e)
  - Vitest (le fichier ne compile pas : `impactMarks` n'accepte pas de 4e argument, `foldedBeyond` et `outlineIntensity` n'existent pas ; compte aussi les tests existants du fichier tant qu'il ne compile pas) : marks profondeur 1 / 2 et 3 / « all » par défaut / pas d'étape de chemin au-delà / nœud au-delà « dim » / repli « n de plus à k sauts » / pas de repli à « all » / contour atténué avec la profondeur / pas d'intensité hors portée.
  - e2e `impact-depth` : profondeur 1 puis tout change le nombre de nœuds surlignés et est mémorisée — `impact-depth` introuvable (sélecteur absent).

## Green

- Fichiers : `src/ui/src/app/modules/review/helpers/impact.logic.ts`, `.../review/business/impact.business.ts`, `.../review/components/impact-section/impact-section.component.{ts,html,scss}`, `.../map/components/map-page/map-page.component.{ts,html}`, `.../map/helpers/map-scene.logic.ts`, `.../map/components/map-canvas/map-painter.ts`, `src/ui/public/i18n/{en,fr}.json`
- Changement : `impactMarks(..., depth)`, `foldedBeyond`, `outlineIntensity` (1/profondeur, champ `depths` des marks) ; `ImpactBusiness.depth` mémorisé en localStorage (`relief.impact.depth`) ; sélecteur `.seg` `impact-depth` / `impact-depth-1|2|3|all` et ligne `impact-folded` dans la section d'impact (la liste n'affiche que jusqu'à la profondeur, le reste est replié, `impact-count` inchangé) ; la scène porte `impactStrength` et le peintre atténue le contour des nœuds `hit` avec la profondeur ; clés `review.impact.depthLabel|depthAll|folded` EN/FR.
- Suite : cargo 858 passed / 0 failed (= baseline) ; web 1210 passed / 0 failed (baseline 1201 + 9 tests rouges) ; e2e `impact.e2e.ts`, `stay-oriented`, `panel-controls` passent ; `impact-depth.e2e.ts` ÉCHOUE ; lint propre ; aucun fichier de test non indexé modifié.
- Questions ouvertes : `impact-depth.e2e.ts` semble faux ou dépendant du timing. `hits()` est lu juste après la sélection, pendant le survol initial (callers en « ghost », 5-6 hits), puis la caméra plonge sur le fichier de `SessionStore.refresh` (viewport 1280x720) et les appelants, hors écran, sont retirés de la scène : un état stable ne compte que 1 hit, quelle que soit la profondeur. Le test exige `n === all` après retour à « tout » et `direct > 1` : impossible sans changer le cadrage de la caméra à la sélection (j'ai essayé `frameNodes` sur les nœuds atteints : vue d'ensemble sans aucun symbole, pire). Le comportement (profondeur 1 → 2 hits, tout → 6 hits tant que la scène n'a pas bougé, mémorisation, `impact-folded`) est correct. À trancher : changer le test (attendre l'état stable, ou cadrer la caméra) ou décider que la caméra doit montrer les appelants.

### Red, mise à jour (e2e)

- `tests/e2e/tests/impact-depth.e2e.ts` : `hits()` attend la fin du plongeon de caméra, passe au niveau symboles (touche `3`) et rend un compte stable ; une lecture par état, sans `poll`. Contre le code de Green : 3 runs sur 3 passés.

## Review

Verdict : fix first. Must fix : e2e fragile (`poll` autour d'un `hits()` de 3-4 s) — corrigé (une lecture stable par état, 3 runs verts) ; « la touche `3` ne garantit pas que les appelants sont visibles » — infirmé par l'exécution (la spec passe). Consider appliqués : `withinDepth` extrait, classe `.folded`. Laissé : `depths` obligatoire (casserait des specs existantes qui construisent des `ImpactMarks`).

## Answer

- **UI** : `impactMarks(..., depth)`, `withinDepth`, `foldedBeyond`, `outlineIntensity` (1/profondeur) dans `impact.logic.ts` ; `ImpactBusiness.depth` mémorisé (`relief.impact.depth`, localStorage dans un try/catch) ; sélecteur `.seg` `1 | 2 | 3 | tout` dans la section d'impact ; liste limitée à la profondeur, le reste replié (« n de plus à k sauts et au-delà ») ; compte total inchangé ; contour des nœuds atteints atténué avec la profondeur (`impactStrength` dans la scène).
- **Décision** : l'e2e lit la scène après le plongeon de la caméra et un passage au niveau symboles (`3`), car la caméra cadre le fichier sélectionné et sort les appelants de la scène.
- **Vérifié** : cargo 858 / 0 (= baseline), web 1210 / 0 (baseline 1201), `just lint` propre, e2e complet 208 passés, 1 ignoré, 0 échec.
- **Doc** : `review` (rayon d'impact : profondeur surlignée), FR et EN ; `just docs-build` passe ; captures non régénérées (phase alpha).
