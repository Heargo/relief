# H06 Appels Spring : RestTemplate, WebClient, RestClient, Feign

Status: resolved
Type: task
Blocked by: H05
UI: non
Doc: docs/user `map` (complète la phrase de H05)

Spec: `../spec.md` (Spring Boot : Appels Spring) ; ADR 0011

## Comportement

- Module `spring` (ou `spring_client`) : dans un fichier qui importe `org.springframework.web.client`, `…reactive.function.client` ou `org.springframework.cloud.openfeign`, les appels `RestTemplate`, `WebClient`/`RestClient` (`.get().uri("/x")`) et les méthodes d'une interface `@FeignClient` sont des `HttpCallSite` du symbole englobant (de la méthode de l'interface pour Feign).
- Gabarits `{id}` → substitution ; URL absolue → son chemin.

## Critères d'acceptation

- [x] `restTemplate.getForObject("/orders/{id}", Order.class, id)` : appel `GET /orders/<wildcard>`.
- [x] `restClient.post().uri("/orders/{id}/pay", id).retrieve()` : appel `POST`.
- [x] `webClient.get().uri("http://api/orders").retrieve()` : appel `GET /orders`.
- [x] `@FeignClient(name = "orders", path = "/orders") interface OrdersClient { @GetMapping("/{id}") Order get(...); }` : appel `GET /orders/<wildcard>` depuis `OrdersClient.get`.
- [x] Dans un même dépôt Maven (nouvelle fixture `spring-services` : modules `orders-api`, contrôleur avec `@PostMapping("/{id}/pay") pay`, et `billing`, client `RestClient` et interface `@FeignClient`), l'appel `RestClient` atteint `OrderController.pay` et la méthode Feign atteint sa route, par des arêtes `http`.
- [x] Un `map.get("/x")` d'un fichier sans import Spring : aucun appel.

## Baseline

Après `e6588bd` : cargo 994/0 ; web 1417/0 (échecs web intermittents connus, optimiseur de disposition à horloge réelle).

## Seams

- **`JavaAdapter` par le contrat `LanguageAdapter`** (`extract` puis `http_calls`, comme les tests d'appels HTTP de `relief-lang-ts`) : `RestTemplate` (verbes par méthode, `exchange` avec `HttpMethod`), `RestClient`/`WebClient` (`.get().uri(...)`), `@FeignClient` (préfixe `path`, depuis la méthode de l'interface), gabarits `{id}` en substitution, URL absolue réduite à son chemin, aucun appel sans import Spring. Rate la liaison.
- **Cas d'usage `relief-app` sur la fixture Maven `spring-services`** (comme `cross_repo_spring.rs`, dans un seul dépôt) : les appels `RestClient` et Feign de `billing` atteignent les routes de `orders-api` par des arêtes `http`. Rate l'UI.

## Red

