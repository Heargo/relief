---
title: 'À propos'
description: "Ce qu'est relief et ce qu'il n'est pas."
---

## Principes

relief est un client local : pas de serveur distant, pas de compte, pas d'IA. Tout ce qui est affiché est calculé de façon déterministe depuis git et le code.

## Langages supportés

relief marche sur **n'importe quel dépôt git** : sans prise en charge du langage, la carte montre les dossiers et les fichiers, et le [couplage logique](../explore/#couplage-logique) relie les fichiers qui changent ensemble.

Pour ces langages, relief ajoute les symboles (fonctions, classes, méthodes) et les liens entre eux (imports, appels, références) :

| Langage                | Fichiers                                     | Packages reconnus                                   |
| ---------------------- | -------------------------------------------- | --------------------------------------------------- |
| TypeScript, JavaScript | `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx` | `package.json` (npm, pnpm, yarn workspaces)         |
| Python                 | `.py`                                        | `pyproject.toml` (PEP 621, Poetry, uv workspaces)   |
| Java                   | `.java`                                      | `pom.xml` (Maven), `settings.gradle[.kts]` (Gradle) |

Chaque package devient un système de la carte. Les fichiers hors de tout package sont rangés par dossiers.

### Routes et appels HTTP

relief relie un appel HTTP à la route qui lui répond, y compris d'un dépôt à l'autre dans un [espace de travail](../workspace/).

| Côté   | Ce qui est reconnu                                                                                                                     |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Routes | Express (`app.get("/orders", …)`), contrôleurs NestJS (`@Controller`, `@Get`…), contrôleurs Spring (`@RestController`, `@GetMapping`…) |
| Appels | `fetch` et ses wrappers avec un chemin littéral ; `RestTemplate`, `RestClient`, `WebClient` et `@FeignClient` en Java                  |

Les paramètres (`:id`, `{id}`, `${…}`) valent n'importe quel segment. Un appel sur une URL en variable n'est pas relié.

### Signatures cassantes

Un paramètre requis ajouté ou retiré est **cassant** ; un paramètre avec une valeur par défaut est **compatible**. En Java, un type de retour changé, un `throws` élargi ou une visibilité réduite sont cassants ; renommer un paramètre est compatible.

### Limites connues

- **Python** : la bibliothèque standard est montrée comme une dépendance externe ; un paramètre qui devient keyword-only ou positional-only n'est pas vu comme cassant ; les routes Flask et FastAPI ne sont pas des points d'entrée.
- **Java** : `var`, les lambdas et les références de méthode (`Foo::bar`) ne donnent pas d'appels ; Kotlin n'est pas lu.
- **Recherche** : on ne cherche pas encore par route HTTP (`POST /checkout`) ; cherchez le fichier.

## Licence

Voir le dépôt du projet.
