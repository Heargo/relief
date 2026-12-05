# U26 Mini-carte

Status: resolved
Type: task
Blocked by: U02, S06
UI: oui
Doc: docs/user `map` (mini-carte)

Spec: `../spec.md`

## Constat

Zoomé au niveau des symboles d'un gros dépôt, on ne sait plus où on est dans l'ensemble.

## À faire

- Une mini-carte dans un coin (masquable, mémorisée) : les systèmes et modules du layout en aplats, le cadre de la vue, les nœuds changés en points de leur couleur de diff (et les nœuds atteints par l'impact quand le calque est actif).
- Clic ou glisser dans la mini-carte : déplace la vue.
- Rendu en un seul `canvas`, redessiné au changement de layout ; seul le cadre suit la caméra.

## Critères d'acceptation

- [x] e2e : cliquer dans la mini-carte déplace la caméra ; le cadre suit un pan.
- [x] Budget de rendu de S05 toujours tenu avec la mini-carte affichée.

## Baseline

Après R10 (2026-11-29) : cargo 893 passed, 0 failed ; web 1273 passed, 0 failed ; e2e 216 passed, 1 skipped, 0 failed.

## Seams

1. **Logique TS de la mini-carte** (`minimap.logic.ts`, Vitest) : échelle monde → mini-carte d'après les bornes du layout, cadre de la vue depuis la caméra, point cliqué → nouveau centre de caméra, points des nœuds changés (et atteints par l'impact) avec leur couleur : attrape la géométrie ; rate le canvas.
2. **e2e acme-shop** : cliquer dans la mini-carte déplace la caméra ; le cadre suit un pan ; la mini-carte se masque et le choix est mémorisé (API de scène et attributs du cadre) : attrape le parcours ; rate le détail du dessin.
3. **Budget de rendu de S05** (`just bench-ui` sur la fixture `dense`) avec la mini-carte affichée : attrape une régression de performance ; rate le reste.

## Red

- Fichiers de test : `src/ui/src/app/modules/map/helpers/minimap.logic.spec.ts`, `tests/e2e/tests/minimap.e2e.ts`, `tests/e2e/bench/render.ts` (précondition ajoutée, partagée par `dense` et `excalidraw`)
- Lancer :
  - `cd src/ui && npx ng test --watch=false --include src/app/modules/map/helpers/minimap.logic.spec.ts`
  - `cd tests/e2e && GDK_BACKEND=x11 xvfb-run -a -s "-screen 0 3840x2160x24" npx wdio run wdio.conf.ts --spec tests/minimap.e2e.ts`
  - `cd tests/e2e && GDK_BACKEND=x11 xvfb-run -a -s "-screen 0 3840x2160x24" npx wdio run wdio.bench.conf.ts --spec bench/dense.bench.ts`
- En échec : tous les tests (20)
  - minimap.logic.spec.ts (14 tests : `minimapTransform` ×2, `minimapBlocks`, `minimapFrame` ×3, `minimapPointToCenter` ×3, `minimapDots` ×3) — le module `./minimap.logic` n'existe pas (erreur de compilation TS2307).
  - minimap.e2e.ts, 5 tests (affichage avec cadre, clic déplace la caméra, glisser dans la mini-carte, le cadre suit un pan, masquer + mémoriser après rechargement) — pas de `minimap`, `minimap-frame` ni `minimap-toggle` dans l'UI.
  - dense.bench.ts, 1 test — la mini-carte (`[data-testid="minimap"]`) n'est pas affichée ; le bench exige qu'elle le soit avant de mesurer.
- Contrat UI posé par l'e2e : `minimap` (conteneur, absent une fois masquée), `minimap-canvas` (unique `<canvas>`), `minimap-frame` (attributs `data-x/y/w/h` en pixels de la mini-carte), `minimap-toggle` (bouton ; masquer/afficher ; choix en `localStorage`, survit à un rechargement). Affichée par défaut.
- API de `minimap.logic.ts` : décrite en tête de `minimap.logic.spec.ts` (`minimapTransform`, `minimapBlocks`, `minimapFrame`, `minimapPointToCenter`, `minimapDots`).
- Seam 3 : le bench n'asserte aucun budget (il enregistre des chiffres dans `target/bench-ui/`). Le test se limite donc à exiger la mini-carte affichée ; la comparaison au budget de `docs/bench.md` reste à faire à la main avec `just bench-ui`.

## Green

