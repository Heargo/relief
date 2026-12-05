# L03 Detector Maven et Gradle

Status: resolved
Type: task
Blocked by: L02
UI: non
Doc: docs/user `about` (projets reconnus : Maven, Gradle)

Spec: `../spec.md` (Java : Detector Maven et Gradle, Modules)

## Comportement

- `MavenDetector` : `pom.xml` racine ; un système par `<module>` (récursif), nommé par `artifactId` ; une dépendance vers l'`artifactId` d'un autre module donne une dépendance entre systèmes, les autres sont externes (`pkg:external/<groupId>`).
- `GradleDetector` : `settings.gradle` ou `settings.gradle.kts`, `include("a", ":b:c")` et `include 'a'` ; dans chaque `build.gradle[.kts]`, `project(":x")` = dépendance entre systèmes, `"g:a:v"` = externe `g`. Lecture textuelle, pas d'évaluation.
- Dans un système Java, les modules sont les paquets (dossiers sous `src/main/java` et `src/test/java`), label par le chemin.
- Les deux avant le generic dans `default_detectors()`.

## Critères d'acceptation

- [x] Un `pom.xml` à deux modules dont l'un dépend de l'autre : deux systèmes et une dépendance entre eux, plus les externes.
- [x] Un projet Gradle Kotlin DSL `include("app", "lib")` avec `implementation(project(":lib"))` : idem.
- [x] Un `pom.xml` sans `<modules>` : un seul système.
- [x] Sur une fixture Maven multimodule `java-modules` (`java-shop` reste un dossier simple, pour garder le snapshot de L02) : l'import `com.acme.shop.core.PriceCalculator` de `shop-api` est une arête entre les systèmes `shop-api` et `shop-core`.

## Baseline

Après le commit de L02 : cargo 967/0 ; web 1417/0.

## Seams

- **`MavenDetector` et `GradleDetector` sur un arbre en mémoire** (comme `relief-detect/tests/pyproject.rs`) : systèmes par module, noms, dépendances entre systèmes, externes, `pom.xml` sans modules, Groovy et Kotlin DSL, présence dans `default_detectors()` avant le generic. Rate l'indexation et les arêtes.
- **Cas d'usage `relief-app` (snapshot) sur la fixture Maven multimodule `java-modules`** (adapter Java déclaré) : deux systèmes, modules par paquet Java, l'import de `shop-api` vers `shop-core` est une arête entre systèmes. Rate Gradle de bout en bout (couvert par le premier seam).

## Red

- Fichiers de test : `src/analysis/relief-detect/tests/maven_gradle.rs`, `src/app/relief-app/tests/java_modules.rs`, fixture `tests/fixtures/java-modules/` (nouvelle ; `java-shop` intact)
- Lancer : `cargo test -p relief-detect --test maven_gradle` ; `cargo test -p relief-app --test java_modules`
- En échec : 11 tests
  - maven_gradle.rs (7 tests, le fichier ne compile pas) — `relief_detect::MavenDetector` et `GradleDetector` n'existent pas
    - a_tree_without_pom_is_not_for_the_maven_detector
    - a_tree_without_settings_is_not_for_the_gradle_detector
    - a_two_module_pom_is_two_systems_linked_by_their_dependency
    - nested_maven_modules_are_found_recursively
    - a_pom_without_modules_is_a_single_system
    - a_kotlin_dsl_build_is_one_system_per_included_project
    - a_groovy_build_reads_quoted_includes_and_colon_prefixed_projects
    - the_default_chain_tries_maven_and_gradle_before_the_generic_detector
  - java_modules.rs (3 tests)
    - each_maven_module_is_a_system — pas de nœud `pkg:shop-api` (le generic répond)
    - java_packages_are_the_modules_of_a_system — aucun module de paquet Java rattaché à un système
    - the_import_of_shop_core_by_shop_api_is_an_edge_between_the_two_systems — l'arête existe entre fichiers mais sous `pkg:java-modules/...`, pas sous `pkg:shop-api`/`pkg:shop-core`, et pas de `dependsOn` entre systèmes
