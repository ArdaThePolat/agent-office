// Page tests for web/office.html, run by tests/page-test.sh in headless Chrome. The page believes it
// is inside the app: a stand-in records what it posts to the bridge (`reqs()` = the review requests).
// `T(name, ok, detail)` records a check. Everything here is invented data.
const iso = d => { const t = new Date(d); const z = n => String(n).padStart(2, "0"); return `${t.getFullYear()}-${z(t.getMonth() + 1)}-${z(t.getDate())} ${z(t.getHours())}:${z(t.getMinutes())}:${z(t.getSeconds())}`; };
const logAt = (ms, text) => `${iso(Date.now() + ms)} [pr-watch] ${text}`;
const baseRaw = () => ({ now: Date.now() / 1000, slots: 5, githubOrg: "acme", reviewRequests: true, sessions: [], reviews: [], queue: [], reviewLog: [], overdueMinutes: 45 });
window.updateOffice(baseRaw()); draw();
// ---- other agents in the others room
const sess = (id, agent, title) => ({ id, agent, kind: "session", title, cwd: "/w/" + title, state: "working", since: Date.now() / 1000 - 60, updated: Date.now() / 1000, beat: Date.now() / 1000, pid: 0, origin: { app: "other", bundle: "x", tty: "" }, subagents: {} });
window.updateOffice({ ...baseRaw(), sessions: [sess("a-1", "antigravity", "site"), sess("c-1", "codex", "parser")] }); draw();
const desks = hits.filter(h => h.session);
T("a Codex and an Antigravity session each get a desk", desks.length === 2, String(desks.length));
T("their tooltips name the agent", desks.some(h => h.tip.includes("· Antigravity")) && desks.some(h => h.tip.includes("· Codex")), desks.map(h => h.tip.split("\n")[0]).join(" | "));
T("no 'runs in other' for them", desks.every(h => !h.tip.includes("runs in")));
window.updateOffice(baseRaw()); draw();
// ---- parsing
const P = parsePR, J = JSON.stringify;
T("a PR link", J(P("https://github.com/acme/web-app/pull/10")) === J({ org: "acme", name: "web-app", id: "10" }));
T("a PR link on its files tab, with spaces around", P("  https://github.com/acme/web-app/pull/10/files  ").id === "10");
T("a link with a query and a fragment", P("https://github.com/acme/deploy-scripts/pull/7?x=1#c").name === "deploy-scripts");
T("repo#number", J(P("infra#146")) === J({ org: "", name: "infra", id: "146" }));
T("a repo page is not a PR", P("https://github.com/acme/web-app") === null);
T("an issue is not a PR", P("https://github.com/acme/web-app/issues/10") === null);
T("a Bitbucket link is refused now", P("https://bitbucket.org/example/the-hive-ailab/pull-requests/532/overview") === null);
T("another host that looks like github is refused", P("https://github.com.evil.example/a/b/pull/5") === null && P("https://notgithub.com/a/b/pull/5") === null);
T("javascript: is refused", P("javascript:alert(1)") === null);
T("a path-escape name is refused", P("../x#5") === null && P("a/b#5") === null);
T("a huge number is refused", P("r#12345678901") === null);
// ---- links on the review room
T("prUrl builds the GitHub address", prUrl("web-app", 10) === "https://github.com/acme/web-app/pull/10", prUrl("web-app", 10));
let raw = baseRaw();
raw.reviews = ["web-app\tweb-app\t9\tabc\tDev\t10:00\t1\tFeat x"];
raw.queue = ["infra\tinfra\t12\tx\tDev\tauto\tRelay"];
raw.reviewLog = [logAt(-60000, "deploy-scripts#5 @ abcdef123456: posted comment 77 | result: No blockers | cost: $1.00")];
raw.openPRs = ["deploy-scripts\tdeploy-scripts\t5\tDev\tA PR", "web-app\tweb-app\t9\tDev\tFeat x"];
window.updateOffice(raw); draw();
const urls = hits.map(h => h.url).filter(Boolean);
T("a running review's desk links to its GitHub PR", urls.includes("https://github.com/acme/web-app/pull/9"), urls.join(" "));
T("a queued PR links to its GitHub PR", urls.includes("https://github.com/acme/infra/pull/12"), urls.join(" "));
T("a shelf entry links to its GitHub PR", urls.includes("https://github.com/acme/deploy-scripts/pull/5"), urls.join(" "));
T("no link points at Bitbucket", !urls.some(u => u.includes("bitbucket")));
const r2 = { ...raw, githubOrg: "" }; window.updateOffice(r2); draw();
T("without githubOrg nothing links", hits.every(h => !h.url || !h.url.startsWith("https://github.com")), hits.map(h => h.url).filter(Boolean).join(" "));
window.updateOffice(raw); draw();
// ---- cancel the review (right-click)
const cancels = hits.map(h => h.cancel).filter(Boolean);
T("the desk, the queue and the shelf each carry a cancel", ["web-app#9", "infra#12", "deploy-scripts#5"].every(c => cancels.includes(c)), cancels.join(" "));
function rightClick(h) {
  const r = cv.getBoundingClientRect(), sx = r.width / cv.width, sy = r.height / cv.height;
  cv.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, clientX: r.left + (h.x + h.w / 2) * sx, clientY: r.top + (h.y + h.h / 2) * sy }));
}
const deskHit = hits.find(h => h.cancel === "web-app#9");
window.__sent.length = 0; rightClick(deskHit);
const labels = [...menu.querySelectorAll("button")].map(b => b.textContent);
T("right-click on a desk offers open and cancel", labels.includes("Open the PR") && labels.includes("Cancel the review"), labels.join(" | "));
[...menu.querySelectorAll("button")].find(b => b.textContent === "Cancel the review").click();
T("cancel sends reviewCancel for that PR", window.__sent.some(m => m.reviewCancel === "web-app#9"), JSON.stringify(window.__sent));
T("the menu closes", menu.style.display === "none");
window.updateOffice({ ...raw, githubOrg: "" }); draw();
rightClick(hits.find(h => h.cancel === "infra#12"));
T("without githubOrg a queued PR can still be cancelled", [...menu.querySelectorAll("button")].map(b => b.textContent).join("|") === "Cancel the review");
closeMenu(); window.updateOffice(raw); draw();
// ---- the old config key: a warning, not silence
const warnHit = h => h.tip && h.tip.includes("bitbucketWorkspace");
window.updateOffice({ ...raw, githubOrg: "", legacyOrgKey: true }); draw();
T("the old key without githubOrg shows the warning hit", hits.some(warnHit));
window.updateOffice({ ...raw, githubOrg: "acme", legacyOrgKey: true }); draw();
T("with githubOrg set there is no warning", !hits.some(warnHit));
window.updateOffice({ ...raw, githubOrg: "", legacyOrgKey: false }); draw();
T("no old key, no org: no warning (nothing was configured)", !hits.some(warnHit));
window.updateOffice(raw); draw();
// ---- pause / resume and sync
const ctl = () => hits.filter(h => "reviewControl" in h).map(h => h.reviewControl);
T("running: the buttons are pause and sync", JSON.stringify(ctl()) === JSON.stringify(["pause", "sync"]), JSON.stringify(ctl()));
function clickHit(h) {
  const r = cv.getBoundingClientRect(), sx = r.width / cv.width, sy = r.height / cv.height;
  cv.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + (h.x + h.w / 2) * sx, clientY: r.top + (h.y + h.h / 2) * sy }));
}
window.__sent.length = 0; clickHit(hits.find(h => h.reviewControl === "pause"));
T("clicking pause sends reviewControl: pause", window.__sent.some(m => m.reviewControl === "pause"), JSON.stringify(window.__sent));
window.__sent.length = 0; clickHit(hits.find(h => h.reviewControl === "sync"));
T("clicking sync sends reviewControl: sync", window.__sent.some(m => m.reviewControl === "sync"), JSON.stringify(window.__sent));
window.updateOffice({ ...raw, reviewPaused: true }); draw();
T("paused: the button is resume and sync is off", JSON.stringify(ctl()) === JSON.stringify(["resume", null]), JSON.stringify(ctl()));
window.__sent.length = 0; clickHit(hits.find(h => h.reviewControl === null));
T("clicking the off sync sends nothing", window.__sent.length === 0, JSON.stringify(window.__sent));
window.__sent.length = 0; clickHit(hits.find(h => h.reviewControl === "resume"));
T("clicking resume sends reviewControl: resume", window.__sent.some(m => m.reviewControl === "resume"));
window.updateOffice({ ...raw, reviewRequests: false }); draw();
T("without a review state folder there are no control buttons", ctl().length === 0);
window.updateOffice(raw); draw();
// ---- the dialog and the bridge
T("the review room has the add-review hit", hits.some(h => h.addReview));
openAddReview(); T("the dialog opens", addEl.style.display === "flex");
addIn.value = "https://github.com/other-org/x/pull/1"; submitAddReview();
T("another organization is refused, nothing sent", addMsg.className.includes("bad") && reqs().length === 0, addMsg.textContent);
addIn.value = "https://bitbucket.org/example/the-hive-ailab/pull-requests/532/overview"; submitAddReview();
T("a Bitbucket link is refused with the GitHub hint", addMsg.className.includes("bad") && addMsg.textContent.includes("GitHub PR link") && reqs().length === 0, addMsg.textContent);
addIn.value = "nonsense"; submitAddReview();
T("nonsense is refused, nothing sent", addMsg.className.includes("bad") && reqs().length === 0);
addIn.value = "https://github.com/acme/web-app/pull/10"; submitAddReview();
T("a good link is sent as reviewNow repo#number", reqs().length === 1 && reqs()[0].reviewNow === "web-app#10", J(reqs()));
T("  and the dialog says it asked", addMsg.textContent.startsWith("Asked the reviewer for web-app#10"));
let r3 = baseRaw(); r3.reviewLog = [logAt(-600000, "web-app#10: re-review asked from Agent Office; queued first")];
window.updateOffice(r3);
T("an old answer is ignored", addPending !== null);
r3.reviewLog = [logAt(2000, "web-app#10: re-review asked from Agent Office; queued first")]; window.updateOffice(r3);
T("queued first, a desk free: says it starts now", addPending === null && addMsg.className.includes("good") && addMsg.textContent.includes("starts on a free desk now"), addMsg.textContent);
addIn.value = "web-app#10"; submitAddReview();
r3 = baseRaw(); r3.slots = 1; r3.reviews = ["web-app\tweb-app\t9\tabc\tDev\t10:00\t1\tx"];
r3.reviewLog = [logAt(2000, "web-app#10: re-review asked from Agent Office; queued first")]; window.updateOffice(r3);
T("queued first, every desk busy: says it waits", addMsg.textContent.includes("every desk is busy"), addMsg.textContent);
addIn.value = "web-app#10"; submitAddReview();
r3.reviewLog = [logAt(2000, "web-app#10: re-review asked from Agent Office; already queued or running")]; window.updateOffice(r3);
T("already queued: says so", addMsg.textContent.includes("already in the queue"), addMsg.textContent);
addIn.value = "repo-x#5"; submitAddReview();
r3.reviewLog = [logAt(2000, "repo-x#5: re-review asked from Agent Office, but GitHub could not be read; ignored")]; window.updateOffice(r3);
T("ignored: shows the reviewer's reason", addMsg.className.includes("bad") && addMsg.textContent === "Not added: GitHub could not be read.", addMsg.textContent);
addIn.value = "repo-y#6"; submitAddReview(); addPending.until = Date.now() / 1000 - 1; window.updateOffice(baseRaw());
T("no answer in time: says so", addMsg.textContent.startsWith("No answer"), addMsg.textContent);
const r4 = baseRaw(); r4.reviewRequests = false; window.updateOffice(r4); draw();
T("without a review state folder there is no button", !hits.some(h => h.addReview));
closeAddReview(); T("the dialog closes", addEl.style.display === "none");
