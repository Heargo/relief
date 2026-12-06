#!/bin/sh
# Stop hook: once a feature looks finished, ask the agent to propose a relief review.
# Silent (no output, exit 0) at the slightest doubt. Env: RELIEF_INTO, RELIEF_PLUGIN_AUTO=0.

[ "$RELIEF_PLUGIN_AUTO" = "0" ] && exit 0
command -v relief >/dev/null 2>&1 || exit 0
command -v git >/dev/null 2>&1 || exit 0

input=$(cat) || exit 0
if printf '%s' "$input" | grep -Eq '"stop_hook_active" *: *true'; then exit 0; fi

# Value of a string field of the input, JSON escapes decoded (\/ \\ \").
ph=$(printf '\001')
json_field() {
  printf '%s' "$input" |
    sed -n "s/.*\"$1\" *: *\"\\(\\(\\\\.\\|[^\"\\\\]\\)*\\)\".*/\\1/p" |
    sed -e 's/\\\\/'"$ph"'/g' -e 's|\\/|/|g' -e 's/\\"/"/g' -e 's/'"$ph"'/\\/g'
}

cwd=$(json_field cwd)
[ -n "$cwd" ] && { cd "$cwd" 2>/dev/null || exit 0; }
root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
[ -n "$root" ] || exit 0

branch=$(git symbolic-ref --short -q HEAD 2>/dev/null) || exit 0
[ -n "$branch" ] || exit 0

# Destination: RELIEF_INTO, the remote default branch, main, master.
dest=$RELIEF_INTO
if [ -z "$dest" ]; then
  dest=$(git symbolic-ref --short -q refs/remotes/origin/HEAD 2>/dev/null)
  dest=${dest#origin/}
fi
if [ -z "$dest" ]; then
  for c in main master; do
    if git rev-parse --verify -q "refs/heads/$c" >/dev/null 2>&1; then dest=$c; break; fi
  done
fi
[ -n "$dest" ] || exit 0
[ "$branch" != "$dest" ] || exit 0
git rev-parse --verify -q "$dest^{commit}" >/dev/null 2>&1 || exit 0

ahead=$(git rev-list --count "$dest..HEAD" 2>/dev/null) || exit 0
[ "${ahead:-0}" -gt 0 ] 2>/dev/null || exit 0

# Everything committed (.relief/ is relief's own data).
dirty=$(git status --porcelain -- . ':(exclude).relief' 2>/dev/null) || exit 0
[ -z "$dirty" ] || exit 0

# No task left in the session transcript.
transcript=$(json_field transcript_path)
if [ -n "$transcript" ] && [ -r "$transcript" ]; then
  last=$(grep '"name" *: *"TodoWrite"' "$transcript" | tail -n 1)
  if printf '%s' "$last" | grep -Eq '"status" *: *"(pending|in_progress)"'; then exit 0; fi
  created=$(grep -Eo '"name" *: *"TaskCreate"' "$transcript" | wc -l)
  closed=$(grep '"name" *: *"TaskUpdate"' "$transcript" | grep -Eo '"status" *: *"(completed|deleted)"' | wc -l)
  [ "${created:-0}" -le "${closed:-0}" ] || exit 0
fi

# One proposal per HEAD.
head=$(git rev-parse HEAD 2>/dev/null) || exit 0
marker_dir=$root/.relief/state/plugin
[ ! -e "$marker_dir/$head" ] || exit 0
mkdir -p "$marker_dir" 2>/dev/null || exit 0
# Keep relief's data out of git, like relief itself does.
[ -e "$root/.relief/.gitignore" ] || printf '*\n' > "$root/.relief/.gitignore" 2>/dev/null
: > "$marker_dir/$head" 2>/dev/null || exit 0
esc() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }
branch=$(esc "$branch")
dest=$(esc "$dest")

cat <<JSON
{"decision":"block","reason":"The branch $branch is committed and $ahead commit(s) ahead of $dest. Before stopping, check that nothing is left to do for the feature, fix or task in progress: what the user asked for in this session, unchecked criteria of the ticket or spec if there is one, TODO left in the diff, known failing tests. If something is left, say it in one line and propose nothing. Otherwise, ask the user in one question whether to review the change in relief (use the relief-review skill), and launch nothing before they agree."}
JSON
exit 0
