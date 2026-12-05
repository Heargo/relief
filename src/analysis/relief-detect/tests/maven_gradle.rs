//! Seam 1 of ticket L03: the Maven and Gradle detectors on an in-memory tree. Expected contract
//! (to be implemented by green): `relief_detect::MavenDetector` (named `"maven"`) and
//! `relief_detect::GradleDetector` (named `"gradle"`) implementing `Detector`, answering `None`
//! without `pom.xml` / `settings.gradle[.kts]`; one system per module (`pkg:<artifactId>` or
//! `pkg:<module name>`), a `DependsOn` edge between sibling modules, and to
//! `pkg:external/<groupId>` for any other dependency. Both come before the generic detector in
//! `default_detectors()`.

use relief_adapter_api::Detector;
use relief_detect::{Detection, GradleDetector, MavenDetector, default_detectors};
use relief_model::{EdgeKind, NodeKind};

fn run_with(detector: &dyn Detector, tree: &[(&str, &str)]) -> Option<Detection> {
    let paths: Vec<&str> = tree.iter().map(|(p, _)| *p).collect();
    let read = |path: &str| {
        tree.iter()
            .find(|(c, _)| *c == path)
            .map(|(_, content)| content.as_bytes().to_vec())
    };
    detector.detect("shop", &paths, &read)
}

fn maven(tree: &[(&str, &str)]) -> Option<Detection> {
    run_with(&MavenDetector::new(), tree)
}

fn gradle(tree: &[(&str, &str)]) -> Option<Detection> {
    run_with(&GradleDetector::new(), tree)
}

fn ids(d: &Detection, keep: impl Fn(NodeKind) -> bool) -> Vec<String> {
    let mut ids: Vec<String> = d
        .nodes
        .iter()
        .filter(|n| keep(n.kind))
        .map(|n| n.id.to_string())
        .collect();
    ids.sort();
    ids
}

fn systems(d: &Detection) -> Vec<String> {
    ids(d, |k| matches!(k, NodeKind::Service | NodeKind::Package))
}

fn externals(d: &Detection) -> Vec<String> {
    ids(d, |k| k == NodeKind::External)
}

fn depends_on(d: &Detection) -> Vec<(String, String)> {
    let mut found: Vec<_> = d
        .edges
        .iter()
        .filter(|e| e.kind == EdgeKind::DependsOn)
        .map(|e| (e.from.to_string(), e.to.to_string()))
        .collect();
    found.sort();
    found
}

fn pair(a: &str, b: &str) -> (String, String) {
    (a.to_owned(), b.to_owned())
}

const ROOT_POM: &str = "<project><groupId>com.acme</groupId><artifactId>shop</artifactId><packaging>pom</packaging><modules><module>shop-core</module><module>shop-api</module></modules></project>";
const CORE_POM: &str = "<project><parent><groupId>com.acme</groupId><artifactId>shop</artifactId></parent><artifactId>shop-core</artifactId></project>";
const API_POM: &str = "<project><parent><groupId>com.acme</groupId><artifactId>shop</artifactId></parent><artifactId>shop-api</artifactId><dependencies><dependency><groupId>com.acme</groupId><artifactId>shop-core</artifactId></dependency><dependency><groupId>org.springframework</groupId><artifactId>spring-web</artifactId></dependency></dependencies></project>";

#[test]
fn a_tree_without_pom_is_not_for_the_maven_detector() {
    assert!(maven(&[("build.gradle", ""), ("main.py", "x = 1\n")]).is_none());
}

#[test]
fn a_tree_without_settings_is_not_for_the_gradle_detector() {
    assert!(gradle(&[("pom.xml", ROOT_POM), ("main.py", "x = 1\n")]).is_none());
}

#[test]
fn a_two_module_pom_is_two_systems_linked_by_their_dependency() {
    let d = maven(&[
        ("pom.xml", ROOT_POM),
        ("shop-core/pom.xml", CORE_POM),
        ("shop-api/pom.xml", API_POM),
        (
            "shop-core/src/main/java/com/acme/Core.java",
            "package com.acme;\n",
        ),
    ])
    .expect("detected");
    assert_eq!(d.detector, "maven");
    assert_eq!(systems(&d), vec!["pkg:shop-api", "pkg:shop-core"]);
    assert_eq!(externals(&d), vec!["pkg:external/org.springframework"]);
    assert_eq!(
        depends_on(&d),
        vec![
            pair("pkg:shop-api", "pkg:external/org.springframework"),
            pair("pkg:shop-api", "pkg:shop-core"),
        ]
    );
}

