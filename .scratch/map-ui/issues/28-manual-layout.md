# U28 Ranger la carte à la main

Status: needs-triage
Type: task
Blocked by: U04, U27
UI: oui
Doc: docs/user `map` (disposition personnelle)

Spec: `../spec.md`

## Constat

Retour du 2026-11-20 (`quicknotes.md`) : on veut organiser la carte comme on se représente le dépôt (le front à gauche, l'API à droite…), ce que la disposition automatique (U04) ne sait pas.

## Décision (2026-11-26)

Option A de `docs/product/maquette/v5.html` : on range un ordre, pas des coordonnées.

- On glisse une boîte par son en-tête (poignée au survol), parmi ses sœurs, avec un seuil de 6 px. Glisser ailleurs déplace toujours la carte, et un clic sélectionne toujours.
- Pendant le glisser, les sœurs se décalent en direct autour d'un emplacement en pointillés, et le conteneur est encadré. Hors du conteneur, le cadre et la boîte passent au rouge, et au lâcher la boîte revient à sa place. Les arêtes de la boîte déplacée sont masquées pendant le glisser.
- Au lâcher, tout l'ordre du conteneur devient manuel (« ✋ ordre manuel » sur son en-tête). Les autres conteneurs restent automatiques. Pas de glisser au niveau symbole.
- Quand le conteneur change de taille, l'ordre est gardé. Un nœud nouveau va à la fin, avec la puce « nouveau ».
- Bandeau « Déplacé · Annuler » (Ctrl Z). Le fil d'Ariane affiche « Disposition personnelle · Réinitialiser », et l'action existe aussi dans Affichage.
- `view.json` (U27) gagne `order: { [parentId]: childId[] }` : un id inconnu est ignoré, un enfant absent de la liste va à la fin. `layoutGraph` place les enfants d'un conteneur ordonné dans cet ordre, sans réduction des croisements.

## À faire

- Maquette : `docs/product/maquette/v5.html`, option A validée.
- Disposition : l'ordre choisi à la main est une contrainte de `layoutGraph` ; enregistré par dépôt avec le masquage (U27).
- « Réinitialiser la disposition » dans Affichage, et un indicateur quand la disposition est personnelle.
- Un nœud nouveau (ajouté par le diff ou le working tree) se place à la fin de ses sœurs dans un conteneur ordonné, automatiquement ailleurs.

## Critères d'acceptation

- [x] Maquette validée (option A).
- [ ] Tests Vitest de `layout.logic` avec contraintes : une boîte déplacée garde sa place, aucune boîte ne se chevauche.
- [ ] e2e acme-shop : glisser `apps/api` à gauche de `apps/web`, recharger : l'ordre est gardé ; réinitialiser le remet.
