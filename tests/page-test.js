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
// ---- the system monitor
const monSent = () => window.__sent.filter(m => m.monitor).map(m => m.monitor), monShown = () => document.getElementById("mon").style.display === "flex";
const monText = k => document.querySelector(`#mon [data-k="${k}"]`).textContent, GB = 2 ** 30;
const monS = o => ({ at: Date.now() / 1000, sys: 13.94, user: 86.06, idle: 0, load: 28.4, cores: 14, used: 18.25 * GB, total: 24 * GB, swap: 3 * GB, pressure: 2, down: 2.5e6, up: 41e3, ...o });
T("the monitor is closed at first, and the app is told not to sample", !monShown() && monSent().join() === "off", monSent().join());
updateMonitor([monS()]); T("samples for a closed panel are dropped", monSamples.length === 0);
document.dispatchEvent(new KeyboardEvent("keydown", { key: "m" }));
T("M opens it, tells the app and remembers", monShown() && monSent().at(-1) === "on" && localStorage.getItem("agentOffice.monitorOpen") === "1");
updateMonitor([monS()]);
T("CPU, memory and network show", monText("sys") === "13.94%" && monText("user") === "86.06%" && monText("idle") === "0.00%" && monText("used") === "18.3 GB" && monText("total") === "24.0 GB" &&
  monText("pressure") === "Warning" && monText("down") === "2.5 MB/s" && monText("up") === "41 KB/s", ["sys", "user", "idle", "used", "total", "pressure", "down", "up"].map(monText).join(" "));
