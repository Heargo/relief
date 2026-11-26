# R09 Notes de relecture ancrées sur la carte

Status: resolved
Type: task
Blocked by: R05
UI: oui
Doc: docs/user `review` (notes de relecture)

Spec: `../spec.md` (Phase 13)

## Constat

Retour du 2026-11-20 (`quicknotes.md`) : en relecture, rien ne garde ce qu'on a pensé en lisant un nœud. Le « vu » dit qu'on l'a lu, pas ce qu'on en pense ni ce qu'il reste à vérifier.

## À faire

- Une note s'ancre sur un nœud (symbole, fichier, module) ou une arête, et facultativement sur une ligne du diff ; elle a un type : **note**, **question**, **à corriger**, et un état ouverte / réglée.
- Cas d'usage `Session::review_notes` (lire, ajouter, modifier, supprimer) et commandes Tauri ; les notes sont enregistrées avec l'état « vu », par dépôt et par plage (`.relief/state/review/`, ADR 0007).
- UI : bouton « Ajouter une note » et touche `c` dans l'inspecteur et sur une ligne du diff ; badge sur le nœud (compte des notes ouvertes, couleur du type le plus grave), qui remonte dans les boîtes fermées comme « x/y vus » ; section **Notes** dans la barre de gauche (filtrable par type et état), un clic sélectionne et cadre le nœud.
- Une note dont le nœud a disparu (rechargement du working tree) reste listée, marquée « nœud disparu ».

## Critères d'acceptation

- [x] Test du cas d'usage : une note ajoutée sur acme-shop est relue après réouverture de la `Session` ; une autre plage n'a pas de notes.
- [x] e2e : ajouter une question sur `SessionStore.refresh` ; le badge apparaît sur le nœud et sur sa boîte fermée ; la section Notes la liste et un clic la cadre.

## Questions ouvertes

- Une note ancrée sur une ligne suit-elle la ligne quand le working tree change (ancrage par contenu), ou reste-t-elle sur le symbole ?
- Partager les notes avec d'autres relecteurs (fichier versionné, `git notes`) : hors de ce ticket, voir R10 pour l'export.

## Décisions (orchestrateur, 2026-11-26)

- Question ouverte « ancrage par ligne » : la note reste sur son nœud (symbole, fichier, module ou arête) ; la ligne du diff est un repère facultatif (numéro de ligne côté nouveau fichier), pas un ancrage par contenu. Si le nœud disparaît, la note reste listée « nœud disparu ».
- Gravité pour la couleur du badge : à corriger > question > note.

## Baseline

`just test-summary` (2026-11-26) : cargo 846 passed, 0 failed ; web 1175 passed, 0 failed.

## Seams

