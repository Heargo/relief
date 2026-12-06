---
title: 'Relire une PR'
description: 'Superposer le diff à la carte.'
---

Superposer le diff à la carte : ce qui est ajouté, modifié, supprimé ou déplacé, et les dépendances qui apparaissent ou disparaissent.

![La carte au niveau Fichiers, avec le calque de diff](../../assets/screens/fr/review-map.png)

## Relire la PR

En tête de la barre de gauche, le nom du dépôt et la branche courante rappellent où l'on est. Dessous, la bascule **Relire la PR / Explorer le repo** choisit le mode : relecture ou exploration. Activé, la carte porte le diff de la plage choisie. Coupé, c'est la carte du dépôt seule, sans aucune marque de diff, et le contrôle de comparaison disparaît.

## Choisir une plage de commits

En mode **Relire la PR**, dans la barre de gauche, sous la bascule, la comparaison se lit comme une pull request : **source** _fusionnée dans_ **destination**, suivie du nombre de commits de la plage. La carte montre ce que la source change par rapport à la destination, depuis leur ancêtre commun (plage `destination...source`). Chaque côté (touches `h` pour la source et `b` pour la destination) ouvre une liste avec un champ de filtre, des raccourcis (destination : `main`, `HEAD~1`, le dernier tag ; source : **Arbre de travail**, `HEAD`) et trois onglets **Branches**, **Tags** et **Commits**. L'onglet Commits montre l'historique de la source, les commits de la plage surlignés et l'autre extrémité marquée BASE ou HEAD. Les flèches, `Entrée`, `Tab` (onglet suivant) et `Échap` s'utilisent au clavier.

- **Comparaison par défaut** : sans configuration, la source est l'**arbre de travail** et la destination `main` (sinon `master`, sinon la branche courante). **Définir par défaut** garde la source et la destination actuelles dans `.relief/settings.json` ; relief les relit à la prochaine ouverture du dépôt. Une plage donnée au lancement (`relief . A...B`) prime et n'écrase pas le choix enregistré.
- **Ligne de lecture** : en haut à gauche de la carte, une phrase dit ce que montre la carte et quel commit sert vraiment de base, par exemple « ce que feat/promo-codes change par rapport à main, depuis leur ancêtre commun 4e1a9c2 ». Elle apparaît à l'ouverture de la relecture, au retour en relecture et à chaque changement de plage, puis s'efface après 5 secondes ou au premier geste sur la carte. Elle revient au survol du contrôle de comparaison.
- **`···→` / `→`** : la flèche entre la source et la destination dit comment elles sont comparées. `···→` part de leur ancêtre commun (plage `destination...source`) ; `→` est un diff direct des deux arbres (`destination..source`). Un clic sur la flèche bascule de l'un à l'autre. Elle est désactivée quand la source est l'arbre de travail.
- **⇄** inverse la source et la destination. Il est désactivé quand la source est l'arbre de travail, qui est toujours du côté des changements.

Choisir une source ou une destination recharge le diff.

- **Dans l'URL** : la plage est gardée dans le paramètre `?range=`. Un lien vers `/?range=main...feat/promo-codes` rouvre donc la même relecture.
- **Au lancement** : `relief . main...feat/promo-codes` ouvre directement cette plage. Sans plage, la carte montre la comparaison par défaut enregistrée, par défaut l'arbre de travail contre `main`.
- Le calcul du diff suit la plage choisie ; la carte, elle, garde le dépôt tel que relief l'a ouvert.

## Comparer chaque dépôt d'un espace

Dans un espace, le sélecteur de plage est remplacé par une comparaison par dépôt. Sous la bascule Relecture / Exploration, le bouton **Comparaisons par dépôt** transforme le panneau gauche en un menu : une ligne par dépôt, `source` **fusionnée dans** `destination`, avec les mêmes sélecteurs que pour un dépôt seul (les branches proposées sont celles de ce dépôt). Cliquez un côté pour choisir une autre branche, ou l'arbre de travail pour la source.

