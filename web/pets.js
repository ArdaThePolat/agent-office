// Office pets: pick up to PET_MAX in the 🐾 panel. They wander the office (their room's floor, in and out by
// the doors), visit desks and reviews, drop in on the manager, nap in the lounge, and like being petted
// (click) or given a treat (right-click). A session that starts waiting for you gets a visit from one.
// Loaded after office.html's script, whose globals it draws with (px, label, snap, hits, frame, energy…).
// The choice and names are this viewer's (localStorage).
(function () {
"use strict";
const PET_MAX = 4;

// Sprites face right. A letter is a colour of the palette, "." is empty, "e" an eye (closed when asleep).
// `legs` are the two walking frames drawn under the body.
const PETS = {
  dog: { label: "Dog", name: "Biscuit", says: ["woof!", "arf arf", "*tail wags*", "good boy?"], speed: 13,
    pal: { b: "#c98d55", d: "#8a5a34", w: "#f6e7cf", n: "#2b1d14", e: "#1b1410", p: "#f08a9a" },
    art: [".......dd....dd", ".......ddbbbbdd", ".......dbebbebd", "........bwwwwb.", "t.......bwnnwb.", "t........bppb..", ".t.bbbbbbbbbb..", "..tbbbbbbbbb...", "...bbwwwwbbb..."],
    legs: ["...b.b...b.b...", "....bb....bb..."] },
  cat: { label: "Cat", name: "Miso", says: ["purrr…", "mrrp!", "meow", "*slow blink*"], speed: 10,
    pal: { o: "#f0a35e", s: "#c97a35", w: "#fdf1e0", p: "#f08a9a", e: "#1b3b22" },
    art: ["........o.....o", "........oo...oo", "t.......ooooooo", "t.......oeoooeo", ".t......owwpwwo", ".t......oowwwo.", "..toosososoooo.", "...oooooooooo..", "...oowwwwwoo..."],
    legs: ["...o.o...o.o...", "....oo....oo..."] },
  bunny: { label: "Bunny", name: "Mochi", says: ["*nose twitch*", "hop!", "♪", "binky!"], speed: 12, hops: true,
    pal: { w: "#f4f1ec", g: "#d9d2c8", p: "#f4a7b5", e: "#3a1f2b" },
    art: [".......ww..ww.", ".......wp..pw.", ".......wp..pw.", ".......wwwwww.", ".......wewwew.", ".......wwppww.", "g..wwwwwwwww..", "gwwwwwwwwww...", "..wwwwwwwww..."],
    legs: ["..gg....gg....", "...gg....gg..."] },
  hamster: { label: "Hamster", name: "Peanut", says: ["squeak!", "*stuffs cheeks*", "snack?"], speed: 9,
    pal: { h: "#e3b46f", w: "#fbf0da", p: "#f08a9a", e: "#1b1410" },
    art: ["....h...h..", "...hhhhhhh.", "..hhehhheh.", ".hhwwpwwhhh", "hhwwwwwwhhh", "hhhwwwwhhhh", ".hhhhhhhhh."],
    legs: [".p.......p.", "..p.....p.."] },
  canary: { label: "Canary", name: "Sunny", says: ["chirp!", "tweet ♪", "♫ ♪"], speed: 22, flies: true,
    pal: { y: "#f7d34a", d: "#d9a520", o: "#f08a30", e: "#1b1410" },
    art: ["....yyy..", "...yyyyy.", "...yeyyoo", "d..yyyyy.", "ddyddyyy.", ".dyyddyy.", "...yyyy.."],
    legs: ["....o.o..", ".....o.o."] },
  parrot: { label: "Parrot", name: "Kiwi", says: ["LGTM!", "ship it!", "nit: typo", "merge? merge?", "squawk!", "needs tests"], speed: 20, flies: true,
    pal: { r: "#e0463f", y: "#f5c542", b: "#3f7fe0", w: "#f6f1e6", k: "#3a3a42", e: "#1b1410" },
    art: [".....rrr...", "....rrrrr..", "....rwerrk.", "....rwwrkk.", "...rrrrrr..", "..byyrrrr..", "..bbyyrrr..", ".bbbbyrr...", "bbbb.rr....", "bb........."],
    legs: [".....k.k...", "......k.k.."] },
  duck: { label: "Duck", name: "Quackers", says: ["quack!", "quack quack", "*waddles*"], speed: 8, waddles: true,
    pal: { y: "#fbe36a", d: "#e9c23c", o: "#f59331", e: "#1b1410" },
    art: ["........yyy..", ".......yyyyy.", ".......yeyyoo", ".......yyyyo.", "d......yyyy..", "dyyyyyyyyy...", ".yyddddyyy...", "..yyyyyyy...."],
    legs: ["...o...o.....", "....o...o...."] },
  penguin: { label: "Penguin", name: "Pingu", says: ["noot noot!", "*flap flap*", "brr~"], speed: 7, waddles: true,
    pal: { k: "#2b2f3d", w: "#f4f6fa", o: "#f59331", e: "#10131c" },
    art: ["...kkkk...", "..kkkkkk..", "..wekkew..", "..wwoowwk.", ".kwwwwwwk.", "kkwwwwwwkk", "k.wwwwww.k", "..wwwwww..", "..kwwwwk.."],
    legs: ["..oo..oo..", "...oooo..."] },
  hedgehog: { label: "Hedgehog", name: "Pickle", says: ["snuffle", "*sniff sniff*", "hff!"], speed: 6, rolls: true,
    pal: { s: "#8a6a4f", d: "#5c4432", c: "#ecd6b4", n: "#2b1d14", e: "#1b1410" },
    art: ["...d.d.d.....", "..dsdsdsd....", ".dsssssssd...", "dsdsdsdscc...", "ssssssssceccc", "dsdsdssccccnn", ".sssssccccc.."],
    legs: ["..c.c...c.c..", "...cc....cc.."] },
  armadillo: { label: "Armadillo", name: "Rollo", says: ["*curls up*", "hmm?", "snrf", "boing!"], speed: 7, rolls: true,
    pal: { a: "#b79a86", b: "#94776a", c: "#d9bfa8", p: "#e8a9a0", e: "#1b1410" },
    art: ["...........p.p.", "....bbbb...pap.", "..aababaaa.ccc.", ".abababababcecc", "aabababababcccc", "aababababa..ccp", "c.aaaaaaaa.....", "c.............."],
    legs: ["...c.c...c.c...", "....cc....cc..."] },
  axolotl: { label: "Axolotl", name: "Bubbles", says: ["blub!", "○ ° o", "*wiggles gills*", "hi!!"], speed: 6,
    pal: { p: "#f7a8c4", d: "#e0739c", w: "#fde0ea", r: "#e0567f", e: "#2b1020" },
    art: ["..........r...r", "..........rpppr", ".........rpppppr", "d........pepppep", "dd.......pppwppp", ".ddpppppppppppp", "..dpppppppppp..", "...ppwwwwwp...."],
    legs: ["....p.p...p.p..", ".....pp....pp.."] },
  capybara: { label: "Capybara", name: "Waffles", says: ["…", "*chill*", "all good", "unbothered"], speed: 6, orange: true,
    pal: { b: "#a9764a", d: "#7d5434", n: "#3b261a", e: "#1b1410" },
    art: [".........d...d.", ".........bbbbb.", "........bbbbbbb", "........bebbbbn", "..bbbbbbbbbbbbn", ".bbbbbbbbbbbbb.", "bbbbbbbbbbbbb..", "bbbbbbbbbbbb...", ".bbbbbbbbbbb..."],
    legs: [".dd..d...dd.d..", "..dd..d...dd..."] },
  turtle: { label: "Turtle", name: "Shelly", says: ["slow and steady", "…hi", "*blinks*"], speed: 3,
    pal: { g: "#4f9a5b", d: "#357045", y: "#c9d67a", s: "#8fc96f", e: "#10220f" },
    art: ["....dddd.......", "..ddgygydd.....", ".dgygggygyd.ss.", "dgggygygggd.ses", "dygyggggygdssss", ".ddddddddddss..", "..yyyyyyyyy...."],
    legs: [".ss......ss....", "..ss....ss....."] },
  fox: { label: "Fox", name: "Ember", says: ["yip!", "*pounce*", "sly grin", "ring-ding!"], speed: 15,
    pal: { o: "#e8712f", w: "#fbf1e4", k: "#3a2418", e: "#1b1410" },
    art: ["........k.....k", "........oo...oo", "w.......ooooooo", "ww......oeoooeo", "ooo.....wwokoww", "oooo.....wwwww.", ".oooooooooooo..", "..oooooooooo...", "....owwwwwoo..."],
    legs: ["...k.k...k.k...", "....kk....kk..."] },
};
const KINDS = Object.keys(PETS);
const widthOf = k => Math.max(...PETS[k].art.map(r => r.length));
const heightOf = k => PETS[k].art.length + 1;   // the legs' row

function sprite(kind, x, y, dir, step, asleep) {   // (x, y) = top-left, art pixels
  const p = PETS[kind], w = widthOf(kind);
  const rows = p.art.concat([p.legs[step ? 1 : 0]]);
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      let c = row[i]; if (c === ".") continue;
      let col = p.pal[c] || p.pal.b || p.pal.o || p.pal.d || "#c9a27a";
      if (c === "e" && asleep) col = shade(p.pal[row[i - 1]] || "#8a6a4f", -0.35);
      px(dir > 0 ? x + i : x + w - 1 - i, y + j, 1, 1, col);
    }
  });
  if (p.orange) { const ox = dir > 0 ? x + 10 : x + w - 13; px(ox, y - 2, 3, 2, "#f59331"); px(ox + 1, y - 3, 1, 1, "#5fbf7f"); }   // the capybara's orange
}
// a curled-up ball (armadillo, hedgehog)
function ball(kind, x, y, turn) {
  const p = PETS[kind], a = p.pal.a || p.pal.s, b = p.pal.b || p.pal.d;
  ["..aaaaa..", ".aaaaaaa.", "aaaaaaaaa", "aaaaaaaaa", "aaaaaaaaa", ".aaaaaaa.", "..aaaaa.."].forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === "a") px(x + i + 2, y + j + 2, 1, 1, (i + turn) % 3 === 0 ? b : a);
  });
}