1. **Cas d'usage `Session::review_notes` de `relief-app` sur acme-shop** (lire, ajouter, modifier, supprimer ; persistance dans `.relief/state/review/`) : attrape l'enregistrement par dépôt et par plage, la relecture après réouverture ; rate l'UI.
2. **Module de logique TS des notes** (`review-notes.logic.ts` : badge d'un nœud = nombre de notes ouvertes + type le plus grave, remontée dans les boîtes fermées, filtres par type et état, nœud disparu) testé par Vitest : attrape les règles d'agrégation et de filtre ; rate le câblage Tauri et le rendu canvas.
3. **e2e WebdriverIO acme-shop** : ajouter une question sur `SessionStore.refresh` depuis l'inspecteur, badge sur le nœud et sur sa boîte fermée (API de scène), section Notes qui la liste, un clic la cadre : attrape le parcours complet ; rate les cas limites (couverts par 1 et 2).

## Red

- Fichiers de test : `src/app/relief-app/tests/review_notes.rs`, `src/ui/src/app/modules/review/helpers/review-notes.logic.spec.ts`, `tests/e2e/tests/review-notes.e2e.ts` (+ champ `notes` ajouté à `SceneNode` dans `tests/e2e/helpers/map-scene.ts`)
- Lancer : `cargo test -p relief-app --test review_notes` ; `cd src/ui && npx ng test --watch=false --include src/app/modules/review/helpers/review-notes.logic.spec.ts` ; `cd tests/e2e && GDK_BACKEND=x11 xvfb-run -a -s "-screen 0 3840x2160x24" npx wdio run wdio.conf.ts --spec tests/review-notes.e2e.ts`
- API attendue (Rust, `relief_model`) : `NoteKind {Note, Question, ToFix}` (JSON `note|question|to_fix`), `NoteStatus {Open, Resolved}`, `NewReviewNote {node, to: Option<NodeId>, line: Option<u32>, kind, text}`, `ReviewNote {id: u32, node, to, line, kind, status, text}` ; `Session::{review_notes, add_review_note, update_review_note, delete_review_note}` ; code d'erreur `note_not_found`, `no_data_dir`. Une note d'arête = `node` -> `to`.
- API attendue (TS, `review-notes.logic.ts`) : `noteBadges(notes, parentOf)`, `filterNotes(notes, {kind, status})`, `withVanished(notes, existingIds)`.
- Contrat UI e2e : `add-note`, `note-kind-<kind>`, `note-text`, `note-save`, `notes-section`, `note-row` (`data-node-id`, `data-kind`, `data-status`), scène `node.notes = {open, kind} | null`.
- En échec : 24 tests, tous rouges :
  - Rust (10 tests, ne compile pas) — `NewReviewNote`, `NoteKind`, `NoteStatus` et les méthodes `Session::*_review_note(s)` n'existent pas.
  - Vitest (12 tests, ne compile pas) — `review-notes.logic` et le type `ReviewNote` du contrat n'existent pas.
  - e2e `a question on SessionStore.refresh badges the node and its box, is listed and a click frames it` — `add-note` introuvable.
  - e2e `the note survives a reload` — `add-note` introuvable.

## Green

- Fichiers : `src/domain/relief-model/src/{api,lib,contract}.rs`, `src/domain/relief-model/src/bin/write-contract.rs`, `src/app/relief-app/src/{lib,error}.rs`, `src/interfaces/relief-desktop/{build.rs,src/lib.rs,capabilities/main.json,permissions/autogenerated/*_review_note*.toml}`, `docs/contract/{review-note,new-review-note}.schema.json`, `src/ui/scripts/generate-contract.mjs`, `src/ui/src/app/core/{models/contract.ts,services/relief-api.service.ts}`, `src/ui/src/app/modules/review/{helpers/review-notes.logic.ts,business/review-notes.business.ts,components/note-form/*,components/notes-section/*}`, `src/ui/src/app/modules/map/{components/map-page/*,components/map-canvas/{map-canvas.component.ts,map-painter.ts},helpers/{map-scene,shortcuts}.logic.ts}`, `src/ui/public/i18n/{en,fr}.json`
- Changement : types `NoteKind/NoteStatus/NewReviewNote/ReviewNote` et `Session::{review_notes,add_,update_,delete_review_note}` (notes rangées dans le fichier d'état « vu » du dépôt et de la plage, `set_review_state` les conserve), erreur `note_not_found`, 4 commandes Tauri, `just contract`. UI : `review-notes.logic.ts`, `ReviewNotesBusiness`, formulaire de note dans l'inspecteur (bouton `add-note`, touche `c`, nœud ou arête), section Notes filtrable (clic = sélection/cadrage, « nœud disparu »), badge sur la scène et peint sur la carte avec remontée dans les boîtes, clés i18n EN/FR.
- Suite : cargo 856 réussis / 0 échoué (baseline 846) ; web 1188 / 0 (baseline 1175, +1 test de composant `diff-panel-note-line.component.spec.ts`) ; e2e `review-notes.e2e.ts` 2/2 ; `just lint` propre.
- Ligne du diff : bouton ✎ (survol/focus) sur chaque ligne ayant un numéro côté nouveau fichier, et `c` sur la ligne survolée, ouvrent le formulaire avec `line` et le nœud du bloc ; la section Notes affiche `:ligne`.
- Questions ouvertes : le « nœud disparu » se juge sur le snapshot head chargé (un gros dépôt tronqué à ~2000 nœuds pourrait marquer à tort).

## Review

- Verdict : fix first
- Must fix : docs/user — aucune page ni section « notes de relecture » (FR + EN), alors que le ticket (`Doc: docs/user review`) change ce que voit l'utilisateur (bouton, touche `c`, badge, section Notes) — ajouter la section dans la page `review` des deux langues (et `c` dans la liste des raccourcis).
- Consider :
  - map-page.component.ts `shownNotes`/`noteBadges` — « nœud disparu » et remontée des badges jugés sur `repo.snapshot()`, qui peut être un sous-graphe (~2000 nœuds) : sur un gros dépôt, faux « nœud disparu » et badge absent. Défaut réel mais borné aux gros dépôts ; suggestion : ne marquer « disparu » que si le snapshot est complet (sinon neutre), ou demander au cœur.
  - map-page.component.ts ~l.366 — deux commentaires `///` empilés, le premier (« Open notes by node ») orphelin devant `hoveredLine` : déplacer.
  - review-notes.business.ts — pas de `review-notes.business.spec.ts` (rules : business testés avec TestBed) ; `add`/`toggleResolved`/`remove` n'ont pas de gestion d'erreur (rejet d'API non rattrapé).
  - relief-app/lib.rs — `update_review_note` accepte n'importe quel `node`/`to` et `add` ne vérifie pas `node` ; cohérent avec « nœud disparu », RAS.

## Answer

- **Cœur** : `NoteKind` (note, question, à corriger), `NoteStatus` (ouverte, réglée), `NewReviewNote`, `ReviewNote` dans `relief-model` ; `Session::{review_notes, add_review_note, update_review_note, delete_review_note}` dans `relief-app`, notes rangées dans le fichier d'état « vu » du dépôt et de la plage (`.relief/state/review/`), conservées par `set_review_state` ; erreur `note_not_found` ; 4 commandes Tauri, contrat régénéré.
- **UI** : `review-notes.logic.ts` (badges, remontée dans les boîtes, filtres, nœud disparu), `ReviewNotesBusiness` (erreurs d'API affichées), formulaire de note dans l'inspecteur (bouton, touche `c`, nœud ou arête) et depuis une ligne du diff (✎ au survol ou `c`, avec le numéro de ligne), section Notes filtrable dans la barre de gauche (clic = sélection et cadrage), badge peint sur la carte.
- **Décisions** : la note reste sur son nœud, la ligne n'est qu'un repère ; gravité à corriger > question > note ; « nœud disparu » n'est posé que si le graphe chargé est complet (sur un sous-graphe tronqué, neutre) et la remontée des badges retombe sur le parent déduit de l'id.
- **Vérifié** : cargo 856 / 0 (baseline 846), web 1194 / 0 (baseline 1175), `just lint` propre. e2e complet : 204 passés, 2 échecs dans `panel-controls` (boutons au style natif) corrigés ensuite, puis `panel-controls` 3/3 et `review-notes` 2/2. La suite e2e ne produit pas de captures : pas de relecture visuelle EN/FR à 1280/1024.
- **Doc** : section « Notes de relecture » de `review` (FR, EN) et touche `c` dans les raccourcis de `map` ; `just docs-build` passe ; captures non régénérées (phase alpha).
