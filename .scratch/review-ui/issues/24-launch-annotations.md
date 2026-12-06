# R24 Afficher les annotations fournies au lancement

Status: ready-for-agent
Type: task
Blocked by: C07
UI: oui
Doc: docs/user `review`, `map` (FR/EN ; captures de doc sautées en alpha)

Maquette : `docs/product/maquette/index.html` (v7, validée le 2026-12-06 ; même chose dans `v7.html`). Mode « Relire la PR », lancement avec annotations par défaut, sans avec `?ann=0` ou le menu Espace de travail › « Lancé avec des annotations ». Code : `annHTML()`, `annBoxHTML()`, `annBadge()`, `annLineHTML()` dans `codeHTML()`, `annHelpHTML()`, `layersHTML()` (bascule `ann`) ; styles `.src`, `.annsec`, `.annsub`, `.annctx`, `.ann`, `.ag`, `.bdg.ann`, `.annbox`, `.code .annl`, `.cli`, jeton `--ann` (clair et sombre). Décision : ADR 0012.

Les annotations doivent se voir comme fournies, jamais comme calculées : couleur `--ann`, cadre pointillé, pastille de la source partout.

## Panneau gauche

- Section **Annotations**, entre la carte de la PR et « À regarder d'abord », seulement si le lancement en a fourni. Fond teinté et filet gauche `--ann`.
- Titre : « Annotations », pastille de la source (pointillés, mono, sans glyphe), à droite « x/y traitées ». Infobulle de la pastille : source et option (`--by` ou fichier), origine (fichier ou stdin), heure de réception, « relief ne les calcule pas et ne les vérifie pas ».
- Sous-titre : « Fournies au lancement, non vérifiées par relief · comment c'est fourni » (le lien ouvre l'aide).
- Encadré « Contexte · <source> » si `summary` : deux lignes, clic pour déplier.
- Liste dans l'ordre du fichier, 4 premières puis « + N autres » / « Réduire ». Chaque ligne : case « traitée », glyphe du type (`◎` à relire, `?` question, `!` attention, `i` note), texte sur deux lignes au plus, puis type et cible en mono (`session.ts › SessionStore.refresh · l. 4–6`, `dépôt : …` dans un espace, « toute la PR », « ⚠ introuvable · chemin » en `--imp`). Ligne traitée : case pleine, texte barré.
- Clic : sélectionne et cadre la cible, onglet Diff ; sans cible, revient à la vue d'ensemble ; cible introuvable, toast. Ligne surlignée quand sa cible est sélectionnée.

## Carte, inspecteur, diff

- Badge `❝ N` (pointillés `--ann`) des annotations non traitées : sur le nœud ciblé, cumulé dans les boîtes fermées. Infobulle avec la source.
- Inspecteur : bloc « Annotations » + pastille + « non vérifiées par relief », sous les actions de l'en-tête ; les annotations du nœud et, pour un fichier ou un conteneur, celles de son contenu ; bouton « Traitée » par annotation.
- Diff : une annotation avec `lines` s'insère sous sa dernière ligne (côté source) ; si la ligne n'est pas dans le diff affiché, en tête du bloc. Signée « <source> · annotation <type> · l. x ».
- Menu **Calques** : bascule « Annotations », sous-titre « fournies au lancement · <source> », en relecture seulement.
- Menu **Aide** : « Lancer relief depuis un agent… » ouvre l'aide de la maquette (exemples CLI et tableau du format).

## À garder

- Les notes de relecture, leur section et leur badge (absentes de la maquette) ne changent pas. Annotations et notes ne se mélangent pas ; « Copier la relecture » n'inclut pas les annotations.

## Critères d'acceptation

- [ ] e2e sur acme-shop lancé avec un fichier d'annotations (fixture) : section présente à sa place, pastille de source, compteur, « + N autres », cible introuvable marquée ; clic → nœud sélectionné ; « traitée » met à jour la ligne, le compteur, le badge et survit à un rechargement.
- [ ] e2e sans annotations : aucune section, aucun badge, pas de bascule dans Calques.
- [ ] e2e inspecteur et diff : bloc d'annotations sur `SessionStore.refresh` ; annotation insérée sous la ligne 1 de `PromoCodeInput.tsx`.
- [ ] Composants Angular : rendu de chaque type, cible résolue / introuvable / globale, pliage.
- [ ] Captures de l'app comparées à la maquette (section, inspecteur, diff), clair et sombre, et sur un espace de travail.
- [ ] Doc `review` et `map` FR/EN.
