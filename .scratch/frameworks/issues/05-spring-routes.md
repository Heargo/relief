# H05 Routes Spring MVC

Status: ready-for-agent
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
- [ ] Entre dépôts : `fetch("/orders/42/pay", { method: "POST" })` de `shop-web` atteint `OrderController.pay` de `java-shop` par une arête `http`.
- [ ] `ShopApplication.main` est un point d'entrée `main`.
