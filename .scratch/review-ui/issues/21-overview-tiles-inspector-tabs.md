# R21 Vue d'ensemble en tuiles et inspecteur en onglets (maquette v4)

Status: ready-for-agent
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `review` (panneau de droite)

Maquette : `docs/product/maquette/index.html` (panneau de droite) et `v4.html`. v4 validée par l'utilisateur le 2026-11-30.

## Comportement

- Vue d'ensemble (rien de sélectionné), en relecture : quatre tuiles en tête, signatures cassantes, violations introduites, nouveaux couplages, appelants à risque. Un clic sur une tuile filtre la liste dessous sur ce groupe ; un second clic retire le filtre.
- Inspecteur (un nœud sélectionné) : un en-tête (type, nom, chemin, statut, `+` / `−`, actions Marquer vu, Vu suivant, Centrer), trois chiffres (appelants directs, transitifs, sans test), puis des onglets **Diff · Impact · Dépendances · Détails**, chacun avec son compte.
- L'onglet choisi reste le même d'un nœud à l'autre, un par mode (Diff par défaut en relecture, Détails en exploration).

## Critères d'acceptation

- [ ] Business : onglet courant par mode, conservé au changement de sélection ; filtre de tuile.
- [ ] e2e acme-shop : clic sur la tuile « signature cassante » ne laisse que ce groupe ; sélection d'un fichier puis d'un autre garde l'onglet Impact.
- [ ] Doc `review` FR/EN.
