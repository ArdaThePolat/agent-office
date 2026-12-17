#!/bin/bash
#
# agent-office-agent-hook.sh <codex|antigravity> — the hook that tells Agent Office what a Codex or
# Antigravity session is doing. It writes the same file per session as agent-office-hook.sh does for
# Claude Code ($AGENT_OFFICE_STATE/sessions/<id>.json, see there), with "agent" set, so the office
# draws it in the others room. scripts/install-agent-hooks.sh registers it.
#
#   codex        ~/.codex/hooks.json: SessionStart, UserPromptSubmit, PermissionRequest, PostToolUse,
#                PreCompact, Stop, Interrupt, SessionEnd. Codex runs a new hook only once you trust it.
#   antigravity  ~/.gemini/config/hooks.json: SessionStart, PreInvocation, PostToolUse, Stop. It has no
#                event for a permission question or a closed conversation, so there is no "needs you",
#                and a session is forgotten after 12 h without an event.
#
# No prompt, tool name or argument is recorded. A session is named by the title the agent itself keeps
# (Antigravity's conversation list, Codex's session index), else by its folder.
# A hook must never slow down or break the agent: best effort, exit 0. Codex gets no output;
# Antigravity insists on JSON.

agent="${1:-}"
STATE="${AGENT_OFFICE_STATE:-$HOME/.local/state/agent-office}"
SESS="$STATE/sessions"; LOG="$STATE/events.log"
JQ="$(command -v jq || echo /opt/homebrew/bin/jq)"
input="$(cat)"
event=""
reply() {   # what the agent expects on stdout
  [[ "$agent" == "antigravity" ]] || return 0
  if [[ "$event" == "Stop" ]]; then echo '{"decision":"stop"}'; else echo '{}'; fi
}
done_() { reply; exit 0; }
[[ "$agent" == "codex" || "$agent" == "antigravity" ]] || exit 0
[[ -x "$JQ" && -n "$input" ]] || done_
mkdir -p "$SESS" 2>/dev/null || done_

IFS=$'\x1f' read -r event sid cwd model sub idle <<<"$(printf '%s' "$input" | "$JQ" -r '[
    .hook_event_name // .hookEventName // "", .session_id // .conversationId // "",
    .cwd // (.workspacePaths // [])[0] // "", .model // .modelName // "",
    .agent_id // "", (if .fullyIdle == false then "busy" else "" end)
  ] | map(tostring) | join("\u001f")' 2>/dev/null)"
[[ -n "$event" && "$sid" =~ ^[A-Za-z0-9-]{1,80}$ ]] || done_
[[ -n "$sub" ]] && done_                 # a subagent's own events: the session's desk says enough
f="$SESS/$sid.json"; now="$(date +%s)"
[[ "$model" == "auto" ]] && model=""

case "$event" in
  SessionStart)                 state="idle"; text="session started" ;;
  UserPromptSubmit|PreInvocation) state="working"; text="" ;;
  PostToolUse)                  state="working"; text="" ;;
  PermissionRequest)            state="waiting"; text="waiting for you" ;;
  PreCompact)                   state="compacting"; text="" ;;
  Stop)                         state="done"; text="done, your turn"; [[ -n "$idle" ]] && { state="background"; text=""; } ;;
  Interrupt)                    state="done"; text="" ;;
  SessionEnd)                   [[ -f "$f" ]] && printf '%s\t%s\tsession ended\n' "$now" "$sid" >> "$LOG" 2>/dev/null; rm -f "$f"; done_ ;;
  *)                            done_ ;;
esac

# The frequent case: a heartbeat of a session that is already working.
if [[ ( "$event" == "PostToolUse" || "$event" == "PreInvocation" ) ]] && grep -q '"state": *"working"' "$f" 2>/dev/null; then
  touch "$f" 2>/dev/null; done_
fi

title=""; depth=0
if [[ "$agent" == "antigravity" ]]; then
  db="${ANTIGRAVITY_DIR:-$HOME/.gemini/antigravity}/conversation_summaries.db"
  if [[ -f "$db" ]] && command -v sqlite3 >/dev/null; then
    IFS=$'\x1f' read -r depth title <<<"$(sqlite3 -separator $'\x1f' "file:${db// /%20}?mode=ro" \
      "select coalesce(nesting_depth,0), replace(replace(coalesce(title,''), char(10), ' '), char(9), ' ') from conversation_summaries where conversation_id = '$sid'" 2>/dev/null | head -n 1)"
  fi
  [[ "${depth:-0}" =~ ^[0-9]+$ && "${depth:-0}" -gt 0 ]] && done_     # an Antigravity subagent
else
  idx="${CODEX_HOME:-$HOME/.codex}/session_index.jsonl"
  [[ -f "$idx" ]] && title="$(grep -F "\"$sid\"" "$idx" 2>/dev/null | tail -n 1 | "$JQ" -r '.thread_name // ""' 2>/dev/null)"
fi

cur="{}"; [[ -s "$f" ]] && cur="$(cat "$f" 2>/dev/null || echo '{}')"
printf '%s' "$cur" | "$JQ" \
  --arg id "$sid" --arg agent "$agent" --arg title "${title:0:120}" --arg cwd "$cwd" --arg model "$model" \
  --arg bundle "${__CFBundleIdentifier:-}" --arg state "$state" --argjson now "$now" '
  .id = $id | .agent = $agent | .pid = 0 | .kind = "session"
  | .cwd = (if $cwd != "" then $cwd else (.cwd // "") end)
  | .title = (if $title != "" then $title elif (.title // "") != "" then .title else (.cwd | split("/") | last // "untitled") end)
  | (if $model != "" then .model = $model else . end)
  | (if $bundle != "" then .origin = {app: "other", bundle: $bundle, tty: ""} else . end)
  | .subagents = {}
  | (if $state != .state then .state = $state | .since = $now else . end)
  | .since = (.since // $now) | .updated = $now' > "$f.tmp.$$" 2>/dev/null && mv "$f.tmp.$$" "$f"
if [[ -n "$text" ]]; then
  printf '%s\t%s\t%s · %s\n' "$now" "$sid" "$text" "$("$JQ" -r '.title // "untitled"' "$f" 2>/dev/null)" >> "$LOG" 2>/dev/null
fi
done_