- Un changement ne relit que ce dépôt ; les autres sont gardés tels quels, et la carte et le diff suivent.
- Le changement vaut pour la session. **Définir par défaut** sur une ligne écrit la comparaison de ce dépôt dans le fichier d'espace (`source` et `destination`), où relief la relit à la prochaine ouverture.
- Le bouton **Retour au panneau** ramène le panneau habituel. Le bouton n'existe qu'en mode Relecture d'un espace.

## Relire des changements en cours

Sans plage (`relief .`), relief ouvre la comparaison par défaut enregistrée, par défaut l'arbre de travail contre `main` : c'est le moyen de relire ce qu'un agent IA vient d'écrire, avant de committer. Quand la plage touche l'arbre de travail ou l'index, l'entrée **Recharger** du menu Paramètres relit le dépôt, et relief recharge aussi tout seul quand sa fenêtre reprend le focus. La sélection, le niveau de zoom et l'état « vu » sont gardés ; un nœud qui a disparu est simplement désélectionné. Les plages entre deux commits ne changent pas et ne se rechargent pas.

## Lire le calque de diff

Chaque boîte (système, module, fichier, symbole) porte l'état de ce qu'elle contient.

| Couleur                | Signification                                                 |
| ---------------------- | ------------------------------------------------------------- |
| Vert                   | **Ajouté**                                                    |
| Ambre                  | **Modifié**                                                   |
| Rouge, trait pointillé | **Supprimé**                                                  |
| Violet                 | **Déplacé** ; l'ancien emplacement reste dessiné en pointillé |

- **Intensité** : plus un changement est gros, plus la couleur est marquée. Trois degrés : jusqu'à 5 lignes, jusqu'à 20 lignes, au-delà.
- **Conteneurs teintés** : un module ou un système prend la teinte de ses descendants, pour repérer de loin où se trouve le diff, avant de zoomer.
- **Déplacés** : un fichier déplacé (renommé, par exemple `apps/web/utils/format.ts` vers `packages/shared/money/format.ts`) apparaît une seule fois comme déplacé, avec son ancien emplacement en pointillé. Il n'est pas compté comme un ajout plus une suppression.
- **Format seul** : un fichier porte le badge « format seul » quand son texte est identique des deux côtés une fois les blancs retirés (espaces, tabulations, retours à la ligne), ou quand un langage analysé par relief n'y voit aucun symbole ni lien modifié (les commentaires comptent alors pour rien). Un fichier d'un langage non analysé dont le texte change vraiment, commentaire compris, n'est pas en « format seul » : il reste visible comme changé, avec son diff texte.

### Badges de signature

Un fichier ou un symbole dont la signature publique change porte un badge :

- **API cassée** : un changement incompatible pour les appelants (paramètre retiré, type de retour différent…).
- **API** : un changement de la signature publique compatible avec les appelants existants.
- **sig. interne** : un changement de signature d'un symbole interne, non exporté.
- **format seul** : voir plus haut.

### Dépendances

- **Nouvelles** : en vert, animées.
- **Retirées** : en rouge, en pointillé.
- **Inchangées** : en gris. Le calque « Arêtes inchangées » les masque pour ne garder que les dépendances touchées par le diff.

