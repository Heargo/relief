# R11 Suivre les dépendances transitives sans se perdre

Status: resolved
Type: task
Blocked by: R05, R04
UI: oui
Doc: docs/user `review` (ordre de lecture, rayon d'impact)

Spec: `../spec.md` (Phase 13)

## Constat

Retour du 2026-11-20 (`quicknotes.md`) : en relecture, on suit un appelant, puis l'appelant de l'appelant, et on ne sait plus d'où on vient ni ce qu'on a déjà vérifié hors du diff.

## À faire

- **Où suis-je** : en relecture, l'inspecteur dit si le nœud sélectionné est dans le diff ou non, et s'il ne l'est pas, à combien de sauts il est de l'entrée de lecture en cours (« hors diff · appelant à 2 sauts de `invoice.ts` (3/14) »).
- **Revenir** : touche `r` et bouton « Revenir à l'entrée 3/14 » : sélectionne et cadre l'entrée de lecture en cours (la dernière sélectionnée depuis l'ordre de lecture, ou par `n` / `p`).
- **Vérifié** : un nœud hors du diff (un appelant de l'impact, par exemple) se marque « vérifié » (touche `v`, comme « vu ») ; même stockage que « vu » ; les lignes du rayon d'impact et les nœuds de la carte le montrent (coche, nœud atténué) ; le rayon d'impact compte « 4/8 appelants vérifiés ».

## Critères d'acceptation

- [x] Test du cas d'usage : un nœud hors diff marqué vérifié est relu après réouverture ; il ne compte pas dans la progression « x/y vus » du diff.
- [x] e2e acme-shop : depuis l'entrée `SessionStore.refresh`, sélectionner `renewSubscriptions` dans l'impact affiche « hors diff », `v` le marque vérifié, `r` revient à `SessionStore.refresh`.

## Baseline

Après R09 (`8ba8f6d`, 2026-11-26) : cargo 856 passed, 0 failed ; web 1194 passed, 0 failed ; e2e vert hors du parcours de ce ticket.

## Seams

1. **Cas d'usage de `relief-app` sur acme-shop** (marquer un nœud hors diff « vérifié », même stockage que « vu ») : attrape l'enregistrement et la relecture après réouverture de la `Session`, et que « vérifié » ne compte pas dans la progression « x/y vus » du diff ; rate l'UI.
2. **Module de logique TS** (`*.logic.ts`, Vitest) pour « où suis-je » (dans le diff ou non, nombre de sauts et sens appelant / appelé jusqu'à l'entrée de lecture en cours) et le compte « x/y appelants vérifiés » de l'impact : attrape les règles de calcul ; rate le câblage et le rendu.
3. **e2e WebdriverIO acme-shop** : depuis l'entrée `SessionStore.refresh`, sélectionner `renewSubscriptions` dans l'impact affiche « hors diff », `v` le marque vérifié, `r` revient à `SessionStore.refresh` : attrape le parcours et les touches ; rate les cas limites (couverts par 1 et 2).

## Red

- Fichiers de test : `src/ui/src/app/modules/review/helpers/orientation.logic.spec.ts`, `tests/e2e/tests/stay-oriented.e2e.ts` (+ champ `verified?` sur `SceneNode` dans `tests/e2e/helpers/map-scene.ts`), `src/app/relief-app/tests/review_verified.rs`
- Lancer : `cd src/ui && npx --prefix web ng test --watch=false --include src/app/modules/review/helpers/orientation.logic.spec.ts` ; `cd tests/e2e && GDK_BACKEND=x11 xvfb-run -a -s "-screen 0 3840x2160x24" npx wdio run wdio.conf.ts --spec tests/stay-oriented.e2e.ts` ; `cargo test -p relief-app --test review_verified`
- API attendue : `orientation.logic.ts` exporte `whereAmI(graph, diffIds: Set, selected, entry|null) -> {inDiff:true} | {inDiff:false, hops:number|null, relation:'caller'|'callee'|null}` (entrée fichier = ses symboles) et `verifiedCallers(reached: ImpactedNode[], seen: string[]) -> {verified,total}` (total = appelants `outOfDiff`). Contrat e2e en tête de la spec (`where-am-i` avec `data-in-diff/hops/relation`, `back-to-entry`, `impact-row[data-node-id][data-verified]`, `impact-verified-count`, `verified` sur les nœuds de scène). `r` et `v` : `r` libre ; `v` existe déjà (`shortcuts.logic.ts`) et doit marquer « vérifié » hors diff.
- En échec : 2 tests TS (le fichier entier : 7 `it`, module `./orientation.logic` introuvable), 1 e2e :
  - `orientation.logic.spec.ts` (whereAmI x5, verifiedCallers x2) — le module `orientation.logic` n'existe pas
  - `stay-oriented.e2e` « from the entry SessionStore.refresh… » — `where-am-i` introuvable dans l'inspecteur
- Déjà verts (stockage existant suffit, `ReviewState.seen` accepte n'importe quel id) : `review_verified.rs`, 2 tests (relecture après réouverture d'un nœud hors diff ; absent de l'ordre de lecture). Ils verrouillent le comportement ; la non-comptabilisation « x/y vus » se joue côté TS/e2e (`reading-progress` inchangé).

## Green

- Fichiers : `src/ui/src/app/modules/review/helpers/orientation.logic.ts` (nouveau), `src/ui/src/app/modules/review/business/{reading-order,impact}.business.ts`, `src/ui/src/app/modules/review/components/impact-section/impact-section.component.{ts,html,scss}`, `src/ui/src/app/modules/map/components/map-page/map-page.component.{ts,html,scss}`, `src/ui/src/app/modules/map/helpers/{shortcuts,map-scene}.logic.ts`, `src/ui/src/app/modules/map/components/map-canvas/map-painter.ts`, `src/ui/public/i18n/{en,fr}.json`
- Changement : `whereAmI` / `verifiedCallers` (BFS appelants/appelés depuis l'entrée, fichier = ses symboles) ; ligne « où suis-je » et bouton « Revenir à l'entrée n/m » dans l'inspecteur, touche `r` (aide des raccourcis incluse) ; `v` hors diff = `toggleVerified` (même stockage `seen`, hors `reading-progress`) ; impact : `data-node-id`, `data-verified`, coche, « x/y appelants vérifiés » ; nœud vérifié atténué avec badge sur la carte (`verified` dans la scène). Choix : sélectionner dans l'impact un appelant/appelé hors diff garde le rayon de l'entrée (`ImpactBusiness.keeps` / `seedId`), sinon la ligne cliquée disparaît de la liste.
- Suite : cargo 858 réussis / 0 échoué (baseline 856, +2 de `review_verified`) ; web 1201 / 0 (baseline 1194, +7) ; e2e `stay-oriented`, `panel-controls`, `impact`, `edge-emphasis`, `flow-trace`, `map-scene`, `focus-layers` verts ; lint propre ; aucun fichier de test modifié.
- Questions ouvertes : `SceneNode.verified` est optionnel (`map-painter.spec.ts` construit des `SceneNode` sans ce champ) ; avec le rayon conservé, on ne peut plus descendre plus loin depuis un appelant hors diff sans repasser par un nœud du diff.

## Answer

- **UI** : `orientation.logic.ts` (`whereAmI` : dans le diff ou non, sauts et sens appelant / appelé depuis l'entrée de lecture en cours, un fichier comptant comme ses symboles ; `verifiedCallers`). L'inspecteur affiche « où suis-je » et « Revenir à l'entrée n/m » (touche `r`, dans l'aide des raccourcis). `v` hors diff marque « vérifié » (même stockage que « vu », hors de la progression du diff). Le rayon d'impact coche les nœuds vérifiés et compte « x/y appelants vérifiés » ; la carte les atténue avec un badge.
- **Cœur** : inchangé, `ReviewState.seen` accepte déjà tout id ; deux tests de caractérisation (`review_verified.rs`) le fixent.
- **Décision** : sélectionner depuis l'impact un nœud hors diff atteint par le rayon garde le rayon de l'entrée (sinon la ligne cliquée disparaît et on ne peut pas vérifier en série). Limite assumée : pour descendre plus loin, repasser par un nœud du diff ou `r`.
- **Vérifié** : cargo 858 / 0 (baseline 856), web 1201 / 0 (baseline 1194), `just lint` propre, e2e complet 207 passés, 1 ignoré, 0 échec. Review : ship ; les « Consider » (extraire la présentation de l'orientation en logique pure, garde côté business pour `toggleVerified`, état du rayon conservé dans `ImpactBusiness`) sont laissés pour plus tard.
- **Doc** : `review` (« Ne pas se perdre hors du diff ») et raccourcis `r` / `v` de `map`, FR et EN ; `just docs-build` passe ; captures non régénérées (phase alpha).
