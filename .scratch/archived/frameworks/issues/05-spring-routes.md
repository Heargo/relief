# H05 Routes Spring MVC

Status: resolved
Type: task
Blocked by: H01, L03
UI: non
Doc: docs/user `map` (frameworks reconnus : Spring Boot)

Spec: `../spec.md` (Spring Boot : Routes Spring MVC) ; ADR 0011

## Comportement

- `relief-lang-java/src/frameworks/` avec un trait interne `JavaFramework` et une liste unique ; module `spring`, actif dans un fichier qui importe `org.springframework.web.bind.annotation`.
- `@RestController`/`@Controller` + `@RequestMapping` de classe (préfixe) + `@GetMapping`… ou `@RequestMapping(method = …)` de méthode : la méthode porte `route: "VERBE /prefixe/chemin"` (syntaxe `{id}` gardée, slashs normalisés).
- `path_matches` accepte `{x}` comme paramètre de route.
- Points d'entrée : méthodes de route (`route`), `main` d'une classe `@SpringBootApplication` (`main`).

## Critères d'acceptation

- [x] `@RestController @RequestMapping("/orders")` + `@PostMapping("/{id}/pay") pay(...)` : `route: "POST /orders/{id}/pay"`.
- [x] `@GetMapping` sans chemin : `GET /orders` ; `@RequestMapping(path = {"/x"}, method = RequestMethod.PUT)` : `PUT /orders/x`.
- [x] `@RequestMapping("/x")` sur une méthode sans `method` : aucune route.
- [x] Le même code sans import Spring : aucune route.
- [x] Entre dépôts : le `fetch("/orders")` de `shop-web` atteint `OrderController.list` (`@GetMapping`) d'un dépôt Spring (nouvelle fixture `shop-spring-api`, Maven) par une arête `http`.
- [x] `ShopApplication.main` est un point d'entrée `main`.

## Baseline

Après `a92a433` : cargo 979/0 ; web 1417/0 (échecs web intermittents connus, optimiseur de disposition à horloge réelle).

## Seams