updateMonitor(Array.from({ length: 80 }, () => monS())); T("the graphs keep the last 60 samples", monSamples.length === 60);
updateMonitor([{ at: 1, total: 24 * GB }]); T("a sample with figures missing shows dashes", monText("sys") === "–" && monText("pressure") === "–" && monText("down") === "–");
// both panels, in a wide window (the headless one is 800 px or so: say so, whatever it is)
wrap.style.right = "auto"; wrap.style.width = "1000px";
updateRoom({ status: "joined", name: "team", you: "me", members: [{ id: "me", name: "Alex" }], messages: [] }); setChatHidden(false); draw();
const boxOf = id => document.getElementById(id).getBoundingClientRect();
T("with the chat docked too, the monitor is above it and they do not overlap", docked && monDocked && boxOf("mon").bottom <= boxOf("chat").top && boxOf("chat").height >= 180, `${boxOf("mon").bottom} ${boxOf("chat").top} ${boxOf("chat").height}`);
updateMonitor(Array.from({ length: 60 }, () => monS()));    // drawn graphs must not stretch their blocks
T("nothing in the monitor is cut off", monEl.scrollHeight <= monEl.clientHeight, monEl.scrollHeight + " in " + monEl.clientHeight);
setChatHidden(true); T("the hidden chat's tab is under the monitor", boxOf("chatTab").top >= boxOf("mon").bottom);
toggleMonitor(false); T("closed: two tabs that do not overlap", boxOf("monTab").top >= boxOf("chatTab").bottom && monSent().at(-1) === "off" && monSamples.length === 0);
setChatHidden(false); T("closed beside the chat: its tab is clear of the chat", boxOf("monTab").right <= boxOf("chat").left + 1, boxOf("monTab").right + " " + boxOf("chat").left);
wrap.style.width = "500px"; draw(); toggleChat(true); toggleMonitor(true);
T("narrow: a 📈 button, and one floating panel at a time", getComputedStyle(monBtn).display === "block" && monShown() && !monDocked && !chatOpen);
const inked = () => { const c = document.querySelector("#mon-cpu canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 150) return true; return false; };
monEl.style.display = "none"; updateMonitor(Array.from({ length: 5 }, () => monS())); document.querySelector("#mon-cpu canvas").width = 10; draw();
T("narrow, opened again at launch: the graphs are drawn once it shows, not a sample later", inked());
toggleChat(true); T("narrow: opening the chat closes the monitor", chatOpen && !monShown()); toggleChat(false);
wrap.style.right = wrap.style.width = ""; updateRoom({ status: "off", members: [], messages: [] }); toggleMonitor(false); localStorage.removeItem("agentOffice.monitorOpen"); localStorage.removeItem("agentOffice.chatHidden"); draw();
// ---- office pets (web/pets.js)
try { localStorage.removeItem("agentOffice.pets"); } catch (e) {}
const petHits = () => hits.filter(h => h.pet);
const sessP = (id, state) => ({ id, kind: "session", title: id, cwd: "/w/" + id, state, since: Date.now() / 1000 - 30, updated: Date.now() / 1000, beat: Date.now() / 1000, pid: 0, subagents: {} });
const office = state => window.updateOffice({ ...baseRaw(), manager: { name: "Alex" }, sessions: [sessP("s1", state), sessP("s2", "working")] });
office("working"); draw();
T("pets script is loaded, with 14 kinds", !!window.Pets && Pets.kinds.length === 14, window.Pets && String(Pets.kinds.length));
T("no pets chosen: none in the office", Pets.chosen().length === 0 && petHits().length === 0);
document.getElementById("petBtn").click();
T("the 🐾 button opens the picker with every pet", document.getElementById("pets").style.display === "flex" && document.querySelectorAll("#pets .petcard").length === 14);
const card = k => document.querySelector('#pets .petcard[data-kind="' + k + '"]');
["dog", "parrot", "armadillo", "capybara"].forEach(k => card(k).click());
T("picking four puts four in the office", Pets.chosen().length === 4 && petHits().length === 4, Pets.chosen().length + " / " + petHits().length);
card("cat").click();
T("a fifth is refused, with a word why", Pets.chosen().length === 4 && document.querySelector("#pets .msg").textContent.includes("holds 4"), document.querySelector("#pets .msg").textContent);
const name = document.querySelector('#pets input[data-name="dog"]'); name.value = "Rex"; name.dispatchEvent(new Event("input", { bubbles: true }));
T("a new name is kept", JSON.parse(localStorage.getItem("agentOffice.pets")).list.find(p => p.kind === "dog").name === "Rex");
Pets.close(); draw();
const texts = []; const realLabel = window.label; window.label = (s, ...r) => { texts.push(String(s)); return realLabel(s, ...r); };
draw(); window.label = realLabel;
T("each pet's name is drawn over it", ["Rex", "Kiwi", "Rollo", "Waffles"].every(n => texts.includes(n)), texts.filter(t => t.length < 14).join(","));
T("the pet's tooltip has its name", petHits().some(h => h.tip.startsWith("Rex the dog")), petHits().map(h => h.tip.split("\n")[0]).join(" | "));
const clickAt = (h, type) => { const r = cv.getBoundingClientRect(); cv.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: r.left + h.x + h.w / 2, clientY: r.top + h.y + h.h / 2 })); };
const dog = petHits().find(h => h.pet === "dog"); clickAt(dog, "click");
T("clicking a pet pets it", Pets.loved("dog") === 1 && Pets.where("dog").mode === "happy", Pets.loved("dog") + " " + Pets.where("dog").mode);
clickAt(petHits().find(h => h.pet === "dog"), "contextmenu");
const petMenu = [...menu.querySelectorAll("button")].map(b => b.textContent);
T("right-click offers pet, treat, nap, rename, send home", ["Pet", "treat", "Nap", "Rename", "Send home"].every(w => petMenu.some(t => t.includes(w))), petMenu.join(" | "));
[...menu.querySelectorAll("button")].find(b => b.textContent.includes("treat")).click();
T("a treat: it eats", Pets.where("dog").mode === "eat");
Pets.nap("dog"); T("nap time: it sleeps", Pets.where("dog").mode === "sleep"); Pets.nap("dog"); T("and wakes", Pets.where("dog").mode === "idle");
// walking: run the clock and see that pets move, change rooms by the doors and stay inside the office
const realNow = performance.now.bind(performance); let clock = realNow(); performance.now = () => clock;
const visited = new Set(); let outside = 0, moved = 0; const before = {};
for (let i = 0; i < 6000; i++) {
  clock += 400; draw();
  for (const k of ["dog", "parrot", "armadillo", "capybara"]) {
    const a = Pets.where(k); visited.add(a.room);
    if (before[k] && (before[k].x !== a.x || before[k].y !== a.y)) moved++;
    before[k] = { x: a.x, y: a.y };
    if (a.x < -2 || a.y < 0 || a.x > layoutCache.cols || a.y > layoutCache.H / 3) outside++;   // 3 = one art pixel
  }
}
performance.now = realNow;
T("over time pets walk and visit every room, the manager's too", ["others", "review", "lounge", "manager"].every(r => visited.has(r)) && moved > 500, [...visited].join(",") + " moved " + moved);
T("they never leave the office", outside === 0, String(outside));
// someone starts waiting for you: a pet goes to that desk to say so
office("working"); draw(); office("waiting"); draw();
T("a session that starts waiting gets a visit", ["dog", "parrot", "armadillo", "capybara"].some(k => (Pets.where(k).say || "").includes("over here")));
Pets.call(20, layoutCache.oy + 40);
T("calling them sends every pet there", ["dog", "parrot", "armadillo", "capybara"].every(k => Pets.where(k).mode === "walk"));
["dog", "parrot", "armadillo", "capybara"].forEach(k => Pets.toggle(k)); draw();
T("sent home: the office has no pets again", Pets.chosen().length === 0 && petHits().length === 0);
closeMenu(); window.updateOffice(baseRaw()); draw();
// ---- leaderboards are kept
localStorage.setItem("agentOffice.bests", JSON.stringify({ "bugs": 120, "race-1": 7.5 }));
localStorage.setItem("agentOffice.dayBests", JSON.stringify({ day: "2000-01-01", boards: {} }));
const boardText = () => { const d = document.createElement("div"); d.innerHTML = scoresTabHTML(); return d.textContent; };
T("the scores tab shows your bests from any day", boardText().includes("120") && boardText().includes("All-time"), boardText().slice(0, 160));
T("and says nothing about a daily reset", !boardText().includes("00:00") && !boardText().includes("start empty"));
const roomWas = room;
room = { status: "joined", name: "r", you: "1", members: [{ id: "1", name: "Me" }], messages: [], scores: { bugs: [{ name: "Me", value: 500 }] } };
window.__sent.length = 0; restoreBests();
const scoresSent = window.__sent.filter(m => m.score).map(m => m.score);
T("a room without your best gets it again; a worse one is not sent", scoresSent.includes("race-1|7.5") && !scoresSent.some(s => s.startsWith("bugs|")), JSON.stringify(scoresSent));
window.__sent.length = 0; restoreBests();
T("each is sent once", window.__sent.filter(m => m.score).length === 0);
room = roomWas; localStorage.removeItem("agentOffice.bests"); localStorage.removeItem("agentOffice.dayBests");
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
