//! Q01: the Claude Code plugin in `integrations/claude-plugin/`.
//!
//! Seam 1: the `Stop` hook script run as a command on acme-shop fixture repositories and JSONL
//! transcripts. Seam 2: the plugin files reference each other. Seam 3: the example of the skill
//! passes `relief_app::LaunchBrief::parse`.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use relief_app::LaunchBrief;
use relief_fixtures::Fixture;
use serde_json::{Value, json};
use tempfile::TempDir;

fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../..")
        .components()
        .collect()
}

fn plugin_dir() -> PathBuf {
    repo_root().join("integrations/claude-plugin")
}

fn script() -> PathBuf {
    plugin_dir().join("hooks/propose-review.sh")
}

fn read_json(path: &Path) -> Value {
    let text = fs::read_to_string(path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
    serde_json::from_str(&text).unwrap_or_else(|e| panic!("{}: {e}", path.display()))
}

fn git(dir: &Path, args: &[&str]) {
    let out = Command::new("git")
        .args(args)
        .current_dir(dir)
        .env("GIT_AUTHOR_NAME", "Fixture")
        .env("GIT_AUTHOR_EMAIL", "fixture@relief.invalid")
        .env("GIT_COMMITTER_NAME", "Fixture")
        .env("GIT_COMMITTER_EMAIL", "fixture@relief.invalid")
        .output()
        .expect("git runs");
    assert!(out.status.success(), "git {args:?}: {out:?}");
}

/// acme-shop built with `feat/promo-codes` checked out, clean, several commits ahead of `main`.
struct World {
    _tmp: TempDir,
    repo: PathBuf,
    /// A directory holding a fake `relief` executable.
    fake_bin: PathBuf,
}

impl World {
    fn new() -> Self {
        let tmp = TempDir::new().expect("tempdir");
        let repo = tmp.path().join("acme-shop");
        Fixture::load("acme-shop")
            .expect("fixture")
            .build(&repo)
            .expect("build");
        let fake_bin = tmp.path().join("bin");
        fs::create_dir_all(&fake_bin).expect("bin dir");
        let relief = fake_bin.join("relief");
        fs::write(&relief, "#!/bin/sh\nexit 0\n").expect("fake relief");
        make_executable(&relief);
        Self {
            _tmp: tmp,
            repo,
            fake_bin,
        }
    }

    fn transcript(&self, lines: &[Value]) -> PathBuf {
        let path = self._tmp.path().join("transcript.jsonl");
        let text: String = lines.iter().map(|l| format!("{l}\n")).collect();
        fs::write(&path, text).expect("transcript");
        path
    }
}

#[cfg(unix)]
fn make_executable(path: &Path) {
    use std::os::unix::fs::PermissionsExt;
    fs::set_permissions(path, fs::Permissions::from_mode(0o755)).expect("chmod");
}
#[cfg(not(unix))]
fn make_executable(_: &Path) {}

struct Run {
    code: Option<i32>,
    stdout: String,
    elapsed: Duration,
}

impl Run {
    fn assert_silent(&self, why: &str) {
        assert_eq!(self.code, Some(0), "{why}: exit code");
        assert_eq!(self.stdout.trim(), "", "{why}: expected no output");
    }

    fn blocked(&self) -> Value {
        assert_eq!(self.code, Some(0), "exit code");
        let v: Value = serde_json::from_str(self.stdout.trim())
            .unwrap_or_else(|e| panic!("stdout is not JSON ({e}): {:?}", self.stdout));
        assert_eq!(v["decision"], "block", "decision in {v}");
        v
    }
}

/// `PATH` of the machine without any directory that holds a `relief` executable.
fn path_without_relief() -> String {
    let path = std::env::var("PATH").unwrap_or_default();
    std::env::split_paths(&path)
        .filter(|d| !d.join("relief").exists())
        .map(|d| d.to_string_lossy().into_owned())
        .collect::<Vec<_>>()
        .join(":")
}

struct Hook<'a> {
    cwd: &'a Path,
    with_relief: Option<&'a Path>,
    transcript: Option<&'a Path>,
    stop_hook_active: bool,
    escape_slashes: bool,
    env: Vec<(&'static str, &'static str)>,
}

