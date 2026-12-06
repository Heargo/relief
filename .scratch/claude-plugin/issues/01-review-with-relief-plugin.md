# Q01 Plugin Claude Code : proposer une revue avec relief quand la feature est terminée

Status: ready-for-human
Type: task
Blocked by: C07
UI: non (rien ne change dans l'app ; le plugin lance relief avec C05 et C07)
Doc: `README.md` (installer le plugin) ; docs/user, nouvelle page `agents` (FR/EN) : installer le plugin, ce qu'il fait, le désactiver

Demande de l'utilisateur, 2026-12-06 : un plugin Claude Code qui repère quand une feature est terminée et propose de lancer une revue avec relief, sur les bonnes branches, avec les points à relire en annotations (C07, ADR 0012).

## Ce que fait le plugin

Signal de fin décidé par l'utilisateur le 2026-12-06 : **tout est commité, la branche a des commits de plus que la destination, et il ne reste plus de tâche à faire pour la feature, le fix ou la tâche en cours.**

1. **Repérer la fin d'une feature.** Un hook `Stop` (fin de tour de l'agent) lance un script rapide, sans réseau, qui ne dit rien sauf si tout est vrai :
   - le dépôt est un dépôt git, et `relief` est sur le `PATH` ;
   - la branche courante n'est pas la branche de destination, et a au moins un commit d'avance sur elle (destination : `RELIEF_INTO`, sinon la branche par défaut du remote, sinon `main` / `master`) ;
   - l'arbre de travail est propre (tout est commité) ;
   - **plus de tâche restante dans la session** : le script lit le transcript (`transcript_path`, reçu en entrée du hook) et prend la dernière liste de tâches de l'agent (`TodoWrite`, ou les outils de tâches) ; une tâche `pending` ou `in_progress` le rend silencieux. Sans liste de tâches, ce critère passe et c'est l'agent qui juge (ci-dessous) ;
   - aucune proposition n'a déjà été faite pour ce `HEAD` (un marqueur dans `.relief/state/plugin/`, ignoré par git comme le reste de `.relief/`).
   
   Dans ce cas il bloque l'arrêt (`decision: "block"`) avec une raison qui demande à l'agent de **vérifier d'abord qu'il ne reste rien à faire** pour la feature, le fix ou la tâche en cours (ce que l'utilisateur a demandé dans la session, les critères non cochés du ticket ou de la spec s'il y en a un, les `TODO` laissés dans le diff, des tests en échec connus). S'il reste quelque chose, il le dit en une ligne et ne propose rien. Sinon, il **propose** la revue à l'utilisateur, en une question, sans rien lancer. Le marqueur est posé tout de suite : une seule proposition par `HEAD`.
2. **Proposer, puis lancer sur accord.** Le skill `relief-review` dit à l'agent :
   - demander d'abord (ouvrir une fenêtre est une action visible) ;
   - sur accord, écrire les annotations depuis ce qu'il sait de la session : `summary` (intention du changement), puis des points `review` / `question` / `warning` / `note` ancrés par `chemin#Symbole` et `lines`, les doutes et ce qui n'a pas été testé en tête, cinq à dix points, en texte brut ;
   - lancer `relief <racine> -s <branche> -i <destination> --by claude-code --annotations -` en arrière-plan (relief garde le terminal tant que la fenêtre est ouverte), le JSON sur l'entrée standard ;
   - lire la sortie d'erreur : une cible introuvable se corrige et se relance, une erreur de code 2 se montre à l'utilisateur.
3. **À la demande.** La commande `/relief-review [destination]` fait l'étape 2 sans attendre le hook, y compris sur un arbre non commité (`relief . -i <destination>`).

## Forme

