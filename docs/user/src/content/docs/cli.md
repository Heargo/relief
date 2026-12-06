---
title: 'Référence CLI'
description: "L'appel de relief."
---

relief est une application de bureau : on la lance sur un dépôt et elle ouvre sa fenêtre.

## relief [chemin] [plage]

`relief [CHEMIN] [PLAGE]` ouvre la carte du dépôt `CHEMIN` ; sans `CHEMIN`, `relief` ouvre l'écran d'accueil (dépôts récents, sélecteur de dossier), pas le dossier courant (`relief .`). Sans plage, la carte montre la comparaison par défaut du dépôt : l'arbre de travail contre `main`, ou celle enregistrée par **Définir par défaut**. Une plage s'écrit `A...B` (contre le merge-base) ou `A..B`.

## relief fichier.relief.json

`relief <nom>.relief.json`, ou `relief DOSSIER` quand le dossier contient un fichier `.relief.json`, ouvre l'espace de travail multidépôt (voir [Commencer](../getting-started/#espace-de-travail)). Ses données sont dans le `.relief/` voisin du fichier.

## Choisir la comparaison : --source, --into, --direct

Pour relire une PR d'une seule commande, donnez la branche à relire et celle où elle sera fusionnée :

```bash
relief ~/dev/shop                                         # comparaison par défaut du dépôt
relief ~/dev/shop --source feat/order-total --into main   # la branche fusionnée dans main, depuis l'ancêtre commun
relief ~/dev/shop -s feat/order-total -i develop --direct # diff direct (..)
relief . -i main                                          # sans --source : l'arbre de travail contre main
relief ~/dev/shop main...feat/order-total                 # la plage positionnelle reste valable
```

- `--source REF` (`-s`) : la source, fusionnée dans la destination. Sans elle, l'arbre de travail.
- `--into REF` (`-i`) : la destination. Sans elle, la destination par défaut du dépôt (`main`, ou celle de **Définir par défaut**).
- `--direct` : diff direct `destination..source` ; par défaut, la comparaison part de l'ancêtre commun (`destination...source`).
- Une valeur de `-s` ou `-i` peut être une liste séparée par des virgules (`-i main,master`) : dans chaque dépôt, relief prend le premier nom qui y existe.

Ces options ne valent que pour la session : rien n'est écrit dans `.relief/settings.json` ni dans le fichier d'espace.

## Multidépôt : --repo

Dans un espace de travail, `-s` et `-i` valent pour tous les dépôts. Quand les branches portent des noms différents selon les dépôts, `--repo NOM=SOURCE[:DESTINATION]`, répétable, donne la comparaison d'un dépôt (`NOM` est son nom dans l'espace) :

```bash
relief ~/dev/platform -s feat/order-total -i main         # la même comparaison pour tous les dépôts
relief ~/dev/platform \
  --repo web=feat/order-total:main \
  --repo api=feature/ORD-142:develop \
  --repo infra=ord-142-db:master                          # une comparaison par dépôt, noms différents
relief ~/dev/platform -s feat/order-total -i main \
  --repo api=feature/ORD-142:develop --repo infra=:master # valeur commune + exceptions
relief ~/dev/platform -s feat/order-total,feature/ORD-142 -i main,master,develop
                                                          # noms de repli : le premier qui existe dans chaque dépôt
```

`NOM=SOURCE` ne change que la source, `NOM=:DESTINATION` que la destination ; les listes de repli y sont admises. Un dépôt où aucun des noms donnés n'existe garde sa comparaison par défaut : relief l'écrit sur la sortie d'erreur, une ligne par dépôt, et ouvre quand même l'espace.

## Annotations d'un agent : --annotations, --by

Un agent, un script ou une CI peut ouvrir relief sur la bonne comparaison et lui passer des points à relire. relief les affiche **comme annotations, avec leur source**, à part de ce qu'il calcule lui-même, et ne les vérifie pas. Elles valent pour la session, comme `--source` et `--into`.

```bash
relief ~/dev/shop -s feat/promo-codes -i main --annotations review-142.json --by claude-code

relief ~/dev/shop -s feat/promo-codes -i main --by claude-code --annotations - <<'EOF'
{
  "summary": "Remplace le coupon WELCOME10 codé en dur par des codes promo en base…",
  "annotations": [
    { "at": "apps/api/auth/session.ts#SessionStore.refresh", "kind": "warning",
      "text": "refresh renvoie null : renewSubscriptions pas encore adapté." },
    { "at": "apps/web/components/PromoCodeInput.tsx", "lines": [1, 1], "kind": "question",
      "text": "Import direct de @acme/db depuis le front ?" },
    { "kind": "warning", "text": "Tests e2e du paiement non lancés." }
  ]
}
EOF

relief ~/dev/platform --repo acme-web=feat/promo-codes:main --repo acme-api=feature/ORD-142:develop \
  --annotations ord-142.json --by "ci · danger-bot"
# dans ord-142.json : "at": "acme-api:apps/api/billing/discount.ts#applyDiscount"
```

- `--annotations FICHIER` : un fichier JSON ; `-` lit l'entrée standard.
- `--by SOURCE` : qui annote. Remplace le champ `source` du fichier. Une source est obligatoire : sans `--by` ni `source`, relief refuse le fichier.
- Dans le fichier : `source`, `summary` (facultatif, le contexte du changement) et `annotations`, une liste ordonnée de :
  - `at` (facultatif) : `chemin`, `chemin#Symbole` ou `dossier/`, depuis la racine du dépôt, côté source ; dans un espace de travail, préfixé par `NOM:`, le nom du dépôt dans l'espace. Absent : l'annotation porte sur tout le changement ;
  - `lines` (facultatif) : `[début, fin]`, lignes du fichier côté source ;
  - `kind` : `review` (par défaut), `question`, `warning` ou `note` ;
  - `text` : texte brut.
- Une cible que relief ne trouve pas garde son annotation, marquée introuvable, et relief écrit une ligne par annotation sur la sortie d'erreur.
- L'état « traitée » d'une annotation est gardé avec la progression de la relecture de la comparaison : relancer avec le même fichier le retrouve.

## Options et environnement

- `RELIEF_CACHE_DIR` : dossier des données de relief, à la place de `.relief/` à la racine du dépôt.
- `--version` affiche la version.

## Code de sortie

Si le dépôt ne s'ouvre pas (chemin inexistant, dossier hors d'un dépôt git, plage invalide), relief écrit l'erreur sur la sortie d'erreur, n'ouvre aucune fenêtre et sort avec le code 2. De même pour une ligne de commande incohérente :

- une plage positionnelle avec `-s`, `-i`, `--direct` ou `--repo` ;
- `--repo` sur un seul dépôt, nommant un dépôt absent de l'espace, ou cité deux fois ;
- sur un seul dépôt, aucun des noms de `-s` ou `-i` n'existe ;
- `-s`, `-i`, `--repo`, `--annotations` ou `--by` sans chemin (l'écran d'accueil ne prend pas d'options) ;
- un fichier d'annotations illisible ou invalide, sans source, avec un `kind` inconnu, un `text` vide, des `lines` mal formées, un préfixe `NOM:` sur un seul dépôt, ou `--by` sans `--annotations`.
