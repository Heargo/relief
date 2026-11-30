# U33 Bascule ancêtre commun / diff direct et ligne de lecture sur la carte (maquette v3)

Status: resolved
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `review` (comparaison)

Maquette : `docs/product/maquette/index.html` (carte de la PR, panneau gauche). Placement validé le 2026-11-30 : dans la carte de la PR, comme aujourd'hui, pas dans la barre du haut.

## Écarts avec l'app

- Libellés : on garde le vocabulaire de K05, **source fusionnée dans destination**, source à gauche (décision de l'utilisateur, 2026-11-30). La maquette l'utilise aussi.
- La flèche porte le mode : `···→` depuis l'ancêtre commun (`base...head`), `→` diff direct (`base..head`) ; un clic bascule. L'app lit les deux formes mais ne permet pas de basculer.
- Ligne de lecture sur la carte (en haut à gauche) : « La carte montre ce que *head* change par rapport à *base*, depuis leur ancêtre commun *sha* ». Affichée à l'ouverture, au retour en relecture et à chaque changement de plage, puis s'efface après 5 s ou au premier geste sur la carte. L'app l'affiche sous le sélecteur, au survol.

## Critères d'acceptation

- [x] Logique : texte de la ligne de lecture pour `...`, `..` et l'arbre de travail.
- [x] e2e acme-shop : la ligne est visible à l'ouverture ; un clic sur la flèche passe en diff direct.
- [x] Doc FR/EN.

## Baseline

`just test-summary` (2026-11-30, après R21) : cargo 906 passed, 0 failed ; web 1367 passed, 0 failed. Deux tests unitaires instables préexistants (`layout-optimize` « is deterministic », `diff-panel-text-change`).

## Seams

- **Logique** `src/ui/src/app/modules/review/helpers/range.logic.ts` (Vitest) : attrape le texte de la ligne de lecture pour `base...head` (avec le sha de l'ancêtre commun), `base..head` et l'arbre de travail, et la bascule `...` ↔ `..` d'une plage. Rate l'affichage et le minutage.
- **e2e** `tests/e2e/tests/pr-comparison.e2e.ts` sur acme-shop : la ligne de lecture est visible sur la carte à l'ouverture, en haut à gauche ; un clic sur la flèche de la carte de la PR passe en diff direct (`→`) et la ligne change ; la ligne s'efface au premier geste sur la carte. Rate les cas limites du texte.

## Red

- Fichiers de test : `src/ui/src/app/modules/review/helpers/range.logic.spec.ts`, `tests/e2e/tests/pr-comparison.e2e.ts`, `tests/e2e/tests/base-head-reference.e2e.ts` (adapté)
- Lancer : `cd src/ui && npx ng test --watch=false --include src/app/modules/review/helpers/range.logic.spec.ts` ; `cd tests/e2e && xvfb-run -a npx wdio run wdio.conf.ts --spec tests/pr-comparison.e2e.ts` (après `just build`)
- En échec : 9 tests
  - Vitest `range.logic.spec.ts` : le fichier ne compile pas, `toggleMergeBase` et `rangeArrow` ne sont pas exportés (6 tests en dépendent, les 3 `readingLine` existants du même fichier sont aussi bloqués par la compilation).
  - e2e « shows the reading line at the top left of the map on opening » — `map-reading-line` absent.
  - e2e « a click on the arrow switches to a direct diff and the line changes » — `compare-arrow` absent.
  - e2e « the reading line fades at the first gesture on the map » — `map-reading-line` absent.
- Tests existants adaptés : `base-head-reference.e2e.ts` (`range-reading` renommé `map-reading-line` : tests « names head, base and the sha », « fades after a few seconds » et « swap is disabled on the working tree »).

## Green

- Fichiers : `src/ui/src/app/modules/review/helpers/range.logic.ts`, `.../review/business/range-picker.business.ts`, `.../review/components/range-picker/range-picker.component.{ts,html,scss}`, `.../map/components/map-page/map-page.component.{ts,html,scss}`, `src/ui/public/i18n/{en,fr}.json`, `docs/user/src/content/docs/review.md`, `docs/user/src/content/docs/en/review.md`
- Changement : `toggleMergeBase` et `rangeArrow` dans `range.logic.ts` ; bouton `compare-arrow` (`.iconbtn`, désactivé sur l'arbre de travail) entre « fusionnée dans » et la destination ; l'état de la ligne de lecture (affichage, minuteur 5 s) passe dans `RangePickerBusiness` et la ligne `map-reading-line` est rendue en haut à gauche de la carte (`map-page`), effacée au `pointerdown` ou à la molette sur la carte, réaffichée au retour en relecture ; clés i18n `review.rangePicker.arrow*` EN/FR ; doc FR/EN.
- Suite : cargo 906 passés / 0 échoué ; web 1373 passés / 0 échoué (baseline 1367 + 6 nouveaux) ; e2e pr-comparison 6, base-head-reference 5, range-picker 8, panel-controls 3 passent ; `just lint` propre.
- Questions ouvertes : aucune (note : `pointer-events: none` sur la ligne la rend « not interactable » pour WebKitWebDriver, donc retiré).

## Answer

- `range.logic.ts` : `toggleMergeBase` (`...` ↔ `..`, arbre de travail inchangé) et `rangeArrow` (`···→` / `→`).
- Carte de la PR : bouton `compare-arrow` entre « fusionnée dans » et la destination, qui bascule ancêtre commun / diff direct (désactivé sur l'arbre de travail). Vocabulaire de K05 gardé.
- Ligne de lecture `map-reading-line` en haut à gauche de la carte (remplace la ligne au survol sous le sélecteur) : affichée à l'ouverture, au retour en relecture et à chaque changement de plage, effacée après 5 s ou au premier `pointerdown`/molette dans la zone centrale. Minutage dans `RangePickerBusiness`.
- Test existant adapté par le red : `base-head-reference.e2e.ts` (`range-reading` → `map-reading-line`).
- Vérifié : `just lint` propre, `just e2e-summary` 241 passed, 1 skipped, 0 failed, `just test-summary` cargo 906 / web 1373. Review « ship ».
- Doc `review` FR/EN. Captures de doc non régénérées (phase alpha).
- Consider laissés : l'écoute du geste couvre toute la zone centrale (un clic sur un panneau flottant efface aussi la ligne) ; pas de test unitaire du minutage (e2e seulement) ; façades `showReading()`/`flash()` dans le composant.