- Fichiers : `src/ui/src/app/modules/map/helpers/minimap.logic.ts`, `src/ui/src/app/modules/map/components/minimap/minimap.component.{ts,html,scss}`, `src/ui/src/app/modules/map/business/map.business.ts`, `src/ui/src/app/modules/map/components/map-canvas/map-canvas.component.{ts,html}`, `src/ui/public/i18n/en.json`, `src/ui/public/i18n/fr.json`
- Changement : `minimap.logic.ts` (fonctions pures : transformation, blocs, cadre, point vers centre, points de diff/impact, taille). `MinimapComponent` : un seul `canvas` redessiné au changement de layout, de marques ou de thème (couleurs lues sur les tokens `--relief-*`), cadre en élément séparé qui suit la caméra (attributs `data-x/y/w/h`), clic/glisser avec capture du pointeur (sans pan de la carte dessous), bouton `.iconbtn` `minimap-toggle`, canvas aux proportions du layout. `MapBusiness` : `layout`, `changedStatuses` (fichiers et symboles changés), `centerOn`, `minimapShown`/`toggleMinimap` (`localStorage` `relief.minimap`, affichée par défaut). Clés `map.minimap.*` EN/FR.
- Suite : cargo 893 réussis, 0 échoué ; web 1285 réussis, 0 échoué (baseline 893 / 1273 ; un échec isolé et non reproductible de `diff-panel-text-change` au premier passage, vert seul et au second passage) ; e2e `minimap` 5/5, `panel-controls` 3/3, `readable-zoom` 2/2 ; lint propre. Bench `dense` (p95 de `work`, fit / zoomed, mini-carte affichée) : pan 4 / 2 ms (budget 16), zoom molette 14 / 12 ms (budget 33), sélection 27 / 27 ms (budget 100), 0 tâche longue ; budgets de `docs/bench.md` tenus.
- Questions ouvertes : aucune (`docs/user` non touché, comme demandé ; les avertissements de budget SCSS de `ng build` sur map-canvas et map-page existaient déjà)

## Review

- Verdict : ship
- Must fix : aucun
- Consider :
  - `minimap.logic.ts:50` (`minimapSize`) et le repli `moved` → couleur `modified` de `minimapDots` : aucun test unitaire ; `MapBusiness.changedStatuses` (exclusion des `oldLocation`, fichiers et symboles seulement) et `centerOn`/`toggleMinimap` n'ont pas de test business.
  - `minimap.component.ts:68` : pendant l'animation de changement de disposition, `layout()` change à chaque frame, donc le canvas est redimensionné et redessiné à chaque frame (hors pan/zoom, mais coûteux) ; envisager de ne redessiner qu'au layout final.
  - `minimap.component.html:2` : seul `pointerdown`/`dblclick` sont stoppés ; une molette au-dessus de la mini-carte zoome la carte dessous (peut être voulu).
  - `minimap.component.ts:105` : `lostpointercapture` n'est pas géré (seul `pointercancel` l'est) ; `dragging` pourrait rester vrai dans un cas rare.
  - `minimap.component.ts:82` : `getComputedStyle` + 6 lectures de variables à chaque dessin ; `BOX`, rayon 2 et alphas en constantes nommées.

## Answer

- **UI** : `minimap.logic.ts` (transformation, blocs, cadre, point → centre, points de diff et d'impact, taille) ; `MinimapComponent`, frère de `app-map-canvas` dans `map-page` (la carte garde un seul `canvas`), en surimpression dans un coin : systèmes et modules en aplats, cadre de la vue, nœuds changés en points de leur couleur (et atteints par l'impact quand le calque est actif) ; clic ou glisser = déplacer la vue (capture du pointeur, molette stoppée) ; un seul canvas, redessiné au plus une fois par frame au changement de layout, de marques ou de thème, jamais pendant un pan (seul le cadre suit la caméra) ; bouton masquer / afficher mémorisé (`relief.minimap`, affichée par défaut).
- **Budget de rendu (S05)**, bench `dense` mini-carte affichée, p95 de `work` (vue entière / zoomée) : pan 4 / 2 ms (budget 16), zoom molette 14 / 12 ms (33), sélection 27 / 27 ms (100) ; aucune tâche longue. Mesuré avant les retouches de review (redessin regroupé, qui ne peut que réduire le coût).
- **Vérifié** : cargo 893 / 0 (= baseline), web 1292 / 0 (baseline 1273), `just lint` propre, e2e complet 221 passés, 1 ignoré, 0 échec (un premier passage avait 3 échecs dans `map-canvas.e2e.ts` : la mini-carte était dans le conteneur de la carte ; corrigé). Review : ship ; Consider appliqués.
- **Doc** : `map` (« Zoom et navigation » : mini-carte), FR et EN ; `just docs-build` passe ; captures non régénérées (phase alpha).
