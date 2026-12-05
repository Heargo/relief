# L02 Adapter Java

Status: resolved
Type: task
Blocked by: L01
UI: non
Doc: docs/user `about` (langages supportés : Java et ses limites)

Spec: `../spec.md` (Java : Décisions, sauf le detector)

## Comportement

- Crate `relief-lang-java` (tree-sitter-java) qui implémente `LanguageAdapter` (nom `java`, extension `java`), sur le modèle de `relief-lang-python`, et déclaré à la composition root.
- Symboles : types de haut niveau et imbriqués, méthodes et constructeurs `Type.methode`, sous-genres, visibilité, surcharges suffixées dans l'ordre du fichier.
- Imports : simples, `*`, `static` ; racine de source déduite du `package` ; types du même paquet sans import ; externes `pkg:external/<deux premiers segments>`.
- Refs : `extends`/`implements`, types de champs, paramètres, retours, `new T()` ; appels `m()`, `this.m()`, `T.m()`, `champ.m()` au type connu.
- `content_hash`/`signature_hash` sur les tokens ; comparateur positionnel (paramètre ajouté/retiré/retypé, retour, `throws` élargi, visibilité réduite = cassant).

## Critères d'acceptation

- [x] Fixture `java-shop` (Maven ou dossier simple : le detector est L03) avec une PR `feat/currency` : `PriceCalculator.total` gagne `String currency` et `Money` passe de `com.acme.shop.core` à `com.acme.shop.core.money`. `Session::diff` trouve la signature cassante (raison littérale) et le déplacement (snapshot `insta`).
- [x] Deux surcharges `total(List)` et `total(List, String)` donnent deux nœuds distincts.
- [x] Un reformatage seul d'un fichier Java est classé format seul.
- [x] Aucune modification de `relief-diff`, de `relief-app/src` ni de `src/ui/` (hors l'enregistrement à la composition root).

## Baseline

Après `7c073bb` : cargo 915/0 ; web 1417/0 (deux tests web intermittents connus : `diff-panel-note-line`, environ 1 run sur 4).

## Seams

- **Fonctions publiques de `relief-lang-java` (l'adapter, sans git)**, comme les tests de `relief-lang-python` : symboles (sous-genres, `Type.methode`, constructeurs, imbriqués, visibilité, surcharges suffixées), imports (simples, `*`, `static`, racine déduite du `package`, même paquet, externes), refs (`extends`/`implements`, types, `new`, appels `m()`/`this.m()`/`T.m()`/`champ.m()`), `content_hash`/`signature_hash` (reformatage = même hash), comparateur positionnel. Rate l'enregistrement et le diff de bout en bout.
- **Cas d'usage `Session::diff` de `relief-app` sur la fixture `java-shop`** (adapter déclaré comme à la composition root, comme `python_diff.rs`) : signature cassante de `PriceCalculator.total` (raison littérale), déplacement de `Money` (snapshot `insta`), reformatage seul. Rate les cas limites de l'adapter.

## Red

- Fichiers de test : `src/analysis/lang/relief-lang-java/tests/{symbols,imports,link,refs,signature_compare,content_hash}.rs`, `src/app/relief-app/tests/java_diff.rs`, fixture `tests/fixtures/java-shop` (commits `base`, `signature` sur `feat/currency`, `move`, `reformat`) ; squelette `src/analysis/lang/relief-lang-java/{Cargo.toml,src/lib.rs}` (lib vide) et dev-dependency `relief-lang-java` de `relief-app`.
- Lancer : `cargo test -p relief-lang-java && cargo test -p relief-app --test java_diff`
- En échec : tous les tests (48 dans le crate, 4 dans `java_diff`) — `JavaAdapter`, `FileIndex` et `Symbol` n'existent pas dans `relief_lang_java` (erreur de compilation E0432 sur l'import).
- Choix de forme que le green doit suivre (ils sont dans les en-têtes de tests) : suffixe de surcharge `#<n>` (`PriceCalculator.total#2`, `Cart.Cart#2`) ; `Import { specifier, names }` = `a.b.C`/`["C"]`, `a.b`/`["*"]`, `a.b.C`/`["m"]` (static) ; les arêtes `imports` visent le nœud fichier, les refs et appels visent le symbole (`…Money.java::sym:Money`, `…Repo.java::sym:Repo.save`) ; `extends`/`implements` sont des `References` ; la raison d'un `throws` élargi n'est pas imposée (pas de variante dédiée dans `SignatureReason`).
- Snapshot `java_shop_diff` : pas encore écrit (il dépend de l'adapter) ; le green le génère, le relit à la main et le commite.

## Green

- Fichiers : `src/analysis/lang/relief-lang-java/{Cargo.toml,src/lib.rs,src/compare.rs,src/refs.rs,src/link.rs}`, `src/interfaces/relief-desktop/{Cargo.toml,src/main.rs}`, `src/app/relief-app/tests/snapshots/java_diff__java_shop_diff.snap`
- Changement : `JavaAdapter` (tree-sitter-java) parcourt l'arbre directement (pas de `.scm`) : symboles `Type.methode` et `#<n>` pour les surcharges, signature en une ligne sans annotations, hashes sur les tokens, refs/appels (champs et paramètres typés), comparateur positionnel. `link` déduit la racine de source du `package`, résout les imports par suffixe de chemin sur toutes les racines du dépôt, les types du même paquet, et les externes `pkg:external/<2 segments>`. Adapter déclaré à la composition root.
- Snapshot `java_shop_diff` relu : `PriceCalculator.total` modifié, signature cassante `paramRequiredAdded` (`currency`) ; `Money` et ses 3 symboles `moved` (`core` vers `core/money`), rename de fichier détecté ; arêtes `imports` de `PriceCalculator` et `Checkout` déplacées (ajoutées vers `core/money/Money.java`, retirées de `core/Money.java`), arêtes `references` vers `Money` marquées `moved` ; `Item.java` dans `formatOnlyPaths` seulement, sans nœud modifié ; aucun symbole inattendu.
- Suite : cargo 967/0 (baseline 915/0, +48 crate, +4 `java_diff`) ; web 1417/0 ; `just lint` propre ; aucun fichier de test modifié.
- Questions ouvertes : `@interface` reçoit le sous-genre `interface` (la spec ne liste pas `annotation`) ; un `throws` élargi est breaking avec la raison `Unspecified` ; la résolution d'un import scanne les chemins `.java` du dépôt par fichier lié (coût O(fichiers) par fichier, à surveiller sur de gros dépôts).

## Answer

- Construit : crate `relief-lang-java` (tree-sitter-java, parcours direct de l'arbre, sans `.scm`) qui implémente `LanguageAdapter` (`java`, `.java`) : types de haut niveau et imbriqués, méthodes et constructeurs `Type.methode`, surcharges suffixées `#<n>` dans l'ordre du fichier, visibilité (`public`/`protected` publics, membres d'interface publics) ; imports simples, `*` et `static`, racine de source déduite du `package`, types du même paquet, externes `pkg:external/<deux segments>` ; références (`extends`/`implements`, types, `new`) et appels (`m()`, `this.m()`, `T.m()`, champ ou paramètre typé) ; hashes sur les tokens ; comparateur positionnel. Déclaré à la composition root (`relief-desktop`). Fixture `java-shop` (PR `feat/currency` : `total` gagne `currency`, `Money` passe dans `core.money`, `Item.java` reformaté).
- Décisions : `@interface` a le sous-genre `interface` ; un `throws` élargi est cassant avec la raison `Unspecified` (pas de variante dédiée dans `SignatureReason`).
- Critère « aucune modification » : rien dans `relief-diff`, `relief-app/src` ni `src/ui/` ; hors du nouveau crate, des tests et de la fixture : la composition root (une ligne et sa dépendance), la dev-dependency de `relief-app`, `Cargo.lock`.
- Vérifié : `just test-summary` cargo 967/0 (baseline 915/0), web 1417/0 ; `just lint` ; `just docs-build` ; snapshot `java_shop_diff` relu ; review « ship ». La dépendance `streaming-iterator` inutilisée relevée par la review est retirée.
- Doc : `about` (FR, EN) : ligne Java du tableau, comparaison positionnelle, limites connues.
- Suivis (Consider) : la résolution d'un import parcourt tous les chemins `.java` pour chaque fichier (O(fichiers) par fichier ; un index par nom à construire une fois, à mesurer sur un gros dépôt) ; `BUILTIN_TYPES` écrit à la main et court ; `Walker::visit_type` chargé.
