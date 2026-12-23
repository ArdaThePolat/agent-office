#!/usr/bin/env bash
# Page tests for the review room's GitHub links and the add review dialog (web/office.html), in
# headless Chrome with a stand-in for the app (a fake bridge that records what the page sends).
#
#   tests/page-test.sh          (exit 1 on any failure; CHROME=<path> picks another Chrome)
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; root="$(cd "$here/.." && pwd)"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[[ -x "$CHROME" ]] || { echo "no Chrome at $CHROME (set CHROME=)" >&2; exit 2; }
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
cp "$root"/web/*.js "$tmp/"               # the page loads its scripts beside itself
python3 - "$root/web/office.html" "$here/page-test.js" "$tmp/page.html" <<'PY'
import sys
page, test, out = (open(sys.argv[1]).read(), open(sys.argv[2]).read(), sys.argv[3])
fake = ('<script>window.__sent = []; window.reqs = () => window.__sent.filter(m => m.reviewNow);'
        ' window.webkit = { messageHandlers: { office: { postMessage: m => window.__sent.push(m) } } };</script>\n')
run = ('<script>\nconst out = []; var T = (name, ok, extra) => out.push((ok ? "ok   " : "FAIL ") + name + (extra ? "  [" + extra + "]" : ""));\n'
       'try { (function(){\n' + test + '\n})(); } catch (e) { out.push("ERROR " + e.message + " " + (e.stack||"").split("\\n")[1]); }\n'
       'document.body.insertAdjacentHTML("beforeend", "<pre id=result>" + out.join("\\n") + "</pre>");\n</script>\n')
marker = "<script>\n// Agent Office — the view."
assert page.count(marker) == 1
open(out, "w").write(page.replace(marker, fake + marker, 1).replace("</body>", run + "</body>", 1))
PY
"$CHROME" --headless=new --disable-gpu --virtual-time-budget=6000 --dump-dom "file://$tmp/page.html" 2>/dev/null | python3 -c '
import sys, re, html
m = re.search(r"<pre id=\"result\">(.*?)</pre>", sys.stdin.read(), re.S)
if not m: print("FAIL the page produced no result"); sys.exit(1)
r = html.unescape(m.group(1)); print(r)
bad = sum(l.startswith(("FAIL", "ERROR")) for l in r.splitlines()); ok = sum(l.startswith("ok") for l in r.splitlines())
print(f"\n{ok} ok, {bad} FAIL"); sys.exit(1 if bad or not ok else 0)'