impl<'a> Hook<'a> {
    fn new(cwd: &'a Path, fake_bin: &'a Path) -> Self {
        Self {
            cwd,
            with_relief: Some(fake_bin),
            transcript: None,
            stop_hook_active: false,
            escape_slashes: false,
            env: Vec::new(),
        }
    }

    fn run(&self) -> Run {
        let base = path_without_relief();
        let path = match self.with_relief {
            Some(dir) => format!("{}:{base}", dir.display()),
            None => base,
        };
        let mut input = json!({
            "cwd": self.cwd,
            "hook_event_name": "Stop",
            "stop_hook_active": self.stop_hook_active,
            "session_id": "s1",
        });
        if let Some(t) = self.transcript {
            input["transcript_path"] = json!(t);
        }
        let mut input = input.to_string();
        if self.escape_slashes {
            input = input.replace('/', "\\/");
        }
        let mut cmd = Command::new(script());
        cmd.current_dir(self.cwd)
            .env("PATH", path)
            .env_remove("RELIEF_INTO")
            .env_remove("RELIEF_PLUGIN_AUTO")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        for (k, v) in &self.env {
            cmd.env(k, v);
        }
        let start = Instant::now();
        let mut child = cmd
            .spawn()
            .expect("the hook script exists and is executable");
        child
            .stdin
            .take()
            .expect("stdin")
            .write_all(input.as_bytes())
            .expect("write stdin");
        let out = child.wait_with_output().expect("wait");
        Run {
            code: out.status.code(),
            stdout: String::from_utf8_lossy(&out.stdout).into_owned(),
            elapsed: start.elapsed(),
        }
    }
}

fn todo_line(statuses: &[&str]) -> Value {
    let todos: Vec<Value> = statuses
        .iter()
        .enumerate()
        .map(|(i, s)| json!({"content": format!("step {i}"), "status": s, "activeForm": "working"}))
        .collect();
    json!({"type": "assistant", "message": {"role": "assistant", "content": [
        {"type": "tool_use", "id": format!("toolu_{}", statuses.len()), "name": "TodoWrite", "input": {"todos": todos}}
    ]}})
}

fn chatter() -> Value {
    json!({"type": "assistant", "message": {"role": "assistant", "content": [
        {"type": "text", "text": "Done with the promo codes."}
    ]}})
}

// ---- Seam 1: the hook script ----

#[test]
fn hook_blocks_with_the_reason_when_the_feature_is_done() {
    let w = World::new();
    let run = Hook::new(&w.repo, &w.fake_bin).run();
    let v = run.blocked();
    let reason = v["reason"].as_str().expect("reason");
    assert!(reason.contains("relief"), "reason: {reason}");
    assert!(reason.contains("relief-review"), "reason: {reason}");
    assert!(reason.contains("TODO"), "reason: {reason}");
}

#[test]
fn hook_is_silent_on_the_destination_branch() {
    let w = World::new();
    git(&w.repo, &["checkout", "-q", "main"]);
    Hook::new(&w.repo, &w.fake_bin)
        .run()
        .assert_silent("on main");
}

#[test]
fn hook_is_silent_without_commits_ahead() {
    let w = World::new();
    git(&w.repo, &["checkout", "-q", "-b", "fix/nothing", "main"]);
    Hook::new(&w.repo, &w.fake_bin)
        .run()
        .assert_silent("no commit ahead of main");
}

#[test]
fn hook_is_silent_on_a_dirty_tree() {
    let w = World::new();
    fs::write(w.repo.join("scratch.txt"), "wip\n").expect("write");
    Hook::new(&w.repo, &w.fake_bin)
        .run()
        .assert_silent("untracked file");
}

