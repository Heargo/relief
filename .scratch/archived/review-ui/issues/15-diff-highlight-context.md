# R15 Diff lisible : coloration et contexte

Status: resolved
Type: task
Blocked by: R02
UI: oui
Doc: docs/user `review` (lire le code)

Spec: `../spec.md` (Phase 13)

## Constat

Le panneau du nœud colore le code (highlight.js) mais pas le diff structurel ; le diff montre un contexte fixe autour des lignes changées.

## À faire

- Coloration syntaxique du diff avec le même surligneur que le panneau du nœud (par ligne, en gardant les fonds ajouté / retiré).
- « Afficher N lignes de plus » au-dessus et au-dessous de chaque bloc, et « tout le fichier ».
- Option côte à côte / unifié, mémorisée, dans l'en-tête du panneau élargi.

## Critères d'acceptation

- [x] Test de la logique de découpage (lignes colorées équilibrées, comme `node-panel.logic`).
- [x] e2e : le diff de `SessionStore.refresh` a des jetons colorés ; déplier le contexte ajoute des lignes.

## Baseline

Après R12 (2026-11-27) : cargo 858 passed, 0 failed ; web 1210 passed, 0 failed ; e2e 208 passed, 1 skipped, 0 failed.

## Seams

1. **Logique TS du diff** (`*.logic.ts`, Vitest, comme `node-panel.logic`) : coloration par ligne qui garde des balises équilibrées sur chaque ligne (jetons multi-lignes coupés et rouverts), dépliage du contexte (N lignes de plus au-dessus / au-dessous d'un bloc, tout le fichier, blocs qui se rejoignent), construction des lignes côte à côte depuis l'unifié : attrape les règles ; rate le rendu.
2. **Entrées/sorties du composant du panneau de diff** (`TEST_PROVIDERS`, `ReliefApiService` mocké) : le bouton « Afficher N lignes de plus » demande le contenu et ajoute des lignes, le choix côte à côte / unifié est mémorisé : attrape le câblage ; rate le vrai cœur.
3. **e2e acme-shop** : le diff de `SessionStore.refresh` a des jetons colorés ; déplier le contexte ajoute des lignes : attrape le parcours ; rate les cas limites.

## Red

- Fichiers de test : `src/ui/src/app/modules/review/helpers/diff-context.logic.spec.ts`, `src/ui/src/app/modules/review/components/diff-panel/diff-panel-context.component.spec.ts`, `tests/e2e/tests/diff-context.e2e.ts`
- Pas de seam Rust : le diff est calculé côté UI (`lineDiff`) et la commande `code` existante rend déjà le texte complet d'un fichier (`api.code(fileId, side, range)`).
- Symboles à créer : `helpers/diff-context.logic.ts` exportant `ALL_LINES`, `colorDiffLines(lines, base|null {html,start}, head|null {html,start})` (ajoute `html`, null si non couvert ; supprimé = base, sinon head), `extendContext(lines, headFileText, {above, below})`, `mergeTouchingBlocks(blocks)`, `sideBySideRows(lines)` (`{left,right}`). Composant : `data-testid` `diff-more-above`, `diff-more-below`, `diff-all`, `diff-view-toggle` (`data-view` = `unified` | `split`, mémorisé dans localStorage), `diff-row` (ligne côte à côte) ; jetons `hljs-*` dans `diff-line-text`.
- Lancer :
  - `cd src/ui && npx ng test --watch=false --include src/app/modules/review/helpers/diff-context.logic.spec.ts`
  - `cd src/ui && npx ng test --watch=false --include src/app/modules/review/components/diff-panel/diff-panel-context.component.spec.ts`
  - `cd tests/e2e && xvfb-run -a npx wdio run wdio.conf.ts --spec tests/diff-context.e2e.ts`
- En échec : 12 + 7 + 1 tests
  - diff-context.logic.spec.ts (4 colorDiffLines, 5 extendContext, 4 mergeTouchingBlocks, 4 sideBySideRows) — le module `diff-context.logic` n'existe pas (erreur de compilation)
  - diff-panel-context.component.spec.ts, 7 tests — boutons `diff-more-above/below`, `diff-all`, `diff-view-toggle` absents, pas de jetons `hljs-*` dans le diff
  - diff-context.e2e.ts, 1 test — « the diff has no colored token » (diff non coloré)

## Green

- Fichiers : `src/ui/src/app/modules/review/helpers/diff-context.logic.ts` (nouveau), `src/ui/src/app/modules/review/business/diff-panel.business.ts`, `src/ui/src/app/modules/review/components/diff-panel/diff-panel.component.{ts,html,scss}`, `src/ui/src/app/modules/map/helpers/highlight.ts` (nouveau, extrait de `node-panel.business.ts`), `src/ui/src/app/modules/map/business/node-panel.business.ts`, `src/ui/public/i18n/{en,fr}.json`
- Changement : le diff est coloré par ligne avec le surligneur du panneau du nœud (base pour une ligne retirée, head sinon), fonds ajouté / retiré conservés ; boutons « N lignes de plus » au-dessus / au-dessous et « tout le fichier » (contenu lu par `api.code(fichier, 'head')`, `extendContext`) ; bascule unifié / côte à côte (`diff-view-toggle`, dans l'en-tête du panneau élargi, mémorisée dans `localStorage`), ✎ conservé dans les deux vues ; boutons en `.iconbtn`.
- Suite : cargo 858 passed, 0 failed ; web 1234 passed, 0 failed (baseline 1210, +24 tests rouges devenus verts) ; e2e : tout passe sauf `diff-context.e2e.ts` (voir question) ; `just lint` propre.
- Questions ouvertes : `diff-context.e2e.ts` ligne 44 attend 28 lignes (27 + « la ligne retirée »), mais le diff de `SessionStore.refresh` retire 2 lignes (signature `Promise<Session>` et `throw new SessionExpiredError()`) : le panneau affiche 29 lignes (27 + 2), ce qui est correct. Le test est à corriger (29), je n'y ai pas touché.

## Review

- Verdict : fix first
- Must fix : `diff-context.logic.ts:71` / `diff-panel.component.ts` (`blocks`) — `mergeTouchingBlocks` n'est appelé nulle part hors tests : quand un fichier a plusieurs symboles modifiés, le contexte déplié de deux blocs voisins se recouvre et répète des lignes (le ticket demande « blocs qui se rejoignent ») — l'appliquer aux blocs d'un même fichier, ou retirer la fonction si le rendu par article l'écarte volontairement (et le dire).
- Consider : `diff-panel.component.html` (vue split) — pas de `mouseenter/mouseleave` `hover(...)` comme en unifié : le survol d'une ligne ne se répercute plus sur la carte en côte à côte ; `diff-panel.component.scss` — les règles `hljs-*` dupliquent celles de `node-panel.component.scss` : les partager (styles globaux ou mixin) ; `diff-panel.component.ts` — le `computed` `blocks` grossit (contexte, couleurs, lignes) : extraire un helper pur dans `diff-context.logic` ; `diff-panel.business.ts` — `loadFile` avale l'erreur d'`api.code` sans retour à l'utilisateur ; `fileIdOf` dupliquée dans la logique de nœuds ?
- Vérifié : 343 tests review passent ; pas de secret ; clés i18n en/fr présentes ; e2e à 29 lignes cohérent.

### Green, corrections de review

- `mergeTouchingBlocks` est appliqué aux blocs d'un même fichier dès que le contexte est déplié (avant, chaque symbole reste son bloc) ; notes et survol retrouvent le symbole propriétaire de la ligne.
- Survol en côte à côte ; règles `hljs-*` déplacées dans `src/ui/src/styles.scss` ; `buildDiffLines` pure dans `diff-context.logic.ts` ; échec de `api.code` au dépliage affiché via `diff-error`.
- Web 1234 passed, lint propre, e2e `diff-context`, `diff-panel`, `review-notes` passent.

## Answer

- **UI** : `diff-context.logic.ts` (`colorDiffLines`, `extendContext`, `mergeTouchingBlocks`, `sideBySideRows`, `buildDiffLines`) ; le diff est coloré par ligne avec le surligneur du panneau du nœud (`map/helpers/highlight.ts`, extrait de `node-panel.business.ts`), base pour une ligne retirée et head sinon, en gardant les fonds ajouté / retiré ; « Afficher N lignes de plus » au-dessus et au-dessous, « Tout le fichier » (texte lu par la commande `code` existante, côté head) ; bascule unifié / côte à côte mémorisée dans l'en-tête du panneau élargi ; ✎ (R09) et survol dans les deux vues ; échec de lecture du fichier affiché ; règles `hljs-*` partagées dans `styles.scss`.
- **Cœur** : inchangé.
- **Décisions** : les blocs voisins d'un même fichier se joignent dès qu'un contexte est déplié (un seul bloc, signatures des symboles joints) ; sans dépliage, un bloc par symbole. L'assertion finale de l'e2e passe de 28 à 29 lignes : `SessionStore.refresh` retire deux lignes de `session.ts` (signature et `throw`), vérifié sur la fixture.
- **Vérifié** : cargo 858 / 0 (= baseline), web 1234 / 0 (baseline 1210), `just lint` propre, e2e complet 209 passés, 1 ignoré, 0 échec. Review : fix first (fusion des blocs non branchée) corrigé, Consider appliqués.
- **Doc** : `review` (« Lire le code » : coloration, contexte, côte à côte), FR et EN ; `just docs-build` passe ; captures non régénérées (phase alpha).
