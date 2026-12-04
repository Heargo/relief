# L03 Detector Maven et Gradle

Status: ready-for-agent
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

- [ ] Un `pom.xml` à deux modules dont l'un dépend de l'autre : deux systèmes et une dépendance entre eux, plus les externes.
- [ ] Un projet Gradle Kotlin DSL `include("app", "lib")` avec `implementation(project(":lib"))` : idem.
- [ ] Un `pom.xml` sans `<modules>` : un seul système.
- [ ] Sur `java-shop` passé en Maven multimodule : l'import `com.acme.shop.core.PriceCalculator` de `shop-api` est une arête entre les systèmes `shop-api` et `shop-core`.