- Dans ce dépôt, sous `integrations/claude-plugin/` : `.claude-plugin/plugin.json`, `hooks/hooks.json` et son script (POSIX `sh` + `git` ; sous Windows, Claude Code lance les hooks par Git Bash, donc le même script sert), `skills/relief-review/SKILL.md`, `commands/relief-review.md`. Un `.claude-plugin/marketplace.json` à la racine pour `/plugin marketplace add <dépôt>`.
- Variables : `RELIEF_INTO` (destination), `RELIEF_PLUGIN_AUTO=0` (coupe le hook, garde la commande).
- Le plugin ne touche pas au code de relief et ne dépend que de la ligne de commande publique (C05, C07).

## Critères d'acceptation

- [ ] Tests du script du hook sur des dépôts de fixture (`relief-fixtures`) et des transcripts de fixture : silencieux sur `main`, sur une branche sans commit d'avance, sur un arbre sale, sans `relief` dans le `PATH`, avec `RELIEF_PLUGIN_AUTO=0`, avec une tâche `pending` ou `in_progress` dans la dernière liste du transcript (une liste plus ancienne, entièrement faite, ne compte pas), et au second passage sur le même `HEAD` ; bloque avec la raison attendue sinon ; plus de 200 ms sur le dépôt relief est un échec.
- [ ] Le JSON d'exemple du skill passe la validation de C07 (test qui le lance avec `relief --annotations` en mode vérification, ou qui le parse avec le même code).
- [ ] Essai réel noté dans le ticket : une session Claude Code sur une branche d'acme-shop, la proposition arrive une fois en fin de feature, et relief s'ouvre sur la bonne comparaison avec les annotations.
- [ ] `README.md` : sous « Installer et lancer », une section « Plugin Claude Code » avec les commandes d'installation (relief déjà installé, puis dans Claude Code) :
  ```
  /plugin marketplace add Heargo/relief
  /plugin install relief@relief
  ```
  et une ligne sur ce qu'il fait, `/relief-review`, `RELIEF_PLUGIN_AUTO=0`. Les noms (`relief@relief`) suivent `plugin.json` et `marketplace.json` : la commande écrite est vérifiée par un vrai `/plugin install` dans l'essai réel.
- [ ] Doc `agents` FR/EN, avec les mêmes commandes.

Emplacement validé par l'utilisateur le 2026-12-06 : dans ce dépôt, `integrations/claude-plugin/`.

## Hors du ticket

- Un serveur MCP pour que l'agent interroge le graphe (« Plus tard » de la roadmap).
- Les autres agents (Cursor, Codex…) : même principe, un ticket chacun si demandé.

## Précisions pour le développement (orchestrateur, 2026-12-06)

