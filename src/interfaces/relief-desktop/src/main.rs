//! `relief [path] [range]`: opens the session, then the window.

use std::path::Path;
use std::process::ExitCode;
use std::sync::Arc;

use relief_app::{DataDirEnv, LaunchRequest, Session, SessionOptions, Workspace};
use relief_desktop::Cli;
use relief_detect::default_detectors;
use relief_lang_java::JavaAdapter;
use relief_lang_python::PythonAdapter;
use relief_lang_ts::TsAdapter;

/// Composition root: the session with the default detectors and the TypeScript adapter.
fn open_session(path: &Path, request: &LaunchRequest) -> Result<Session, relief_app::AppError> {
    let options = SessionOptions {
        data_dir: Some(DataDirEnv::from_process()),
        range: None,
        detectors: default_detectors(),
        adapters: vec![
            Box::new(TsAdapter::new()),
            Box::new(PythonAdapter::new()),
            Box::new(JavaAdapter::new()),
        ],
    };
    // A `.relief.json` file, or a folder that holds one, is a workspace.
    if Workspace::locate(path).is_some() {
        Session::open_workspace_with(path, options, request)
    } else {
        Session::open_with(path, options, request)
    }
}

fn main() -> ExitCode {
    let cli = match Cli::try_parse_from(std::env::args_os()) {
        Ok(cli) => cli,
        Err(err) => err.exit(),
    };
    let request = match cli.launch_request() {
        Ok(request) => request,
        Err(err) => {
            eprintln!("relief: {err}");
            return ExitCode::from(2);
        }
    };
    let builder = tauri::Builder::<tauri::Wry>::default().plugin(tauri_plugin_dialog::init());
    let config = relief_desktop::config_dir(
        std::env::var_os("RELIEF_CONFIG_DIR"),
        std::env::var_os("XDG_CONFIG_HOME"),
        std::env::var_os("HOME"),
    );
    let opener: relief_desktop::SessionOpener =
        Arc::new(|path: &Path| open_session(path, &LaunchRequest::default()));
    let builder = match &cli.path {
        // Under an AppImage, `relief .` must mean the folder of the terminal, not `$APPDIR/usr`.
        Some(path) => {
            let path = relief_desktop::repo_path(path, std::env::var_os("OWD"));
            // Before any window: a failure here starts nothing of Tauri.
            match open_session(&path, &request) {
                Ok(session) => {
                    for warning in session.launch_warnings() {
                        eprintln!("relief: {warning}");
                    }
                    relief_desktop::register_session(builder, Arc::new(session), config, opener)
                }
                Err(err) => {
                    eprintln!("relief: {err}");
                    return ExitCode::from(2);
                }
            }
        }
        None => relief_desktop::register_welcome(builder, config, opener),
    };
    match builder.run(tauri::generate_context!()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(err) => {
            eprintln!("relief: {err}");
            ExitCode::from(1)
        }
    }
}
