//! Seam 2 of ticket N11: the detached panel windows, on the native side.
//!
//! API expected:
//! - commands `open_panel_window { panel, title, geometry }` (`panel` is `journey` or
//!   `inspector`; `geometry` is null or `{ x?, y?, width, height }`), `close_panel_window
//!   { panel }` and `focus_panel_window { panel }`; the window is labelled `panel-<panel>`;
//!   an unknown panel is `bad_request`;
//! - (closing the `main` window destroys the detached windows: e2e only, the mock emits no
//!   `Destroyed` event);
//! - the capabilities (`capabilities/*.json`) cover the labels `panel-journey` and
//!   `panel-inspector` with the commands a panel reads and the events `ui-state` / `ui-intent`
//!   need (`core:event:allow-listen`, `allow-emit`, `allow-unlisten`), and the main window may
//!   call the three new commands.

use std::path::Path;
use std::sync::Arc;

use relief_app::{RangeSpec, Session, SessionOptions};
use relief_detect::default_detectors;
use relief_fixtures::Fixture;
use relief_lang_ts::TsAdapter;
use serde_json::{Value, json};
use tauri::test::{INVOKE_KEY, MockRuntime, mock_builder, mock_context, noop_assets};
use tauri::webview::InvokeRequest;
use tauri::{Manager, WebviewWindow, WebviewWindowBuilder};
use tempfile::TempDir;

struct Harness {
    _dir: TempDir,
    app: tauri::App<MockRuntime>,
    window: WebviewWindow<MockRuntime>,
}

fn harness() -> Harness {
    let dir = TempDir::new().unwrap();
    let path = dir.path().join("acme");
    Fixture::load("acme-shop").unwrap().build(&path).unwrap();
    let session = Arc::new(
        Session::open(
            &path,
            SessionOptions {
                data_dir: None,
                range: Some(RangeSpec::parse("main...feat/promo-codes").unwrap()),
                detectors: default_detectors(),
                adapters: vec![Box::new(TsAdapter::new())],
            },
        )
        .unwrap(),
    );
    let builder = mock_builder()
        .register_uri_scheme_protocol("http", |_, _| tauri::http::Response::new(Vec::new()));
    let app = relief_desktop::register(builder, session)
        .build(mock_context(noop_assets()))
        .unwrap();
    let window = WebviewWindowBuilder::new(&app, "main", Default::default())
        .build()
        .unwrap();
    Harness {
        _dir: dir,
        app,
        window,
    }
}

fn call(h: &Harness, cmd: &str, args: Value) -> Result<Value, Value> {
    tauri::test::get_ipc_response(
        &h.window,
        InvokeRequest {
            cmd: cmd.into(),
            callback: tauri::ipc::CallbackFn(0),
            error: tauri::ipc::CallbackFn(1),
            url: "http://tauri.localhost".parse().unwrap(),
            body: tauri::ipc::InvokeBody::Json(args),
            headers: Default::default(),
            invoke_key: INVOKE_KEY.to_string(),
        },
    )
    .map(|body| body.deserialize::<Value>().unwrap())
}

fn open(h: &Harness, panel: &str, title: &str) -> Result<Value, Value> {
    call(
        h,
        "open_panel_window",
        json!({ "panel": panel, "title": title, "geometry": null }),
    )
}

// The mock runtime keeps no window title (always empty): the title is checked by the e2e.
#[test]
fn open_panel_window_creates_the_window_labelled_after_the_panel() {
    let h = harness();
    open(&h, "inspector", "relief · Inspector · acme").expect("the command exists");
    assert!(
        h.app.get_webview_window("panel-inspector").is_some(),
        "a window labelled panel-inspector"
    );
}

#[test]
fn both_panels_can_be_open_and_opening_twice_keeps_one_window() {
    let h = harness();
    open(&h, "journey", "relief · Journey · acme").expect("the command exists");
    open(&h, "inspector", "relief · Inspector · acme").unwrap();
    open(&h, "inspector", "relief · Inspector · acme").unwrap();
    let mut panels: Vec<_> = h
        .app
        .webview_windows()
        .into_keys()
        .filter(|label| label.starts_with("panel-"))
        .collect();
    panels.sort();
    assert_eq!(panels, ["panel-inspector", "panel-journey"]);
}

