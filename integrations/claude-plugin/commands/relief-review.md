---
description: Open a review of the current change in relief, with annotations written from this session
argument-hint: "[destination branch]"
---

Open a review in relief now, without waiting for the end of the feature. Follow the `relief-review` skill from step 3 (no need to ask: the user just did).

- Destination: `$ARGUMENTS` if given, else `$RELIEF_INTO`, else the default branch of the remote, else `main` or `master`.
- Source: the current branch. If the working tree is not committed, review it as it is: `relief . -i <destination> --by claude-code --annotations -`, with the JSON on standard input.
- Otherwise: `relief <root> -s <branch> -i <destination> --by claude-code --annotations -`, with the JSON on standard input.
- Run it in the background, then read standard error (those lines arrive as soon as relief launches): on `annotation N: target not found: …`, fix the target, stop the first relief process (otherwise two windows) and relaunch; show an exit code 2 to the user.
