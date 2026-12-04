# Spec : autres langages (L)

Status: ready-for-agent
Date: 2026-11-18

## But

Valider que le modèle et le contrat `LanguageAdapter` tiennent pour un second langage (`docs/product/BRAINSTORM.md`, roadmap v2), sans toucher au moteur de diff, à `relief-app` ni à l'UI (hors l'enregistrement de l'adapter dans la composition root).

## Décisions

- Second langage : **Python** (le plus courant après TS dans les dépôts visés ; Go ensuite).
- Même structure que `relief-lang-ts` : requêtes `.scm`, `index_file`, comparateur de signatures ; detector `pyproject.toml` (Poetry, uv, setuptools) pour les packages.
- Si le moteur de diff ou l'UI doit changer pour Python, c'est un défaut du contrat : le corriger dans le contrat, pas par un cas particulier.

## Java (2026-12-04)

Demandé le 2026-12-04 : lire les dépôts Java, Spring Boot en tête. Même règle que pour Python : si le diff, `relief-app` ou l'UI doit changer, c'est un défaut du contrat.

### Décisions

- Crate `relief-lang-java` (tree-sitter-java), même structure que `relief-lang-python` : requêtes `.scm`, `index_file`, comparateur de signatures ; `LanguageAdapter` de nom `java`, extension `java` ; déclaré à la composition root (`relief-desktop`). Ne dépend ni de `relief-index` ni de `relief-app`.
- **Symboles** : classes, interfaces, enums, records, annotations (`@interface`) au niveau du fichier ; méthodes et constructeurs en `Type.methode` (`Type.Type` pour un constructeur ; type imbriqué : `Outer.Inner.methode`). Sous-genres `class`, `interface`, `enum`, `record`, `method`, `constructor`. Visibilité : `public` et `protected` sont publics, le reste (paquet, `private`) est interne ; un membre d'interface sans modificateur est public.
- **Surcharges** : la première déclaration garde `Type.methode`, les suivantes prennent un suffixe d'ordre dans le fichier (forme exacte selon la grammaire des ids de `relief-model`). Limite connue : réordonner deux surcharges se lit comme deux modifications.
- **Signature** : en-tête sur une ligne, sans corps ni annotations (`public Money total(List<Item> items, String currency) throws X`). Comparateur positionnel (Java n'a ni noms à l'appel ni défauts) : paramètre ajouté, retiré, type changé, type de retour changé, `throws` élargi, visibilité réduite = cassant ; visibilité élargie, `throws` réduit, renommage d'un paramètre = compatible.
- **Imports et résolution** : la racine de source d'un fichier est son chemin moins le chemin de son `package` (`src/main/java/com/acme/Foo.java` + `package com.acme;` → `src/main/java`). `import a.b.C;` se résout vers `<racine>/a/b/C.java` dans une des racines connues du dépôt ; `import a.b.*;` vers les fichiers du dossier ; `import static a.b.C.m;` vers `C`. Un import sans fichier est externe (`pkg:external/<groupe>` : les deux premiers segments, `org.springframework`), `java.*` et `javax.*` compris, comme la stdlib Python.
- **Même paquet** : un type du même paquet utilisé sans import est résolu vers son fichier (même dossier de la même racine).
- **Références et appels** : `extends`, `implements`, types des champs, paramètres, retours et `new T()` donnent des `References` ; `m()`, `this.m()`, `T.m()` (statique) et `champ.m()` quand le type du champ ou du paramètre est connu donnent des `Calls`. Pas d'inférence de `var` ni de lambdas.
- **Hashes** : `content_hash` et `signature_hash` sur les tokens, comme TS et Python (le reformatage seul reste du format).
- **Detector Maven et Gradle** dans `relief-detect` : `pom.xml` (un système par `<module>`, ou le projet seul ; `artifactId` pour le nom ; `<dependency>` vers un autre module = dépendance entre systèmes, sinon externe `groupId`) et Gradle (`settings.gradle[.kts]` : `include(...)` ; `build.gradle[.kts]` : `implementation(project(":x"))` entre systèmes, `"g:a:v"` externe). Pas d'évaluation de script Gradle : lecture textuelle des formes courantes. Inséré avant le generic dans `default_detectors()`.
- Modules : dans un système Maven ou Gradle, les modules sont les paquets Java (dossiers sous la racine de source), label par le chemin comme D03.

### Hors périmètre

- Kotlin, Scala, Groovy (fichiers `.kt` restent des fichiers sans symboles).
- Lombok et les symboles générés, `var`, lambdas et références de méthode (`Foo::bar`) comme appels, génériques dans la résolution.
- Profils Maven, BOM et versions, `buildSrc` et plugins Gradle.
