# C07 Annotations fournies au lancement : --annotations et --by

Status: ready-for-agent
Type: task
Blocked by: aucun
UI: non (le chargement ; l'affichage est R24)
Doc: docs/user `cli` (FR/EN)

Demande de l'utilisateur, 2026-12-06 : qu'un agent puisse, en une commande, lancer relief avec les bonnes branches sur les bons dépôts et une liste de points à relire, marqués explicitement comme annotations avec leur source. Maquette v7 validée le même jour (`docs/product/maquette/v7.html`, reportée dans `index.html`, aide « Lancer relief depuis un agent… »). Décision : ADR 0012.

## Exemples

```bash
relief ~/dev/shop -s feat/promo-codes -i main --annotations review-142.json --by claude-code

relief ~/dev/shop -s feat/promo-codes -i main --by claude-code --annotations - <<'EOF'
{
  "summary": "Remplace le coupon WELCOME10 par des codes promo en base…",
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

## Comportement

- `--annotations FICHIER` : un fichier JSON ; `-` lit l'entrée standard. Une seule fois par lancement.
- Format : `source` (texte), `summary` (facultatif, texte brut), `annotations` : liste ordonnée de
  - `at` (facultatif) : `chemin`, `chemin#Symbole` (nom qualifié comme dans le graphe, `SessionStore.refresh`) ou `dossier/`, relatif à la racine du dépôt, côté source ; dans un espace de travail, préfixé par `NOM:` (le nom du dépôt dans l'espace, comme `--repo`). Absent : toute la PR ;
  - `lines` (facultatif) : `[début, fin]`, lignes du fichier côté source, `début ≤ fin` ;
  - `kind` : `review` (par défaut), `question`, `warning`, `note` ;
  - `text` : texte brut, non vide.
- `--by SOURCE` : la source, non vide ; elle remplace le champ `source` du fichier.
- Les annotations ne valent que pour la session : rien n'est écrit dans `.relief/settings.json` ni dans le fichier d'espace.
- Résolution des cibles sur le snapshot côté source de la comparaison, par chemin et nom de symbole, après C05. Une cible introuvable (chemin absent, symbole absent, dépôt inconnu dans l'espace) garde l'annotation, marquée non résolue, et relief écrit une ligne par annotation sur la sortie d'erreur (`annotation 7 : introuvable : apps/web/hooks/usePromo.ts`), sans échouer.
- L'état « traitée » est enregistré avec la progression « vu » de la comparaison (`.relief/state/review/`), par empreinte de l'annotation (source, `at`, `text`) : relancer avec le même fichier retrouve l'état.
- Erreurs, message sur la sortie d'erreur, aucune fenêtre, code 2 :
  - fichier illisible ou JSON invalide (avec la position de l'erreur) ;
  - aucune source (ni `--by`, ni `source`) ;
  - `kind` inconnu, `text` vide, `lines` mal formé ;
  - préfixe `NOM:` en monodépôt ;
  - `--annotations` ou `--by` sans chemin (l'écran d'accueil ne prend pas d'options), `--by` sans `--annotations`.
- Contrat JSON : un type `Annotation` (`index`, `source`, `kind`, `text`, `target` résolue ou non, `lines`, `done`) et un `LaunchBrief` (`source`, `summary`, `origin` : chemin du fichier ou « stdin », `received_at`, `annotations`) exposé par la session à l'UI. Une commande pour basculer « traitée ».
- `relief --help` montre l'exemple avec l'entrée standard.

## Critères d'acceptation

- [ ] Logique (Rust, sans git) : analyse du fichier et des options → `LaunchBrief` ; chaque cas d'erreur ci-dessus ; `--by` remplace `source` ; `kind` par défaut.
- [ ] Cas d'usage sur fixture acme-shop (`main...feat/promo-codes`) : chaque forme de cible se résout (fichier, symbole, symbole de méthode, dossier, ligne) ; une cible absente reste listée non résolue et produit une ligne sur la sortie d'erreur ; « traitée » survit à un relancement avec le même fichier.
- [ ] Cas d'usage sur l'espace de fixture : une cible préfixée par le dépôt se résout dans ce dépôt ; un dépôt inconnu donne une annotation non résolue.
- [ ] Contrat régénéré (`docs/contract/`, types TS).
- [ ] Doc `cli` FR/EN : les options, le format, les trois exemples.

## Hors du ticket

- L'affichage : R24.
- Plusieurs fichiers ou plusieurs sources dans un même lancement ; recharger les annotations sans relancer ; Markdown dans `text`.
