# K18 En relecture, les dépôts touchés et ceux qui y sont liés

Status: ready-for-agent
Type: task
Blocked by: K17
UI: oui
Doc: docs/user `workspace`

Maquette : `docs/product/maquette/index.html?ws=platform`. Validé par l'utilisateur le 2026-11-30.

## Comportement

- Chaque dépôt de l'espace a un état face au changement : **touché** (au moins un changement dans sa plage), **lié** (aucun changement, mais une arête vers un dépôt touché), **sans lien**.
- En relecture, la carte montre par défaut les touchés et les liés ; les sans lien ne prennent pas de place, la carte se resserre. Un sélecteur « Sur la carte : Touchés · + liés · Tous » change la portée (retenu par espace). En exploration, tous les dépôts sont montrés.
- Un dépôt lié a un bord en pointillés et le badge « lié au changement ».
- Panneau gauche, sous l'en-tête de l'espace : les dépôts groupés **Touchés · N** (branche, `+` / `−`, fichiers), **Liés · N** (la raison : type d'arête, dépôt touché, symboles), **Sans lien · N** (replié). Un clic sur un dépôt le cadre ; masqué, il passe la portée à Tous puis le cadre.
- Le filtre par étiquette (K09) se combine avec la portée.

## Critères d'acceptation

- [ ] Logique : état touché / lié / sans lien ; dépôts visibles pour une portée et des étiquettes.
- [ ] e2e espace multidépôt : en relecture, un dépôt sans lien n'est pas sur la carte et figure replié dans le panneau ; « Tous » l'affiche.
- [ ] Doc FR/EN.
