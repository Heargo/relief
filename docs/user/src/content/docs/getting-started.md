---
title: 'Commencer'
description: 'Installer relief et ouvrir un dépôt.'
---

relief est une application de bureau, locale : elle se lance depuis un terminal avec la commande `relief` et ouvre sa propre fenêtre.

## Installer

Depuis un clone du dépôt de relief :

```sh
./install.sh
```

Sous Windows, depuis PowerShell : `.\install.ps1`.

Le script construit relief et l'installe dans votre dossier utilisateur, sans `sudo`.

| Système | Ce qu'il faut                             | Où relief est installé                                      |
| ------- | ----------------------------------------- | ----------------------------------------------------------- |
| Linux   | Docker                                    | `~/.local/share/relief/`, commande `~/.local/bin/relief`    |
| Windows | Docker Desktop                            | `%LOCALAPPDATA%`                                            |
| macOS   | `cargo`, `node` et les Command Line Tools | `~/Applications/relief.app`, commande `~/.local/bin/relief` |

- `./install.sh --dry-run` montre ce qui sera fait, sans rien construire.
- `./install.sh --uninstall` retire tout.
- Le premier build prend plusieurs minutes. Si `~/.local/bin` n'est pas dans votre `PATH`, le script donne la ligne à ajouter.

Les paquets Linux et l'installation depuis les sources sont décrits [en bas de page](#autres-façons-dinstaller).

## Ouvrir un dépôt

```sh
relief .                                   # le dossier courant
relief ~/code/mon-depot                    # un autre dépôt
relief . --source ma-branche --into main   # relire une branche avant sa fusion dans main
relief                                     # l'écran d'accueil
```

Sans option, relief compare votre **arbre de travail** à `main` : vous voyez tout de suite ce qui a changé. Les autres façons de choisir la comparaison sont dans la [référence CLI](../cli/).

Lancé sans argument, relief affiche l'écran d'accueil : ouvrez un dépôt ou un [espace de travail](../workspace/), ou reprenez un récent.

![L'écran d'accueil de relief, avec un dépôt récent](../../assets/screens/fr/home.png)

## Lire la carte

La carte est imbriquée : les systèmes contiennent des modules, qui contiennent des fichiers, qui contiennent des symboles.

![La carte au niveau des fichiers](../../assets/screens/fr/getting-started-files.png)

| Geste             | Effet                                             |
| ----------------- | ------------------------------------------------- |
| Molette           | Zoomer ; une boîte s'ouvre quand elle grandit     |
| Glisser           | Déplacer la carte                                 |
| Clic              | Sélectionner, et ouvrir dans le panneau de droite |
| Double-clic       | Cadrer une boîte et l'ouvrir                      |
| Touches `0` à `3` | Choisir le niveau affiché                         |
| `/`               | Rechercher                                        |

La suite :

- [La carte](../map/), pour tout ce qui touche à la navigation ;
- [Relire une PR](../review/), si vous êtes là pour un diff ;
- [Explorer un repo](../explore/), si vous découvrez le dépôt.

L'entrée **Documentation** du menu **Aide** ouvre cette documentation dans l'application, hors ligne.

## Où relief range ses données

relief n'écrit que dans un dossier `.relief/` à la racine du dépôt, qu'il fait ignorer par git : `git status` reste propre.

- `.relief/cache/` : l'index. Le supprimer est sans risque, il est reconstruit.
- `.relief/state/` : ce que relief retient pour vous (ce que vous avez relu, vos notes, la disposition). Gardez-le.

Pour un dépôt en lecture seule, relief se replie sur `~/.cache/relief/`. La variable `RELIEF_CACHE_DIR` choisit un autre dossier.

## Autres façons d'installer

### Paquets Linux

`just package` construit le `.deb` et l'AppImage dans `target/release/bundle/`.

- **Debian, Ubuntu** :

  ```sh
  sudo apt install ./relief_0.1.0_amd64.deb
  ```

- **Arch, CachyOS, Manjaro** (paquet construit à partir du `.deb`) :

  ```sh
  cd packaging/arch && makepkg -f
  sudo pacman -U relief-0.1.0-1-x86_64.pkg.tar.zst
  ```

- **Autre distribution** : l'AppImage, un seul fichier exécutable.

  ```sh
  chmod +x relief_0.1.0_amd64.AppImage
  ./relief_0.1.0_amd64.AppImage .
  ```

  Sans FUSE, lancez-la avec `APPIMAGE_EXTRACT_AND_RUN=1`.

Un paquet ne tourne que sur une distribution dont la glibc est au moins aussi récente que celle de la machine qui l'a construit. Sinon, construisez relief sur place.

### Depuis les sources

Il faut Rust (cargo), Node.js et npm, git et, sous Linux, `webkit2gtk-4.1`, `libsoup-3.0` et `gtk+-3.0` (les paquets `-dev` pour compiler).

```sh
git clone <url-du-depot-relief> && cd relief
npm --prefix src/ui install && npm --prefix src/ui run build
npm --prefix docs/user install && npm --prefix docs/user run build
cp -r docs/user/dist src/ui/dist/relief/browser/docs
cargo install --path src/interfaces/relief-desktop --features custom-protocol
```

Le binaire `relief` est alors dans `~/.cargo/bin`. Avec [`just`](https://github.com/casey/just), `just build` fait tout cela et produit `target/release/relief`.

### Une ancienne version répond à la place

Si `relief` affiche des sous-commandes (`show`, `diff`), une ancienne version installée par `cargo install` passe avant dans le `PATH`. `which -a relief` les liste, `cargo uninstall relief-cli` retire l'ancienne.
