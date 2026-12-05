# R20 Panneau gauche « Mon parcours » (maquette v4)

Status: resolved
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `review` (panneau gauche)

Maquette : `docs/product/maquette/index.html` (mode Relire la PR, panneau gauche) et `v4.html`. v4 validée par l'utilisateur le 2026-11-30.

## Comportement

- En-tête du panneau : « Mon parcours » en relecture, « Exploration » en exploration, avec le bouton de détachement à droite.
- Carte de la PR : nombre de fichiers, `+` / `−`, nombre de commits ; une barre empilée des symboles changés par statut (ajouté, modifié, supprimé, déplacé) avec sa légende ; la progression « N / M vus ».
- « À regarder d'abord » : les signaux classés par gravité (signature cassante, violation introduite, appelant à risque hors du diff, nouveau couplage entre modules), les quatre premiers visibles, « + N autres » déplie le reste ; violations déjà existantes et couplages retirés en lignes discrètes. Clic : sélectionne et cadre l'élément.
- Ordre de lecture : chaque ligne porte des pastilles (signature cassante, violation, nouveau, `+a −d`) ; l'interrupteur « Pas à pas » reste dans l'en-tête de la section.
- Barre collée en bas du panneau : l'élément en cours, « Passer » et « ✓ Vu, suivant `n` ».
- « Affichage » replié par défaut (disposition) ; les calques restent dans le menu Calques.

## Critères d'acceptation

- [x] Logique : classement des signaux par gravité, découpe « quatre premiers + autres ».
- [x] e2e acme-shop : en relecture, l'en-tête dit « Mon parcours », la barre empilée et la progression sont là, « À regarder d'abord » commence par la signature cassante, « + N autres » déplie, la barre collée avance.
- [x] Doc `review` FR/EN.

## Baseline

`just test-summary` (2026-11-30, après R22) : cargo 906 passed, 0 failed ; web 1342 passed, 0 failed.

## Seams

- **Logique** `src/ui/src/app/modules/review/helpers/review-summary.logic.ts` (ou un `*.logic.ts` voisin, Vitest) : attrape le classement des signaux par gravité (signature cassante > violation introduite > appelant à risque hors du diff > nouveau couplage), la découpe « quatre premiers + N autres », la mise à part des violations existantes et couplages retirés, et le décompte de la barre empilée par statut. Rate le rendu et le câblage.
- **e2e** `tests/e2e/tests/left-panel.e2e.ts` sur acme-shop : en relecture l'en-tête dit « Mon parcours » (« Exploration » en exploration), barre empilée et progression présentes, « À regarder d'abord » commence par la signature cassante, « + N autres » déplie, la barre collée « ✓ Vu, suivant » avance, « Affichage » replié. Rate les cas limites du classement.

## Red

- Fichiers de test : `src/ui/src/app/modules/review/helpers/review-signals.logic.spec.ts` (nouveau), `tests/e2e/tests/left-panel.e2e.ts` (bloc `my journey panel` ajouté ; les tests existants y passent encore mais « section title is 11 px » et les ordres de sections supposent `layout-section` visible : à adapter en green avec le repli de « Affichage »)
- Lancer : `cd src/ui && npx --prefix web ng test --watch=false --include src/app/modules/review/helpers/review-signals.logic.spec.ts` ; `cd tests/e2e && xvfb-run -a npx wdio run wdio.conf.ts --spec tests/left-panel.e2e.ts`
- API attendue dans `review-summary.logic.ts` : `rankSignals(summary) -> { ranked, quiet }` (signaux `{ kind, target }`, kinds `breaking | violation | out-of-diff | new-coupling`, calmes `existing-violation | removed-coupling`), `splitSignals(ranked, limit = 4) -> { shown, rest }`, `symbolStatusCounts(nodes: NodeChange[]) -> { added, modified, removed, moved }`.
- En échec : 3 groupes unitaires (compilation : `rankSignals`, `splitSignals`, `symbolStatusCounts` n'existent pas), 8 tests e2e
  - titre « My journey » / « Exploration » — `left-panel-title` absent
  - carte PR — `pr-files`, barre empilée `pr-status-bar`, légende, `pr-progress-label` absents
  - « Look at first » — premier signal `violation` au lieu de `breaking` (pas de classement), pas de `signals-more`
  - clic sur un signal — sélectionne `validateCodeLocally` au lieu de `SessionStore.refresh`
  - pastilles des lignes d'ordre de lecture — `reading-pill-*` absents
  - barre collée — `reading-bar` absent
  - « Passer » — `reading-bar-current` absent
  - « Affichage » replié — `display-toggle` absent

## Green

- Fichiers : `src/ui/src/app/modules/review/helpers/review-summary.logic.ts`, `src/ui/src/app/modules/review/components/signals-section/*`, `src/ui/src/app/modules/review/components/reading-order-section/*`, `src/ui/src/app/modules/map/components/map-page/map-page.component.{ts,html,scss}`, `src/ui/public/i18n/{en,fr}.json`, `docs/user/src/content/docs/{,en/}review.md`
- Changement : `rankSignals` / `splitSignals` / `symbolStatusCounts` ; « À regarder d'abord » classé avec « + N autres » et lignes `quiet-row` ; carte PR (fichiers, +/−, commits, barre empilée, légende, « N / M seen ») ; titre « Mon parcours » / « Exploration » ; pastilles `reading-pill-*` ; barre collée `reading-bar` (Passer, ✓ Vu suivant) ; « Affichage » replié (section masquée par `hidden`, toujours dans le DOM).
- Suite : cargo 906/0 (baseline 906/0) ; web 1350 réussis, 4 échoués (baseline 1342/0, +12 nouveaux tests) ; e2e `layout`, `manual-layout`, `reading-order` verts ; `left-panel` 14/15.
- Questions ouvertes : résolues (voir Answer).

## Answer

- Logique (`review-summary.logic.ts`) : `rankSignals` classe par gravité (signature cassante > violation introduite > appelant à risque hors du diff > nouveau couplage) et met à part violations existantes et couplages retirés (lignes discrètes `quiet-row`, comme les fichiers seulement reformatés) ; `splitSignals` donne les quatre premiers + le reste ; `symbolStatusCounts` alimente la barre empilée.
- Panneau gauche : titre « Mon parcours » / « Exploration », carte de la PR (fichiers, +/−, commits, barre empilée + légende, « N / M vus »), « À regarder d'abord » avec « + N autres », pastilles sur les lignes de l'ordre de lecture, barre collée (entrée en cours, Passer, ✓ Vu, suivant `n`), « Affichage » replié par défaut.
- Tests anciens adaptés par l'agent red au nouveau comportement : `signals-section.component.spec.ts`, `map-page-left-panel.component.spec.ts`, e2e `layout`, `manual-layout`, `structural-overview` (helper `openDisplay()`).
- Après la suite complète, correctif green : nouveaux boutons conformes à la règle de style des panneaux, `track $index` dans la liste des signaux (clés en double possibles).
- Vérifié : `just test-summary` cargo 906 / web 1354 (un échec intermittent sur 4 runs, test `diff-panel-note-line` instable sous charge, sans lien), `just lint` propre, `just e2e-summary` 234 passed, 1 skipped, 0 failed. Pas de relecture de captures (la suite n'en produit pas).
- Doc `review` FR/EN (panneau gauche). Captures de doc non régénérées (phase alpha).
- Consider laissés : la ligne « nouveau couplage » n'est pas cliquable (pas de nœud) ; `Signal` pourrait porter son détail au lieu de rechercher dans le résumé ; `skipCurrent`/`seenNextCurrent` dupliquent en partie `markSeenAndNext`.