Les couplages nouveaux ou disparus sont affichés tels que le cœur de relief les calcule : une flèche nouvelle ou retirée. La section [Signaux](#signaux) les liste entre modules.

Les appels du front vers l'API sont aussi des dépendances : un appel par `fetch` ou par un wrapper (`httpPost("/checkout", …)`) dont le chemin est un littéral est relié à la route serveur déclarée par `app.<verbe>` ou `router.<verbe>`. Les paramètres `:id` et `${…}` servent de jokers. Si le verbe est inconnu, l'arête est marquée heuristique. Un `fetch` sur une URL en variable ne produit aucune arête.

### La légende

Une légende en bas à gauche de la carte rappelle les couleurs : Ajouté, Modifié, Supprimé, Déplacé, Nouvelle dépendance, Dépendance retirée, Inchangée.

## La carte de la PR

![La carte de la PR en haut de la barre de gauche](../../assets/screens/fr/review-card.png)

Sous la bascule Relecture / Exploration, la **carte de la PR** résume la plage :

- le contrôle de comparaison, un cadre en trois cases : **Source · fusionnée**, la flèche (`···→`), **Destination**, et le bouton d'échange ⇄ ; **Définir par défaut** est dans le menu d'un côté ;
- le nombre de fichiers touchés et les lignes ajoutées (+) et supprimées (−) à gauche, le nombre de commits de la plage à droite ;
- une barre empilée des symboles changés par statut, avec sa légende (« 8 ajoutés · 9 modifiés… ») ;
- la progression de la relecture (barre et « 0 / 14 vus »).

La barre de gauche s'intitule **Mon parcours** en relecture de PR, et **Exploration** en mode exploration. Une barre collée en bas du panneau montre l'entrée en cours de l'ordre de lecture, avec **Passer** et **✓ Vu, suivant** (`n`). Le bloc **Affichage** (disposition) est replié jusqu'à son ouverture ; les calques restent dans le menu Calques.

## Vue d'ensemble : changements structurels

![Les changements structurels, dans le panneau de droite](../../assets/screens/fr/review-overview.png)

Sans sélection, le panneau de droite s'ouvre sur **quatre tuiles** : signatures cassantes, violations introduites, nouveaux couplages, appelants à risque, chacune avec son compte. Un clic sur une tuile ne garde dans la liste dessous que ce groupe ; un second clic retire le filtre.

Dessous, la liste donne ce que la PR change, calculé depuis le graphe par le cœur de relief (pas de résumé par IA) :

- **Signatures modifiées** : chaque symbole dont la signature change, avec le badge **cassante** ou **compatible**, et le nombre d'appelants directs et transitifs (par exemple « 3 appelants directs · 6 transitifs »).
- **Violations de règles introduites** : les dépendances que la plage ajoute et qu'une règle de `relief.config.yaml` interdit (voir [Règles d'architecture](../rules/)). Les violations qui existaient déjà sur la base sont listées à part, sous **Violations de règles déjà existantes**. Sans règles, ces groupes n'apparaissent pas.
- **Hors du diff, appelle une signature cassante** : les symboles que la PR ne touche pas mais qui appellent directement une signature cassante, avec le badge **testé** ou **sans test**. Sur acme-shop, `requireAuth` (testé) et `renewSubscriptions` (sans test) appellent `SessionStore.refresh`.
- **Changements répétitifs** : trois fichiers ou plus qui font le même changement (mêmes imports ajoutés ou retirés, mêmes symboles ajoutés ou retirés) forment une seule ligne, par exemple « 4 fichiers : ajoute imports → src/util/helpers.ts ». Le bouton ▸ déplie la liste des fichiers du groupe ; un clic sur un fichier le sélectionne.

Sous les groupes, une ligne discrète **Format seul** nomme les fichiers dont le changement n'est que du formatage ; les fichiers ajoutés, supprimés ou déplacés sont dans l'ordre de lecture. **Copier la relecture** reste en bas de la vue d'ensemble.

Un clic sur une ligne sélectionne son nœud et le cadre sur la carte.

Sur la carte, le premier fichier d'un groupe de changements répétitifs (le représentant) reste normal et porte « ×4 identiques » ; les autres membres sont atténués et leurs arêtes modifiées sont repliées dans celles du représentant, avec un compteur. Sélectionner un membre le déplie : ses arêtes et son badge reviennent.

## L'inspecteur d'un nœud

Sélectionner un nœud remplace la vue d'ensemble par l'inspecteur :

- **En-tête** : le type, le nom, le chemin, le statut (ajouté, modifié, supprimé, déplacé, inchangé), les lignes `+` / `−`, et les actions **Marquer vu**, **Vu, suivant** et **Centrer** (cadre le nœud sur la carte).
- **Trois chiffres** : appelants directs, appelants transitifs, appelants sans test.
- **Quatre onglets**, chacun avec son compte : **Diff**, **Impact**, **Dépendances** et **Détails** (métriques, contenu, code). Seul l'onglet choisi est affiché.

L'onglet choisi **reste le même d'un nœud à l'autre**, avec un onglet retenu par mode : **Diff** par défaut en relecture, **Détails** en exploration. La ligne « où suis-je », le retour à l'entrée de lecture, **Ajouter une note** et les règles restent au-dessus des onglets. La fenêtre détachée de l'inspecteur n'a que Dépendances et Détails.

