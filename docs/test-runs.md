# Test runs

Newest first: date, command, setup, what ran, the numbers, failed runs included.

## 2026-12-24: system monitor panel

- Change: `app/Monitor.swift` (CPU, memory and network from the kernel, every 2 s while the panel is open), the panel in `web/office.html` (docked above the chat, floating in a narrow window, M, View → System Monitor, remembered), invented demo data. Under 460 px the Pets button shows only its paw, so the row fits.
- Command: `tests/page-test.sh`: 86 checks, all passed (14 new). Failed runs on the way: "nothing in the monitor is cut off" twice (298 px in 290, then 304 in 299), and by eye once between them (352 in 299: the canvases stretched their blocks), fixed by taking the canvases out of the flow and setting the heights. `tests/agent-hook-test.sh`: all passed.
- Found by eye and fixed, with a check added: launched with the panel remembered as open in a narrow window, the graphs stayed empty until the second sample.
- Dev app against Activity Monitor on a 14-core, 24 GB Mac under full load, seconds apart (Activity Monitor → panel): CPU system 10.18% → 11.60%, user 89.75% → 88.37%, idle 0.07% → 0.04%; memory used 21.46 GB → 20.7 GB (its parts, 5.03 + 6.82 + 8.79, add up to 20.64), swap 30.47 → 30.5 GB, pressure yellow → Warning; network down 172 kb/s (21.5 KB/s) → 12 KB/s and up 352 kb/s (44 KB/s) → 5.1 KB/s, bursty traffic over different intervals, so not a close match.
- Network, exactly: the sampler and `netstat -ibn` over the same 20 s both counted 372 KB down and 238 KB up. One sample costs about 1.2 ms of CPU.
- Dev app CPU (app + web view processes, 20 s each, % of one core): open 7.90, closed 7.55, open 8.10, closed 7.60. The panel adds about 0.4.
- In the dev app: opened from the menu and from the tab, closed from the menu, open again after a restart, at 1387 and 460 px wide. Light appearance: the page has one dark palette and no light one; nothing changes.
- Not run: with a real shared room beside it in the dev app (the chat and monitor together only in the page tests and the demo); a VPN; a network port appearing or going away; sleep and wake.

## 2026-12-23: pet names, all-time leaderboards

- Change: each pet's name is drawn over it. The room host (`app/Room.swift`) no longer empties its boards at 00:00 UTC; the Scores tab shows your all-time bests; your kept bests are sent to a room whose board lacks them (`restoreBests`, `web/games.js`). The daily challenge stays one day's.
- Command: `tests/page-test.sh`: 72 checks, all passed (5 new). First run: 1 failure (your room name compared with the manager's name; now the room's own entry).
- Build: `scripts/build-app.sh --dev` compiled.
- Not run: the host's Swift change against a second Mac or over a UTC midnight; names by hand in the app.

## 2026-12-23: office pets

- Change: `web/pets.js` (14 pixel pets, up to 4, wandering, petting, treats, naps, calling, a visit when a session waits), the 🐾 button and picker; `scripts/build-app.sh` bundles the file.
- Command: `tests/page-test.sh`: 67 checks, all passed (17 new: picker, limit, naming, petting, right-click menu, 40 minutes of simulated walking through all four rooms without leaving the office, the visit, calling, sending home). First run: 2 failures, one a test variable shadowing `P`, one a wrong expectation after waking.
- Looked at: headless Chrome screenshots of every sprite, the office with four pets, the picker. Dev build compiles and contains `pets.js`.
- Not run: in the app's web view by hand (clicks, names surviving a restart).

## 2026-12-17: Codex and Antigravity sessions in the others room

- Change: `hook/agent-office-agent-hook.sh` writes the same session file as the Claude hook, with `agent`; `scripts/install-agent-hooks.sh` registers it; the page labels those desks.
- Command: `tests/agent-hook-test.sh` (scratch HOME): 21 checks, all passed. The first run failed 3 installer checks: an apostrophe written as \u0027 reached the file as a literal quote; now `@sh`.
- Command: `tests/page-test.sh`: see the run below (3 new checks).
- Formats: Antigravity's bundled hooks doc; Codex hooks docs and the schemas in its binary.
- Not run: with a real Codex or Antigravity session.

## 2026-12-10: pause / resume and sync buttons

