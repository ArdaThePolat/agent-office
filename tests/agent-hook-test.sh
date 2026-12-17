#!/usr/bin/env bash
# Tests for hook/agent-office-agent-hook.sh and scripts/install-agent-hooks.sh, in a scratch HOME.
set -uo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
export HOME="$t/home" AGENT_OFFICE_STATE="$t/state"; mkdir -p "$HOME/.codex" "$HOME/.gemini/antigravity"
unset CODEX_HOME GEMINI_DIR ANTIGRAVITY_DIR __CFBundleIdentifier
fail=0; check() { local n="$1"; shift; if "$@" >/dev/null 2>&1; then echo "ok   $n"; else echo "FAIL $n"; fail=1; fi; }
H="$root/hook/agent-office-agent-hook.sh"
ev() { local a="$1"; printf '%s' "$2" | "$H" "$a"; }
get() { jq -r "$2" "$AGENT_OFFICE_STATE/sessions/$1.json"; }

echo '{"id":"c-1","thread_name":"Fix the parser"}' > "$HOME/.codex/session_index.jsonl"
out="$(ev codex '{"hook_event_name":"SessionStart","session_id":"c-1","cwd":"/w/repo","model":"gpt-x","source":"startup"}')"
check "codex: a session file, with agent, title and folder"  test "$(get c-1 '[.agent,.state,.title,.cwd,.model,(.pid|tostring)]|join("|")')" = "codex|idle|Fix the parser|/w/repo|gpt-x|0"
check "codex: the hook prints nothing"                        test -z "$out"
ev codex '{"hook_event_name":"UserPromptSubmit","session_id":"c-1","cwd":"/w/repo","prompt":"SECRET PROMPT"}'
check "codex: a prompt makes it working"                      test "$(get c-1 .state)" = working
ev codex '{"hook_event_name":"PermissionRequest","session_id":"c-1","tool_name":"shell","tool_input":{"cmd":"SECRET"}}'
check "codex: a permission question is needs-you"             test "$(get c-1 .state)" = waiting
ev codex '{"hook_event_name":"PostToolUse","session_id":"c-1"}'
check "codex: the tool ran: working again"                    test "$(get c-1 .state)" = working
ev codex '{"hook_event_name":"Stop","session_id":"c-1"}'
check "codex: done"                                           test "$(get c-1 .state)" = done
check "no prompt or tool input is stored"                     bash -c '! grep -r SECRET "$AGENT_OFFICE_STATE"'
ev codex '{"hook_event_name":"SessionEnd","session_id":"c-1"}'
check "codex: a session that ends is removed"                 test ! -e "$AGENT_OFFICE_STATE/sessions/c-1.json"
ev codex '{"hook_event_name":"Stop","session_id":"../../x"}'
check "an id that is not an id writes nothing"                test -z "$(ls "$AGENT_OFFICE_STATE/sessions")"

sqlite3 "$HOME/.gemini/antigravity/conversation_summaries.db" "create table conversation_summaries(conversation_id text, title text, nesting_depth int); insert into conversation_summaries values ('a-1','Build the page',0),('a-2','helper',1);"
out="$(ev antigravity '{"hookEventName":"PreInvocation","conversationId":"a-1","workspacePaths":["/w/site"],"modelName":"auto","lastUserInput":"SECRET"}')"
check "antigravity: replies with JSON"                        test "$out" = "{}"
check "antigravity: working, titled from its own list"        test "$(get a-1 '[.agent,.state,.title,.cwd]|join("|")')" = "antigravity|working|Build the page|/w/site"
out="$(ev antigravity '{"hookEventName":"Stop","conversationId":"a-1","fullyIdle":false}')"
check "antigravity: Stop lets it stop"                        test "$out" = '{"decision":"stop"}'
check "antigravity: background tasks still running"           test "$(get a-1 .state)" = background
ev antigravity '{"hookEventName":"Stop","conversationId":"a-1","fullyIdle":true}' >/dev/null
check "antigravity: done"                                     test "$(get a-1 .state)" = done
ev antigravity '{"hookEventName":"PreInvocation","conversationId":"a-2"}' >/dev/null
check "antigravity: a subagent gets no desk"                  test ! -e "$AGENT_OFFICE_STATE/sessions/a-2.json"
check "nothing prompt-like is stored"                         bash -c '! grep -r SECRET "$AGENT_OFFICE_STATE"'
check "garbage on stdin still answers Antigravity"            test "$(printf 'not json' | "$H" antigravity)" = "{}"

I="$root/scripts/install-agent-hooks.sh"
echo '{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"mine.sh"}]}]}}' > "$HOME/.codex/hooks.json"
mkdir -p "$HOME/.gemini/config"; echo '{"my-hook":{"Stop":[{"command":"mine.sh"}]}}' > "$HOME/.gemini/config/hooks.json"
"$I" --dry-run >/dev/null
check "install --dry-run changes nothing"                     test "$(jq -c '.hooks.Stop|length' "$HOME/.codex/hooks.json")" = 1
"$I" >/dev/null; "$I" >/dev/null
check "installed twice: one entry each, the others kept"      test "$(jq -r '.hooks.Stop|length' "$HOME/.codex/hooks.json") $(jq -r '.hooks.PermissionRequest|length' "$HOME/.codex/hooks.json") $(jq -r 'keys|join(",")' "$HOME/.gemini/config/hooks.json")" = "2 1 agent-office,my-hook"
check "the codex command runs as written"                     bash -c 'printf "{\"hook_event_name\":\"SessionStart\",\"session_id\":\"c-9\"}" | sh -c "$(jq -r ".hooks.SessionStart[0].hooks[0].command" "$HOME/.codex/hooks.json")" && test -e "$AGENT_OFFICE_STATE/sessions/c-9.json"'
"$I" --uninstall >/dev/null
check "uninstall removes only ours"                           test "$(jq -c . "$HOME/.codex/hooks.json") $(jq -c . "$HOME/.gemini/config/hooks.json")" = '{"hooks":{"Stop":[{"hooks":[{"type":"command","command":"mine.sh"}]}]}} {"my-hook":{"Stop":[{"command":"mine.sh"}]}}'
[[ $fail == 0 ]] && echo "all passed" || { echo FAILURES; exit 1; }
