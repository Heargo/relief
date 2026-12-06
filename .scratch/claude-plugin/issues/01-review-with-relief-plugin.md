# Q01 Plugin Claude Code : proposer une revue avec relief quand la feature est terminée

Status: ready-for-agent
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

- Dans ce dépôt, sous `integrations/claude-plugin/` : `.claude-plugin/plugin.json`, `hooks/hooks.json` et son script (POSIX `sh` + `git`, testé aussi sous PowerShell pour Windows), `skills/relief-review/SKILL.md`, `commands/relief-review.md`. Un `.claude-plugin/marketplace.json` à la racine pour `/plugin marketplace add <dépôt>`.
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