#[test]
fn nested_maven_modules_are_found_recursively() {
    let d = maven(&[
        (
            "pom.xml",
            "<project><artifactId>shop</artifactId><modules><module>services</module></modules></project>",
        ),
        (
            "services/pom.xml",
            "<project><artifactId>services</artifactId><modules><module>billing</module></modules></project>",
        ),
        (
            "services/billing/pom.xml",
            "<project><artifactId>billing</artifactId></project>",
        ),
    ])
    .expect("detected");
    assert!(
        systems(&d).contains(&"pkg:billing".to_owned()),
        "{:?}",
        systems(&d)
    );
}

#[test]
fn a_pom_without_modules_is_a_single_system() {
    let d = maven(&[
        (
            "pom.xml",
            "<project><groupId>com.acme</groupId><artifactId>solo</artifactId><dependencies><dependency><groupId>junit</groupId><artifactId>junit</artifactId></dependency></dependencies></project>",
        ),
        ("src/main/java/com/acme/Solo.java", "package com.acme;\n"),
    ])
    .expect("detected");
    assert_eq!(systems(&d), vec!["pkg:solo"]);
    assert_eq!(externals(&d), vec!["pkg:external/junit"]);
    assert_eq!(depends_on(&d), vec![pair("pkg:solo", "pkg:external/junit")]);
}

#[test]
fn a_kotlin_dsl_build_is_one_system_per_included_project() {
    let d = gradle(&[
        ("settings.gradle.kts", "rootProject.name = \"shop\"\ninclude(\"app\", \"lib\")\n"),
        (
            "app/build.gradle.kts",
            "dependencies {\n    implementation(project(\":lib\"))\n    implementation(\"org.springframework:spring-web:6.1.0\")\n}\n",
        ),
        ("lib/build.gradle.kts", "plugins { java }\n"),
    ])
    .expect("detected");
    assert_eq!(d.detector, "gradle");
    assert_eq!(systems(&d), vec!["pkg:app", "pkg:lib"]);
    assert_eq!(externals(&d), vec!["pkg:external/org.springframework"]);
    assert_eq!(
        depends_on(&d),
        vec![
            pair("pkg:app", "pkg:external/org.springframework"),
            pair("pkg:app", "pkg:lib"),
        ]
    );
}

#[test]
fn a_groovy_build_reads_quoted_includes_and_colon_prefixed_projects() {
    let d = gradle(&[
        ("settings.gradle", "include 'app'\ninclude ':lib'\n"),
        (
            "app/build.gradle",
            "dependencies {\n    implementation project(':lib')\n    testImplementation 'junit:junit:4.13'\n}\n",
        ),
        ("lib/build.gradle", "apply plugin: 'java'\n"),
    ])
    .expect("detected");
    assert_eq!(systems(&d), vec!["pkg:app", "pkg:lib"]);
    assert_eq!(externals(&d), vec!["pkg:external/junit"]);
    assert_eq!(
        depends_on(&d),
        vec![
            pair("pkg:app", "pkg:external/junit"),
            pair("pkg:app", "pkg:lib"),
        ]
    );
}

#[test]
fn the_default_chain_tries_maven_and_gradle_before_the_generic_detector() {
    let maven_tree = [
        ("pom.xml", ROOT_POM),
        ("shop-core/pom.xml", CORE_POM),
        ("shop-api/pom.xml", API_POM),
    ];
    let gradle_tree = [
        ("settings.gradle", "include 'app'\n"),
        ("app/build.gradle", ""),
    ];
    for (tree, expected) in [(&maven_tree[..], "maven"), (&gradle_tree[..], "gradle")] {
        let paths: Vec<&str> = tree.iter().map(|(p, _)| *p).collect();
        let read = |path: &str| {
            tree.iter()
                .find(|(c, _)| *c == path)
                .map(|(_, c)| c.as_bytes().to_vec())
        };
        let d = default_detectors()
            .iter()
            .find_map(|d| d.detect("shop", &paths, &read))
            .unwrap();
        assert_eq!(d.detector, expected);
    }
}
