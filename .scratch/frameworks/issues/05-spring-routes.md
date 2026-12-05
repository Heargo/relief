# H05 Routes Spring MVC

Status: claimed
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

- [ ] `@RestController @RequestMapping("/orders")` + `@PostMapping("/{id}/pay") pay(...)` : `route: "POST /orders/{id}/pay"`.
- [ ] `@GetMapping` sans chemin : `GET /orders` ; `@RequestMapping(path = {"/x"}, method = RequestMethod.PUT)` : `PUT /orders/x`.
- [ ] `@RequestMapping("/x")` sur une méthode sans `method` : aucune route.
- [ ] Le même code sans import Spring : aucune route.
- [ ] Entre dépôts : le `fetch("/orders")` de `shop-web` atteint `OrderController.list` (`@GetMapping`) d'un dépôt Spring (nouvelle fixture `shop-spring-api`, Maven) par une arête `http`.
- [ ] `ShopApplication.main` est un point d'entrée `main`.

## Baseline

Après `a92a433` : cargo 979/0 ; web 1417/0 (échecs web intermittents connus, optimiseur de disposition à horloge réelle).

## Seams

- **`JavaAdapter` par le contrat `LanguageAdapter`** (extraction d'un fichier en octets, comme `relief-lang-ts/tests/frameworks.rs`) : routes et sous-type `route` (préfixe de classe, `@GetMapping`…, `@RequestMapping(method = …)`, formes `value =`/`path =`/tableau, slashs normalisés), aucune route sans `method` ni sans import Spring, points d'entrée `route` et `main` (`@SpringBootApplication`). Rate la correspondance.
- **`path_matches` de `relief-adapter-api`** : `{id}` est un paramètre de route comme `:id`. Rate l'extraction.
- **Cas d'usage `relief-app` sur un espace de fixture** (comme `cross_repo_nest.rs`) : `shop-web` + `shop-spring-api`, le `fetch("/orders")` atteint `OrderController.list` par une arête `http`. Rate l'UI.