#[test]
fn open_panel_window_accepts_a_geometry() {
    let h = harness();
    call(
        &h,
        "open_panel_window",
        json!({
            "panel": "inspector",
            "title": "relief · Inspector · acme",
            "geometry": { "x": 100, "y": 50, "width": 700, "height": 800 }
        }),
    )
    .expect("a geometry with a position is accepted");
    call(
        &h,
        "open_panel_window",
        json!({
            "panel": "journey",
            "title": "relief · Journey · acme",
            "geometry": { "width": 500, "height": 600 }
        }),
    )
    .expect("a geometry without a position is accepted");
}

#[test]
fn an_unknown_panel_is_a_bad_request() {
    let h = harness();
    let error = open(&h, "minimap", "x").expect_err("minimap is not a panel");
    assert_eq!(error["code"], "bad_request", "{error}");
    assert!(h.app.get_webview_window("panel-minimap").is_none());
}

// The mock runtime does not process `destroy()` without an event loop: the removal of the
// window is checked by the e2e; here the command is accepted for an open panel and for none.
#[test]
fn close_panel_window_is_accepted() {
    let h = harness();
    open(&h, "inspector", "relief · Inspector · acme").expect("the command exists");
    call(&h, "close_panel_window", json!({ "panel": "inspector" })).expect("the command exists");
    call(&h, "close_panel_window", json!({ "panel": "inspector" }))
        .expect("closing a panel that is not open is not an error");
}

#[test]
fn focus_panel_window_answers_for_an_open_panel() {
    let h = harness();
    open(&h, "journey", "relief · Journey · acme").expect("the command exists");
    call(&h, "focus_panel_window", json!({ "panel": "journey" })).expect("the command exists");
}

/// The permissions granted to a window label by all the capability files.
fn permissions_of(label: &str) -> Vec<String> {
    let dir = Path::new(env!("CARGO_MANIFEST_DIR")).join("capabilities");
    let covers = |pattern: &str| match pattern.strip_suffix('*') {
        Some(prefix) => label.starts_with(prefix),
        None => pattern == label,
    };
    let mut granted = Vec::new();
    for entry in std::fs::read_dir(dir).unwrap() {
        let path = entry.unwrap().path();
        if path.extension().is_none_or(|e| e != "json") {
            continue;
        }
        let capability: Value =
            serde_json::from_str(&std::fs::read_to_string(path).unwrap()).unwrap();
        let windows = capability["windows"]
            .as_array()
            .cloned()
            .unwrap_or_default();
        if windows.iter().filter_map(Value::as_str).any(covers) {
            granted.extend(
                capability["permissions"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .filter_map(|p| p.as_str().map(str::to_owned)),
            );
        }
    }
    granted
}

#[test]
fn the_detached_windows_have_the_permissions_to_read_and_to_sync() {
    for label in ["panel-journey", "panel-inspector"] {
        let granted = permissions_of(label);
        for needed in [
            "allow-meta",
            "allow-snapshot",
            "allow-diff",
            "allow-code",
            "allow-review-state",
            "allow-settings",
            "core:event:allow-listen",
            "core:event:allow-emit",
            "core:event:allow-unlisten",
        ] {
            assert!(
                granted.iter().any(|p| p == needed),
                "{label} lacks {needed}: {granted:?}"
            );
        }
    }
}

#[test]
fn the_main_window_can_manage_the_panel_windows_and_the_sync_events() {
    let granted = permissions_of("main");
    for needed in [
        "allow-open-panel-window",
        "allow-close-panel-window",
        "allow-focus-panel-window",
        "core:event:allow-listen",
        "core:event:allow-emit",
        "core:event:allow-unlisten",
    ] {
        assert!(
            granted.iter().any(|p| p == needed),
            "main lacks {needed}: {granted:?}"
        );
    }
}
