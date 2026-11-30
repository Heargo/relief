# C05 Options de lancement : source, destination et comparaison par dépôt

Status: ready-for-agent
Type: task
Blocked by: aucun
UI: non (ligne de commande ; la carte s'ouvre sur la comparaison demandée)
Doc: docs/user `cli` (FR/EN), `getting-started` (exemples)

Demande de l'utilisateur, 2026-11-30 : lancer relief depuis un terminal en précisant le dossier à ouvrir et les branches à comparer pour relire une PR, monodépôt comme multidépôt, y compris quand les branches portent des noms différents selon les dépôts. Les exemples ci-dessous lui ont été montrés.

Aujourd'hui : `relief [CHEMIN] [PLAGE]` (N09), une plage `A...B` / `A..B` pour un seul dépôt. En espace de travail, chaque dépôt a déjà une comparaison de session (`Session::set_repo_comparison(repo, source, destination, save)`, K10) : la ligne de commande s'y branche, avec `save = false`.

## Exemples

```bash
# monodépôt
relief ~/dev/shop                                         # comparaison par défaut du dépôt
relief ~/dev/shop --source feat/order-total --into main   # la branche fusionnée dans main, depuis l'ancêtre commun
relief ~/dev/shop -s feat/order-total -i develop --direct # diff direct (..)
relief . -i main                                          # sans --source : l'arbre de travail contre main
relief ~/dev/shop main...feat/order-total                 # l'ancienne forme reste valable

# multidépôt (fichier .relief.json ou son dossier)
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

## Comportement

- `--source REF` / `-s` : la source, fusionnée dans la destination (vocabulaire de K05). Absente : l'arbre de travail.
- `--into REF` / `-i` : la destination. Absente avec `--source` : la destination par défaut du dépôt (`main`, ou celle de **Définir par défaut**).
- `--direct` : diff direct `destination..source` ; par défaut, depuis l'ancêtre commun (`destination...source`).
- Une valeur de `-s` / `-i` peut être une liste séparée par des virgules : dans chaque dépôt, relief prend le premier nom qui y existe.
- `--repo NOM=SOURCE[:DESTINATION]`, répétable, espace de travail seulement : la comparaison d'un dépôt, qui remplace `-s` / `-i` pour lui. `NOM=SOURCE` ne change que la source, `NOM=:DESTINATION` que la destination ; les listes de repli y sont admises. `NOM` est le nom du dépôt dans l'espace.
- Multidépôt : `-s` / `-i` valent pour tous les dépôts que `--repo` ne cite pas. Un dépôt où aucun nom donné n'existe garde sa comparaison par défaut, et relief l'écrit sur la sortie d'erreur (une ligne par dépôt), sans échouer.
- Ces options ne valent que pour la session : rien n'est écrit dans `.relief/settings.json` ni dans le fichier d'espace.
- La plage positionnelle reste acceptée telle quelle.
- Erreurs, message sur la sortie d'erreur, aucune fenêtre, code 2 :
  - plage positionnelle combinée avec `-s`, `-i`, `--direct` ou `--repo` ;
  - `--repo` en monodépôt, ou nommant un dépôt absent de l'espace, ou cité deux fois ;
  - en monodépôt, aucun nom de `-s` ou `-i` n'existe ;
  - `-s` / `-i` / `--repo` sans chemin (l'écran d'accueil ne prend pas d'options).
- `relief --help` décrit les options avec un exemple mono et un multi.

## Critères d'acceptation

- [ ] Logique (Rust, sans git) : analyse des arguments → comparaison par dépôt (valeur commune, `--repo` partiel, listes de repli, `--direct`), et chaque cas d'erreur ci-dessus.
- [ ] Cas d'usage sur fixture : un espace de travail dont deux dépôts ont des noms de branche différents s'ouvre avec la bonne comparaison pour chacun ; un dépôt sans la branche garde sa comparaison par défaut avec un avertissement ; rien n'est écrit dans le fichier d'espace.
- [ ] e2e (`tests/e2e`) : lancé avec `-s` / `-i` sur acme-shop, la carte compare ces branches (la carte de la PR et la ligne de lecture les nomment) ; lancé avec `--repo` sur l'espace de fixture, le menu des comparaisons par dépôt montre la comparaison de chacun.
- [ ] Doc `cli` FR/EN avec ces exemples ; `getting-started` en montre un.

## Hors du ticket

- Ouvrir plusieurs dossiers comme un espace temporaire, sans fichier `.relief.json` : C06.
