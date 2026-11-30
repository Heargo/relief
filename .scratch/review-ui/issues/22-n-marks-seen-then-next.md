# R22 `n` marque vu puis avance

Status: ready-for-agent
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

- [ ] Business : `n` sur un élément non vu le marque vu et avance ; sur le dernier, marque vu sans boucler sur un vu.
- [ ] e2e acme-shop : deux `n` depuis l'ouverture : le premier fichier est vu, le deuxième est ouvert.
- [ ] Doc FR/EN.
