---
title: 'La carte'
description: 'Le dépôt vu comme une carte zoomable.'
---

Le dépôt vu comme une carte zoomable.

![L'écran de la carte de relief](../../assets/screens/fr/map.png)

## L'écran

- **Barre du haut** : à gauche, la barre de menus **Espace de travail**, **Calques**, **Paramètres** et **Aide** (au clavier : `Alt` + `E`, `C`, `P` ou `A`, puis les flèches, `Entrée` pour choisir, `Échap` pour fermer) ; puis le champ de recherche. Le menu **Calques** regroupe les interrupteurs de ce que dessine la carte (voir [Calques](../review/#calques)) : il reste ouvert pendant que vous en basculez plusieurs, et il est grisé tant que la carte n'est pas chargée. Le menu **Paramètres** regroupe le thème (Clair, Sombre ou Système, qui suit le réglage du système), la langue (English ou Français), les **Raccourcis** (aussi par la touche `?`) et **Recharger** ; le menu **Aide** ouvre la **Documentation** et **Lancer relief depuis un agent…**. Le menu **Espace de travail** propose « Ouvrir un dépôt… », « Ouvrir un espace de travail… » (le dossier de l'espace, avec son fichier `.relief.json`), « Créer un espace de travail… », « Ajouter un dépôt à l'espace… » (grisé hors d'un espace) et « Ouvrir ce dépôt comme espace de travail » (grisé dans un espace) ; le parcours est dans [Espace de travail](../workspace/). Un menu se ferme sur `Échap` ou d'un clic à côté.
- **Trois colonnes** : la barre de gauche, la carte au centre et le panneau de droite.
- **Barre de gauche** : son titre dit le mode, **Mon parcours** en relecture, **Exploration** sinon, avec le bouton ⧉ qui la détache. Dessous, le nom du dépôt, suivi des langages lus et du detector utilisé (par exemple « TypeScript · workspaces » ; masqués sur une fenêtre étroite), et la branche courante (dans un espace de travail, la liste de ses dépôts, chacun avec sa branche et ses étiquettes). Puis la bascule **Relire la PR / Explorer le repo**. En relecture suivent la carte de la PR (avec la comparaison, ou, dans un espace, le bouton **Comparaisons par dépôt**), les **Annotations** si le lancement en a fourni (voir [Annotations fournies au lancement](../review/#annotations-fournies-au-lancement)), **À regarder d'abord** et l'ordre de lecture, et une barre collée en bas montre l'entrée en cours ; en exploration, les chiffres du dépôt, les points d'entrée et les hotspots. Les notes et les règles viennent ensuite, dans les deux modes. Enfin le bloc **Affichage** : le filtre par étiquette (dans un espace de travail), la disposition (repliée jusqu'à l'ouverture du bloc) et les éléments masqués. Les calques sont dans le menu **Calques** de la barre du haut.
- **Redimensionner** : faites glisser la poignée au bord d'une colonne. relief retient la largeur pour la prochaine ouverture. Un double-clic sur la poignée remet la largeur par défaut.
- **Élargir** : le bouton en haut du panneau de droite l'agrandit pour lire plus confortablement, un second clic le remet à sa largeur.
- **Détacher un panneau (multi-écran)** : le bouton ⧉ dans l'en-tête de la barre de gauche (parcours) ou du panneau de droite (inspecteur) ouvre le panneau dans sa propre fenêtre, à poser sur un autre écran ; « Ouvrir l'inspecteur dans une fenêtre » est aussi dans le menu **Espace de travail**, et les touches `j` (parcours) et `d` (inspecteur) ouvrent ou rattachent la fenêtre. À sa place reste un rail étroit « dans une autre fenêtre » : un clic met la fenêtre au premier plan, son bouton la rattache, et la carte prend la largeur libérée. La fenêtre détachée (titre « relief · Inspecteur · <dépôt> ») suit la fenêtre principale, avec le témoin **synchronisé** : la sélection, la plage, les calques et l'ordre de lecture ; y choisir un nœud ou le marquer vu agit sur la principale. **Rattacher**, ou fermer la fenêtre, remet le panneau en place. Fermer la fenêtre principale ferme les fenêtres détachées. Les panneaux détachés, la position et la taille des fenêtres sont retenus par dépôt ; si l'écran a disparu, la fenêtre s'ouvre sur l'écran principal.
- La langue et le thème changent tout de suite, sans recharger la page, et sont retenus.
- Si l'API répond par une erreur, son message s'affiche à la place de la carte. Un dépôt sans commit l'indique aussi.

## Niveaux : système, modules, fichiers, symboles

La carte est imbriquée : les systèmes (paquets, services, dépendances externes quand elles sont affichées) contiennent des modules, qui contiennent des fichiers, qui contiennent des symboles. Chaque boîte affiche son nom, son type et ses compteurs.

- **Zoom sémantique** : une boîte s'ouvre d'elle-même quand elle devient assez grande à l'écran, et montre alors ses enfants. Une boîte encore fermée laisse deviner ses enfants en silhouettes pâles. Quand on dézoome, le titre d'une boîte ouverte rétrécit avec elle ; quand il deviendrait trop petit pour être lu, il passe dans une étiquette posée sur la bordure haute de la boîte. Une boîte fermée trop petite pour son nom n'en affiche pas. Le nom reste visible au survol.
- **Quatre niveaux** : `0 · Système`, `1 · Modules`, `2 · Fichiers`, `3 · Symboles`. Choisissez-les avec les boutons en bas à droite de la carte ou avec les touches `0` à `3`. Le niveau courant est affiché en haut à gauche de la carte.
- Le niveau 4, le code, s'affiche dans le panneau de droite.
- **Niveau Dépôts (espace de travail)** : quand vous ouvrez un espace de travail, la carte gagne un niveau `0 · Dépôts` au-dessus des autres, qui deviennent `1 · Système`, `2 · Modules`, `3 · Fichiers` et `4 · Symboles` (les boutons suffisent : les touches `0` à `3` restent celles des quatre niveaux d'un dépôt seul). Chaque dépôt est une boîte qui porte son nom, sa branche et ses étiquettes (`front`, `back`…) ; un double clic dessus zoome dans le dépôt et ouvre ses systèmes. Le diff de chaque dépôt, calculé sur sa propre plage (sa source contre sa destination, fixées dans le fichier d'espace), s'affiche sur la même carte, avec l'ordre de lecture et l'impact sur l'ensemble. Un dépôt seul n'a pas ce niveau. En espace de travail, les règles d'architecture (`relief.config.yaml`) ne sont pas encore évaluées. Quand un dépôt importe un paquet qu'un autre dépôt de l'espace publie (le `name` d'un `package.json`, ou le `[project].name` d'un `pyproject.toml`), l'import est une flèche entre les deux dépôts, vers le point d'entrée du paquet, et non plus vers une dépendance externe. De même, un appel HTTP d'un dépôt (par exemple `fetch("/orders")`) est relié à la route déclarée dans un autre dépôt (`GET /orders`) par la même règle qu'à l'intérieur d'un dépôt : même verbe et chemin correspondant ; l'impact d'un changement de la route atteint alors l'appelant à travers les dépôts. Les routes sont reconnues sous la forme Express (`app.get("/orders", handler)`) et dans les contrôleurs NestJS (`@Controller("orders")` sur la classe, `@Get()`, `@Post(":id")`… sur la méthode, dans un fichier qui importe `@nestjs/common`) et dans les contrôleurs Spring (`@RestController` et `@RequestMapping("/orders")` sur la classe, `@GetMapping("/{id}")`, `@PostMapping`… ou `@RequestMapping(method = …)` sur la méthode) ; les méthodes de route Spring et le `main` d'une classe `@SpringBootApplication` sont aussi des points d'entrée de l'exploration. Côté Java, les appels `RestTemplate` (`getForObject`, `postForEntity`, `exchange`…), `RestClient` et `WebClient` (`.get().uri("/orders/{id}")`) et les méthodes d'une interface `@FeignClient` sont des appels HTTP ; un gabarit `{id}` vaut n'importe quel segment, et une URL complète (`http://api/orders`) est réduite à son chemin.

## Zoom et navigation

- **Déplacer** : faites glisser la carte.
- **Zoomer** : la molette zoome autour du curseur ; les boutons `+` et `−` zooment autour du centre.
- **Tout voir** : le bouton `⤢` (ou la touche `0`) recadre la carte entière.
- **Plonger** : un double-clic sur une boîte la cadre et l'ouvre.
- **Mini-carte** : dans un coin de la carte, elle montre les systèmes et les modules, le cadre de ce que vous voyez, les nœuds changés en points de leur couleur de diff, et les nœuds atteints quand le calque Rayon d'impact est actif. Un clic ou un glisser dans la mini-carte déplace la vue. Son bouton la masque ou l'affiche, et le choix est mémorisé.
- Les changements de cadrage sont animés. Les boîtes hors de l'écran ne sont pas dessinées, ce qui garde la carte fluide sur un gros dépôt.

## Rechercher et se repérer

![Un symbole trouvé par la recherche, avec son fil d'Ariane](../../assets/screens/fr/map-search.png)

- **Rechercher** : `/` place le curseur dans le champ de recherche, en haut. Tapez une partie d'un nom de symbole, de fichier ou de module (`refresh`), ou un chemin (`/checkout`). Les meilleurs résultats viennent en premier : le nom exact, puis les noms qui commencent par la requête, puis ceux qui la contiennent. Chaque résultat indique son type et son chemin.
- **Choisir** : les flèches haut et bas parcourent les résultats, Entrée (ou un clic) sélectionne le résultat. La carte cadre alors le fichier du symbole et l'ouvre jusqu'au symbole. Échap ferme la liste et vide le champ.
- Tant que le curseur est dans le champ, les touches tapées ne déclenchent aucun raccourci.
- La recherche par route HTTP (`POST /checkout`) n'est pas encore disponible : cherchez le chemin du fichier.
- **Fil d'Ariane** : en haut à gauche de la carte, le chemin du nœud sélectionné, par exemple `acme-shop › apps/api › auth/ › session.ts › SessionStore.refresh`. Un clic sur un ancêtre le sélectionne et le cadre. Sans sélection, le fil affiche le niveau courant.
- **Précédent / suivant** : chaque sélection (nœud, arête, résultat de recherche, lien d'un panneau) est une étape d'un historique. Les deux flèches à gauche du fil d'Ariane, `Alt` + `←` / `→` ou les boutons latéraux de la souris reviennent à l'étape précédente ou suivante, sélection et cadrage compris. Déplacer ou zoomer à la main n'ajoute pas d'étape ; changer de plage vide l'historique.
- **Échap**, hors du champ de recherche : désélectionne d'abord le nœud, puis remonte d'un niveau à chaque appui, jusqu'à tout voir.

## Raccourcis clavier

La touche `?` (ou Paramètres › Raccourcis) ouvre la liste des raccourcis ; Échap la ferme.

| Touche            | Action                                                                   |
| ----------------- | ------------------------------------------------------------------------ |
| `0` à `3`         | Niveau de zoom : système, modules, fichiers, symboles                    |
| `/`               | Rechercher                                                               |
| `i`               | Calque Rayon d'impact                                                    |
| `f`               | Calque Focus PR                                                          |
| `n`               | Vu, suivant : marque vue l'entrée en cours, ouvre la suivante non vue    |
| `p`               | Entrée précédente de l'ordre de lecture                                  |
| `v`               | Marquer l'entrée sélectionnée comme vue (vérifié, hors du diff)          |
| `r`               | Revenir à l'entrée de lecture en cours                                   |
| `j` / `d`         | Ouvrir ou rattacher la fenêtre du parcours / de l'inspecteur             |
| `c`               | Ajouter une note de relecture (nœud sélectionné ou ligne survolée)       |
| `h` / `b`         | Choisir la source / la destination de la comparaison                     |
| `?`               | Afficher l'aide des raccourcis                                           |
| `Alt` + `←` / `→` | Étape précédente / suivante de l'historique                              |
| `Échap`           | Fermer l'aide, désélectionner, puis remonter d'un niveau, puis tout voir |

## Inspecter un nœud

Le panneau de droite est un inspecteur. Sans sélection, son en-tête s'intitule **Vue d'ensemble** en relecture (voir [Vue d'ensemble : changements structurels](../review/#vue-densemble--changements-structurels)) et **Vue d'ensemble du dépôt** en exploration, où il chiffre le dépôt (détecté, packages, externes, fichiers, symboles, liens) et propose **Par où commencer** : choisir un point d'entrée à gauche. Avec une sélection, l'en-tête porte une pastille (le type du nœud, **Arête** ou **Faisceau**) suivie du chemin, et le bouton **Vue d'ensemble** (`Échap`) désélectionne. Le bouton ⧉ détache l'inspecteur.

Sélectionner un nœud (clic, recherche puis Entrée, fil d'Ariane) l'ouvre dans le panneau de droite :

- **Identité** : nom, type, visibilité et chemin du fichier ou du dossier.
- **Enfants** : pour un système, un module ou un fichier, ses enfants, dans l'ordre du code source.
- **Utilise** et **Utilisé par** : les liens fins vers et depuis ce nœud, chacun avec son type (appel, import, référence…). Un clic sur un lien sélectionne le nœud lié.
- **Dépend de** et **Utilisé par** (arêtes) : les flèches de la carte qui partent de ce nœud ou y arrivent, au niveau affiché. Un clic sur une ligne sélectionne l'arête.
- **Code** : le code du fichier ou du symbole, avec ses numéros de ligne et une coloration syntaxique légère.

Le panneau ne montre que des faits tirés de git et du graphe : aucun texte n'est généré.

Sur la carte, les arêtes du nœud sélectionné ressortent : les sortantes en couleur d'accent, les entrantes en couleur d'impact, plus épaisses ; les autres arêtes s'estompent, tout comme les nœuds qui ne sont pas ses voisins directs. Les arêtes internes au nœud sélectionné, entre deux de ses enfants, sont masquées : seules ses dépendances vers l'extérieur restent. Une arête sélectionnée reste seule nette avec ses deux extrémités. `Échap` ou un clic dans le vide rétablit tout.

## Lire les dépendances

Les flèches entre les boîtes sont les dépendances du code : imports, appels, rendus de composants, références et dépendances de paquets.

- **Agrégées au niveau visible** : chaque lien fin (par exemple un appel d'une fonction à une autre) est rattaché à la première boîte visible qui contient chacune de ses extrémités. Au niveau Système, tous les liens de `apps/web` vers `packages/db` forment une seule flèche. Les liens internes à une boîte, ou entre une boîte et son propre contenu, ne sont pas dessinés.
- **Sens et poids** : la flèche va de la boîte qui dépend vers celle dont elle dépend. Plus elle compte de liens, plus elle est épaisse. Au repos, une flèche ne porte pas de texte : la couleur et le tiret disent déjà ajoutée ou supprimée. Une étiquette apparaît sur la flèche survolée, sur les flèches du nœud sélectionné et sur la flèche sélectionnée ; elle reste en permanence sur une flèche qui viole une règle (`⚠ n`) et sur la pastille de compte d'une flèche fusionnée. L'étiquette donne le nombre de liens (à partir de deux) et, en relecture, ce que la PR change : `+n` liens ajoutés, `−n` liens retirés, « nouveau » pour une dépendance neuve d'un seul lien, « déplacé ». Une flèche trop courte à l'écran (moins de 60 px) ne porte pas d'étiquette : zoomez pour la voir. Le même texte reste dans l'infobulle et l'inspecteur.
- **Faisceaux** : à partir de trois flèches qui entrent dans une même boîte par le même côté (ou en sortent), elles convergent vers un port au milieu de ce côté et partagent un tronc de quelques dizaines d'unités de long. Le tronc porte une pastille avec le nombre de flèches (et `+n` nouvelles en relecture) ; sa couleur est celle du statut majoritaire, avec un liseré quand les statuts sont mêlés. Une flèche survolée ou sélectionnée est tracée seule, en entier, par-dessus le faisceau ; le survol d'une branche touche la flèche, le survol du tronc touche le faisceau. Un clic sur le tronc ouvre le faisceau dans l'inspecteur, qui liste ses flèches ; un clic sur l'une d'elles l'ouvre.
- **Infobulle** : au survol, une flèche indique ses deux extrémités, son nombre de liens et leurs types, par exemple « apps/web → packages/db · 2 liens (calls, imports) ».
- **Détail** : un clic sur une flèche (ou sur son nombre) l'ouvre dans l'inspecteur : ses deux extrémités en boutons (un clic sélectionne ce nœud), des pastilles (type, précision résolue ou heuristique, nombre de liens, « ajoutée par la PR »), puis la liste des liens fins, chacun avec son type. Un clic sur un lien sélectionne le symbole d'où il part.
- **Tracés dans les couloirs** : une flèche isolée ne traverse plus les boîtes qu'elle ne relie pas. Elle suit les couloirs entre les boîtes, en segments horizontaux et verticaux aux coins arrondis, du bord d'une boîte au bord de l'autre (elle peut traverser les boîtes qui contiennent ses extrémités). Les tracés sont calculés au repos, en même temps que la disposition ; pendant un zoom ils sont simplement mis à l'échelle. Quand aucun couloir ne mène à une boîte, la flèche garde sa courbe directe. Les flèches d'un faisceau gardent leurs branches.
- **Utilisations dans le code** : sous les liens, l'inspecteur d'une arête liste où le fichier source se sert de ce qu'il importe, et pas seulement l'import. Les utilisations sont groupées par fichier puis par symbole importé, avec leur nombre ; un import par défaut ou `* as` est groupé sous son nom local (`db` pour `import * as db`, et `db.findUser()` compte comme une utilisation). Chaque ligne donne le numéro de ligne, la ligne de code avec le symbole surligné et la fonction englobante ; un clic ouvre le code à cette ligne. Une arête supprimée est lue côté base. La liste s'arrête à 200 utilisations (« et N de plus »). Un import jamais utilisé l'indique. Pour un langage sans cette analyse (Python pour l'instant), l'inspecteur dit qu'elle n'est pas prise en charge.
- **Dépendances externes** : l'interrupteur **Masquer les dépendances externes**, dans le menu **Calques**, retire de la carte les paquets tiers (le groupe des dépendances externes) et les arêtes qui y mènent. Il est actif par défaut, et le choix est mémorisé.
- **Étiquettes d'arête : toujours** : l'interrupteur du menu **Calques** écrit l'étiquette sur toutes les flèches, pas seulement celles qui sont survolées ou sélectionnées. Il est désactivé par défaut, et le choix est mémorisé.
- **Arêtes au niveau Symboles** : même quand un fichier montre ses symboles, les flèches entre deux fichiers restent une flèche par paire de fichiers, et son nombre dit combien de liens elle porte. Sélectionnez un fichier ou un symbole pour voir ses flèches descendre jusqu'aux symboles ; `Échap` les replie. L'inspecteur d'une flèche liste toujours tous les liens de symbole à symbole.
- **Arêtes inchangées** : l'interrupteur du menu **Calques**, dans la barre du haut, masque ou affiche les flèches. En relecture, il ne garde que les dépendances touchées par le diff.

### Masquer des éléments

Un module généré ou d'outillage encombre la carte ? Clic droit sur sa boîte, puis **Masquer** : le nœud, ce qu'il contient et leurs flèches disparaissent, et la disposition se refait sans eux. La section **Masqués** de la barre de gauche, sous Affichage, les liste : **Réafficher** remet un élément, **Tout réafficher** les remet tous.

Le masquage est enregistré par dépôt dans `.relief/state/view.json`, pour toutes les plages. En relecture, un élément masqué qui contient des changements reste compté dans la carte de la PR (« n masqués sur la carte ») et dans l'ordre de lecture, avec la mention « masqué » ; le choisir dans l'ordre de lecture le réaffiche.

### Pourquoi A dépend de B

Sélectionnez un premier nœud, puis `Maj` + clic sur un second : relief cherche le plus court chemin de dépendances du premier vers le second, dans le sens des arêtes, au niveau des symboles. Un fichier ou un module vaut pour les symboles qu'il contient. Le chemin est surligné sur la carte, et la section **Chemin entre deux nœuds** de l'inspecteur le liste étape par étape ; un clic sur une étape la sélectionne. Si les deux nœuds ne sont pas reliés dans ce sens, la section dit « Aucun chemin de dépendances ». Les appels HTTP comptent selon la case **via HTTP** du rayon d'impact. **Effacer le chemin** retire le surlignage.

Sur acme-shop, `CheckoutPage` mène à `SessionStore.refresh` par `useCheckoutTotals`, `postCheckout` (appel HTTP) et `chargeCustomer`.

## Carte de risque

Le calque **Carte de risque**, dans le menu Calques, colore chaque nœud selon son risque (complexité × churn, doublé sans test, voir [Hotspots](../explore/#hotspots--où-regarder-en-premier)) : quatre teintes, de la plus claire à la plus soutenue. Une boîte prend la teinte de son élément le plus risqué. Il est coupé par défaut.

## Gros dépôts

Au-delà d'environ 2 000 nœuds, relief n'envoie pas tout le graphe à l'écran d'un coup : il ouvre les premiers niveaux tant qu'ils tiennent, et laisse les autres conteneurs fermés, avec le nombre de leurs enfants. Les dépendances entre conteneurs fermés restent visibles, agrégées.

- **Zoomer** dans un conteneur fermé charge son contenu : un indicateur s'affiche dans la boîte le temps du chargement.
- **Rechercher** (`/`) interroge tout le dépôt, pas seulement ce qui est affiché : choisir un résultat charge les conteneurs qui le contiennent et cadre la carte dessus.

En relecture, relief n'envoie que ce qui sert à la relecture : les nœuds changés, leurs voisins directs et leurs ancêtres ; les autres conteneurs restent fermés. La carte démarre au niveau Fichiers, si bien que les fichiers changés sont visibles sans zoomer.

Sur une carte qui montre beaucoup d'arêtes à la fois (plus de 500 à l'écran), relief ne dessine en entier que celles qui comptent : changées, en violation, sélectionnées ou sur le rayon d'impact. Les autres sont tracées en traits fins, sans flèche ni étiquette ; un clic sur l'un de ces traits sélectionne quand même l'arête et ouvre son inspecteur. Les arêtes dont aucune partie n'est à l'écran ne sont pas dessinées.

## Disposition

La section **Disposition**, dans la barre de gauche, choisit comment les boîtes sont rangées dans leur conteneur.

- **Moins de croisements** (par défaut) : relief change l'ordre des enfants de chaque boîte pour que les flèches se croisent moins aux niveaux Modules, Fichiers et Symboles. La grille et la taille des boîtes ne changent pas, seul l'ordre change. Le calcul est limité à 300 ms : sur un gros dépôt, relief garde le meilleur ordre trouvé dans ce délai. La première boîte de premier niveau reste à sa place.
- **Grille brute** : les boîtes sont rangées par ordre alphabétique.
- Passer d'une disposition à l'autre déplace les boîtes avec une animation. Le choix est retenu pour la prochaine ouverture.

### Ranger à la main

Pour mettre le front à gauche et l'API à droite, glissez une boîte par son en-tête (une poignée apparaît au survol) parmi ses sœurs. Ailleurs, glisser déplace toujours la carte, et un clic sélectionne toujours. Pendant le glisser, les sœurs se décalent autour d'un emplacement en pointillés et le conteneur est encadré ; hors du conteneur, le cadre passe au rouge et la boîte revient à sa place au lâcher. On ne range pas les symboles.

Au lâcher, tout l'ordre de ce conteneur devient manuel (« ✋ ordre manuel » sur son en-tête), les autres restent automatiques. Le bandeau **Déplacé · Annuler** (ou `Ctrl` + `Z`) défait le dernier déplacement. Le fil d'Ariane affiche **Disposition personnelle · Réinitialiser**, et **Réinitialiser la disposition** est aussi dans cette section.

L'ordre est enregistré par dépôt avec les éléments masqués (`.relief/state/view.json`). Un nœud nouveau (ajouté par le diff ou le working tree) se place à la fin de ses sœurs, avec la puce « nouveau ».

## Étiqueter les dépôts d'un espace

Dans un espace de travail, l'en-tête de la barre de gauche liste chaque dépôt avec sa branche et ses étiquettes. Le bouton **+** d'un dépôt ouvre la liste des étiquettes disponibles (`front`, `back`, `ops`, `tools`, plus celles déclarées dans le champ `labels` du fichier d'espace) : un clic ajoute ou retire une étiquette. Le choix est enregistré dans le fichier `<nom>.relief.json` et la carte l'affiche aussitôt sur la boîte du dépôt.

Pour ajouter une étiquette à la liste, déclarez-la dans le champ `labels` de premier niveau du fichier d'espace, à côté de `repos`.

Dans la section **Affichage**, **Filtrer par étiquette** masque les dépôts qui ne portent aucune des étiquettes choisies, avec tout ce qu'ils contiennent et les flèches qui y mènent. Un dépôt sans étiquette est masqué dès qu'une étiquette est choisie ; désactivez toutes les étiquettes pour tout revoir. Le filtre n'apparaît que dans un espace de travail et n'est pas enregistré.
