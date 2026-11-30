# R22 `n` marque vu puis avance

Status: resolved
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `review` (raccourcis), aide des raccourcis

Choix de la maquette v4, validé par l'utilisateur le 2026-11-30.

## Comportement

- `n` = « Vu, suivant » : marque vu l'élément en cours de l'ordre de lecture (fichier, symbole ou commit selon le mode), puis ouvre le suivant non vu. Sans élément en cours, ouvre le premier non vu.
- `p` reste « précédent » sans rien marquer ; `v` bascule vu / non vu.
- L'aide des raccourcis et le bouton « Vu, suivant » affichent `n`.

## Critères d'acceptation

- [x] Business : `n` sur un élément non vu le marque vu et avance ; sur le dernier, marque vu sans boucler sur un vu.
- [x] e2e acme-shop : deux `n` depuis l'ouverture : le premier fichier est vu, le deuxième est ouvert.
- [x] Doc FR/EN.

## Baseline

`just test-summary` (2026-11-30) : cargo 906 passed, 0 failed ; web 1337 passed, 0 failed.

## Seams

- **Business** `src/ui/src/app/modules/review/business/reading-order.business.ts` (`TestBed`, `ReliefApiService` mocké) : attrape « `n` marque vu l'élément en cours puis ouvre le suivant non vu », le cas sans élément en cours, le dernier élément (pas de boucle sur un vu), `p` qui ne marque rien. Rate le câblage clavier réel et l'affichage.
- **e2e** `tests/e2e/tests/reading-order.e2e.ts` sur acme-shop : deux `n` depuis l'ouverture → le premier fichier est vu, le deuxième ouvert ; l'aide des raccourcis et le bouton « Vu, suivant » affichent `n`. Rate les cas limites (couverts par le business).

## Red

- Fichiers de test : `src/ui/src/app/modules/review/business/reading-order.business.spec.ts`, `tests/e2e/tests/reading-order.e2e.ts`
- Lancer : `cd src/ui && npx ng test --watch=false --include src/app/modules/review/business/reading-order.business.spec.ts` ; `cd tests/e2e && timeout 580 xvfb-run -a npx wdio run wdio.conf.ts --spec tests/reading-order.e2e.ts`
- En échec : 2 tests
  - business `with no current entry opens the first unseen one and marks nothing; p marks nothing either` — `markSeenAndNext(null)` plante (`includes` sur null) ; le test passe `null` par un cast, la signature doit accepter `string | null`. Les 3 autres tests business (marque + avance, saute les vus, dernier sans boucle) passent déjà : `markSeenAndNext(id)` existe, c'est le câblage de `n` qui manque.
  - e2e `n marks the current file seen then opens the next; the help and the button show n` — après deux `n`, la progression reste `0/14` (`n` ne marque pas vu) ; le `kbd` `n` du bouton `reading-mark-next` et le libellé « Seen, next » de l'aide sont aussi attendus.

## Green

- Fichiers : src/ui/src/app/modules/review/business/reading-order.business.ts, src/ui/src/app/modules/map/helpers/shortcuts.logic.ts, src/ui/src/app/modules/map/components/map-page/map-page.component.ts, src/ui/src/app/modules/review/components/reading-order-section/reading-order-section.component.html, src/ui/public/i18n/en.json, src/ui/public/i18n/fr.json
- Changement : `markSeenAndNext` accepte `string | null` (sans élément en cours, ne marque rien). `n` émet `seen-next`, géré par `onReading` (marque vu puis sélectionne le suivant non vu ; en mode commit, il avance toujours d'un commit). Le bouton « Vu, suivant » affiche `<kbd>n</kbd>` ; libellé d'aide EN/FR « Seen, next » / « Vu, suivant ».
- Suite : cargo 906 passed, 0 failed ; web 1341 passed, 0 failed (baseline 906 / 1337) ; e2e reading-order 4 passed ; lint propre.
- Questions ouvertes : doc utilisateur (raccourcis FR/EN) non faite, c'est l'étape doc ; en mode commit `n` ne marque pas vu (il avance seulement).

## Review

- Verdict : fix first
- Must fix :
  - map-page.component.ts:805 — en mode commit, `n` avance sans marquer vu, alors que le ticket dit « marque vu l'élément en cours (fichier, symbole ou commit selon le mode) » ; aucun test ne couvre ce cas — soit marquer vus les fichiers du commit en cours (le « vu » en dérive) puis avancer, avec un test business, soit amender le ticket pour acter l'exception (à trancher par l'utilisateur).
  - docs/user (page `review`, raccourcis, FR + EN) — non mise à jour, `n` change de sens — décrire « Vu, suivant » et le bouton, dans les deux langues.
- Consider :
  - reading-order.business.spec.ts:~255 — `null as unknown as string` est devenu inutile, la signature accepte `string | null` — retirer le cast.
  - en.json / fr.json `map.shortcutsList.next` — libellé long, la clé garde « next » alors que l'action est `seen-next` — renommer la clé si faisable.

## Answer

- `n` (« Vu, suivant ») passe par `onReading('seen-next')` : en mode Fichier/Symbole, `markSeenAndNext(current | null)` marque vue l'entrée en cours puis ouvre la suivante non vue (sans entrée en cours : la première non vue, rien de marqué ; sur la dernière : marquée, pas de boucle sur un vu). En mode Commit, `markCommitSeenAndNext()` marque vus les fichiers du commit en cours (le « vu » d'un commit en dérive) puis avance d'un commit. `p` ne marque rien, `v` inchangé.
- Le bouton « Vu, suivant » montre `<kbd>n</kbd>`, l'aide des raccourcis dit « Seen, next » / « Vu, suivant ».
- Review : première passe « fix first » (mode commit non conforme, doc), corrigé ; seconde passe « ship ». Le test du mode commit a été ajouté par l'agent red (le green ne touche pas aux tests).
- Vérifié : `just test-summary` cargo 906 / web 1342, `just lint` propre, `just e2e-summary` 226 passed, 1 skipped, 0 failed. La suite ne produit pas de captures ; le parcours (`n`, libellé du bouton, aide) est asserté par `reading-order.e2e.ts`.
- Doc : `review` et `map` (raccourcis) en FR/EN. Captures de doc non régénérées (phase alpha).
- Consider laissé : la clé i18n `map.shortcutsList.next` garde son nom.