## Signaux

![La section Signaux de la barre de gauche](../../assets/screens/fr/review-signals.png)

Dans la barre de gauche, la section **À regarder d'abord** donne leur nombre et les liste par gravité décroissante (signature cassante, violation introduite, appelant à risque hors du diff, nouveau couplage entre modules). Les quatre premiers sont visibles ; **+ N autres** déplie le reste. Un clic sur un signal sélectionne et cadre son élément. Les violations déjà existantes et les couplages retirés restent en lignes discrètes en dessous. Elle liste :

- les signatures cassantes, avec « N appelants transitifs · M sans tests » ;
- les nouveaux couplages entre modules (+) et les couplages retirés (−), par exemple `apps/web/components → packages/db/repos`. Les arêtes HTTP comptent aussi : sur acme-shop, `apps/web/components → apps/api/routes` s'ajoute, soit 4 nouveaux couplages ;
- les fichiers ignorés parce que seul leur formatage change ;
- les violations de règles introduites par la plage, puis celles qui existaient déjà (marquées « existante »), chacune avec l'id de sa règle.

Un clic sur une signature, une violation ou un fichier ignoré sélectionne le nœud concerné.

## Calques

Le menu **Calques** de la barre du haut (`Alt` + `C`), entre Espace de travail et Paramètres, regroupe les interrupteurs de l'affichage, certains avec un raccourci. Il reste ouvert pendant que vous basculez plusieurs calques ; `Échap` ou un clic à côté le ferme. En relecture :

