#!/bin/bash
#
# install-agent-hooks.sh [--dry-run | --uninstall] — register hook/agent-office-agent-hook.sh with Codex
# (~/.codex/hooks.json) and Antigravity (~/.gemini/config/hooks.json), next to whatever hooks are there
# (they are not touched). An agent whose folder does not exist is skipped. Running it twice changes
# nothing; --uninstall removes exactly these entries. The previous file is kept as <file>.agent-office-backup.

set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOOK="$ROOT/hook/agent-office-agent-hook.sh"
CODEX="${CODEX_HOME:-$HOME/.codex}"
GEMINI="${GEMINI_DIR:-$HOME/.gemini}"
mode="${1:-install}"

apply() {   # <file> <jq program>
  local file="$1" new
  [[ -f "$file" ]] && new="$(jq --arg hook "$HOOK" --arg mode "$mode" "$2" "$file")" \
    || new="$(jq -n --arg hook "$HOOK" --arg mode "$mode" "{} | $2")"
  if [[ "$mode" == "--dry-run" ]]; then
    echo "== $file"; diff <([[ -f "$file" ]] && jq . "$file" || true) <(printf '%s\n' "$new" | jq .) || true; return 0
  fi
  [[ "$mode" == "--uninstall" && ! -f "$file" ]] && return 0
  mkdir -p "$(dirname "$file")"
  [[ -f "$file" ]] && cp "$file" "$file.agent-office-backup"
  printf '%s\n' "$new" | jq . > "$file.tmp" && mv "$file.tmp" "$file"
  echo "$( [[ "$mode" == "--uninstall" ]] && echo Removed from || echo Registered in ) $file"
}

if [[ -d "$CODEX" ]]; then
  apply "$CODEX/hooks.json" '
    (($hook | @sh) + " codex") as $cmd
    | def strip: map(.hooks |= map(select(.command != $cmd))) | map(select((.hooks | length) > 0));
    .hooks = ((.hooks // {}) | with_entries(.value |= strip) | with_entries(select((.value | length) > 0)))
    | if $mode == "--uninstall" then .
      else reduce ("SessionStart","UserPromptSubmit","PermissionRequest","PostToolUse","PreCompact","Stop","Interrupt","SessionEnd") as $e
        (.; .hooks[$e] = ((.hooks[$e] // []) + [{hooks: [{type: "command", command: $cmd, timeout: 3}]}]))
      end'
else echo "Codex: no $CODEX, skipped."; fi

if [[ -d "$GEMINI/antigravity" ]]; then
  apply "$GEMINI/config/hooks.json" '
    {type: "command", command: (($hook | @sh) + " antigravity"), timeout: 5} as $h
    | del(."agent-office")
    | if $mode == "--uninstall" then .
      else ."agent-office" = {SessionStart: [$h], PreInvocation: [$h], PostToolUse: [{matcher: "*", hooks: [$h]}], Stop: [$h]} end'
else echo "Antigravity: no $GEMINI/antigravity, skipped."; fi

[[ "$mode" == "--dry-run" ]] && exit 0
chmod +x "$HOOK"
[[ "$mode" == "--uninstall" ]] || echo "Codex runs a new hook only after you trust it: /hooks in the CLI, or Settings > Hooks in the app. New conversations report from now on."
