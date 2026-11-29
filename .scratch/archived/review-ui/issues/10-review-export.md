# R10 Exporter la relecture en Markdown

Status: resolved
Type: task
Blocked by: R09
UI: oui
Doc: docs/user `review` (exporter la relecture)

Spec: `../spec.md` (Phase 13)

## Constat

Les notes (R09) restent dans relief ; le relecteur doit les recopier à la main dans la PR.

## À faire

- Fonction pure (`relief-diff` ou `relief-app`) qui produit un Markdown de la relecture : plage, progression (« 12/14 vus »), signaux (signatures cassantes, nouveaux couplages, violations introduites), notes groupées par fichier avec `chemin:ligne`, type et état.
- Bouton « Copier la relecture » dans la carte de la PR (presse-papiers) ; les notes réglées sont exclues par défaut.

## Critères d'acceptation

- [x] Test de la fonction sur acme-shop avec deux notes : Markdown attendu (instantané).
- [x] e2e : le bouton copie un texte qui contient la plage et les notes ouvertes.

## Questions ouvertes

- Publier directement en commentaires de PR GitHub : reste dans « Plus tard » (adapter sous `src/interfaces/`).

## Baseline

Après U27 (2026-11-29) : cargo 890 passed, 0 failed ; web 1270 passed, 0 failed ; e2e 215 passed, 1 skipped, 0 failed.

## Seams

1. **Fonction pure de `relief-app`** (ou `relief-diff`) qui produit le Markdown de la relecture (plage, progression « x/y vus », signaux, notes ouvertes groupées par fichier avec `chemin:ligne`, type et état ; réglées exclues par défaut), testée sur acme-shop avec deux notes par instantané `insta` : attrape le format ; rate le presse-papiers.
2. **e2e acme-shop** : le bouton « Copier la relecture » de la carte de la PR copie un texte qui contient la plage et les notes ouvertes (lu par le presse-papiers ou un crochet de test documenté) : attrape le parcours ; rate le détail du format.

## Signature choisie

