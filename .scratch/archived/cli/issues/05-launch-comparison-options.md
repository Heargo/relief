# C05 Options de lancement : source, destination et comparaison par dépôt

Status: resolved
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

## Baseline

`just test-summary` sur `de56528` : cargo 1005 passed, 0 failed ; web 1417 passed, 0 failed (échecs intermittents connus de la suite web non apparus sur ce run).

## Seams

1. **Fonctions publiques, sans git** : la `Cli` clap déplacée dans la lib `relief-desktop` (`Cli::try_parse_from`, texte d'aide) et un type public de `relief-app` qui valide la demande de lancement (plage positionnelle vs options, `--repo` mal formé ou répété) puis résout la comparaison de chaque dépôt à partir des noms qui y existent (valeur commune, `--repo` partiel `NOM=SRC` / `NOM=:DEST`, listes de repli, `--direct`, dépôt sans aucun nom). Attrape toute la combinatoire et chaque erreur ; rate git réel et la fenêtre.
2. **Cas d'usage `relief-app` sur fixture** (`Session::open` / `Session::open_workspace` avec la demande de lancement dans `SessionOptions`, espace `shop-space`) : deux dépôts aux noms de branche différents ouvrent chacun sur sa comparaison (`repo_comparisons()`), un dépôt sans la branche garde sa comparaison par défaut et produit un avertissement, le fichier d'espace et `.relief/settings.json` sont inchangés ; en monodépôt, aucun nom existant → erreur ; `--repo` nommant un dépôt absent → erreur. Attrape le branchement sur `set_repo_comparison(.., save = false)` et la résolution sur de vraies refs ; rate le code de sortie et la fenêtre.
3. **e2e WebdriverIO** (`tests/e2e`) : l'app lancée avec `-s` / `-i` sur acme-shop montre la comparaison demandée (carte de la PR, ligne de lecture) ; lancée avec `--repo` sur l'espace de fixture, le menu des comparaisons par dépôt montre celle de chacun. Attrape le câblage de `main.rs` jusqu'à l'UI ; rate les cas d'erreur (couverts par 1 et 2).

## Red

- Fichiers de test : `src/app/relief-app/tests/launch_request.rs`, `src/app/relief-app/tests/launch_session.rs`, `src/interfaces/relief-desktop/tests/cli.rs`, `src/interfaces/relief-desktop/tests/launch_binary.rs`, `tests/e2e/tests/launch-options.e2e.ts`, `tests/e2e/tests/launch-options-repo.e2e.ts` ; le harnais `tests/e2e/wdio.base.ts` gagne `argsOf` (ligne `// @args <jetons>` en tête d'un spec, `{repo}` = dossier du dépôt ou de l'espace, remplace les arguments par défaut).
- API attendue (détaillée en tête de chaque fichier) : `relief_app::{LaunchRequest, RepoLaunch}` (`LaunchRequest::new(range, source, into, direct, repos)`, `range()`, `is_empty()`, `repo_names()`, `resolve(repo, &exists) -> RepoLaunch::{Default, Compare{source, destination, direct}, Missing(Vec<String>)}`) ; `Session::open_with` / `Session::open_workspace_with(path, options, &LaunchRequest)` et `Session::launch_warnings()` (écart avec le ticket : pas de champ ajouté à `SessionOptions`, qui casserait tous les littéraux existants) ; `relief_desktop::Cli` publique (champs `path, range, source, into, direct, repo`, `launch_request()`).
- Lancer : `cargo test -p relief-app --test launch_request --test launch_session` ; `cargo test -p relief-desktop --test cli --test launch_binary` ; `cd tests/e2e && xvfb-run -a npx wdio run wdio.conf.ts --spec tests/launch-options.e2e.ts` (puis `launch-options-repo.e2e.ts`)
- En échec : 4 fichiers Rust + 2 specs e2e.
  - launch_request (21 tests), launch_session (14 tests) — ne compilent pas : `LaunchRequest`, `RepoLaunch`, `Session::open_with`, `open_workspace_with`, `launch_warnings` n'existent pas.
  - cli (7 tests) — ne compile pas : `relief_desktop::Cli` n'est pas exportée.
  - launch_binary : a_range_with_source_exits_with_code_2, repo_on_a_single_repository_exits_with_code_2, a_source_that_exists_nowhere_exits_with_code_2, options_without_a_path_exit_with_code_2 — clap rejette `-s` / `--repo` (« unexpected argument »), le message n'a pas le contenu attendu.
  - launch-options.e2e.ts (1 test), launch-options-repo.e2e.ts (1 test) — non lancés (build release requis) : l'app quitte à l'argument `-s` / `--repo` inconnu, aucune fenêtre.

## Green

- Fichiers : src/app/relief-app/src/launch.rs (nouveau), src/app/relief-app/src/lib.rs, src/analysis/relief-git/src/lib.rs, src/interfaces/relief-desktop/src/cli.rs (nouveau), src/interfaces/relief-desktop/src/lib.rs, src/interfaces/relief-desktop/src/main.rs
- Changement : `LaunchRequest` / `RepoLaunch` (validation, listes de repli, `--repo` partiel) ; `Session::open_with`, `open_workspace_with` (via `set_repo_comparison(.., false)`) et `launch_warnings` ; `Cli` déplacée dans la lib avec options et section « Examples » (mono et multi) ; `main.rs` sort en code 2 sur erreur. `resolve_range` de relief-git accepte `A...WORKTREE` / `A...INDEX` (merge-base calculé avec HEAD).
- Suite : cargo 1051 réussis / 0 échoué (baseline 1005/0) ; web 1417/0 ; les deux specs e2e passent ; lint propre ; aucun fichier de test modifié.
- Questions ouvertes : `--direct` est sans effet en espace de travail (`set_repo_comparison` n'a pas de mode direct). Docs `cli` / `getting-started` FR/EN non faites (étape 8 du workflow).

## Review

- Verdict (1er passage) : fix first
- Must fix :
  - `open_workspace_with` jette `direct` : `--direct` est sans effet en espace de travail alors que le ticket ne le limite pas au monodépôt. Correction retenue : la comparaison de session porte un mode direct jusqu'au calcul de la plage du dépôt, avec un test en espace de travail (option conforme au ticket, sans écart).
  - Docs `cli` et `getting-started` FR/EN : faites à l'étape 8.
- Consider :
  - `open_workspace_with` : `session.workspace` ré-examiné à chaque tour avec un `break` mort ; sortir le `workspace` de la boucle.
  - `launch.rs` : `bad()` réutilise `AppError::InvalidRange` pour les erreurs d'options ; une variante dédiée serait plus lisible.
- Verdict (revérification) : ship. Consider restant : le mode direct d'une comparaison n'est jamais enregistré (`save` l'ignore), cohérent avec le ticket (options de session seulement).

## Answer

- Construit : `relief [CHEMIN] [PLAGE]` gagne `--source` / `-s`, `--into` / `-i`, `--direct` et `--repo NOM=SOURCE[:DESTINATION]` (répétable). `relief_app::LaunchRequest` valide la demande (plage positionnelle exclusive des options, `--repo` mal formé ou répété) et résout la comparaison de chaque dépôt sur les noms qui y existent (`RepoLaunch::{Default, Compare, Missing}`, listes de repli séparées par des virgules, `--repo` partiel). `Session::open_with` / `open_workspace_with` l'appliquent ; en espace, chaque dépôt passe par la comparaison de session (`save = false`), désormais avec un mode direct (`member_sides` prend la destination telle quelle). Un dépôt sans aucun des noms garde sa comparaison par défaut ; `Session::launch_warnings()` le dit, `main.rs` l'écrit sur stderr. La `Cli` clap est dans la lib `relief-desktop` (`Cli::launch_request()`), avec une aide qui montre un exemple mono et un multi. Erreurs d'options : `AppError::LaunchOptions`, code de sortie 2 sans fenêtre. `relief-git` accepte `A...WORKTREE` (`-i` sans `-s`).
- Décisions : pas de champ dans `SessionOptions` (il aurait cassé tous ses littéraux) mais `open_with` / `open_workspace_with` ; `set_repo_comparison(.., save)` public reste en `...`, le mode direct passe par `set_repo_comparison_mode` (pub(crate)). Le harnais e2e gagne `// @args` pour lancer un spec avec ses propres arguments.
- Vérifié : `launch_request` (20), `launch_session` (16), `cli` (7), `launch_binary` (4) ; `just test-summary` cargo 1052/0 (baseline 1005/0), web 1417/0 (un échec intermittent au premier run, rien de l'UI touché, relance verte) ; `just lint` propre ; `launch-options.e2e.ts` et `launch-options-repo.e2e.ts` verts sous xvfb-run, un par un. Pas d'UI nouvelle, donc pas d'étape navigateur. Doc `cli` et `getting-started` FR/EN, `just docs-build` vert, ancres vérifiées ; pas de captures (alpha).