- **`JavaAdapter` par le contrat `LanguageAdapter`** (extraction d'un fichier en octets, comme `relief-lang-ts/tests/frameworks.rs`) : routes et sous-type `route` (préfixe de classe, `@GetMapping`…, `@RequestMapping(method = …)`, formes `value =`/`path =`/tableau, slashs normalisés), aucune route sans `method` ni sans import Spring, points d'entrée `route` et `main` (`@SpringBootApplication`). Rate la correspondance.
- **`path_matches` de `relief-adapter-api`** : `{id}` est un paramètre de route comme `:id`. Rate l'extraction.
- **Cas d'usage `relief-app` sur un espace de fixture** (comme `cross_repo_nest.rs`) : `shop-web` + `shop-spring-api`, le `fetch("/orders")` atteint `OrderController.list` par une arête `http`. Rate l'UI.

## Red

- Fichiers de test : `src/analysis/lang/relief-lang-java/tests/spring_routes.rs`, `src/analysis/relief-adapter-api/tests/http_match.rs` (un test ajouté), `src/app/relief-app/tests/cross_repo_spring.rs` ; fixture `tests/fixtures/shop-spring-api` (nouvelle).
- Lancer : `cargo test -p relief-lang-java --test spring_routes ; cargo test -p relief-adapter-api --test http_match ; cargo test -p relief-app --test cross_repo_spring`
- En échec : 15 tests (14 + 1 de `http_match` déjà comptés ci-dessous)
  - `spring_routes.rs` (13 tests, tout le fichier) — ne compile pas : `Symbol.route` n'existe pas dans `relief-lang-java` (compte comme rouge). Une fois le champ ajouté, ils attendent : route avec préfixe de classe, sous-type `route`, `@GetMapping` sans chemin, `@RequestMapping(path = {"/x"}, method = PUT)`, formes `value =`/`path =`, slashs normalisés, racine `GET /`, `@Controller`, pas de route sans `method`, pas de route sans import Spring (sous-type `method`), `Node.route` de `extract`, entrées `route` et `main` via `link().entries`.
  - `http_match::a_spring_path_variable_matches_any_single_segment` — `path_matches("/orders/{id}/pay", "/orders/42/pay")` est faux : `{id}` n'est pas un paramètre.
  - `cross_repo_spring::a_fetch_reaches_a_spring_controller_method_of_another_repository` — aucune arête `http` (0 au lieu de 1) : pas de route extraite côté Java.

## Green

- Fichiers : `src/analysis/lang/relief-lang-java/src/frameworks/{mod,spring}.rs` (nouveaux), `src/analysis/lang/relief-lang-java/src/{lib,link}.rs`, `src/analysis/relief-adapter-api/src/lib.rs`
- Changement : trait interne `JavaFramework` et liste unique ; `Spring` (actif si un import `org.springframework.*`) donne `route` (préfixe de classe + verbe, slashs normalisés) et `main` d'un `@SpringBootApplication`. `Symbol` gagne `route` et `entry_type` (sous-type `route`, `Node.route`, entrées émises par `link`). `path_matches` accepte `{x}`. Version de l'adapter Java passée à 2 (aucun test ne la fige).
- Suite : cargo 994/0 (baseline 979/0 + 15), web 1417/0 ; `just lint` propre ; aucun fichier de test modifié.
- Questions ouvertes : aucune

## Review

- Verdict : ship
- Must fix : aucun
- Consider :
  - frameworks/spring.rs:14 — activation sur tout `org.springframework.*` : pas de fausse route, car `route` exige en plus `@RestController`/`@Controller` sur la classe et un `@XxxMapping` (ou `@RequestMapping(method=…)`) sur la méthode ; `main` exige `@SpringBootApplication`. Seul cas théorique : un `@Controller` d'une autre bibliothèque dans un fichier important aussi Spring. Aucun test ne fige « import Spring non web + `@GetMapping` sans import web » ; à ajouter si l'on veut verrouiller ce choix. Écart avec le spec (« web.bind.annotation ») à noter dans le ticket.
  - lib.rs (boucle des imports) — `frameworks::active` est recalculé à chaque import ; le calculer une fois après la boucle serait plus clair.
  - spring.rs — un `@RequestMapping` de classe imbriquée n'hérite pas du préfixe de la classe englobante (limite acceptable, non spécifiée).

## Answer

- Construit : `relief-lang-java/src/frameworks/{mod,spring}.rs`, trait interne `JavaFramework` et liste unique, sur le schéma de l'ADR 0011. `spring` marque en `route` les méthodes d'une classe `@RestController`/`@Controller` (préfixe de `@RequestMapping` de classe, `@GetMapping`… ou `@RequestMapping(method = …)`, formes `value =`, `path =` et tableau, syntaxe `{id}` gardée, slashs normalisés) ; `@RequestMapping` de méthode sans `method` ne donne pas de route. Points d'entrée : méthodes de route (`route`) et `main` d'une classe `@SpringBootApplication` (`main`), émis par `link`. `path_matches` accepte `{x}` comme paramètre de route. Version de l'adapter Java 1 → 2.
- Écart validé à la review, reporté dans le spec : le module s'active sur tout import `org.springframework.*`, pas seulement `web.bind.annotation`, pour voir le `main` d'une application qui n'importe que `org.springframework.boot` ; les routes exigent toujours l'annotation de contrôleur et un mapping avec verbe.
- Vérifié : 15 tests rouges devenus verts ; `java_diff`, `java_modules`, `cross_repo_nest`, `cross_repo_http` inchangés ; `just test-summary` cargo 994/0 (baseline 979/0), web 1417/0 ; `just lint` ; `just docs-build` ; review « ship ».
- Doc : `map` (FR, EN) : contrôleurs Spring et points d'entrée.
- Suivis (Consider) : `frameworks::active` recalculé à chaque import ; une classe imbriquée n'hérite pas du préfixe de sa classe englobante.
