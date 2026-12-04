# H06 Appels Spring : RestTemplate, WebClient, RestClient, Feign

Status: ready-for-agent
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
- [ ] Dans un même dépôt Maven (`java-shop`, module `shop-billing`), un appel `RestClient` atteint la route `OrderController.pay` par une arête `http`.
- [ ] Un `map.get("/x")` d'un fichier sans import Spring : aucun appel.
