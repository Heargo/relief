# C07 Annotations fournies au lancement : --annotations et --by

Status: resolved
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
- Résolution des cibles sur le snapshot côté source de la comparaison, par chemin et nom de symbole, après C05. Une cible introuvable (chemin absent, symbole absent, dépôt inconnu dans l'espace) garde l'annotation, marquée non résolue, et relief écrit une ligne par annotation sur la sortie d'erreur (`annotation 7: target not found: apps/web/hooks/usePromo.ts`, en anglais comme les autres messages de la ligne de commande), sans échouer.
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

## Baseline

2026-12-06, `just test-summary` : cargo 1052 passed, 0 failed ; web 1417 passed, 0 failed.

## Seams

- **Logique `relief-app` (sans git)** : le module public de lancement (à côté de `LaunchRequest`, `src/app/relief-app/src/launch.rs`) analyse le JSON d'annotations et `--by` en un `LaunchBrief`, et refuse chaque cas d'erreur du ticket. Attrape le format, la source, les valeurs par défaut, les erreurs ; rate la résolution des cibles et la ligne de commande réelle.
- **Cas d'usage `relief-app` sur fixture** (`relief-fixtures` : acme-shop `main...feat/promo-codes`, et l'espace de fixture multidépôt) : la session ouverte avec un brief expose les annotations résolues (fichier, symbole, méthode, dossier, lignes ; préfixe de dépôt en espace), les non résolues avec leur avertissement, et l'état « traitée » qui survit à une réouverture avec le même brief. Attrape la résolution et la persistance ; rate l'analyse des arguments et la sortie d'erreur du binaire.
- **Binaire `relief`** (`assert_cmd`, `src/interfaces/relief-desktop/tests/binary.rs`) : les cas d'erreur en code 2 sans fenêtre (JSON invalide, sans source, `--by` sans `--annotations`, options sans chemin, préfixe de dépôt en monodépôt), et la lecture de l'entrée standard avec `-` jusqu'à l'erreur suivante ou la validation. Attrape le câblage clap et stdin ; rate l'ouverture de la fenêtre.

## Red

- Fichiers de test : `src/app/relief-app/tests/launch_brief.rs`, `src/app/relief-app/tests/launch_annotations.rs`, `src/interfaces/relief-desktop/tests/launch_annotations_binary.rs`
- Lancer : `cargo test -p relief-app --test launch_brief --test launch_annotations` ; `cargo test -p relief-desktop --test launch_annotations_binary`
- API attendue (en tête de chaque fichier) : `LaunchBrief::parse(json, by, origin, received_at)`, `Annotation`, `AnnotationKind`, `AnnotationTarget::{Pr, Unresolved, Node}`, `Session::{open_with_brief, open_workspace_with_brief, launch_brief, set_annotation_done}`, lignes `annotation N: target not found: <at>` dans `launch_warnings()`.
- En échec : 3 fichiers, aucun ne compile ou ne passe encore.
  - `launch_brief.rs` (12 tests) — `LaunchBrief`, `Annotation`, `AnnotationKind`, `AnnotationTarget` n'existent pas (E0432).
  - `launch_annotations.rs` (10 tests) — les mêmes symboles et `Session::open_with_brief` / `open_workspace_with_brief` / `launch_brief` / `set_annotation_done` manquent.
  - `launch_annotations_binary.rs` (10 tests) — clap refuse `--annotations` et `--by` (« unexpected argument »), `--help` ne les montre pas.

## Green

- Fichiers : `src/app/relief-app/src/brief.rs` (nouveau), `src/app/relief-app/src/lib.rs`, `src/app/relief-app/src/bin/write-rules-contract.rs`, `src/interfaces/relief-desktop/src/{cli,main,lib}.rs`, `src/ui/scripts/generate-contract.mjs`, `src/ui/src/app/core/models/contract.ts`, `docs/contract/launch-brief.schema.json`
- Changement : `LaunchBrief::parse` et la résolution des cibles (fichier, symbole, dossier, préfixe de dépôt) sur le snapshot côté source ; `Session::{open_with_brief, open_workspace_with_brief, launch_brief, set_annotation_done}`, état « traitée » par empreinte dans le fichier de revue (`annotations_done`) ; options clap `--annotations` / `--by` (stdin avec `-`, exemple dans `--help`, refus du préfixe en monodépôt), commandes Tauri `launch_brief` et `set_annotation_done` ; contrat régénéré (JSON en camelCase, comme le reste du contrat : `receivedAt`).
- Suite : cargo 1084 réussis, 0 échoué (baseline 1052) ; web 1417 réussis, 0 échoué.
- Questions ouvertes : le formatage des tests rouges a été réglé par l'orchestrateur (`cargo fmt`, tests réindexés) ; `just lint` est propre. Le ticket annonçait 12 et 10 tests, il y en a 13 et 9.

## Answer

Construit :
- `relief-app` : `LaunchBrief::parse` (`src/brief.rs`) lit le JSON et `--by`, applique `kind` par défaut et refuse chaque cas d'erreur ; les cibles (fichier, `chemin#Symbole`, dossier, lignes, préfixe `NOM:` en espace de travail) sont résolues par chemin sur le snapshot côté source. `Session::{open_with_brief, open_workspace_with_brief, launch_brief, set_annotation_done}` ; une cible introuvable donne `annotation N: target not found: <at>` dans les avertissements de lancement.
- L'état « traitée » est enregistré dans le fichier de revue de la comparaison (`annotations_done`), par une empreinte FNV stable de (source, `at`, `text`).
- `relief-desktop` : options clap `--annotations` (`-` lit stdin) et `--by`, exemple dans `--help`, erreurs en code 2 ; commandes Tauri `launch_brief` et `set_annotation_done` ; l'heure de réception passe par la crate `time`.
- Contrat : `docs/contract/launch-brief.schema.json` et types TS régénérés, en camelCase comme le reste du contrat (`receivedAt`).

Décisions : messages de la ligne de commande en anglais, comme les existants (le ticket proposait du français) ; index d'annotation à partir de 1.

Vérifié : `launch_brief` (13), `launch_annotations` (9), `launch_annotations_binary` (10) verts ; `just test-summary` : cargo 1085 passed, 0 failed (baseline 1052) ; web : 1 échec isolé au premier passage, 1417 passed, 0 failed au second (C07 ne touche que les types du contrat côté UI) ; `just lint` propre ; `just docs-build` passe. Doc `cli` FR/EN : section « Annotations d'un agent », exemples et codes d'erreur. Captures de doc sautées (phase alpha). Review : ship après corrections.