- Note : pas de snapshot insta pour le seam 2 (contenu non relisable avant le green) ; assertions explicites à la place.

## Green

- Fichiers : `src/analysis/relief-detect/src/maven.rs`, `src/analysis/relief-detect/src/gradle.rs` (nouveaux), `src/analysis/relief-detect/src/lib.rs`, `src/analysis/relief-detect/src/pyproject.rs`
- Changement : `MavenDetector` (pom racine, modules récursifs, systèmes feuilles nommés par `artifactId`, dépendances internes ou `pkg:external/<groupId>`) et `GradleDetector` (`include` de settings, `project(":x")`, coordonnées `g:a:v`), lecture textuelle. Ils réutilisent `build` de pyproject (désormais `pub(crate)`, paramétré par le nom du detector) : les paquets Java sortent des dossiers via `Folders`, sans connaissance de Java. Chaîne par défaut : workspaces, pyproject, maven, gradle, generic.
- Suite : `maven_gradle` 8/8 ; `java_modules` 2/3 ; `test-summary` cargo : 1 échec (java_modules), web 1417/0 au second passage (1 échec transitoire au premier) ; lint propre.
- Questions ouvertes : le test `the_import_of_shop_core_by_shop_api_is_an_edge_between_the_two_systems` (java_modules.rs) filtre `e["kind"] == "dependsOn"`, mais le JSON sérialise `depends_on` (arête `pkg:shop-api` -> `pkg:shop-core` bien présente, vérifié). Le test doit utiliser `"depends_on"` ; je ne l'ai pas modifié.

## Review

- Verdict : ship
- Must fix : aucun.
- Consider : `ends_with("project")` acceptait `subproject(` (corrigé par l'orchestrateur, voir Answer) ; deux projets Gradle `:a:core` et `:b:core` ont le même nom ; clé de projet écrite deux fois dans `gradle.rs` ; `maven.rs` ne gère ni les commentaires XML ni les balises avec attributs (un `<module>` commenté compte) ; pom feuille sans `artifactId` non testé ; `build` et `Project` partagés mais rangés dans `pyproject.rs`.

## Answer

- Construit : `MavenDetector` (`pom.xml` racine, modules récursifs, un système par module feuille nommé par `artifactId`, dépendances entre modules ou externes `pkg:external/<groupId>` ; pom sans modules = un système) et `GradleDetector` (`settings.gradle[.kts]`, `include`, `project(":x")` entre systèmes, `"g:a:v"` externe), lecture textuelle. Ils réutilisent `build` de `pyproject.rs` (passé en `pub(crate)`, paramétré par le nom du detector) : les paquets Java sont les dossiers sous la racine de source, sans connaissance de Java dans le detector. Chaîne par défaut : workspaces, pyproject, maven, gradle, generic. Fixture `java-modules` (Maven, `shop-api` → `shop-core`).
- Corrections de l'orchestrateur : le test rouge `java_modules.rs` attendait `"dependsOn"` alors que `EdgeKind` se sérialise en `snake_case` (`"depends_on"`) ; `names_a_project` ne reconnaît plus `subproject(` ni `myproject(` (test unitaire dans `gradle.rs`).
- Vérifié : `maven_gradle` 8/8, `java_modules` 3/3, `java_diff` inchangé ; `just test-summary` cargo 979/0 (baseline 967/0) ; web 1416 à 1417 réussis selon le run, échecs intermittents sans lien avec ce ticket (optimiseur de disposition à horloge réelle dans d'autres specs) ; `just lint` ; `just docs-build` ; review « ship ».
- Doc : `about` (FR, EN) : colonne Packages de Java, Maven et Gradle comme systèmes, paquets comme modules.
