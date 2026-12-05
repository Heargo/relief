# relief

Carte zoomable d'un dépôt git (système → modules → fichiers → symboles) avec le diff superposé, pour relire des PR et comprendre un repo inconnu. Cœur Rust, app native Tauri (binaire `relief`) qui embarque l'UI Angular. Le cadrage est dans [docs/product/BRAINSTORM.md](docs/product/BRAINSTORM.md), l'UX validée dans [docs/product/maquette/index.html](docs/product/maquette/index.html). Structure, couches, tests et commandes sont dans [docs/dev/rules.md](docs/dev/rules.md) : lis-le avant de toucher au code.

## Branches

Tout le développement se fait sur `develop`, directement : pas de branche `feat/*`, pas de worktree. Avant le premier commit, vérifie `git branch --show-current` ; si ce n'est pas `develop`, arrête-toi et demande. Promotion par une PR `develop` → `main`. Ne pousse jamais directement sur `main`. Ne commite jamais de fichier `.env` ni de secret.

## La maquette fait foi

L'ergonomie est au cœur de relief : toute UI suit la maquette interactive `docs/product/maquette/index.html`, structure, densité, typographie et libellés compris, pas seulement les comportements. Si l'écran ou l'état à construire n'y figure pas, propose-le d'abord dans la maquette interactive et fais-le valider par l'utilisateur avant d'écrire le ticket ou le code. Un écart volontaire avec la maquette se justifie dans le ticket et se fait valider. Comme cette règle est arrivée après une partie de l'app, des éléments existent dans l'app sans être dans la maquette (la minimap, par exemple) : on les garde, on ne les supprime jamais au motif qu'ils manquent à la maquette. Détails dans [docs/dev/rules.md](docs/dev/rules.md) (section « Maquette »).

## Développer un ticket

Suis [docs/dev/workflow.md](docs/dev/workflow.md) : red, green, puis review, chacun dans son subagent (`.claude/agents/tdd-*.md`), avec le fichier du ticket comme passage de relais, puis une vérification dans le navigateur pour les tickets d'UI et la mise à jour de la doc utilisateur. L'ordre des tickets est `.scratch/ROADMAP.md`.

## Agent skills

### Issue tracker

Issues et specs en markdown local, sous `.scratch/<feature>/`. Les tickets résolus partent dans `.scratch/archived/<feature>/` dans le commit qui les résout. See `docs/dev/agents/issue-tracker.md`.

### Triage labels

Les cinq étiquettes par défaut (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), en ligne `Status:` dans chaque issue. See `docs/dev/agents/triage-labels.md`.

### Domain docs

Single-context : `GLOSSARY.md` et `docs/adr/` à la racine. See `docs/dev/agents/domain.md`.