#[test]
fn hook_is_silent_on_a_modified_tracked_file() {
    let w = World::new();
    let readme = fs::read_dir(&w.repo)
        .expect("ls")
        .filter_map(Result::ok)
        .find(|e| e.path().is_file())
        .expect("a tracked file at the root");
    fs::OpenOptions::new()
        .append(true)
        .open(readme.path())
        .expect("open")
        .write_all(b"\nedited\n")
        .expect("append");
    Hook::new(&w.repo, &w.fake_bin)
        .run()
        .assert_silent("modified file");
}

#[test]
fn hook_is_silent_without_relief_on_the_path() {
    let w = World::new();
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.with_relief = None;
    hook.run().assert_silent("no relief on PATH");
}

#[test]
fn hook_is_silent_when_the_plugin_auto_is_off() {
    let w = World::new();
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.env.push(("RELIEF_PLUGIN_AUTO", "0"));
    hook.run().assert_silent("RELIEF_PLUGIN_AUTO=0");
}

#[test]
fn hook_is_silent_when_stop_hook_is_already_active() {
    let w = World::new();
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.stop_hook_active = true;
    hook.run().assert_silent("stop_hook_active");
}

#[test]
fn hook_is_silent_outside_a_git_repository() {
    let w = World::new();
    let plain = TempDir::new().expect("tempdir");
    Hook::new(plain.path(), &w.fake_bin)
        .run()
        .assert_silent("not a git repository");
}