- **Calque de diff** : affiche ou masque les couleurs, les badges, les compteurs et les arêtes ajoutées ou retirées. Les nœuds supprimés restent dessinés, sans marque.
- **Arêtes inchangées** : masque ou affiche les dépendances que le diff ne touche pas. En relecture, elles sont masquées par défaut (celles du nœud sélectionné restent visibles) ; en exploration, elles sont affichées. Votre choix est mémorisé pour chaque mode.
- **Tests** : désactivé par défaut, les arêtes qui partent d'un fichier de test (un fichier sous un dossier `test`, `tests`, `__tests__`, `e2e` ou `spec`, ou nommé `*.test.*`, `*.spec.*` ou `*.e2e.*`, et les modules qui ne contiennent que des tests) ne sont pas tracées, pour lire le code d'abord. Les boîtes de test restent sur la carte, atténuées. Ce qu'elles testent porte un badge « testé par N » (« testé par N, dont M nouveaux » en relecture d'un diff). Cliquez le badge, ou sélectionnez un test, pour tracer ses arêtes ; activez le calque pour tout tracer. Votre choix est mémorisé.
- **Focus PR** (touche `f`) : seuls les symboles changés et leurs voisins directs (ce qu'ils appellent et ce qui les appelle) restent nets, avec les boîtes qui les contiennent ; le reste est estompé. Sur acme-shop, `CheckoutPage` reste net, `LoginPage` (à deux sauts du changement le plus proche) est estompé.
- **Rayon d'impact** (touche `i`) : voir [Rayon d'impact](#rayon-dimpact).

![Le menu Calques de la barre du haut](../../assets/screens/fr/review-layers.png)

## Lire le code

![Le diff structurel de SessionStore.refresh, signature cassante](../../assets/screens/fr/review-diff-panel.png)

En mode « Relire la PR », sélectionner un symbole ou un fichier changé (clic sur la carte, ou `/` pour chercher) ouvre son **diff structurel** dans le panneau de droite :

- **Diff unifié** : les lignes retirées (−) et ajoutées (+) entre la base et la tête de la plage choisie, avec les numéros de ligne du fichier des deux côtés. Un symbole ajouté n'a que des lignes ajoutées, un symbole supprimé que des lignes retirées. Pour un fichier déplacé, la base est lue à son ancien emplacement.
- **Un bloc par symbole** : pour un fichier, chaque symbole a son bloc, avec son statut (ajouté, modifié, supprimé, déplacé).
- **Format seul** : pour un fichier en « format seul », le diff texte est masqué (« 58 lignes de diff texte masquées : seul le formatage change »). Le bouton **Afficher quand même le diff texte** l'affiche. Un fichier modifié sans symbole changé (langage non analysé) montre directement le diff texte du fichier entier.
- **Signature** : quand la signature change, le panneau montre l'avant et l'après, le badge **cassante** ou **compatible**, la raison (par exemple « Type de retour élargi (null possible) ») et si le symbole fait partie de l'**API publique** ou est **interne**.
- **élargir** / **réduire** : le bouton de l'en-tête élargit le panneau de droite pour lire les longues lignes.
- **Coloration** : le diff est coloré comme le code du panneau du nœud, en gardant le fond vert ou rouge des lignes ajoutées et retirées.
- **Contexte** : **Afficher N lignes de plus au-dessus** et **au-dessous** de chaque bloc déplient le code autour du changement ; **Tout le fichier** montre le fichier entier.
- **Côte à côte** / **Unifié** : dans l'en-tête du panneau élargi, ce choix est mémorisé. En côte à côte, la base est à gauche et la tête à droite.
- **Identifiants cliquables** : dans le diff et dans le code du panneau du nœud, un appel, un rendu JSX ou un import dont relief connaît la cible est un lien. Un clic sélectionne et cadre la cible sur la carte ; `Ctrl` + clic (`Cmd` sur macOS) l'ajoute à l'historique (flèches à gauche du fil d'Ariane, `Alt` + `←` / `→`) sans quitter ce que vous lisez.

## Rayon d'impact

Sélectionnez un nœud (clic, ou recherche avec `/`) : relief calcule tout ce qui dépend de lui, directement ou de proche en proche. Sur la carte, les nœuds atteints ont un contour orange pointillé, le reste est estompé et les arêtes du chemin passent en orange. Une boîte fermée qui contient des nœuds atteints affiche « ⚡ n ».

Le calque **Rayon d'impact** du menu Calques (touche `i`) active ou coupe ce surlignage.

Dans le panneau du nœud, la section d'impact donne :

- le sens : **Appelants** (qui dépend de ce nœud) ou **Dépendances** (ce dont il dépend) ;
- la case **via HTTP**, cochée par défaut et mémorisée : un appel front vers une route de l'API compte comme un appel. Décochée, l'impact s'arrête à la frontière entre services ;
- la **Profondeur surlignée** (`1`, `2`, `3` ou `tout`, mémorisée) : la carte ne surligne que les nœuds atteints jusqu'à cette profondeur, et leur contour s'atténue avec la distance (les appelants directs sont les plus marqués). La liste repliée au-delà dit combien il en reste (« 12 de plus à 3 sauts et au-delà ») ; le compte total ne change pas ;
- le compte, le nombre de nœuds sans tests et le nombre de services touchés ;
- la liste par profondeur (« Direct », « À 2 sauts »…), chaque ligne marquée **via HTTP**, **hors diff** (le nœud n'est pas modifié par la plage) et **testé** ou **sans test**.

Sur acme-shop, `SessionStore.refresh` a 8 appelants transitifs via HTTP, 6 sans.

![La section Rayon d'impact du panneau, pour SessionStore.refresh](../../assets/screens/fr/review-impact.png)

### Ne pas se perdre hors du diff

En suivant un appelant, puis l'appelant de l'appelant, on sort vite du diff. En relecture, l'inspecteur dit où vous êtes : **Dans le diff**, ou par exemple « Hors diff · appelant à 2 sauts de `invoice.ts` (3/14) », la distance étant comptée depuis l'entrée de lecture en cours (la dernière choisie dans l'ordre de lecture, ou par `n` / `p`).

**Revenir à l'entrée 3/14** (touche `r`) sélectionne et cadre de nouveau cette entrée. Sélectionner un nœud hors diff depuis la liste d'impact garde le rayon de l'entrée affiché.

Un nœud hors du diff se marque **vérifié** avec `v`, comme « vu » pour un nœud du diff. La liste d'impact le coche et compte « 4/8 appelants vérifiés » ; sur la carte, il est atténué avec le badge « vérifié ». « Vérifié » est enregistré avec « vu » mais ne compte pas dans la progression « x/y vus » du diff.

## Ordre de lecture

La section **Ordre de lecture** liste les changements dans l'ordre où les lire : un fichier vient après ceux dont il dépend, pour qu'on ne lise jamais un appel avant ce qu'il appelle. À égalité, l'ordre suit le chemin. Les fichiers qui ne changent que par leur mise en forme et les anciens emplacements des fichiers déplacés n'y figurent pas.

Trois modes :

- **Fichier** (par défaut) : un fichier changé par ligne ;
- **Symbole** : une fonction, une classe ou un type changé par ligne ;
- **Commit** : les commits de la plage, du plus ancien au plus récent (voir plus bas).

En mode Fichier, les lignes sont groupées par système (`apps/api`, `packages/db`). Chaque ligne a une pastille de statut, le nom du fichier seul avec son dossier dessous (le chemin complet est l'infobulle) et des pastilles qui disent pourquoi la lire : signature cassante ou modifiée, violation, nouveau, supprimé, déplacé, et le nombre de lignes ajoutées et supprimées. Sur acme-shop, la PR compte 14 fichiers, ou 22 symboles.

Un groupe de changements répétitifs n'est qu'une seule entrée dans l'ordre de lecture, en mode Fichier : la ligne du représentant porte « ×4 ». Quand vous marquez le représentant comme vu, la section propose de marquer tout le groupe.

![La section Ordre de lecture, en mode Fichier](../../assets/screens/fr/review-reading-order.png)

## Lire pas à pas

La case **Pas à pas**, dans l'en-tête de la section Ordre de lecture, ne garde vifs que l'élément courant et ses voisins directs (ce qu'il appelle et ce qui l'appelle, avec les boîtes qui les contiennent). Tout le reste de la carte, flèches comprises, est estompé à 10 %. L'élément courant est l'entrée que vous venez d'ouvrir, sinon la première entrée non vue ; sa ligne est marquée dans la liste.

Les boutons **←** et **→** (ou les touches `p` et `n`, qui marque aussi l'entrée vue) passent à l'entrée précédente ou suivante, et la caméra se cadre sur elle et ses voisins. Le réglage n'est pas gardé d'une session à l'autre. Désactivé, la carte redevient normale et la sélection reste.

## Rejouer commit par commit

En mode **Commit**, chaque ligne est un commit de la plage : SHA court, message, « x/y vus » et, s'il y en a, le nombre de fichiers sans changement structurel (mise en forme seule). Les fichiers du commit sélectionné s'affichent en dessous, dans l'ordre de lecture.

Cliquez sur un commit pour le rejouer : la carte ne colore que ses changements (nœuds et arêtes) et se cadre sur ses fichiers. Le panneau de diff montre alors ce que ce commit a changé, même si un fichier est touché par plusieurs commits. Cliquez à nouveau sur le commit, ou sur **Voir tous les commits**, pour revenir à toute la plage. `n` marque vus les fichiers du commit en cours puis passe au suivant ; `p` revient au précédent sans rien marquer.

« Vu » est le même qu'en modes Fichier et Symbole : ce qui est marqué dans un commit est vu partout.

![Le mode Commit de l'ordre de lecture, avec un commit sélectionné](../../assets/screens/fr/review-commits.png)

## Marquer comme vu

Cochez la case d'une ligne, ou utilisez **Marquer vu** et **Vu, suivant** dans l'inspecteur, ou la barre en bas de la barre de gauche. Au clavier :

- `n` (« Vu, suivant ») marque vue l'entrée en cours puis ouvre la suivante non vue ; sans entrée en cours, il ouvre la première non vue ;
- `p` revient à l'entrée précédente, sans rien marquer ;
- `v` marque l'entrée sélectionnée comme vue (ou la décoche).

« Vu » se suit par symbole. Marquer un fichier marque tous ses symboles changés, et un fichier est vu quand tous ses symboles changés le sont. Si le fichier change aussi hors de ses symboles (un import, par exemple), cette partie est une entrée de plus à marquer. Ainsi, en mode Symbole, marquer `computeTotal` ne marque pas tout `invoice.ts`.

La progression (« 1 / 14 vus ») s'affiche dans la carte de la PR. Sur la carte, les nœuds vus sont atténués et les boîtes affichent « x/y vus ».

La progression est enregistrée par dépôt et par plage dans `.relief/state/review/` à la racine du dépôt (un fichier par plage) : elle survit à la fermeture de relief. Pour un dépôt bare ou en lecture seule, elle va dans `~/.cache/relief/`. Si aucun dossier n'est disponible, relief le dit et garde la progression en mémoire jusqu'à la fermeture.

## Annotations fournies au lancement

Un agent, un script ou une CI peut lancer relief avec des points à relire (`--annotations` et `--by`, voir la [référence CLI](../cli/#annotations-dun-agent--annotations-by)). relief les affiche **comme annotations, avec leur source**, dans une couleur à part et un cadre en pointillés : elles ne se mélangent ni aux signaux qu'il calcule, ni à l'ordre de lecture, ni à vos notes. relief ne les vérifie pas.

La section **Annotations** de la barre de gauche vient juste après la carte de la PR. Son titre porte la pastille de la source (par exemple `claude-code`) et le compteur « x/y traitées » ; l'infobulle de la pastille donne la source, l'origine (fichier ou entrée standard) et l'heure de réception. Dessous, l'encadré **Contexte** résume le changement tel que la source le décrit (un clic le déplie), puis la liste des annotations dans l'ordre fourni : les quatre premières, et **+ N autres** pour la suite.

Chaque ligne a une case « traitée », un type (**à relire**, **question**, **attention** ou **note**), son texte et sa cible : un fichier, un symbole, un dossier, avec les lignes s'il y en a ; « toute la PR » sans cible ; « ⚠ introuvable » quand le chemin n'existe pas dans la comparaison. Un clic sélectionne et cadre la cible, sur l'onglet Diff.

Ailleurs :

- sur la carte, un badge `❝ N` en pointillés compte les annotations non traitées d'un nœud ; il remonte dans les boîtes fermées ;
- dans l'inspecteur, un bloc **Annotations** sous l'en-tête liste celles du nœud et de son contenu, chacune avec son bouton **Traitée** ;
- dans le diff, une annotation qui vise des lignes s'insère sous la dernière, signée de sa source ; si la ligne n'est pas affichée, elle se place en tête du bloc.

L'interrupteur **Annotations** du menu **Calques** les masque. L'état « traitée » est gardé avec la progression « vu » de la comparaison. **Copier la relecture** n'inclut pas les annotations : elles ne sont pas de vous. Le menu **Aide** › **Lancer relief depuis un agent…** rappelle la commande et le format.

## Notes de relecture

Gardez ce que vous pensez en lisant. Dans l'inspecteur, **Ajouter une note** (ou la touche `c`) ouvre un petit formulaire sur le nœud sélectionné (symbole, fichier, module) ou sur l'arête sélectionnée. Dans le panneau de diff, le bouton ✎ au survol d'une ligne (ou `c` sur la ligne survolée) pose la note sur le nœud du bloc, avec le numéro de ligne comme repère.

Une note a un type : **note**, **question** ou **à corriger**, et un état : ouverte ou réglée.

Sur la carte, un badge sur le nœud compte ses notes ouvertes, de la couleur du type le plus grave (à corriger, puis question, puis note). Il remonte dans les boîtes fermées, comme « x/y vus ».

La section **Notes** de la barre de gauche liste les notes, filtrables par type et par état ; un clic sélectionne et cadre le nœud. Une note dont le nœud a disparu (après un rechargement du working tree, par exemple) reste listée, marquée « nœud disparu ».

Les notes sont enregistrées avec la progression « vu », par dépôt et par plage, dans `.relief/state/review/`.

## Exporter la relecture

Sans sélection, **Copier la relecture**, en bas de la vue d'ensemble du panneau de droite, copie dans le presse-papiers un résumé Markdown à coller dans la PR : la plage, la progression (« 1/14 vus »), les signaux (signatures cassantes, nouveaux couplages, violations introduites) et les notes ouvertes, groupées par fichier, chacune avec `chemin:ligne`, son type et son symbole. Les notes réglées ne sont pas copiées. Le bouton affiche « Copié » un instant.

Le texte est en anglais, pour être lu par tous les relecteurs de la PR.