- Change: two buttons under **add review**: ⏸ pause / ▶ resume (writes or removes `<state>/paused`; resume also leaves `requests/sync`) and ⟳ sync (`requests/sync`; off while paused). The desk count reads "⏸ PAUSED · …" while paused.
- Command: `tests/page-test.sh`: 47 checks, all passed (7 new: pause and sync when running, each click's bridge message, resume and a dead sync when paused, no buttons without a state folder).
- Dev app (scratch state folder, config reset to `{}` afterwards): clicked pause → `paused` written, room shows PAUSED, resume and a grey sync; clicked resume → `paused` removed and `requests/sync` written; clicked sync → `requests/sync` written. "⟳ syncing…" did not fit its half button; it now says "⟳ asked" (page test rerun: 47 ok, build compiles).
- Not run: against the live reviewer (needs koi-pr-management's pause/sync change).

## 2026-12-09: warning for the old bitbucketWorkspace key

- Change: when the `reviews` config still has `bitbucketWorkspace` and no `githubOrg`, the review room shows an amber "⚠ PR links off: set reviews.githubOrg" by the desk count, with a tooltip saying what to change. (The owner's config had the old key after v0.18.0: no PR links, no "Open the PR".)
- Command: `tests/page-test.sh`: 40 checks, all passed (3 new: warning with the old key; none once `githubOrg` is set; none when nothing was configured).
- Dev app (`scripts/build-app.sh --dev`, scratch review state with only `bitbucketWorkspace`, config reset to `{}` afterwards): built; the warning is drawn under the desk count, readable, not over a desk.
- Not run: hovering the tooltip in the dev app.

## 2026-12-09: right-click "Cancel the review"

- Change: right-click a review desk, a queued PR or an open PR on the shelf offers **Cancel the review**;
  the app leaves `<repo>#<pr>.cancel` in the reviewer's `requests/`, and the reviewer does what
  `reviewer remove` does (drops it from the queue, stops its running review, skips it until its next
  push). It needs a reviewer that reads `.cancel` (koi-pr-management, same day).
- Command: `tests/page-test.sh`: 37 checks, all passed (5 new: each of desk, queue and shelf carries a
  cancel; right-click on a desk offers Open the PR and Cancel the review; the menu item sends
  `reviewCancel` for that PR; the menu closes; with no `githubOrg` a queued PR still offers only cancel).
- Compile: `scripts/build-app.sh --dev <scratch dir>` built.
- Reviewer side (koi-pr-management `tests/test-watch.sh`, section `-- cancel request`): a `.cancel` file
  drops the queued PR, logs `cancel asked from Agent Office; Removed ...`, says so when the PR is
  not there, and the files are consumed. A first run of it failed because a "repo is watched" check I
  had copied from the re-review path blocked the cancel; removed.
- Not run: a right-click in the dev app against a real reviewer, and a cancel of a running review through
  the app (the `reviewer remove` path itself is the reviewer's, used earlier by hand).

## 2026-12-09: GitHub PR links and the add review dialog

- Change: the review room links PRs to `https://github.com/<githubOrg>/<repo>/pull/<n>` (config
  `reviews.githubOrg`; the old `bitbucketWorkspace` is no longer read), and add review takes GitHub PR
  links and `repo#123`, refusing Bitbucket links and another organization's.
- Command: `tests/page-test.sh` (headless Chrome, a stand-in for the app: a fake bridge that records what
  the page posts). 32 checks, all passed: link parsing and refusals (repo page, issue, Bitbucket, a
  look-alike host, `javascript:`, a path-escape name, a huge number), the links on a running review's
  desk, a queued PR and a shelf entry, no link without `githubOrg`, the message sent to the bridge
  (`reviewNow: <repo>#<n>`), each answer the reviewer logs (queued first now / every desk busy, already
  queued, ignored with its reason), old and unrelated answers ignored, the timeout, no button without a
  state folder.
- The same tests against the previous `web/office.html` (Bitbucket) fail at the first check.
- Dev app (`scripts/build-app.sh --dev`, scratch review state with `githubOrg` set, config reset to `{}`
  afterwards): it compiled; the review room drew the running review and the button under the couch;
  clicking the button opened the dialog with the GitHub placeholder, and Add on the empty field showed
  the GitHub message.
- Not run: typing a link into the dialog in the dev app (background control cannot give the web view
  keyboard focus), opening a PR link from a desk, and a real reviewer answering a request.
