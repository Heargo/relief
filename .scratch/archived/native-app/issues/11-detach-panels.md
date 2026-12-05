# N11 Détacher un panneau dans sa propre fenêtre

Status: resolved
Type: task
Blocked by: N05
UI: oui
Doc: docs/user `map` (panneaux et multi-écran)

Spec: `../spec.md`

## Constat

Retour du 2026-11-20 (`quicknotes.md`) : sur deux écrans, on veut la carte en plein écran sur l'un et le code (inspecteur, diff) sur l'autre.

## Décision (2026-11-26)

Option A de `docs/product/maquette/v6.html` : synchronisation par l'UI.

- ⧉ dans l'en-tête des panneaux gauche (parcours) et droit (inspecteur), avec l'infobulle « Ouvrir dans une fenêtre » ; la même action dans le menu Espace de travail, avec un raccourci.
- À la place du panneau détaché, un rail de 28 px : nom du panneau à la verticale, « dans une autre fenêtre », un bouton pour rattacher ; un clic sur le rail met la fenêtre détachée au premier plan. La carte prend la largeur restante.
- La fenêtre détachée ne contient que le panneau (titre « relief · Inspecteur · <dépôt> »), avec « Rattacher » et un témoin « synchronisé » ; la fermer rattache le panneau. Les deux panneaux peuvent être détachés. Fermer la fenêtre principale ferme les fenêtres détachées.
- La fenêtre principale garde l'état de l'UI (sélection, plage, calques, curseur de l'ordre de lecture) et l'émet en événement Tauri `ui-state` ; la fenêtre détachée est une vue qui renvoie ses intentions (`ui-intent` : sélectionner, marquer vu, suivant), appliquées par la principale. L'état « vu » reste enregistré par le cœur (R05). Le cœur ne change pas.
- Panneaux détachés, position et taille des fenêtres mémorisés par dépôt ; si l'écran a disparu, la fenêtre s'ouvre sur l'écran principal.

## À faire

- Maquette : `docs/product/maquette/v6.html`, option A validée.
- Une seconde fenêtre Tauri (`WebviewWindow`) qui charge l'UI sur une route du panneau ; une seule `Session` côté cœur, partagée par les deux fenêtres.
- La sélection, la plage, les calques et l'état « vu » restent synchronisés entre fenêtres par les événements `ui-state` / `ui-intent`.
- Fermer la fenêtre détachée rattache le panneau ; position et taille des fenêtres mémorisées.

## Critères d'acceptation

- [x] Maquette validée (option A).
- [x] e2e (WebdriverIO, deux fenêtres) : détacher le panneau droit, sélectionner un nœud dans la carte : son inspecteur s'affiche dans la fenêtre détachée ; la fermer rattache le panneau.

## Questions ouvertes

- ~~`tauri-driver` sait-il piloter deux fenêtres ?~~ **Oui** (2026-11-30). `tests/e2e/tests/docs.e2e.ts` ouvre déjà la seconde `WebviewWindow` `docs` et la pilote avec `browser.getWindowHandles()` / `switchToWindow` / `closeWindow` sur WebKitGTK (e2e verts dans la baseline). Seam 3 : e2e à deux fenêtres, pas de repli manuel.

## Baseline

Après U28 (`7af4a75`, 2026-11-30) : cargo 898 passed, 0 failed ; web 1311 passed, 0 failed ; e2e 222 passed, 1 skipped, 0 failed.

## Seams

1. **Logique / business TS de la synchronisation** (Vitest, `ReliefApiService` mocké, qui porte l'émission et l'écoute des événements Tauri) : la fenêtre principale émet `ui-state` (sélection, plage, calques, curseur de lecture) à chaque changement ; une vue détachée applique `ui-state` et renvoie `ui-intent` (sélectionner, marquer vu, suivant), que la principale applique ; panneaux détachés et géométrie mémorisés par dépôt, repli sur l'écran principal si l'écran a disparu : attrape le protocole ; rate les vraies fenêtres.
2. **Côté Tauri** (`relief-desktop`, `tauri::test` ou configuration) : la fenêtre détachée a les permissions nécessaires (capability qui couvre son label) et la fermeture de la principale ferme les détachées : attrape la configuration native ; rate le rendu.
3. **e2e WebdriverIO** : détacher le panneau droit, sélectionner un nœud dans la carte : son inspecteur s'affiche dans la fenêtre détachée ; la fermer rattache le panneau — si `tauri-driver` pilote deux fenêtres (question ouverte du ticket) ; sinon, un e2e sur la fenêtre principale seule (rail affiché, rattacher) et la vérification à deux fenêtres notée comme manuelle.

## Red

- Fichiers de test :
  - `src/ui/src/app/modules/map/helpers/detached-geometry.logic.spec.ts` (nouveau : `placeWindow`)
  - `src/ui/src/app/modules/map/business/panel-windows.business.spec.ts` (nouveaux : `PanelWindowsBusiness` dans `panel-windows.business.ts`, `DetachedViewBusiness` dans `detached-view.business.ts`)
  - `src/interfaces/relief-desktop/tests/panel_windows.rs`
  - `tests/e2e/tests/detach-panels.e2e.ts`
- Lancer :
  - `cd src/ui && npx ng test --watch=false --include "src/app/modules/map/**/detached-geometry.logic.spec.ts"` puis idem avec `panel-windows.business.spec.ts`
  - `cargo test -p relief-desktop --test panel_windows`
  - `cd tests/e2e && GDK_BACKEND=x11 xvfb-run -a -s "-screen 0 3840x2160x24" npx wdio run wdio.conf.ts --spec tests/detach-panels.e2e.ts`
- API attendue par les tests (à créer en green) :
  - `ReliefApiService` : `emitUiState`, `onUiState`, `emitUiIntent`, `onUiIntent`, `onPanelWindowClosed`, `openPanelWindow(panel, title, geometry|null)`, `closePanelWindow`, `focusPanelWindow`, `screens()`.
  - `UiState { selection, range, layers[], cursor }` ; `UiIntent` = `select{node}` | `mark-seen{node}` | `next` | `ready` (`ready` ajouté : la vue l envoie à l'ouverture pour recevoir l'état courant).
  - Titre `relief · Inspector · <dépôt>` (clé i18n, EN/FR). Fenêtres `panel-journey` / `panel-inspector`. Commandes Tauri `open_panel_window {panel,title,geometry}`, `close_panel_window`, `focus_panel_window` (+ `build.rs`, capability `main` et une capability couvrant `panel-*` avec lecture + `core:event:allow-listen/emit/unlisten`).
  - `data-testid` : `detach-inspector`, `panel-rail-inspector`, `panel-sync-badge`, `attach-inspector` ; le panneau principal garde `right-panel`.
- En échec : 17 tests Vitest (le fichier ne compile pas : modules `detached-geometry.logic`, `panel-windows.business`, `detached-view.business` absents), 9 tests cargo, 3 tests e2e.
  - `placeWindow` (5 tests) et `PanelWindowsBusiness` / `DetachedViewBusiness` (17 tests de business) — module/export manquant.
  - cargo : 7 tests de commandes — « Command open_panel_window not found » (dont `closing_the_main_window_closes_the_detached_windows`, qui échouera peut-être au green si le runtime mock n'émet pas les événements de fenêtre : à signaler) ; 2 tests de capabilities — permissions absentes.
  - e2e : les 3 tests — `[data-testid="detach-inspector"]` introuvable.

## Green

- Fichiers : `relief-desktop/{build.rs,src/lib.rs,capabilities/main.json,capabilities/panel.json,permissions/autogenerated/*_panel_window.toml}` ; UI : `app.routes.ts`, `relief-api.service.ts`, `document-title.service.ts`, `modules/map/{business/{panel-windows,detached-view}.business.ts,helpers/{detached-geometry,panel-memory,ui-state}.logic.ts,helpers/shortcuts.logic.ts,components/{panel-window,map-page,inspector-header,menu-bar}/*}`, `reading-order.business.ts` (`whenSaved`), `i18n/{en,fr}.json`.
- Changement : commandes `open/close/focus_panel_window`, fenêtres `panel-*` (route `panel/:panel`, titre posé par la page), fermeture des détachées avec la principale, capability `panel-*` (lecture + événements + `allow-close-panel-window`) ; `PanelWindowsBusiness`, `DetachedViewBusiness`, `PanelWindowComponent`, ⧉, rails 28 px, entrée de menu « Open the inspector in a window » (sortie `detachInspector`), raccourcis `d` / `j`. Battement `alive` retiré. Le nettoyage au démarrage est gardé : un rechargement de la page principale (autre dépôt) laisse des fenêtres vivantes à fermer ou rouvrir à neuf.
- Suite : cargo 906 réussis, 0 échoué ; web 1336 réussis, 0 échoué ; `just lint` propre ; e2e `detach-panels` 3/3, `docs` 20/20, `panel-controls` 3/3.
- Questions ouvertes : aucune

## Review

- Verdict : ship
- Must fix : aucun
- Consider :
  - src/ui/src/app/modules/map/components/map-page/map-page.component.ts (applyIntent, `mark-seen`) : appelle `reading.toggle`, donc non idempotent (le « marquer suivant » de la vue détachée sur un nœud déjà vu le dé-marque) ; utiliser la variante « marquer vu si pas encore vu » (reading-order.business.ts ~l.264) pour `markSelected`, garder le toggle pour la case de la liste.
  - src/interfaces/relief-desktop/capabilities/panel.json : `allow-commit-reading` et `allow-reading-order` sont lecture seule, `set-review-state` absent : moindre privilège respecté. `allow-close-panel-window` permet à une vue de fermer l'autre fenêtre ; acceptable, à garder en tête.
  - src/interfaces/relief-desktop/src/lib.rs (panel_window_event) et panel-windows.business.ts (rememberGeometry) : un événement `panel-window-geometry` et une écriture localStorage à chaque Moved/Resized ; temporiser.
  - panel-windows.business.ts (start) : le `Destroyed` asynchrone d'une fenêtre résiduelle fermée au démarrage pourrait arriver après l'écoute `panel-window-closed` et rattacher à tort un panneau mémorisé ; enregistrer l'écoute après avoir attendu la libération du label (déjà fait) reste fragile, un test e2e de rechargement le couvrirait.
  - menu-bar : seule l'entrée « inspecteur » existe ; le parcours n'a que ⧉ et la touche `j`.

## Answer

- **Natif** (`relief-desktop`) : commandes `open_panel_window { panel, title, geometry }`, `close_panel_window`, `focus_panel_window` ; fenêtres `panel-journey` / `panel-inspector` sur la route `panel/:panel` ; la destruction de la principale détruit les `panel-*` ; capability `panel.json` en lecture seule + événements (+ `allow-close-panel-window`), aucune écriture du cœur depuis une vue détachée. Le cœur (`relief-app`) ne change pas.
- **UI** : `PanelWindowsBusiness` (panneaux détachés et géométrie par dépôt, repli sur l'écran principal par `placeWindow`, géométrie mémorisée après 300 ms de calme, nettoyage des fenêtres résiduelles au démarrage) ; `DetachedViewBusiness` (applique `ui-state`, renvoie `ui-intent` : `ready`, `select`, `mark-seen` idempotent, `toggle-seen`, `next`) ; `PanelWindowComponent` (inspecteur ou parcours, titre « relief · Inspecteur · <dépôt> », témoin « synchronisé », « Rattacher ») ; ⧉ dans les en-têtes, rails de 28 px (clic = premier plan), entrée « Ouvrir l'inspecteur dans une fenêtre » du menu Espace de travail, touches `d` / `j`.
- **Décisions** : `tauri-driver` pilote deux fenêtres (`docs.e2e.ts` le faisait déjà) : e2e à deux fenêtres, fermeture par la commande native ; trois tests Rust réécrits sur ce que le runtime mock de `tauri::test` observe (pas de titre, pas de `Destroyed`) ; la fermeture de la principale n'est vérifiée que par relecture du code. `menu-bar.component.spec.ts` passe à six entrées. Le parcours n'a pas d'entrée de menu (⧉ et `j`). Les panneaux détachés restent montés (classe `.away`).
- **Vérifié** : cargo 906 / 0 (baseline 898), web 1337 / 0 (baseline 1311), `just lint` propre, e2e complet 225 passés, 1 ignoré, 0 échec. Review : ship ; défaut « marquer vu bascule » corrigé, diff du gabarit réduit, écriture de géométrie temporisée.
- **Doc** : `map` (« Détacher un panneau (multi-écran) », raccourcis `j` / `d`), FR et EN ; `just docs-build` passe ; captures non régénérées (phase alpha).