#[test]
fn hook_is_silent_while_a_task_is_pending() {
    let w = World::new();
    let t = w.transcript(&[chatter(), todo_line(&["completed", "pending"]), chatter()]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.transcript = Some(&t);
    hook.run().assert_silent("pending task");
}

#[test]
fn hook_is_silent_while_a_task_is_in_progress() {
    let w = World::new();
    let t = w.transcript(&[todo_line(&["completed", "in_progress"])]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.transcript = Some(&t);
    hook.run().assert_silent("in_progress task");
}

#[test]
fn hook_is_silent_while_a_created_task_is_never_completed() {
    let w = World::new();
    let create = json!({"type": "assistant", "message": {"role": "assistant", "content": [
        {"type": "tool_use", "id": "toolu_9", "name": "TaskCreate",
         "input": {"subject": "Write the promo tests", "description": "tests"}}
    ]}});
    let t = w.transcript(&[chatter(), create]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.transcript = Some(&t);
    hook.run().assert_silent("TaskCreate without completion");
}

#[test]
fn hook_ignores_an_older_task_list_when_the_last_one_is_done() {
    let w = World::new();
    let t = w.transcript(&[
        todo_line(&["pending", "pending"]),
        chatter(),
        todo_line(&["completed", "completed", "completed"]),
        chatter(),
    ]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.transcript = Some(&t);
    hook.run().blocked();
}

#[test]
fn hook_blocks_with_a_transcript_that_has_no_task_list() {
    let w = World::new();
    let t = w.transcript(&[chatter()]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.transcript = Some(&t);
    hook.run().blocked();
}

#[test]
fn hook_proposes_once_per_head() {
    let w = World::new();
    let hook = Hook::new(&w.repo, &w.fake_bin);
    hook.run().blocked();
    let marker_dir = w.repo.join(".relief/state/plugin");
    assert!(marker_dir.is_dir(), "marker dir {}", marker_dir.display());
    assert!(
        fs::read_dir(&marker_dir).expect("ls").next().is_some(),
        "a marker is written"
    );
    hook.run().assert_silent("second pass on the same HEAD");
    // A new commit is a new HEAD: the proposal is made again.
    git(
        &w.repo,
        &["commit", "-q", "--allow-empty", "-m", "feat: one more"],
    );
    hook.run().blocked();
}

#[test]
fn hook_uses_relief_into_as_the_destination() {
    let w = World::new();
    git(&w.repo, &["branch", "develop"]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.env.push(("RELIEF_INTO", "develop"));
    hook.run().assert_silent("no commit ahead of RELIEF_INTO");
}

#[test]
fn hook_falls_back_to_master_when_main_does_not_exist() {
    let w = World::new();
    git(&w.repo, &["branch", "-m", "main", "master"]);
    Hook::new(&w.repo, &w.fake_bin).run().blocked();
}

#[test]
fn hook_answers_within_200_ms() {
    let w = World::new();
    let hook = Hook::new(&w.repo, &w.fake_bin);
    let first = hook.run();
    first.blocked();
    assert!(
        first.elapsed < Duration::from_millis(200),
        "{:?}",
        first.elapsed
    );
    // The relief repository itself (silent or not, it must be quick).
    let root = repo_root();
    let best = (0..3)
        .map(|_| Hook::new(&root, &w.fake_bin).run().elapsed)
        .min()
        .expect("runs");
    assert!(best < Duration::from_millis(200), "{best:?}");
}

#[test]
fn hook_output_stays_valid_json_with_a_quote_in_the_branch_name() {
    let w = World::new();
    git(&w.repo, &["checkout", "-q", "-b", "fe\"at", "main"]);
    git(
        &w.repo,
        &["commit", "-q", "--allow-empty", "-m", "feat: quoted"],
    );
    let v = Hook::new(&w.repo, &w.fake_bin).run().blocked();
    let reason = v["reason"].as_str().expect("reason");
    assert!(reason.contains("fe\"at"), "reason: {reason}");
}

#[test]
fn hook_output_stays_valid_json_with_a_quote_in_relief_into() {
    let w = World::new();
    git(&w.repo, &["branch", "de\"st", "main"]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.env.push(("RELIEF_INTO", "de\"st"));
    let v = hook.run().blocked();
    let reason = v["reason"].as_str().expect("reason");
    assert!(reason.contains("de\"st"), "reason: {reason}");
}

#[test]
fn hook_counts_two_task_creates_in_one_message_against_one_completion() {
    let w = World::new();
    let creates = json!({"type": "assistant", "message": {"role": "assistant", "content": [
        {"type": "tool_use", "id": "toolu_1", "name": "TaskCreate", "input": {"subject": "first"}},
        {"type": "tool_use", "id": "toolu_2", "name": "TaskCreate", "input": {"subject": "second"}}
    ]}});
    let update = json!({"type": "assistant", "message": {"role": "assistant", "content": [
        {"type": "tool_use", "id": "toolu_3", "name": "TaskUpdate",
         "input": {"taskId": "1", "status": "completed"}}
    ]}});
    let t = w.transcript(&[creates, update]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.transcript = Some(&t);
    hook.run().assert_silent("one task of two is left");
}

fn porcelain(repo: &Path) -> String {
    let out = Command::new("git")
        .args(["status", "--porcelain"])
        .current_dir(repo)
        .output()
        .expect("git");
    String::from_utf8_lossy(&out.stdout).into_owned()
}

#[test]
fn hook_marker_leaves_the_tree_clean_with_a_gitignore() {
    let w = World::new();
    assert!(!w.repo.join(".relief").exists());
    Hook::new(&w.repo, &w.fake_bin).run().blocked();
    let ignore = fs::read_to_string(w.repo.join(".relief/.gitignore")).expect(".relief/.gitignore");
    assert_eq!(ignore.trim(), "*");
    assert_eq!(porcelain(&w.repo), "");
}

#[test]
fn hook_keeps_an_existing_relief_gitignore() {
    let w = World::new();
    fs::create_dir_all(w.repo.join(".relief")).expect("mkdir");
    fs::write(w.repo.join(".relief/.gitignore"), "*\n# mine\n").expect("write");
    Hook::new(&w.repo, &w.fake_bin).run().blocked();
    assert_eq!(
        fs::read_to_string(w.repo.join(".relief/.gitignore")).expect("read"),
        "*\n# mine\n"
    );
}

#[test]
fn hook_reads_json_paths_with_escaped_slashes() {
    let w = World::new();
    let t = w.transcript(&[chatter()]);
    let mut hook = Hook::new(&w.repo, &w.fake_bin);
    hook.transcript = Some(&t);
    hook.escape_slashes = true;
    hook.run().blocked();
}

// ---- Seam 2: the plugin files ----

#[test]
fn plugin_json_names_the_plugin() {
    let p = read_json(&plugin_dir().join(".claude-plugin/plugin.json"));
    assert_eq!(p["name"], "relief");
    assert!(p["description"].as_str().is_some_and(|d| !d.is_empty()));
    assert!(p["version"].as_str().is_some_and(|d| !d.is_empty()));
}

#[test]
fn marketplace_points_to_the_plugin_directory() {
    let m = read_json(&repo_root().join(".claude-plugin/marketplace.json"));
    assert_eq!(m["name"], "relief");
    let plugins = m["plugins"].as_array().expect("plugins");
    assert_eq!(plugins.len(), 1);
    assert_eq!(plugins[0]["name"], "relief");
    assert_eq!(plugins[0]["source"], "./integrations/claude-plugin");
    assert!(
        repo_root()
            .join("integrations/claude-plugin/.claude-plugin/plugin.json")
            .is_file()
    );
}

#[test]
fn hooks_json_runs_the_script_on_stop() {
    let h = read_json(&plugin_dir().join("hooks/hooks.json"));
    assert_eq!(
        h,
        json!({"hooks": {"Stop": [{"hooks": [{
            "type": "command",
            "command": "${CLAUDE_PLUGIN_ROOT}/hooks/propose-review.sh"
        }]}]}})
    );
}

#[test]
fn the_hook_script_is_present_and_executable() {
    let s = script();
    let text = fs::read_to_string(&s).expect("script exists");
    assert!(text.starts_with("#!/bin/sh"), "POSIX sh shebang");
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mode = fs::metadata(&s).expect("meta").permissions().mode();
        assert!(mode & 0o111 != 0, "executable bit, mode {mode:o}");
    }
}

fn frontmatter(path: &Path) -> String {
    let text = fs::read_to_string(path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
    let rest = text
        .strip_prefix("---\n")
        .expect("starts with a front matter");
    rest.split("\n---")
        .next()
        .expect("front matter end")
        .to_owned()
}

#[test]
fn the_skill_has_its_header() {
    let fm = frontmatter(&plugin_dir().join("skills/relief-review/SKILL.md"));
    assert!(fm.contains("name: relief-review"), "{fm}");
    assert!(fm.contains("description:"), "{fm}");
}

#[test]
fn the_command_has_its_header() {
    let fm = frontmatter(&plugin_dir().join("commands/relief-review.md"));
    assert!(fm.contains("description:"), "{fm}");
}

// ---- Seam 3: the skill example against C07 ----

fn skill() -> String {
    fs::read_to_string(plugin_dir().join("skills/relief-review/SKILL.md")).expect("skill exists")
}

fn first_json_block(text: &str) -> String {
    let start = text.find("```json\n").expect("a ```json block") + "```json\n".len();
    let end = text[start..].find("```").expect("block end");
    text[start..start + end].to_owned()
}

#[test]
fn the_skill_example_passes_the_launch_validation() {
    let json = first_json_block(&skill());
    let brief = LaunchBrief::parse(&json, Some("claude-code"), "stdin", "2026-12-06T10:00:00Z")
        .expect("the example is a valid annotations file");
    assert_eq!(brief.source, "claude-code");
    assert!(brief.summary.is_some(), "the example has a summary");
    assert!(
        (5..=10).contains(&brief.annotations.len()),
        "five to ten points, got {}",
        brief.annotations.len()
    );
}

#[test]
fn the_skill_and_the_command_launch_relief_with_by_and_stdin() {
    for text in [
        skill(),
        fs::read_to_string(plugin_dir().join("commands/relief-review.md")).expect("command exists"),
    ] {
        assert!(
            text.contains("--by claude-code"),
            "missing --by claude-code"
        );
        assert!(text.contains("--annotations -"), "missing --annotations -");
    }
}
