//! Seam 1 of ticket H06: Spring HTTP clients in the Java adapter, read through the
//! `LanguageAdapter` contract (`extract_indexed` then `http_calls`). `RestTemplate`, `RestClient`,
//! `WebClient` and `@FeignClient` interfaces give `HttpCallSite`s of the enclosing symbol; `{id}`
//! templates are substitutions; an absolute URL keeps its path; no call without a Spring import.

use relief_adapter_api::{HttpCallSite, LanguageAdapter, PATH_WILDCARD};
use relief_lang_java::JavaAdapter;
use relief_model::{Node, NodeId, NodeKind, Visibility};

const PATH: &str = "src/main/java/shop/Client.java";

fn file_node() -> Node {
    Node {
        id: NodeId::package("shop").file(PATH),
        kind: NodeKind::File,
        subkind: "file".to_owned(),
        parent: Some(NodeId::package("shop")),
        lang: Some("java".to_owned()),
        span: None,
        visibility: Visibility::Public,
        content_hash: String::new(),
        signature_hash: None,
        metrics: None,
        path: None,
        route: None,
        entry: false,
        entry_type: None,
        child_count: None,
        is_test: false,
        branch: None,
        labels: None,
    }
}

/// `(calling symbol, verb, path)` of every call found in `source`.
fn calls(source: &str) -> Vec<(String, Option<String>, String)> {
    let adapter = JavaAdapter::new();
    let node = file_node();
    let (_, index) = adapter.extract_indexed(&node, source.as_bytes());
    adapter
        .http_calls(&node, index.as_deref())
        .into_iter()
        .map(|HttpCallSite { from, verb, path }| {
            let from = from.to_string();
            let sym = from.rsplit("::sym:").next().unwrap().to_owned();
            (sym, verb, path)
        })
        .collect()
}

fn c(sym: &str, verb: &str, path: &str) -> (String, Option<String>, String) {
    (
        sym.to_owned(),
        Some(verb.to_owned()),
        path.replace('*', &PATH_WILDCARD.to_string()),
    )
}

fn client(imports: &str, body: &str) -> String {
    format!("package shop;\n\n{imports}\n\npublic class Client {{\n{body}\n}}\n")
}

const REST: &str = "import org.springframework.web.client.RestClient;\nimport org.springframework.web.client.RestTemplate;";
const WEB: &str = "import org.springframework.web.reactive.function.client.WebClient;";

#[test]
fn a_rest_template_get_for_object_is_a_get_with_a_wildcard() {
    let src = client(
        REST,
        "    Order load(String id) {\n        return restTemplate.getForObject(\"/orders/{id}\", Order.class, id);\n    }",
    );
    assert_eq!(calls(&src), vec![c("Client.load", "GET", "/orders/*")]);
}

#[test]
fn rest_template_verbs_follow_the_method_name() {
    let src = client(
        REST,
        "    private RestTemplate restTemplate;\n    void run() {\n        restTemplate.postForObject(\"/a\", body, String.class);\n        restTemplate.put(\"/b\", body);\n        restTemplate.delete(\"/c\");\n    }",
    );
    assert_eq!(
        calls(&src),
        vec![
            c("Client.run", "POST", "/a"),
            c("Client.run", "PUT", "/b"),
            c("Client.run", "DELETE", "/c"),
        ]
    );
}

#[test]
fn rest_template_exchange_takes_its_verb_from_http_method() {
    let src = client(
        REST,
        "    private RestTemplate restTemplate;\n    void run() {\n        restTemplate.exchange(\"/orders\", HttpMethod.PATCH, entity, String.class);\n    }",
    );
    assert_eq!(calls(&src), vec![c("Client.run", "PATCH", "/orders")]);
}

#[test]
fn a_rest_client_chain_gives_its_verb_and_uri() {
    let src = client(
        REST,
        "    void pay(String id) {\n        restClient.post().uri(\"/orders/{id}/pay\", id).retrieve().toBodilessEntity();\n    }",
    );
    assert_eq!(calls(&src), vec![c("Client.pay", "POST", "/orders/*/pay")]);
}

#[test]
fn a_web_client_absolute_url_keeps_its_path() {
    let src = client(
        WEB,
        "    void list() {\n        webClient.get().uri(\"http://api/orders\").retrieve().bodyToMono(String.class);\n    }",
    );
    assert_eq!(calls(&src), vec![c("Client.list", "GET", "/orders")]);
}

#[test]
fn a_feign_method_is_a_call_with_the_client_path_prefix() {
    let src = "package shop;\n\nimport org.springframework.cloud.openfeign.FeignClient;\nimport org.springframework.web.bind.annotation.GetMapping;\n\n@FeignClient(name = \"orders\", path = \"/orders\")\npublic interface OrdersClient {\n    @GetMapping(\"/{id}\")\n    Order get(String id);\n}\n";
    assert_eq!(calls(src), vec![c("OrdersClient.get", "GET", "/orders/*")]);
}

#[test]
fn a_feign_method_without_path_prefix_uses_its_own_path() {
    let src = "package shop;\n\nimport org.springframework.cloud.openfeign.FeignClient;\nimport org.springframework.web.bind.annotation.PostMapping;\n\n@FeignClient(name = \"orders\")\npublic interface OrdersClient {\n    @PostMapping(\"/orders\")\n    void create(Order o);\n}\n";
    assert_eq!(
        calls(src),
        vec![c("OrdersClient.create", "POST", "/orders")]
    );
}

#[test]
fn a_get_on_a_map_without_a_spring_import_is_no_call() {
    let src = client(
        "import java.util.Map;",
        "    Object read(Map<String, Object> map) {\n        return map.get(\"/x\");\n    }",
    );
    assert_eq!(calls(&src), vec![]);
}

#[test]
fn rest_client_code_without_the_spring_import_is_no_call() {
    let src = client(
        "",
        "    void pay(String id) {\n        restClient.post().uri(\"/orders/{id}/pay\", id).retrieve();\n    }",
    );
    assert_eq!(calls(&src), vec![]);
}

#[test]
fn put_and_delete_on_a_receiver_not_typed_rest_template_are_no_call() {
    let src = client(
        REST,
        "    private final Cache cache;\n    void run(Map<String, Object> v) {\n        Map<String, Object> map = new HashMap<>();\n        map.put(\"/x\", v);\n        this.cache.delete(\"/x\");\n    }",
    );
    assert_eq!(calls(&src), vec![]);
}
