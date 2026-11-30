# U33 Comparaison head → base avec sa ligne de lecture (maquette v3)

Status: needs-triage
Type: task
Blocked by: aucun
UI: oui
Doc: docs/user `review` (comparaison)

Maquette : `docs/product/maquette/index.html` (carte de la PR, panneau gauche). Placement validé le 2026-11-30 : dans la carte de la PR, comme aujourd'hui, pas dans la barre du haut.

## Écarts avec l'app

- Libellés : la maquette dit **Changements · head → Référence · base** (head à gauche, la flèche vers la droite) ; l'app dit « source fusionnée dans destination » (K05). À trancher avant de coder : garder le vocabulaire PR de K05 ou passer à head / base.
- La flèche porte le mode : `···→` depuis l'ancêtre commun (`base...head`), `→` diff direct (`base..head`) ; un clic bascule. L'app lit les deux formes mais ne permet pas de basculer.
- Ligne de lecture sur la carte (en haut à gauche) : « La carte montre ce que *head* change par rapport à *base*, depuis leur ancêtre commun *sha* ». Affichée à l'ouverture, au retour en relecture et à chaque changement de plage, puis s'efface après 5 s ou au premier geste sur la carte. L'app l'affiche sous le sélecteur, au survol.

## Critères d'acceptation

- [ ] Logique : texte de la ligne de lecture pour `...`, `..` et l'arbre de travail.
- [ ] e2e acme-shop : la ligne est visible à l'ouverture ; un clic sur la flèche passe en diff direct.
- [ ] Doc FR/EN.
