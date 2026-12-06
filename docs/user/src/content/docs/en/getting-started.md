---
title: 'Get started'
description: 'Install relief and open a repository.'
---

relief is a local desktop app: you launch it from a terminal with the `relief` command and it opens its own window.

## Install

From a clone of the relief repository:

```sh
./install.sh
```

On Windows, from PowerShell: `.\install.ps1`.

The script builds relief and installs it in your user folder, without `sudo`.

| System  | What you need                              | Where relief is installed                                  |
| ------- | ------------------------------------------ | ---------------------------------------------------------- |
| Linux   | Docker                                     | `~/.local/share/relief/`, command `~/.local/bin/relief`    |
| Windows | Docker Desktop                             | `%LOCALAPPDATA%`                                           |
| macOS   | `cargo`, `node` and the Command Line Tools | `~/Applications/relief.app`, command `~/.local/bin/relief` |

- `./install.sh --dry-run` shows what will be done, without building anything.
- `./install.sh --uninstall` removes everything.
- The first build takes several minutes. If `~/.local/bin` is not in your `PATH`, the script gives the line to add.

Linux packages and the install from source are described [at the bottom of the page](#other-ways-to-install).

## Open a repository

```sh
relief .                                  # the current folder
relief ~/code/my-repo                     # another repository
relief . --source my-branch --into main   # review a branch before it is merged into main
relief                                    # the welcome screen
```

Without options, relief compares your **working tree** to `main`: you see what changed right away. The other ways to pick the comparison are in the [CLI reference](../cli/).

Started without an argument, relief shows the welcome screen: open a repository or a [workspace](../workspace/), or pick a recent one.

![The relief welcome screen, with one recent repository](../../../assets/screens/en/home.png)

## Read the map

The map is nested: systems contain modules, which contain files, which contain symbols.

![The map at file level](../../../assets/screens/en/getting-started-files.png)

| Gesture         | Effect                              |
| --------------- | ----------------------------------- |
| Wheel           | Zoom; a box opens when it grows     |
| Drag            | Move the map                        |
| Click           | Select, and open in the right panel |
| Double-click    | Frame a box and open it             |
| Keys `0` to `3` | Pick the level shown                |
| `/`             | Search                              |

Next:

- [The map](../map/), for everything about navigation;
- [Review a PR](../review/), if you are here for a diff;
- [Explore a repo](../explore/), if you are discovering the repository.

The **Documentation** entry of the **Help** menu opens this documentation in the app, offline.

## Where relief keeps its data

relief only writes in a `.relief/` folder at the root of the repository, which it makes git ignore: `git status` stays clean.

- `.relief/cache/`: the index. Deleting it is safe, it is rebuilt.
- `.relief/state/`: what relief remembers for you (what you reviewed, your notes, the layout). Keep it.

For a read-only repository, relief falls back to `~/.cache/relief/`. The `RELIEF_CACHE_DIR` variable picks another folder.

## Other ways to install

### Linux packages

`just package` builds the `.deb` and the AppImage in `target/release/bundle/`.

- **Debian, Ubuntu**:

  ```sh
  sudo apt install ./relief_0.1.0_amd64.deb
  ```

- **Arch, CachyOS, Manjaro** (package built from the `.deb`):

  ```sh
  cd packaging/arch && makepkg -f
  sudo pacman -U relief-0.1.0-1-x86_64.pkg.tar.zst
  ```

- **Any other distribution**: the AppImage, a single executable file.

  ```sh
  chmod +x relief_0.1.0_amd64.AppImage
  ./relief_0.1.0_amd64.AppImage .
  ```

  Without FUSE, run it with `APPIMAGE_EXTRACT_AND_RUN=1`.

A package only runs on a distribution whose glibc is at least as recent as the one of the machine that built it. Otherwise, build relief on that machine.

### From source

You need Rust (cargo), Node.js and npm, git and, on Linux, `webkit2gtk-4.1`, `libsoup-3.0` and `gtk+-3.0` (the `-dev` packages to build).

```sh
git clone <relief-repository-url> && cd relief
npm --prefix src/ui install && npm --prefix src/ui run build
npm --prefix docs/user install && npm --prefix docs/user run build
cp -r docs/user/dist src/ui/dist/relief/browser/docs
cargo install --path src/interfaces/relief-desktop --features custom-protocol
```

The `relief` binary is then in `~/.cargo/bin`. With [`just`](https://github.com/casey/just), `just build` does all of this and produces `target/release/relief`.

### An old version answers instead

If `relief` shows subcommands (`show`, `diff`), an old version installed by `cargo install` comes first in the `PATH`. `which -a relief` lists them, `cargo uninstall relief-cli` removes the old one.
