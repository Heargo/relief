# 0012. Annotations fournies au lancement

Status: accepted (2026-12-06, maquette v7 validée ; amende l'ADR 0005)

## Contexte

Un agent qui vient d'écrire ou de relire une PR sait des choses que relief ne peut pas calculer : l'intention du changement, ce qui n'a pas été testé, les points sur lesquels il a hésité. On veut qu'il puisse, en une commande, ouvrir relief sur la bonne comparaison (C05) et lui passer ces points pour guider la relecture.

L'ADR 0005 dit que tout ce que relief affiche est calculé de façon déterministe depuis git et le graphe. Un texte venu de l'extérieur, rédigé par un modèle ou par un script, ne l'est pas.

## Décision

- relief accepte au lancement des **annotations** venues de l'extérieur : `--annotations FICHIER` (`-` : l'entrée standard), au format JSON (`summary`, puis une liste de `{at, lines, kind, text}`). Elles ne valent que pour la session, comme `--source` et `--into`.
- **Une annotation a toujours une source** : `--by SOURCE` ou le champ `source` du fichier (`--by` l'emporte). Sans source, le fichier est refusé (code 2).
- **Elles ne se mélangent jamais au calcul de relief** : elles ont leur section, leur couleur (`--ann`), un cadre pointillé, et leur source affichée partout où elles apparaissent (section, badge de la carte, inspecteur, diff), avec la mention « non vérifiées par relief ». Elles ne nourrissent ni « À regarder d'abord », ni l'ordre de lecture, ni les tuiles de la vue d'ensemble, ni « Copier la relecture ».
- Elles ne sont pas non plus des **notes de relecture** : une note est écrite par le relecteur, une annotation lui est fournie.
- relief n'ajoute aucun appel réseau ni modèle : il lit un fichier et l'affiche tel quel, en texte brut. L'ADR 0005 reste vraie pour tout ce que relief produit lui-même.
- Une cible (`chemin`, `chemin#Symbole`, `dossier/`, préfixée par `dépôt:` dans un espace de travail) est résolue par chemin côté source. Une cible introuvable ne fait pas échouer le lancement : l'annotation reste listée, marquée « introuvable », et relief l'écrit sur la sortie d'erreur.

## Alternatives écartées

- **Mettre les annotations dans les notes de relecture** : le relecteur ne saurait plus ce qu'il a écrit lui-même, et « Copier la relecture » publierait dans la PR le texte d'un agent comme si c'était le sien.
- **Les fondre dans « À regarder d'abord »** : un texte non vérifié prendrait la place et l'autorité des signaux calculés.
- **Un fichier déposé dans `.relief/`** que relief relirait à chaque ouverture : les annotations survivraient à la PR qu'elles décrivent. Le lancement est le bon moment, et l'agent qui lance relief a déjà tout en main.

## Conséquences

- Le contrat JSON gagne un type `Annotation` (et son `source`), et le cas d'usage de lancement en reçoit la liste.
- L'état « traitée » d'une annotation est enregistré avec la progression « vu » de la comparaison (ADR 0007), par empreinte de l'annotation (source, cible, texte), pour qu'un relancement avec le même fichier la retrouve.
