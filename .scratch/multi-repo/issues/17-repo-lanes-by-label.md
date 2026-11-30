# K17 Couloirs par étiquette au niveau Dépôts

Status: ready-for-agent
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `workspace`

Maquette : `docs/product/maquette/index.html?ws=platform` (espace acme-platform, 10 dépôts). Validé par l'utilisateur le 2026-11-30 : avec beaucoup de dépôts, la carte devient vite illisible.

## Comportement

- Au premier niveau d'un espace de travail, les dépôts sont rangés en couloirs verticaux par étiquette : front | partagés (dépôt à plusieurs étiquettes) | back | ops · outils. Chaque couloir a son titre et son nombre de dépôts (« 3 sur 4 dépôts » quand certains sont masqués).
- Dépôt sans étiquette : un couloir « autres » à droite. Les dépendances externes restent à droite de tout.
- L'en-tête d'une boîte de dépôt montre ses étiquettes et sa branche ; petite (moins de 200 px à l'écran), seulement son nom, en plus petit, pour rester lisible.
- Le niveau « Dépôts » apparaît dans l'échelle des niveaux, au-dessus de Systèmes ; les touches de niveau suivent.
- Rangement à la main (U28) : l'ordre choisi s'applique à l'intérieur d'un couloir.

## Critères d'acceptation

- [ ] Logique : affectation d'un dépôt à son couloir ; placement des couloirs.
- [ ] e2e espace multidépôt : au niveau Dépôts, front à gauche, back à droite ; l'en-tête montre étiquette et branche.
- [ ] Doc FR/EN.
