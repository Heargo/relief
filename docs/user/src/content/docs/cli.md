---
title: 'Référence CLI'
description: "L'appel de relief."
---

relief est une application de bureau : on la lance sur un dépôt et elle ouvre sa fenêtre.

```bash
relief                    # l'écran d'accueil
relief CHEMIN [options]   # un dépôt, ou un espace de travail
```

`CHEMIN` est un dépôt git, un fichier `<nom>.relief.json` ou le dossier qui le contient ([espace de travail](../workspace/)). Pour le dossier courant : `relief .`.

## Choisir la comparaison

Donnez la branche à relire et celle où elle sera fusionnée :

```bash
relief ~/dev/shop                                         # comparaison par défaut du dépôt
relief ~/dev/shop --source feat/order-total --into main   # la branche, fusionnée dans main
relief ~/dev/shop -s feat/order-total -i develop --direct # diff direct
relief . -i main                                          # l'arbre de travail contre main
```

| Option                | Rôle                       | Sans elle                                                        |
| --------------------- | -------------------------- | ---------------------------------------------------------------- |
| `--source REF` (`-s`) | Ce qu'on relit             | L'arbre de travail                                               |
| `--into REF` (`-i`)   | Là où ce sera fusionné     | `main`, ou la destination enregistrée par **Définir par défaut** |
| `--direct`            | Diff direct des deux côtés | Comparaison depuis l'ancêtre commun, comme une PR                |

- Une valeur de `-s` ou `-i` peut être une liste (`-i main,master`) : relief prend le premier nom qui existe.
- Ces options ne valent que pour la session : rien n'est enregistré.

### Forme courte : une plage git

`relief CHEMIN PLAGE` accepte aussi une plage git à la place des options :

```bash
relief ~/dev/shop main...feat/order-total   # équivaut à -s feat/order-total -i main
relief ~/dev/shop main..feat/order-total    # la même, avec --direct
```

Une plage ne se combine pas avec `-s`, `-i`, `--direct` ou `--repo`.

## Plusieurs dépôts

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

`NOM=SOURCE` ne change que la source, `NOM=:DESTINATION` que la destination. Un dépôt où aucun des noms donnés n'existe garde sa comparaison par défaut : relief le signale sur la sortie d'erreur et ouvre l'espace quand même.

## Annotations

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

| Option                  | Rôle                                                            |
| ----------------------- | --------------------------------------------------------------- |
| `--annotations FICHIER` | Un fichier JSON ; `-` lit l'entrée standard                     |
| `--by SOURCE`           | Qui annote. Obligatoire, sauf si le fichier a un champ `source` |

Le fichier contient `source`, `summary` (facultatif, le contexte du changement) et `annotations`, une liste ordonnée :

| Champ   | Valeur                                                                             |
| ------- | ---------------------------------------------------------------------------------- |
| `text`  | Le texte de l'annotation                                                           |
| `kind`  | `review` (par défaut), `question`, `warning` ou `note`                             |
| `at`    | Facultatif : `chemin`, `chemin#Symbole` ou `dossier/`. Absent : tout le changement |
| `lines` | Facultatif : `[début, fin]`, lignes du fichier côté source                         |

Dans un espace de travail, `at` commence par le nom du dépôt : `acme-api:apps/api/billing/discount.ts`.

Une cible introuvable garde son annotation, marquée comme telle. L'état « traitée » est gardé avec la progression de la relecture : relancer avec le même fichier le retrouve.

## Options et environnement

- `RELIEF_CACHE_DIR` : dossier des données de relief, à la place de `.relief/` à la racine du dépôt.
- `--version` affiche la version.

## Code de sortie

Quand relief ne peut pas ouvrir ce qu'on lui demande, il écrit l'erreur sur la sortie d'erreur, n'ouvre aucune fenêtre et sort avec le code 2 :

- chemin inexistant, dossier hors d'un dépôt git, branche ou plage introuvable ;
- options incohérentes : une plage avec `-s` ou `-i`, `--repo` hors d'un espace, une option sans chemin, `--by` sans `--annotations` ;
- fichier d'annotations illisible, invalide ou sans source.