- Fichiers de test : `src/analysis/lang/relief-lang-java/tests/spring_clients.rs`, `src/app/relief-app/tests/spring_clients_one_repo.rs` ; fixture `tests/fixtures/spring-services/` (commit `init`, modules `orders-api` et `billing`)
- Lancer : `cargo test -p relief-lang-java --test spring_clients` ; `cargo test -p relief-app --test spring_clients_one_repo`
- En échec : 8 tests (les 2 tests « aucun appel sans import Spring » passent déjà, c'est attendu)
  - a_rest_template_get_for_object_is_a_get_with_a_wildcard — aucun appel (`http_calls` vide pour Java)
  - rest_template_verbs_follow_the_method_name — aucun appel
  - rest_template_exchange_takes_its_verb_from_http_method — aucun appel
  - a_rest_client_chain_gives_its_verb_and_uri — aucun appel, attendu `POST /orders/<wildcard>/pay`
  - a_web_client_absolute_url_keeps_its_path — aucun appel, attendu `GET /orders`
  - a_feign_method_is_a_call_with_the_client_path_prefix — aucun appel, attendu `GET /orders/<wildcard>` depuis `OrdersClient.get`
  - a_feign_method_without_path_prefix_uses_its_own_path — aucun appel
  - billing_calls_reach_the_orders_api_routes — 0 arête `http` au lieu de 2 (`PaymentGateway.charge` → `OrderController.pay`, `OrdersClient.get` → `OrderController.get`)

## Green

- Fichiers : src/analysis/lang/relief-lang-java/{Cargo.toml,src/lib.rs,src/link.rs,src/frameworks/mod.rs,src/frameworks/spring.rs}, Cargo.lock
- Changement : le module `spring` détecte `RestTemplate` (verbes, `exchange`), les chaînes `RestClient`/`WebClient` `.verbe().uri(...)` et les méthodes `@FeignClient` (préfixe `path`), seulement si un import des trois paquets clients est présent ; gabarits `{id}` en wildcard, URL absolue réduite à son chemin. `JavaAdapter` implémente `extract_indexed` et `http_calls` (version 2 → 3), `link` produit les arêtes `http` vers les routes du dépôt (comme `relief-lang-ts`) et `link_affected` tient compte des routes changées.
- Suite : cargo 1004/0 (baseline 994/0), web 1417/0 ; `just lint` propre.
- Questions ouvertes : `link_http` est dupliqué entre `relief-lang-ts` et `relief-lang-java` (à factoriser en review) ; un récepteur de type connu autre que `RestTemplate` écarte `put`/`delete`… (évite `map.put("/x")`).

## Review

- Verdict : fix first
- Must fix : `spring.rs` (`client_call`) accepte un récepteur de type inconnu, alors que le spec dit « un champ ou paramètre typé … désigne le client ; pas d'inférence au-delà ». `m.put("/x", v)` sur une variable locale, ou `this.cache.put("/x", v)`, dans un fichier qui importe un client Spring donne un faux appel PUT ou DELETE. Correction proposée : exiger un récepteur typé `RestTemplate` pour `put`, `delete`, `patch*` et `exchange`, garder `getFor*` et `postFor*` tolérants, et ajouter un test : `map.put("/x", v)` dans un fichier qui importe `org.springframework.web.client` ne donne aucun appel.
- Consider : `link_http` est copié entre `relief-lang-ts` et `relief-lang-java` (à extraire dans `relief-adapter-api` quand un troisième langage arrive) ; `TestRestTemplate` et les sous-classes sont écartés ; `.uri(…)` n'est pas vérifié sur le type du récepteur ; `HttpCall` pourrait passer en `pub(crate)`.
- Après correction (accord de l'utilisateur) : ship.

## Answer

- Construit : le module `spring` de `relief-lang-java` lit les appels HTTP dans un fichier qui importe `org.springframework.web.client`, `…reactive.function.client` ou `org.springframework.cloud.openfeign` : `RestTemplate` (verbe tiré du nom de la méthode, `exchange` avec `HttpMethod`), chaînes `RestClient`/`WebClient` `.verbe().uri(...)`, méthodes d'une interface `@FeignClient` (préfixe `path`, appel fait depuis la méthode de l'interface). Les gabarits `{id}` sont des substitutions ; une URL absolue est réduite à son chemin. `JavaAdapter` implémente `http_calls` ; `link` relie les appels aux routes du dépôt (comme `relief-lang-ts`) et `link_affected` suit les routes changées. Version de l'adapter Java 2 → 3. Fixture Maven `spring-services` (`orders-api`, `billing`).
- Correction de review : `put`, `delete`, `patch*` et `exchange` exigent un récepteur typé `RestTemplate` (champ, paramètre, variable locale, `this.champ`), comme le dit le spec ; `getFor*` et `postFor*`, assez spécifiques, restent acceptés sur tout récepteur. Test ajouté (`map.put`, `this.cache.delete` : aucun appel) ; deux sources de test déclarent maintenant le champ `RestTemplate` qu'elles utilisaient.
- Vérifié : `just test-summary` cargo 1005/0 (baseline 994/0) ; web 1416 à 1417 réussis selon le run, échecs intermittents connus sans lien avec ce ticket ; `just lint` ; `just docs-build` ; review « ship ».
- Doc : `map` (FR, EN) : appels Java reconnus.
- Suivis (Consider) : `link_http` copié entre `relief-lang-ts` et `relief-lang-java` (à extraire dans `relief-adapter-api` au troisième langage) ; `TestRestTemplate` et sous-classes écartés pour `put`/`delete`/`exchange` ; `.uri(…)` non vérifié sur le type du récepteur ; `HttpCall` pourrait passer en `pub(crate)`.
