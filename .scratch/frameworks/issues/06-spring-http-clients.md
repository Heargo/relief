# H06 Appels Spring : RestTemplate, WebClient, RestClient, Feign

Status: claimed
Type: task
Blocked by: H05
UI: non
Doc: docs/user `map` (complète la phrase de H05)

Spec: `../spec.md` (Spring Boot : Appels Spring) ; ADR 0011

## Comportement

- Module `spring` (ou `spring_client`) : dans un fichier qui importe `org.springframework.web.client`, `…reactive.function.client` ou `org.springframework.cloud.openfeign`, les appels `RestTemplate`, `WebClient`/`RestClient` (`.get().uri("/x")`) et les méthodes d'une interface `@FeignClient` sont des `HttpCallSite` du symbole englobant (de la méthode de l'interface pour Feign).
- Gabarits `{id}` → substitution ; URL absolue → son chemin.

## Critères d'acceptation

- [ ] `restTemplate.getForObject("/orders/{id}", Order.class, id)` : appel `GET /orders/<wildcard>`.
- [ ] `restClient.post().uri("/orders/{id}/pay", id).retrieve()` : appel `POST`.
- [ ] `webClient.get().uri("http://api/orders").retrieve()` : appel `GET /orders`.
- [ ] `@FeignClient(name = "orders", path = "/orders") interface OrdersClient { @GetMapping("/{id}") Order get(...); }` : appel `GET /orders/<wildcard>` depuis `OrdersClient.get`.
- [ ] Dans un même dépôt Maven (nouvelle fixture `spring-services` : modules `orders-api`, contrôleur avec `@PostMapping("/{id}/pay") pay`, et `billing`, client `RestClient` et interface `@FeignClient`), l'appel `RestClient` atteint `OrderController.pay` et la méthode Feign atteint sa route, par des arêtes `http`.
- [ ] Un `map.get("/x")` d'un fichier sans import Spring : aucun appel.

## Baseline

Après `e6588bd` : cargo 994/0 ; web 1417/0 (échecs web intermittents connus, optimiseur de disposition à horloge réelle).

## Seams

- **`JavaAdapter` par le contrat `LanguageAdapter`** (`extract` puis `http_calls`, comme les tests d'appels HTTP de `relief-lang-ts`) : `RestTemplate` (verbes par méthode, `exchange` avec `HttpMethod`), `RestClient`/`WebClient` (`.get().uri(...)`), `@FeignClient` (préfixe `path`, depuis la méthode de l'interface), gabarits `{id}` en substitution, URL absolue réduite à son chemin, aucun appel sans import Spring. Rate la liaison.
- **Cas d'usage `relief-app` sur la fixture Maven `spring-services`** (comme `cross_repo_spring.rs`, dans un seul dépôt) : les appels `RestClient` et Feign de `billing` atteignent les routes de `orders-api` par des arêtes `http`. Rate l'UI.