// ---------- who is here ----------
let chosen = [], love = {};
function load() {
  try { const v = JSON.parse(localStorage.getItem("agentOffice.pets") || "{}");
    chosen = (v.list || []).filter(x => PETS[x.kind]).slice(0, PET_MAX); love = v.love || {}; } catch (e) { chosen = []; love = {}; }
}
function save() { try { localStorage.setItem("agentOffice.pets", JSON.stringify({ list: chosen, love })); } catch (e) {} }
load();
const live = new Map();   // kind -> where it is and what it does
const nameOf = kind => { const c = chosen.find(x => x.kind === kind); return (c && c.name) || PETS[kind].name; };

// ---------- the rooms' floors: where a pet's feet may be (art pixels) ----------
function rooms(L) {
  // the review room's floor is the strip between the desks and the shelves of reviews
  const shelf = L.shelfOpen || L.shelf, ry0 = Math.min(WALL + 62, L.reviewH - 4), ry1 = Math.max(ry0, shelf ? shelf.y - 1 : L.reviewH - 2);
  const r = {
    others: { x0: 4, x1: Math.max(30, L.cols - L.sideW - 20), y0: L.oy + WALL + 9, y1: L.oy + L.othersH - 2, door: { x: 6, y: L.oy + WALL + 8 } },
    review: { x0: L.rx + 4, x1: Math.max(L.rx + 30, L.bx - 18), y0: ry0, y1: ry1, door: { x: L.rx + 5, y: ry0 } },
    lounge: { x0: 6, x1: Math.max(30, L.lw - 20), y0: L.ly + WALL + 24, y1: L.ly + L.loungeH - 2, door: { x: 6, y: L.ly + WALL + 24 } },
  };
  if (L.mw) r.manager = { x0: 3, x1: Math.max(8, L.mw - 18), y0: Math.min(68, L.reviewH - 4), y1: L.reviewH - 2, door: { x: Math.max(3, L.mw - 18), y: Math.min(72, L.reviewH - 3) } };
  return r;
}
const rnd = (a, b) => a + Math.random() * Math.max(0, b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
function spotIn(R) { return { x: rnd(R.x0, R.x1), y: rnd(R.y0, R.y1) }; }
// places worth a visit
function deskSpot(L, sid) {
  const cells = L.cells.filter(c => !sid || c.s.id === sid);
  if (!cells.length) return null;
  const c = pick(cells);
  return { room: "others", x: c.x + 24 + rnd(-2, 4), y: c.y + 31, at: c.s.title || "" };
}
function reviewSpot(L, R) {
  const n = snap.slots, slotW = Math.floor((L.bx - 8 - L.rx) / n), busy = snap.reviews.length + snap.manualReviews.length;
  if (!busy) return { room: "review", ...spotIn(R.review) };
  const k = Math.floor(Math.random() * Math.min(busy, n));
  return { room: "review", x: L.rx + k * slotW + slotW / 2 + 4, y: R.review.y0 + rnd(0, 6) };
}
function goal(L, R) {
  const t = Math.random();
  if (t < 0.28) { const d = deskSpot(L); if (d) return { ...d, then: "sit" }; }
  if (t < 0.45) return { ...reviewSpot(L, R), then: "sit" };
  if (t < 0.55 && R.manager) return { room: "manager", ...spotIn(R.manager), then: "sit" };
  if (t < 0.72) return { room: "lounge", ...spotIn(R.lounge), then: Math.random() < 0.55 ? "sleep" : "sit" };
  return { room: null, then: pick(["idle", "sit", "idle"]) };   // potter about in this room
}
function send(a, L, R, to) {
  const room = to.room && R[to.room] ? to.room : a.room;
  const dest = to.x === undefined ? spotIn(R[room]) : { x: to.x, y: to.y };
  a.path = room === a.room ? [dest] : [{ ...R[a.room].door, through: room }, dest];
  a.then = to.then || "idle"; a.mode = "walk"; a.until = 0;
}
function say(a, words, secs) { a.say = words; a.sayUntil = performance.now() + secs * 1000; }

function ensure(L, R) {
  for (const kind of [...live.keys()]) if (!chosen.some(c => c.kind === kind)) live.delete(kind);
  for (const { kind } of chosen) if (!live.has(kind)) {
    const s = spotIn(R.lounge);
    live.set(kind, { kind, room: "lounge", x: s.x, y: s.y, dir: 1, mode: "idle", until: performance.now() + rnd(500, 3000), path: [], hearts: 0 });
  }
}

function step(a, L, R, now, dt) {
  const p = PETS[a.kind];
  if (!R[a.room]) { a.room = "others"; a.path = []; a.mode = "idle"; }          // the manager's room went away
  const box = R[a.room];
  if (a.mode === "walk" && !energy) {
    const to = a.path[0];
    if (!to) { a.mode = a.then; a.until = now + (a.then === "sleep" ? rnd(12000, 30000) : rnd(3000, 9000)); return; }
    const dx = to.x - a.x, dy = to.y - a.y, d = Math.hypot(dx, dy), move = p.speed * (a.rush ? 2 : 1) * dt;
    if (Math.abs(dx) > 0.5) a.dir = dx > 0 ? 1 : -1;
    if (d <= move) {
      a.x = to.x; a.y = to.y; a.path.shift();
      if (to.through && R[to.through]) { a.room = to.through; a.x = R[to.through].door.x; a.y = R[to.through].door.y; }
      if (!a.path.length) a.rush = false;
    } else { a.x += dx / d * move; a.y += dy / d * move; }
    return;
  }
  // at rest: keep inside the room (a resize moves the walls)
  a.x = Math.min(Math.max(a.x, box.x0), box.x1); a.y = Math.min(Math.max(a.y, box.y0), box.y1);
  if (now < a.until || energy) return;
  send(a, L, R, goal(L, R));
}

// a session that starts waiting for you, or finishes: one of the pets goes to tell you
const seen = new Map();
function notice(L, R) {
  for (const s of snap.others) {
    const st = shown(s), before = seen.get(s.id);
    seen.set(s.id, st);
    if (!before || before === st || (st !== "waiting" && st !== "done") || !live.size || energy) continue;
    const a = pick([...live.values()]), d = deskSpot(L, s.id);
    if (!d) continue;
    a.rush = true; send(a, L, R, { ...d, then: "sit" });
    say(a, st === "waiting" ? "psst! over here!" : "all done! 🎉", 9);
  }
}

let last = 0;
function draw(L) {
  const now = performance.now(), dt = Math.min(1, Math.max(0, (now - last) / 1000)); last = now;
  if (!chosen.length) { live.clear(); return; }
  const R = rooms(L); ensure(L, R); notice(L, R);
  const order = [...live.values()]; order.forEach(a => step(a, L, R, now, dt));
  order.sort((a, b) => a.y - b.y).forEach(a => paint(a, now));
}

function paint(a, now) {
  const p = PETS[a.kind], w = widthOf(a.kind), h = heightOf(a.kind);
  const walking = a.mode === "walk" && !energy, happy = a.mode === "happy" && now < a.until;
  const beat = Math.floor(now / 220), phase = beat % 2;
  let x = Math.round(a.x), y = Math.round(a.y) - h, lift = 0;
  if (walking && p.flies) lift = 9 + Math.round(Math.sin(now / 160) * 2);
  else if (walking && p.hops) lift = phase * 3;
  else if (happy && !p.rolls) lift = beat % 3 === 0 ? 3 : 0;
  if (walking && p.waddles) x += phase;
  px(x + 2, Math.round(a.y) - 1, w - 4, 1, "rgba(0,0,0,0.28)");                  // its shadow
  if (p.rolls && (happy || (a.mode === "walk" && a.rush))) ball(a.kind, x, y - lift + h - 9, walking ? beat : 0);
  else sprite(a.kind, x, y - lift + (a.mode === "sleep" ? 1 : 0), a.dir, walking ? phase : 0, a.mode === "sleep");
  if (p.flies && walking) px(a.dir > 0 ? x + 2 : x + w - 5, y - lift + (phase ? 2 : 6), 3, 2, p.pal.b || p.pal.d);   // wing beat
  if (a.mode === "sleep") label("z" + (beat % 3 ? " z" : ""), (x + w) * P, (y - 2 - beat % 3) * P, "#cfd8ff", 9);
  if (a.mode === "eat") { px(a.dir > 0 ? x + w + 1 : x - 3, Math.round(a.y) - 2, 2, 2, "#d98a4a"); if (now >= a.until) { a.mode = "idle"; pet(a.kind); } }
  // its name over its head, as people's are
  label(clip(nameOf(a.kind), 12), (x + w / 2) * P, (y - lift - 4.5) * P, "#ffd3e6", 9, "center");
  if (happy) for (let i = 0; i < 3; i++) heart(x + 2 + i * 4, y - 9 - lift - ((beat + i * 2) % 6), i === 1 ? "#ff7aa8" : "#e0405a");
  if (a.say && now < a.sayUntil) label(a.say, (x + w / 2) * P, (y - lift - 10) * P, "#fff3d6", 10, "center");
  const title = `${nameOf(a.kind)} the ${p.label.toLowerCase()}`;
  hits.unshift({ x: (x - 1) * P, y: (y - lift - 5) * P, w: (w + 2) * P, h: (h + 6) * P, pet: a.kind,
    tip: `${title}${love[a.kind] ? " · petted " + love[a.kind] + "×" : ""}\nclick: pet · right-click: more` });
}

function pet(kind) {
  const a = live.get(kind); if (!a) return;
  const p = PETS[kind];
  love[kind] = (love[kind] || 0) + 1; save();
  a.mode = "happy"; a.path = []; a.until = performance.now() + 2600;
  say(a, love[kind] % 10 === 0 ? `${nameOf(kind)} loves you ♥` : pick(p.says), 2.6);
  draw_now();
}
function treat(kind) {
  const a = live.get(kind); if (!a) return;
  a.mode = "eat"; a.path = []; a.until = performance.now() + 2200; say(a, "nom nom", 2.2); draw_now();
}
function nap(kind) {
  const a = live.get(kind); if (!a) return;
  if (a.mode === "sleep") { a.mode = "idle"; a.until = performance.now() + 2000; say(a, "*yawns*", 2); }
  else { a.mode = "sleep"; a.path = []; a.until = performance.now() + 40000; }
  draw_now();
}
function remove(kind) { chosen = chosen.filter(c => c.kind !== kind); save(); live.delete(kind); render(); draw_now(); }
// every pet runs to the spot that was right-clicked (art pixels)
function call(x, y) {
  const L = layoutCache; if (!L) return;
  const R = rooms(L), name = Object.keys(R).find(n => x >= R[n].x0 - 6 && x <= R[n].x1 + 16 && y >= R[n].y0 - 30 && y <= R[n].y1 + 2) || "others";
  let i = 0;
  for (const a of live.values()) {
    a.rush = true;
    send(a, L, R, { room: name, x: Math.min(Math.max(x - 6 + (i++) * 9, R[name].x0), R[name].x1), y: Math.min(Math.max(y + 4, R[name].y0), R[name].y1), then: "sit" });
    say(a, pick(["coming!", "me me!", "!"]), 2.5);
  }
}
function menuFor(kind) {
  const a = live.get(kind);
  return { head: `${nameOf(kind)} the ${PETS[kind].label.toLowerCase()}`, items: [
    ["🤚 Pet", () => pet(kind)], ["🍪 Give a treat", () => treat(kind)],
    [a && a.mode === "sleep" ? "⏰ Wake up" : "💤 Nap time", () => nap(kind)],
    ["✏️ Rename or choose pets", () => open()], ["🏠 Send home", () => remove(kind)] ] };
}
function draw_now() { if (snap) window.petsRedraw(); }

// ---------- the panel ----------
const panel = document.getElementById("pets"), grid = panel.querySelector(".grid"), note = panel.querySelector(".msg");
function preview(kind, canvas) {
  const w = widthOf(kind), h = heightOf(kind), s = 3;
  canvas.width = 17 * s; canvas.height = 15 * s;
  const was = g, cx = canvas.getContext("2d");
  g = cx; cx.imageSmoothingEnabled = false; cx.clearRect(0, 0, canvas.width, canvas.height);
  sprite(kind, Math.floor((17 - w) / 2), Math.max(3, 14 - h), 1, 0, false);
  g = was;
}
function render() {
  if (!panel) return;
  grid.innerHTML = KINDS.map(k => {
    const on = chosen.some(c => c.kind === k);
    return `<div class="petcard${on ? " on" : ""}" data-kind="${k}"><canvas></canvas><b>${esc(PETS[k].label)}</b>`
      + (on ? `<input maxlength="16" data-name="${k}" value="${esc(nameOf(k))}" aria-label="name">` : `<span>${esc(PETS[k].name)}</span>`) + `</div>`;
  }).join("");
  grid.querySelectorAll(".petcard").forEach(c => preview(c.dataset.kind, c.querySelector("canvas")));
  note.textContent = chosen.length ? `${chosen.length} of ${PET_MAX} in the office. Click one in the office to pet it; right-click for treats.` : `Pick up to ${PET_MAX}.`;
}
function toggle(kind) {
  if (chosen.some(c => c.kind === kind)) return remove(kind);
  if (chosen.length >= PET_MAX) { note.textContent = `The office holds ${PET_MAX} pets. Send one home first.`; return; }
  chosen.push({ kind, name: PETS[kind].name }); save(); render(); draw_now();
}
function open() { panel.style.display = "flex"; render(); }
function close() { panel.style.display = "none"; }
grid.addEventListener("click", ev => { if (ev.target.tagName === "INPUT") return; const c = ev.target.closest(".petcard"); if (c) toggle(c.dataset.kind); });
grid.addEventListener("input", ev => {
  const c = chosen.find(x => x.kind === ev.target.dataset.name);
  if (c) { c.name = ev.target.value.slice(0, 16); save(); }
});
panel.addEventListener("click", ev => { if (ev.target === panel || ev.target.dataset.a === "close") close(); });
panel.addEventListener("keydown", ev => { ev.stopPropagation(); if (ev.key === "Escape") close(); });
document.getElementById("petBtn").addEventListener("click", () => panel.style.display === "flex" ? close() : open());

window.Pets = { draw, pet, treat, nap, call, menuFor, open, close, toggle, kinds: KINDS, max: PET_MAX,
  chosen: () => chosen.map(c => ({ ...c })), where: k => live.get(k), loved: k => love[k] || 0 };
})();
