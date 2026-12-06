//! `relief [path] [options]`: opens the session, then the window.

use std::path::Path;
use std::process::ExitCode;
use std::sync::Arc;

use relief_app::{DataDirEnv, LaunchBrief, LaunchRequest, Session, SessionOptions, Workspace};
use relief_desktop::Cli;
use relief_detect::default_detectors;
use relief_lang_java::JavaAdapter;
use relief_lang_python::PythonAdapter;
use relief_lang_ts::TsAdapter;

/// Composition root: the session with the default detectors and the TypeScript adapter.
fn open_session(
    path: &Path,
    request: &LaunchRequest,
    brief: Option<LaunchBrief>,
) -> Result<Session, relief_app::AppError> {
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
    let workspace = Workspace::locate(path).is_some();
    match (workspace, brief) {
        (true, Some(brief)) => Session::open_workspace_with_brief(path, options, request, brief),
        (true, None) => Session::open_workspace_with(path, options, request),
        (false, Some(brief)) => {
            brief.refuse_repository_prefixes()?;
            Session::open_with_brief(path, options, request, brief)
        }
        (false, None) => Session::open_with(path, options, request),
    }
}

/// The instant of the launch, `YYYY-MM-DDTHH:MM:SSZ` (UTC).
fn now() -> String {
    format_instant(time::OffsetDateTime::now_utc())
}

fn format_instant(instant: time::OffsetDateTime) -> String {
    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}Z",
        instant.year(),
        u8::from(instant.month()),
        instant.day(),
        instant.hour(),
        instant.minute(),
        instant.second()
    )
}

#[cfg(test)]
mod tests {
    use super::format_instant;

    #[test]
    fn an_instant_is_written_in_utc_to_the_second() {
        let instant = time::OffsetDateTime::from_unix_timestamp(1_796_551_200).unwrap();
        assert_eq!(format_instant(instant), "2026-12-06T10:00:00Z");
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
    let brief = match cli.launch_brief(&mut std::io::stdin(), &now()) {
        Ok(brief) => brief,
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
        Arc::new(|path: &Path| open_session(path, &LaunchRequest::default(), None));
    let builder = match &cli.path {
        // Under an AppImage, `relief .` must mean the folder of the terminal, not `$APPDIR/usr`.
        Some(path) => {
            let path = relief_desktop::repo_path(path, std::env::var_os("OWD"));
            // Before any window: a failure here starts nothing of Tauri.
            match open_session(&path, &request, brief) {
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
