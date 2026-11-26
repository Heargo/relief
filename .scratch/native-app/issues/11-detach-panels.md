# N11 Détacher un panneau dans sa propre fenêtre

Status: needs-triage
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
- [ ] e2e (WebdriverIO, deux fenêtres) : détacher le panneau droit, sélectionner un nœud dans la carte : son inspecteur s'affiche dans la fenêtre détachée ; la fermer rattache le panneau.

## Questions ouvertes

- `tauri-driver` sait-il piloter deux fenêtres ? Sinon, test du cas d'usage de synchronisation seul et vérification manuelle.