- Entrée du hook `Stop` (JSON sur l'entrée standard) : `cwd`, `transcript_path`, `stop_hook_active`, `hook_event_name`. Si `stop_hook_active` est vrai, le script ne dit rien (pas de boucle). Sortie pour bloquer : `{"decision":"block","reason":"…"}` sur la sortie standard, code 0 ; silencieux = aucune sortie, code 0. Le script ne sort jamais en erreur : au moindre doute il se tait.
- `hooks/hooks.json` : `{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"${CLAUDE_PLUGIN_ROOT}/hooks/propose-review.sh"}]}]}}`.
- Transcript : JSONL, un message par ligne. La liste de tâches est le dernier appel `TodoWrite` (`"name":"TodoWrite"`, `input.todos[].status`). Les outils `TaskCreate` / `TaskUpdate` sont pris en charge au mieux (une tâche créée et jamais passée à `completed` ou `deleted` compte comme restante). Pas de `jq` ni de Python requis : `sh`, `git`, `grep`/`sed`/`awk` seulement.
- Windows : Claude Code y lance les hooks par Git Bash, donc le même script `sh` sert ; pas de variante PowerShell. Non vérifiable sur cette machine (Linux) : noté dans `## Answer`.
- L'essai réel avec `/plugin install` dans une vraie session ne peut pas être fait par l'orchestrateur : il reste à l'utilisateur, et le ticket le dit.

## Baseline

2026-12-06, après R24 (`40698cb`), `just test-summary` : cargo 1085 passed, 0 failed ; web 1474 passed, 0 failed.

## Seams

- **Le script du hook comme commande** (test Rust d'intégration, `assert_cmd` ou `std::process`, sur des dépôts de `relief-fixtures` et des transcripts JSONL de fixture) : entrée JSON sur stdin, sortie standard et code de sortie. Attrape chaque cas silencieux du ticket, le blocage avec sa raison, le marqueur par `HEAD`, `RELIEF_INTO`, `RELIEF_PLUGIN_AUTO=0`, `stop_hook_active`, et la borne de 200 ms sur le dépôt relief. Rate ce que fait l'agent de la raison.
- **Les fichiers du plugin** (même crate de test) : `plugin.json`, `marketplace.json` et `hooks/hooks.json` sont du JSON valide, se référencent entre eux (nom du plugin, chemin `integrations/claude-plugin`, script exécutable présent), et le skill et la commande existent avec leur en-tête. Rate l'installation réelle par Claude Code.
- **L'exemple du skill contre C07** : le bloc JSON d'exemple de `skills/relief-review/SKILL.md` est extrait et passe `relief_app::LaunchBrief::parse` avec `--by claude-code` ; la commande d'exemple du skill et de `commands/relief-review.md` porte `--by` et `--annotations -`. Rate la qualité des annotations qu'écrira l'agent.

## Red

- Fichiers de test : `tests/relief-integration/tests/claude_plugin.rs` (dépendance de test `relief-app` ajoutée à `tests/relief-integration/Cargo.toml`)
- Lancer : `cargo test -p relief-integration --test claude_plugin 2>&1 | tail -30`
- En échec : 26 tests, tous parce que `integrations/claude-plugin/**` et `.claude-plugin/marketplace.json` n'existent pas encore (script introuvable au lancement, ou fichier absent) :
  - hook_blocks_with_the_reason_when_the_feature_is_done, hook_is_silent_on_the_destination_branch, hook_is_silent_without_commits_ahead, hook_is_silent_on_a_dirty_tree, hook_is_silent_on_a_modified_tracked_file, hook_is_silent_without_relief_on_the_path, hook_is_silent_when_the_plugin_auto_is_off, hook_is_silent_when_stop_hook_is_already_active, hook_is_silent_outside_a_git_repository, hook_is_silent_while_a_task_is_pending, hook_is_silent_while_a_task_is_in_progress, hook_is_silent_while_a_created_task_is_never_completed, hook_ignores_an_older_task_list_when_the_last_one_is_done, hook_blocks_with_a_transcript_that_has_no_task_list, hook_proposes_once_per_head, hook_uses_relief_into_as_the_destination, hook_falls_back_to_master_when_main_does_not_exist, hook_answers_within_200_ms — `propose-review.sh` absent
  - plugin_json_names_the_plugin, marketplace_points_to_the_plugin_directory, hooks_json_runs_the_script_on_stop, the_hook_script_is_present_and_executable, the_skill_has_its_header, the_command_has_its_header — fichier du plugin absent
  - the_skill_example_passes_the_launch_validation, the_skill_and_the_command_launch_relief_with_by_and_stdin — SKILL.md / commande absents

## Green

- Fichiers : `integrations/claude-plugin/.claude-plugin/plugin.json`, `integrations/claude-plugin/hooks/{hooks.json,propose-review.sh}`, `integrations/claude-plugin/skills/relief-review/SKILL.md`, `integrations/claude-plugin/commands/relief-review.md`, `.claude-plugin/marketplace.json`
- Changement : script `sh` POSIX (git, grep, sed, sans jq) qui se tait sauf si branche en avance sur la destination, arbre propre (hors `.relief/`), aucune tâche restante au transcript (TodoWrite, TaskCreate/TaskUpdate) et pas de marqueur pour ce HEAD ; il bloque alors avec la raison. Skill et commande en anglais, JSON d'exemple valide pour `LaunchBrief::parse` (6 annotations).
- Suite : cargo 1111 passés / 0 échec (baseline 1085, +26), web 1474 / 0 (inchangé) ; lint propre.
- Questions ouvertes : essai réel `/plugin install` et Windows (Git Bash) non vérifiés ici.

### Red, ajouts après review

Six tests ajoutés dans le même fichier (`cargo test -p relief-integration --test claude_plugin 2>&1 | tail -15`) ; 5 rouges :
- hook_output_stays_valid_json_with_a_quote_in_the_branch_name — la sortie n'est pas du JSON valide (guillemet non échappé dans `reason`)
- hook_output_stays_valid_json_with_a_quote_in_relief_into — idem avec `RELIEF_INTO`
- hook_counts_two_task_creates_in_one_message_against_one_completion — le hook bloque alors qu'une des deux tâches reste
- hook_marker_leaves_the_tree_clean_with_a_gitignore — `.relief/.gitignore` (`*`) non créé, l'arbre devient sale
- hook_reads_json_paths_with_escaped_slashes — `\/` dans `cwd` / `transcript_path` non décodé, le hook se tait
- hook_keeps_an_existing_relief_gitignore — déjà vert (garde-fou : un `.relief/.gitignore` existant n'est pas réécrit)

## Answer

Construit, dans `integrations/claude-plugin/` (et `.claude-plugin/marketplace.json` à la racine) :
- `hooks/propose-review.sh` (hook `Stop`, POSIX `sh` + `git`) : silencieux sauf si `relief` est sur le `PATH`, la branche a des commits de plus que la destination (`RELIEF_INTO`, sinon `origin/HEAD`, sinon `main` / `master`), tout est commité (hors `.relief/`), la dernière liste de tâches du transcript n'a plus rien d'ouvert (`TodoWrite` ; `TaskCreate` / `TaskUpdate` au mieux) et rien n'a été proposé pour ce `HEAD`. Il bloque alors l'arrêt avec la consigne de vérifier qu'il ne reste rien, puis de proposer la revue. Marqueur dans `.relief/state/plugin/<HEAD>` ; `.relief/.gitignore` (`*`) créé s'il manque.
- `skills/relief-review/SKILL.md` et `commands/relief-review.md` : demander, vérifier, écrire `summary` et 5 à 10 annotations, lancer `relief … --by claude-code --annotations -` en arrière-plan, lire la sortie d'erreur (arrêter le premier relief avant de relancer).
- `README.md` (section « Plugin Claude Code ») et doc `agents` FR/EN, ajoutée au menu.

Vérifié : `cargo test -p relief-integration --test claude_plugin` : 32 tests (cas silencieux, blocage, marqueur par `HEAD`, `RELIEF_INTO`, repli `master`, tâches restantes, JSON valide avec un guillemet dans le nom de branche, chemins JSON échappés, borne de 200 ms sur ce dépôt, manifestes, exemple du skill contre `LaunchBrief::parse`) ; `just test-summary` : cargo 1117 passed, 0 failed ; web 1474 passed, 0 failed ; `just lint` propre ; `just docs-build` passe. Review : ship après corrections.

**Reste à faire par l'utilisateur (critère non couvert, d'où `ready-for-human`)** : l'essai réel dans une session Claude Code (`/plugin marketplace add`, `/plugin install relief@relief`, une feature menée jusqu'au bout, la proposition arrive une fois, relief s'ouvre avec les annotations). Le nom `relief@relief` et la forme de `hooks.json` suivent la documentation des plugins mais n'ont pas été vérifiés par une vraie installation. Non vérifié non plus : Git Bash sous Windows. `/plugin marketplace add Heargo/relief` ne marchera qu'une fois ces fichiers sur la branche par défaut du dépôt distant ; d'ici là, donner le chemin du clone.
