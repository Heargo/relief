# U28 Ranger la carte à la main

Status: resolved
Type: task
Blocked by: U04, U27
UI: oui
Doc: docs/user `map` (disposition personnelle)

Spec: `../spec.md`

## Constat

Retour du 2026-11-20 (`quicknotes.md`) : on veut organiser la carte comme on se représente le dépôt (le front à gauche, l'API à droite…), ce que la disposition automatique (U04) ne sait pas.

## Décision (2026-11-26)

Option A de `docs/product/maquette/v5.html` : on range un ordre, pas des coordonnées.

- On glisse une boîte par son en-tête (poignée au survol), parmi ses sœurs, avec un seuil de 6 px. Glisser ailleurs déplace toujours la carte, et un clic sélectionne toujours.
- Pendant le glisser, les sœurs se décalent en direct autour d'un emplacement en pointillés, et le conteneur est encadré. Hors du conteneur, le cadre et la boîte passent au rouge, et au lâcher la boîte revient à sa place. Les arêtes de la boîte déplacée sont masquées pendant le glisser.
- Au lâcher, tout l'ordre du conteneur devient manuel (« ✋ ordre manuel » sur son en-tête). Les autres conteneurs restent automatiques. Pas de glisser au niveau symbole.
- Quand le conteneur change de taille, l'ordre est gardé. Un nœud nouveau va à la fin, avec la puce « nouveau ».
- Bandeau « Déplacé · Annuler » (Ctrl Z). Le fil d'Ariane affiche « Disposition personnelle · Réinitialiser », et l'action existe aussi dans Affichage.
- `view.json` (U27) gagne `order: { [parentId]: childId[] }` : un id inconnu est ignoré, un enfant absent de la liste va à la fin. `layoutGraph` place les enfants d'un conteneur ordonné dans cet ordre, sans réduction des croisements.

## À faire

- Maquette : `docs/product/maquette/v5.html`, option A validée.
- Disposition : l'ordre choisi à la main est une contrainte de `layoutGraph` ; enregistré par dépôt avec le masquage (U27).
- « Réinitialiser la disposition » dans Affichage, et un indicateur quand la disposition est personnelle.
- Un nœud nouveau (ajouté par le diff ou le working tree) se place à la fin de ses sœurs dans un conteneur ordonné, automatiquement ailleurs.

## Critères d'acceptation

- [x] Maquette validée (option A).
- [x] Tests Vitest de `layout.logic` avec contraintes : une boîte déplacée garde sa place, aucune boîte ne se chevauche.
- [x] e2e acme-shop : glisser `apps/api` à gauche de `apps/web`, recharger : l'ordre est gardé ; réinitialiser le remet.

## Baseline

Après U26 (`1dce22b`, 2026-11-30) : cargo 893 passed, 0 failed ; web 1292 passed, 0 failed ; e2e 221 passed, 1 skipped, 0 failed.

## Seams

1. **Cas d'usage `Session::view_state` de `relief-app` sur acme-shop**, étendu : `ViewState.order: { parentId: childId[] }` relu après réouverture, et conservé quand on réécrit `hidden` (U27 perdait les champs inconnus) : attrape le stockage ; rate l'UI.
2. **Logique TS** (`layout.logic` et un module de logique du glisser, Vitest) : `layoutGraph` place les enfants d'un conteneur ordonné dans l'ordre donné, sans réduction des croisements, ids inconnus ignorés, enfant absent à la fin (puce « nouveau ») ; aucune boîte ne se chevauche ; calcul de l'emplacement de dépôt parmi les sœurs, seuil de 6 px, lâcher hors du conteneur = retour : attrape les règles ; rate le rendu.
3. **e2e acme-shop** : glisser `apps/api` à gauche de `apps/web` par son en-tête, recharger : l'ordre est gardé ; « Réinitialiser la disposition » le remet : attrape le parcours ; rate les détails visuels du glisser (décalage en direct, cadre rouge).

## Red

- Fichiers de test : `src/app/relief-app/tests/view_state.rs` (étendu), `src/ui/src/app/modules/map/helpers/layout-manual.logic.spec.ts`, `src/ui/src/app/modules/map/helpers/layout-drag.logic.spec.ts`, `tests/e2e/tests/manual-layout.e2e.ts`
- Lancer : `cargo test -p relief-app --test view_state` ; depuis `src/ui/` : `npx ng test --watch=false --include src/app/modules/map/helpers/layout-manual.logic.spec.ts --include src/app/modules/map/helpers/layout-drag.logic.spec.ts` ; `cd tests/e2e && xvfb-run -a npx wdio run wdio.conf.ts --spec tests/manual-layout.e2e.ts`
- En échec : tous les tests des 4 fichiers (le fichier Rust ne compile pas sans `ViewState.order`, les specs sans les modules `layout-manual.logic` / `layout-drag.logic` et le 2e argument de `computeLayouts`)
  - view_state.rs : 5 nouveaux tests (`nothing_is_ordered_by_default`, `the_order_is_read_back_after_reopening_the_session`, `the_order_is_kept_when_hidden_is_rewritten`, `the_file_holds_order_as_an_object_of_parent_to_children`, `a_file_without_order_reads_as_not_ordered`) — champ `order: BTreeMap<NodeId, Vec<NodeId>>` absent de `ViewState`. Le test existant `unknown_fields_are_ignored_when_reading` a perdu son `"order":["a","b"]` (forme périmée).
  - layout-manual.logic.spec.ts : `manualChildOrder` (4), `newNodeIds` (3), `layoutGraph` avec ordre manuel (3), `computeLayouts(graph, order)` (2) — module et 2e paramètre absents.
  - layout-drag.logic.spec.ts : `dragStarted` (1), `dropSlot` (6) — module absent (`DRAG_THRESHOLD`, `dragStarted`, `dropSlot`).
  - manual-layout.e2e.ts : 1 test — le glisser de l'en-tête ne déplace pas la boîte (il déplace la carte), pas de `moved-banner`, `layout-personal`, `layout-reset`.

## Green

- Fichiers : `src/domain/relief-model/src/api.rs`, `docs/contract/view-state.schema.json`, `src/ui/src/app/core/models/contract.ts` ; `src/ui/src/app/modules/map/helpers/{layout-manual,layout-drag}.logic.ts` (nouveaux), `layout.logic.ts`, `layout-compute.logic.ts`, `map-scene.logic.ts` ; `business/{map.business,layout-executor,layout.worker,worker-layout-executor}.ts` ; `components/map-canvas/*` (component, html, scss, painter), `components/map-page/map-page.component.html` ; `src/ui/public/i18n/{en,fr}.json`
- Changement : `ViewState.order` (BTreeMap parent -> enfants) ; `computeLayouts(graph, order)` et `manualChildOrder`/`newNodeIds` (ordre manuel = contrainte de `layoutGraph`, le haut niveau tient au moins deux boîtes par rangée). Glisser par l'en-tête (seuil 6 px, `dropSlot`) : à chaque changement d'emplacement seulement, `layoutGraph` est refait avec l'ordre affiché (`orderWithSlot`), sans optimiseur ; arêtes de la boîte masquées, calque DOM (cadre, emplacement en pointillés, fantôme, rouge hors conteneur), poignée au survol. Au lâcher : ordre enregistré avec `hidden`, puces « ✋ ordre manuel » / « nouveau » au peintre, bandeau « Déplacé · Annuler » (Ctrl Z, 10 s), fil d'Ariane « Disposition personnelle · Réinitialiser », « Réinitialiser la disposition » dans Affichage.
- Suite : cargo 898 passés, 0 échoué (baseline 893) ; web 1311 passés, 0 échoué (baseline 1292) ; e2e : manual-layout, hide-nodes, map-canvas, minimap, panel-controls, shell, diff-layer, node-panel verts ; `just lint` propre ; aucun fichier de test non indexé modifié. Bench S05 non relancé.
- Questions ouvertes : les fichiers sans module (fichiers « en vrac » d'un paquet ou du dépôt) ne font pas partie de l'ordre et restent en fin (requis par `manualChildOrder` du test) ; les budgets SCSS Angular de `map-canvas` et `map-page` sont dépassés (avertissements, pas erreurs) ; le glisser n'a pas de vérification visuelle dans le navigateur de ma part.

## Review

- Verdict : ship
- Must fix : aucun
- Consider :
  - layout.logic.ts (shelfPack `pairs`) : sans ordre manuel du haut niveau, la disposition est inchangée (`ManualChildOrder` n'est créé que si `fixed.size > 0`, test « is the automatic layout without a manual order »). Mais en glissant au haut niveau d'une carte automatique, la première permutation bascule en « deux boîtes par rangée » : léger saut visuel pendant le glisser, identique au résultat au lâcher.
  - map-canvas.component.ts startPan : `DRAG_THRESHOLD` 6 px contre `CLICK_TOLERANCE` 4 px : entre 4 et 6 px, ni clic, ni glisser, ni pan (inoffensif). Aligner ou commenter.
  - map-canvas.component.scss : 4853 -> 6227 o, budget `anyComponentStyle` 4 kB (avertissement déjà là avant ; map-page n'a pas changé). Sortir le calque de glisser en composant ou fichier dédié.
  - map.business.ts `layoutPersonal` : une clé d'ordre périmée (conteneur disparu) garde « Disposition personnelle » affiché ; purger au chargement.
  - map-canvas.component.ts : `handleLost` déclaré après `move` qui l'utilise ; le remonter.

## Answer

- **Cœur** : `ViewState.order: BTreeMap<NodeId, Vec<NodeId>>` (parent → enfants), enregistré avec `hidden` dans `view.json` ; contrat régénéré.
- **UI** : `layout-manual.logic.ts` (`manualChildOrder`, `newNodeIds`) et `layout-drag.logic.ts` (`dragStarted`, seuil 6 px ; `dropSlot`) ; `computeLayouts(graph, order)` : l'ordre manuel est une contrainte de `layoutGraph` (sans optimiseur pour un conteneur ordonné ; sans ordre, disposition inchangée). Glisser par l'en-tête (poignée au survol) : disposition refaite seulement au changement d'emplacement, sœurs décalées, emplacement en pointillés, conteneur encadré, rouge et retour hors conteneur, arêtes de la boîte masquées ; pas de glisser au niveau symbole. Au lâcher : « ✋ ordre manuel », puce « nouveau », bandeau « Déplacé · Annuler » (Ctrl Z, 10 s), fil d'Ariane « Disposition personnelle · Réinitialiser », « Réinitialiser la disposition » dans Affichage. Clés d'ordre de conteneurs disparus purgées au premier affichage.
- **Décisions** : les fichiers « en vrac » d'un conteneur qui n'est pas un module restent en fin, hors de l'ordre ; un clic sur un en-tête reste un clic jusqu'au seuil de glisser.
- **Vérifié** : cargo 898 / 0 (baseline 893), web 1311 / 0 (baseline 1292), `just lint` propre (avertissement de budget SCSS de `map-canvas`, 4,06 kB pour 4 kB, déjà dépassé avant), e2e complet 222 passés, 1 ignoré, 0 échec. Bench `dense` (S05) : pan p95 4 ms (budget 16), zoom 10 ms (33), aucune tâche longue. Review : ship ; Consider appliqués.
- **Doc** : `map` (« Ranger à la main »), FR et EN ; `just docs-build` passe ; captures non régénérées (phase alpha).