- `Session::review_markdown(&RangeSpec, include_resolved: bool) -> Result<String, AppError>` (`relief-app`) : assemble `review_summary`, la progression (fichiers de l'ordre de lecture, « x/y seen ») et `review_notes`, puis appelle une fonction pure de mise en forme. Notes réglées exclues sauf `include_resolved`. Erreur `no_data_dir` sans dossier de données.
- Format (anglais, instantané `insta` en ligne) : `# Review of <plage>`, `Progress: x/y seen`, `## Signals` (signatures cassantes, nouveaux couplages, violations introduites), `## Notes` groupées par fichier (`### chemin`), une ligne par note `- [ ]` (ouverte) ou `- [x]` (réglée), type (`note`, `question`, `to fix`), `` `chemin:ligne` `` (sans `:ligne` si absente), symbole en code, `: texte`.
- Presse-papiers : bouton `copy-review` dans la vue d'ensemble de la PR. Le presse-papiers ne se lit pas sous tauri-driver : tant que `window.__reliefE2eCopies` est un tableau (posé par la spec), le bouton y pousse le texte au lieu d'écrire dans le presse-papiers (e2e seulement, comme `__reliefE2ePicks`) ; à documenter dans `docs/dev/rules.md`.

## Red

- Fichiers de test : `src/app/relief-app/tests/review_markdown.rs`, `tests/e2e/tests/review-export.e2e.ts`
- Lancer : `cargo test -p relief-app --test review_markdown` ; `cd tests/e2e && GDK_BACKEND=x11 xvfb-run -a -s "-screen 0 3840x2160x24" npx wdio run wdio.conf.ts --spec tests/review-export.e2e.ts`
- En échec : 4 tests
  - `the_markdown_of_acme_shop_with_two_open_notes` — `Session::review_markdown` n'existe pas (ne compile pas)
  - `resolved_notes_are_listed_checked_when_asked_for` — idem
  - `without_a_data_folder_the_markdown_fails_like_the_notes` — idem
  - e2e `copy review copies the range and the open notes` — bouton `copy-review` introuvable

## Green

- Fichiers : `src/app/relief-app/src/review_markdown.rs`, `src/app/relief-app/src/lib.rs`, `src/interfaces/relief-desktop/{src/lib.rs,build.rs,capabilities/main.json}`, `src/ui/src/app/core/{services/relief-api.service.ts,services/relief-api.service.spec.ts,models/contract.ts}`, `src/ui/src/app/modules/review/business/review-notes.business.ts`, `src/ui/src/app/modules/review/components/structural-overview/*`, `src/ui/src/app/modules/map/components/map-page/map-page.component.html`, `src/ui/public/i18n/{en,fr}.json`, `docs/dev/rules.md`
- Changement : `Session::review_markdown` (fonction pure `format_review` + progression par fichiers de l'ordre de lecture) et commande Tauri `review_markdown` avec sa permission. Bouton `copy-review` (classe `iconbtn`, retour « Copié » 2 s) dans la carte de la PR ; `ReliefApiService.copyText` pousse dans `window.__reliefE2eCopies` quand c'est un tableau (documenté dans `rules.md`, testé dans le spec du service).
- Suite : cargo 893 réussis, 0 échoué ; web 1273 réussis, 0 échoué (baseline 890 / 1270) ; e2e `review-export`, `review-notes`, `panel-controls` verts ; `just lint` propre.
- Questions ouvertes : aucune

## Review

- Verdict : ship
- Must fix : aucun
- Consider :
  - src/app/relief-app/src/review_markdown.rs:~70 (note_line) — le texte de note est inséré brut : un saut de ligne (API, ou note ancienne) casse la liste `- [ ]`, et du Markdown dans le texte est interprété. Le champ UI est un `<input type="text">`, donc le risque est faible ; suggestion : remplacer les `\n` par des espaces.
  - src/app/relief-app/src/lib.rs (review_markdown) — le calcul « fichier vu » (fichier sans symbole modifié vu par son id, sinon tous ses symboles vus) est sans doute dupliqué avec la progression de l'UI ; envisager de l'extraire en fonction nommée partagée.
  - review_markdown.rs `symbol_name` — simple alias de `id.symbol_key()`, à supprimer.
  - Crochet `__reliefE2eCopies` : inactif hors e2e (n'agit que si tableau), testé et documenté dans rules.md ; conforme. Règle scss `button:not(.iconbtn)` : cohérente avec le `.iconbtn` global de styles.scss, sans effet de bord sur les autres boutons.

## Answer

- **Cœur** : `Session::review_markdown(&RangeSpec, include_resolved)` assemble plage, progression (fichiers de l'ordre de lecture, « x/y seen »), signaux et notes ; fonction pure `format_review` (`relief-app/src/review_markdown.rs`) ; le texte d'une note est ramené sur une ligne. Commande Tauri `review_markdown` et permission.
- **UI** : bouton « Copier la relecture » (`copy-review`, retour « Copié » 2 s) en tête de la vue d'ensemble du panneau de droite (sans sélection) plutôt que dans la carte de la PR de la barre de gauche, déjà chargée ; `ReliefApiService.copyText` ; crochet e2e `window.__reliefE2eCopies` (actif seulement si c'est un tableau), documenté dans `docs/dev/rules.md` et testé dans le spec du service.
- **Décisions** : le Markdown est en anglais (lu par tous les relecteurs de la PR) ; notes réglées exclues par défaut. Le test d'instantané marque vu `applyLegacyCoupon` (un fichier hors de l'ordre de lecture, `client.ts`, ne compte pas).
- **Vérifié** : cargo 893 / 0 (baseline 890), web 1273 / 0 (baseline 1270), `just lint` propre, e2e complet 216 passés, 1 ignoré, 0 échec. Review : ship ; retouches appliquées (saut de ligne d'une note, alias supprimé).
- **Doc** : `review` (« Exporter la relecture »), FR et EN ; `just docs-build` passe ; captures non régénérées (phase alpha).
