# R20 Panneau gauche « Mon parcours » (maquette v4)

Status: ready-for-agent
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

- [ ] Logique : classement des signaux par gravité, découpe « quatre premiers + autres ».
- [ ] e2e acme-shop : en relecture, l'en-tête dit « Mon parcours », la barre empilée et la progression sont là, « À regarder d'abord » commence par la signature cassante, « + N autres » déplie, la barre collée avance.
- [ ] Doc `review` FR/EN.
