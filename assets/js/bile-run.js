/* The bile acid run: a small game on /play/. No external libraries.
   One trip = small intestine, ileum, colon. A caught transporter, or the colon wall after two microbes, starts the next trip.
   Lengths are in game units: the drawing is always 600 units high. */
(function () {
  "use strict";
  var box = document.getElementById("run");
  if (!box) return;
  var cv = box.querySelector("canvas"), ctx = cv.getContext("2d");
  var $ = function (q) { return box.querySelector(q); };
  var intro = $(".run-intro"), over = $(".run-over"), paused = $(".run-paused"), say = $(".run-say"), hold = $(".run-hold");
  var fills = box.querySelectorAll(".run-map i"), stops = box.querySelectorAll(".run-map li");
  var quiet = matchMedia("(prefers-reduced-motion:reduce)");
  var off = new AbortController(), on = function (el, type, fn, o) { el.addEventListener(type, fn, Object.assign({ signal: off.signal }, o)); };
  function cue(detail) { document.dispatchEvent(new CustomEvent("cue", { detail: detail })); }
  function still() { return quiet.matches || document.documentElement.classList.contains("still"); }

  var SMALL = 2600, ILEUM = SMALL + 1900, END = ILEUM + 3300, R = 26;
  var COL = { amber: "#d6ae6a", rose: "#d38b8f", cyan: "#86aecb", lime: "#9cc29a", violet: "#b094d6", text: "#e8e4dc", fat: "#efe2b0", fibre: "#a98d62" };
  var W = 1000, scale = 1, px = 240, S = null, mode = "intro", raf = 0, last = 0, keys = {}, best = 0;
  try { best = +localStorage.getItem("bile-run-best") || 0; } catch (e) {}

  /* ---------- the gut ---------- */
  function mix(a, b, t) { return a + (b - a) * t; }
  function ease(x, at) { return Math.max(0, Math.min(1, (x - at + 150) / 300)); } // soft border between two regions
  function middle(x) { return 300 + 44 * Math.sin(x / 410) + 18 * Math.sin(x / 173); }
  function half(x) {
    var i = ease(x, SMALL), c = ease(x, ILEUM), wave = still() ? 0 : 16 * Math.sin(x / 230 - S.t * 1.2); // the wall squeezes food along
    return mix(mix(212, 190, i), 206 + 26 * Math.abs(Math.sin(x / 150)), c) + wave;
  }
  function top(x) { return middle(x) - half(x); }
  function bottom(x) { return middle(x) + half(x); }
  function region(x) { return x < SMALL ? 0 : x < ILEUM ? 1 : 2; }

  /* ---------- one trip ---------- */
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function trip() {
    var n = S.trips, list = [], x, i;
    for (x = 620; x < SMALL - 100; x += rnd(200, 270)) list.push({ kind: "fat", x: x, f: rnd(0.16, 0.84), r: rnd(20, 32) });
    var strands = Math.min(2 + n, 9);
    for (i = 0; i < strands; i++) list.push({ kind: "fibre", x: 900 + (SMALL - 1000) * (i + rnd(0.2, 0.8)) / strands, f: rnd(0.2, 0.8), a: rnd(0, 6) });
    var gates = Math.max(1, 4 - Math.floor(n / 2)), side = Math.random() < 0.5;
    for (i = 0; i < gates; i++) {
      x = gates > 1 ? SMALL + 330 + 1420 * i / (gates - 1) : SMALL + 1000;
      list.push({ kind: "gate", x: x, up: side });
      if (i && n) list.push({ kind: "fibre", x: x - rnd(190, 250), f: side ? 0.22 : 0.78, a: rnd(0, 6) }); // guards the straight way in
      side = !side;
    }
    ["cut", "cut", "oh", "cut", "oh", "cut", "oh", "oh"].forEach(function (k, j) {
      if (j < 4 ? n > 4 && j % 2 : n > 7 && j % 2) return; // fewer helpers on later trips
      list.push({ kind: k, x: ILEUM + 420 + j * 330, f: rnd(0.2, 0.8), a: rnd(0, 6) });
      if (j % 2 && n) list.push({ kind: "fibre", x: ILEUM + 585 + j * 330, f: rnd(0.25, 0.75), a: rnd(0, 6) });
    });
    S.list = list; S.d = -px; S.seen = -1; S.tag = true; S.stuck = 0; S.free = 0;
  }
  function begin() {
    S = { t: 0, trips: 0, fat: 0, oh: true, y: 300, v: 0, aim: null, bits: [], list: [], d: 0, home: 0, flash: 0 };
    trip();
    mode = "play"; show(); tell("Break up the fat droplets. Keep clear of the fibre.");
    cv.focus({ preventScroll: true }); box.scrollIntoView({ block: "center", behavior: "instant" }); loop();
  }
  function tell(text) { if (say.textContent !== text) say.textContent = text; }
  function speed() { return Math.min(1400, 235 + 30 * S.trips) * Math.max(0.74, Math.min(1, W / 900)); }

  function absorbed(how) {
    S.trips++; S.home = 2.4; S.how = how; S.free = 0; S.stuck = 0;
    cue({ name: "bite" });
    tell(how === "gate" ? "Caught. A transporter lifts you out of the gut and into the blood, back to the liver."
      : "Through. Without the tag and that OH, you can slip through the wall yourself. Back to the liver.");
  }
  function finish() {
    mode = "over";
    var n = S.trips, record = n > best, share = Math.round((1 - Math.pow(0.95, n)) * 100);
    if (record) { best = n; try { localStorage.setItem("bile-run-best", n); } catch (e) {} }
    $("[data-trips]").textContent = n === 1 ? "1 trip" : n + " trips";
    $("[data-verdict]").textContent = n
      ? "Real bile acids are lost on about 1 trip in 20. At that rate, about " + share + "% of them would be gone after " + (n === 1 ? "1 trip" : n + " trips") + "."
      : "You were lost on the first trip. That happens to about 1 real bile acid in 20.";
    $("[data-tally]").textContent = "You broke up " + S.fat + (S.fat === 1 ? " fat droplet" : " fat droplets") + " and finished as " + (S.oh ? "cholic acid, the form the liver made." : "deoxycholic acid, the form gut bacteria make.") +
      (record ? " That is your best run yet." : best ? " Your best is " + best + (best === 1 ? " trip." : " trips.") : "");
    tell(""); show(); over.querySelector("button").focus({ preventScroll: true });
  }

  function update(dt) {
    S.t += dt; S.flash = Math.max(0, S.flash - dt);
    S.bits = S.bits.filter(function (b) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.97; b.vy *= 0.97; return (b.life -= dt) > 0; });
    if (S.home > 0) { // in the blood
      S.home -= dt; S.y += (300 - S.y) * Math.min(1, dt * 4);
      if (S.home <= 0) { S.bits = []; trip(); tell("The liver tags you again and sends you round. Trip " + (S.trips + 1) + "."); }
      return;
    }
    S.d += speed() * dt;
    var x = S.d + px, lo = top(x) + 24 + R, hi = bottom(x) - 24 - R, at = region(x);
    S.free = Math.max(0, S.free - dt);
    if (S.stuck > 0) {
      S.stuck -= dt; S.v = 0;
      if (S.stuck <= 0) { S.free = 0.9; tell("Loose again."); }
    } else {
      var push = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (push) { S.aim = null; S.v += push * 2600 * dt; }
      else if (S.aim !== null) S.v += (Math.max(-620, Math.min(620, (S.aim - S.y) * 9)) - S.v) * Math.min(1, dt * 14);
      if (!push && S.aim === null) S.v *= Math.pow(0.002, dt);
      S.v = Math.max(-520, Math.min(520, S.v));
      S.y += S.v * dt;
    }
    if (S.y < lo) { S.y = lo; S.v = Math.max(0, S.v); }
    if (S.y > hi) { S.y = hi; S.v = Math.min(0, S.v); }

    if (at !== S.seen) {
      S.seen = at;
      if (at === 1) tell("Ileum. Steer into a blue transporter to get home.");
      if (at === 2) tell(S.oh ? "You missed them all, so this is the colon. Find a green microbe to cut your tag, then a violet one to take an OH." : "Colon again. Your OH is already gone, so one green microbe is enough.");
    }
    for (var i = 0; i < S.list.length; i++) {
      var e = S.list[i], dx = e.x - x;
      if (e.done || dx > 90 || dx < -90) continue;
      if (e.kind === "gate") {
        if (Math.abs(dx) < Math.max(30, 48 - 2 * S.trips) && (e.up ? S.y - lo : hi - S.y) < 16 && S.stuck <= 0) { e.done = true; return absorbed("gate"); }
        continue;
      }
      var dy = place(e) - S.y, near = Math.hypot(dx, dy);
      if (e.kind === "fat" && near < e.r + R) {
        e.done = true; S.fat++; cue({ name: "note", i: S.fat });
        for (var k = 0; k < 9; k++) S.bits.push({ x: e.x, y: S.y + dy, vx: rnd(-150, 190), vy: rnd(-170, 170), r: rnd(3, 7), life: rnd(0.6, 1.3) });
      } else if (e.kind === "fibre" && near < 34 + R * 0.7 && S.stuck <= 0 && S.free <= 0) {
        S.stuck = 1.3; cue({ name: "jar", fill: 0.9 }); tell("Caught in fibre. It carries you along for a moment.");
      } else if (e.kind === "cut" && near < 36 + R && S.tag) {
        S.tag = false; S.flash = 0.6; e.fed = true; cue({ name: "bite" });
        tell(S.oh ? "Tag cut. Now a violet microbe, to take the OH." : "Tag cut. Touch the gut wall to slip through.");
      } else if (e.kind === "oh" && near < 36 + R && S.oh) {
        if (S.tag) tell("This one can't use you while the tag is on. Green first.");
        else { S.oh = false; S.flash = 0.6; e.fed = true; cue({ name: "bite" }); tell("You are deoxycholic acid now. Touch the gut wall to slip through."); }
      }
    }
    if (at === 2 && !S.tag && !S.oh && (S.y <= lo + 1 || S.y >= hi - 1)) return absorbed("wall");
    if (x >= END) finish();
  }
  function place(e) { // where a floating thing is now
    var a = top(e.x) + 62, b = bottom(e.x) - 62, bob = still() ? 0 : Math.sin(S.t * 1.6 + (e.a || e.x)) * (10 + 4 * Math.min(S.trips, 10));
    return a + (b - a) * e.f + bob;
  }

  /* ---------- drawing ---------- */
  function rgb(a, b, t) { return "rgb(" + a.map(function (v, i) { return Math.round(mix(v, b[i], t)); }).join(",") + ")"; }
  function blend(x, three) { var i = ease(x, SMALL), c = ease(x, ILEUM); return c ? rgb(three[1], three[2], c) : rgb(three[0], three[1], i); }
  function pill(x, y, w, h, r) { ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); } // older Safari has no roundRect
  function label(text, x, y, colour) {
    ctx.font = "500 " + Math.max(17, 13 / scale) + "px Inter,system-ui,sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(17,22,27,.8)"; ctx.lineJoin = "round"; ctx.strokeText(text, x, y);
    ctx.fillStyle = colour; ctx.fillText(text, x, y);
  }
  function wall(up) {
    var edge = up ? top : bottom, s = up ? 1 : -1, x, c = S.d + W / 2;
    ctx.beginPath(); ctx.moveTo(-20, up ? -20 : 620);
    for (x = -20; x <= W + 20; x += 20) ctx.lineTo(x, edge(x + S.d));
    ctx.lineTo(W + 20, up ? -20 : 620); ctx.closePath();
    var g = ctx.createLinearGradient(0, up ? 0 : 600, 0, up ? 150 : 450);
    g.addColorStop(0, blend(c, [[52, 32, 40], [46, 34, 48], [56, 38, 34]])); g.addColorStop(1, blend(c, [[126, 74, 82], [106, 74, 98], [122, 82, 72]]));
    ctx.fillStyle = g; ctx.fill();
    // villi: long in the small intestine, shorter in the ileum, none in the colon
    ctx.beginPath();
    for (x = Math.floor((S.d - 20) / 21) * 21; x < S.d + W + 20; x += 21) {
      var len = mix(mix(30, 22, ease(x, SMALL)), 0, ease(x, ILEUM)), y = edge(x);
      if (len < 2) continue;
      var lean = still() ? 0 : Math.sin(x / 90 - S.t * 2) * 5, h = len * (0.82 + 0.18 * Math.sin(x * 7));
      ctx.moveTo(x - S.d - 8, y - s * 4);
      ctx.bezierCurveTo(x - S.d - 9 + lean, y + s * h * 1.3, x - S.d + 9 + lean, y + s * h * 1.3, x - S.d + 8, y - s * 4);
    }
    ctx.fillStyle = blend(c, [[170, 104, 110], [140, 102, 128], [140, 96, 84]]); ctx.fill();
    ctx.beginPath();
    for (x = -20; x <= W + 20; x += 20) ctx.lineTo(x, edge(x + S.d) + s * mix(-9, 0, ease(x + S.d, ILEUM)));
    ctx.strokeStyle = blend(c, [[196, 128, 130], [164, 122, 150], [172, 122, 106]]); ctx.lineWidth = 5; ctx.stroke();
  }
  function gate(e) {
    var x = e.x - S.d, y = e.up ? top(e.x) : bottom(e.x), s = e.up ? 1 : -1, glow = still() ? 0.5 : 0.5 + 0.3 * Math.sin(S.t * 5);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, s);
    var g = ctx.createRadialGradient(0, 24, 4, 0, 24, 92);
    g.addColorStop(0, "rgba(134,174,203," + glow + ")"); g.addColorStop(1, "rgba(134,174,203,0)");
    ctx.fillStyle = g; ctx.fillRect(-92, -40, 184, 160);
    ctx.fillStyle = "#11161b"; ctx.beginPath(); pill(-22, -70, 44, 104, 8); ctx.fill();
    [-1, 1].forEach(function (m) {
      ctx.beginPath(); ctx.moveTo(m * 20, -70); ctx.bezierCurveTo(m * 16, -20, m * 14, 10, m * 34, 40); ctx.bezierCurveTo(m * 62, 44, m * 58, -10, m * 50, -70); ctx.closePath();
      ctx.fillStyle = "#5f8aa9"; ctx.fill(); ctx.strokeStyle = "#b9d3e5"; ctx.lineWidth = 3; ctx.stroke();
    });
    ctx.restore();
    label("Transporter", x, y + s * 78 + 6, "#c4dbea");
  }
  function fat(e) {
    var x = e.x - S.d, y = place(e), g = ctx.createRadialGradient(x - e.r * 0.35, y - e.r * 0.4, 2, x, y, e.r);
    g.addColorStop(0, "#fffbe6"); g.addColorStop(0.5, COL.fat); g.addColorStop(1, "#b99f5c");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, e.r, 0, 7); ctx.fill();
  }
  function fibre(e, held) {
    var x = e.x - S.d, y = held === undefined ? place(e) : held, k, a;
    ctx.save(); ctx.translate(x, y); ctx.rotate(e.a + (still() ? 0 : Math.sin(S.t + e.a) * 0.15)); ctx.lineCap = "round";
    [["#5b4a33", 10], [COL.fibre, 5]].forEach(function (pass) {
      ctx.strokeStyle = pass[0]; ctx.lineWidth = pass[1];
      for (k = 0; k < 4; k++) {
        a = k * 0.8; ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52);
        ctx.bezierCurveTo(Math.cos(a + 1.6) * 44, Math.sin(a + 1.6) * 44, Math.cos(a - 1.5) * 44, Math.sin(a - 1.5) * 44, -Math.cos(a) * 52, -Math.sin(a) * 52);
        ctx.stroke();
      }
    });
    ctx.restore();
  }
  function microbe(e) {
    var x = e.x - S.d, y = place(e), cut = e.kind === "cut", t = still() ? 0 : S.t * 9, k, i;
    var useful = cut ? S.tag : S.oh;
    ctx.save(); ctx.globalAlpha = useful || e.fed ? 1 : 0.45; ctx.translate(x, y); ctx.lineCap = "round";
    ctx.strokeStyle = cut ? COL.lime : COL.violet; ctx.lineWidth = 3;
    for (k = -1; k <= 1; k++) {
      ctx.beginPath(); ctx.moveTo(34, k * 7);
      for (i = 1; i < 9; i++) ctx.lineTo(34 + i * 6, k * 10 + Math.sin(i * 0.9 - t + k) * 5);
      ctx.stroke();
    }
    var g = ctx.createLinearGradient(0, -24, 0, 24);
    g.addColorStop(0, cut ? "#b7d8b4" : "#cbb3ea"); g.addColorStop(1, cut ? "#4d7355" : "#66508c");
    ctx.fillStyle = g; ctx.beginPath();
    if (cut) pill(-40, -21, 78, 42, 21); else pill(-30, -26, 62, 52, 26); // two shapes, so colour is not the only cue
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#11161b"; ctx.beginPath(); ctx.arc(-22, -6, 3.6, 0, 7); ctx.arc(-22, 7, 3.6, 0, 7); ctx.fill();
    ctx.restore();
    if (useful) label(cut ? "Cuts the tag" : "Takes an OH", x, y - 40, cut ? "#c5dfc3" : "#d8c8ee");
  }
  function molecule(x, y, tilt) {
    var c = S.oh ? COL.amber : COL.rose, r = 14, w = r * Math.sqrt(3), i, k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    var g = ctx.createRadialGradient(0, 0, 6, 0, 0, 74);
    g.addColorStop(0, S.oh ? "rgba(214,174,106,.42)" : "rgba(211,139,143,.46)"); g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 74, 0, 7); ctx.fill();
    ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = c; ctx.fillStyle = "#1a1d20"; ctx.lineWidth = 4;
    // the steroid core: three six-sided rings and one five-sided ring
    [[-w * 1.5, r * 0.75], [-w * 0.5, r * 0.75], [0, -r * 0.75]].forEach(function (p) {
      ctx.beginPath(); for (i = 0; i < 6; i++) ctx.lineTo(p[0] + r * Math.sin(i * Math.PI / 3), p[1] - r * Math.cos(i * Math.PI / 3));
      ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    ctx.beginPath(); [[w * 0.5, -r * 1.25], [w * 1.12, -r * 1.5], [w * 1.5, -r * 0.75], [w * 1.12, 0], [w * 0.5, -r * 0.25]].forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(w * 1.12, -r * 1.5); ctx.lineTo(w * 1.5, -r * 2.2); ctx.lineTo(w * 2.1, -r * 2.05); ctx.stroke(); // side chain
    if (S.tag) { ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.arc(w * 2.1 + 9, -r * 2.05, 10, 0, 7); ctx.fill(); ctx.strokeStyle = "#dbe9f3"; ctx.lineWidth = 2.5; ctx.stroke(); }
    // OH groups: three on cholic acid, two on deoxycholic acid
    [[-w * 2, r * 1.5], [-w * 0.1, r * 1.9], [w * 0.05, -r * 2]].forEach(function (p, j) {
      if (j === 1 && !S.oh) return;
      ctx.fillStyle = COL.text; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, 7); ctx.fill();
    });
    if (S.flash > 0) { ctx.globalAlpha = S.flash / 0.6; ctx.strokeStyle = COL.text; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 40 + (0.6 - S.flash) * 80, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  function blood() { // the way home: portal vein to liver
    var g = ctx.createLinearGradient(0, 0, 0, 600), k, i;
    g.addColorStop(0, "#1c1216"); g.addColorStop(0.22, "#4a2229"); g.addColorStop(0.5, "#5d2a31"); g.addColorStop(0.78, "#4a2229"); g.addColorStop(1, "#1c1216");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 600);
    for (i = 0; i < 26; i++) {
      var speedy = 260 + (i * 53) % 190, x = W + 90 - ((i * 271 + S.t * (still() ? 60 : speedy)) % (W + 180)), y = 90 + (i * 97) % 430, r = 24 + (i * 7) % 14;
      ctx.save(); ctx.translate(x, y); ctx.rotate(i); ctx.scale(1, 0.72);
      ctx.fillStyle = "#a34b50"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
      ctx.fillStyle = "#7f363c"; ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, 7); ctx.fill(); ctx.restore();
    }
    var there = Math.max(0, Math.min(1, (1.1 - S.home) / 0.9)); // the liver comes in from the right
    if (there) {
      ctx.save(); ctx.translate(W + 330 - 400 * there, 300);
      ctx.fillStyle = "#7a3d43"; ctx.beginPath(); ctx.moveTo(-190, 60); ctx.bezierCurveTo(-250, -170, 0, -290, 300, -230); ctx.lineTo(300, 220); ctx.bezierCurveTo(120, 250, -90, 210, -190, 60); ctx.fill();
      ctx.strokeStyle = "#b8757a"; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
      label("Liver", W + 330 - 400 * there - 60, 290, COL.text);
    }
    label("Portal vein", W / 2, 60, "#e7c3c5");
  }
  function draw() {
    ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
    if (S.home > 0) { blood(); molecule(px + (2.4 - S.home) * W * 0.09, S.y, 0); return; }
    var c = S.d + W / 2, i, g = ctx.createLinearGradient(0, 60, 0, 540);
    g.addColorStop(0, blend(c, [[24, 20, 26], [22, 22, 32], [26, 23, 22]])); g.addColorStop(0.5, blend(c, [[44, 33, 38], [36, 35, 50], [46, 40, 36]])); g.addColorStop(1, blend(c, [[24, 20, 26], [22, 22, 32], [26, 23, 22]]));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 600);
    ctx.fillStyle = "rgba(232,228,220,.09)"; // specks further back move more slowly
    for (i = 0; i < 46; i++) { var sx = ((i * 197 - S.d * (0.35 + (i % 4) * 0.12)) % (W + 40) + W + 40) % (W + 40) - 20; ctx.beginPath(); ctx.arc(sx, 90 + (i * 83) % 420, 2 + i % 5, 0, 7); ctx.fill(); }
    wall(true); wall(false);
    var passable = !S.tag && !S.oh && S.seen === 2;
    if (passable) { // the whole wall is open now
      ctx.strokeStyle = "rgba(211,139,143," + (still() ? 0.8 : 0.6 + 0.3 * Math.sin(S.t * 6)) + ")"; ctx.lineWidth = 9;
      [top, bottom].forEach(function (f, j) { ctx.beginPath(); for (i = -20; i <= W + 20; i += 20) ctx.lineTo(i, f(i + S.d) + (j ? -8 : 8)); ctx.stroke(); });
    }
    S.list.forEach(function (e) {
      if (e.x < S.d - 120 || e.x > S.d + W + 120 || (e.done && e.kind !== "gate")) return;
      ({ gate: gate, fat: fat, fibre: fibre, cut: microbe, oh: microbe })[e.kind](e);
    });
    ctx.fillStyle = COL.fat;
    S.bits.forEach(function (b) { ctx.globalAlpha = Math.min(1, b.life * 2); ctx.beginPath(); ctx.arc(b.x - S.d, b.y, b.r, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
    molecule(px, S.y, S.v / 1500);
    if (S.stuck > 0) fibre({ x: S.d + px, a: 1 }, S.y); // the strand that holds you
    if (S.trips === 0 && S.d < 380) label("You", px, S.y - 58, COL.text);
  }

  function hud() {
    var x = S.d + px, ends = [0, SMALL, ILEUM, END];
    fills.forEach(function (f, i) { f.style.transform = "scaleX(" + (S.home > 0 ? 0 : Math.max(0, Math.min(1, (x - ends[i]) / (ends[i + 1] - ends[i])))) + ")"; });
    stops.forEach(function (s, i) { s.classList.toggle("on", !(S.home > 0) && region(x) === i); });
    $("[data-now]").textContent = S.trips; $("[data-fat]").textContent = S.fat;
  }

  /* ---------- running, pausing ---------- */
  function frame(now) {
    raf = 0;
    if (mode !== "play") return;
    var dt = Math.min(0.04, (now - last) / 1000 || 0); last = now;
    update(dt); draw(); hud();
    if (mode === "play") raf = requestAnimationFrame(frame);
  }
  function loop() { last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
  function show() {
    intro.hidden = mode !== "intro"; over.hidden = mode !== "over"; paused.hidden = mode !== "pause";
    hold.hidden = mode !== "play"; box.classList.toggle("playing", mode === "play");
    keys = {};
  }
  function pause() { if (mode === "play") { mode = "pause"; show(); paused.querySelector("button").focus({ preventScroll: true }); } }
  function resume() { mode = "play"; show(); cv.focus({ preventScroll: true }); loop(); }
  function size() {
    var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var had = px; scale = h / 600; W = w / scale; px = Math.min(260, W * 0.24);
    if (S) { S.d += had - px; draw(); }
  }

  box.querySelectorAll("[data-go]").forEach(function (b) { on(b, "click", begin); });
  on(paused.querySelector("button"), "click", resume);
  on(hold, "click", pause);
  var KEY = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down" };
  on(document, "keydown", function (e) {
    if (mode !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape" || e.key === "p" || e.key === "P") { e.preventDefault(); pause(); }
    else if (KEY[e.key]) { e.preventDefault(); keys[KEY[e.key]] = true; }
  });
  on(document, "keyup", function (e) { if (KEY[e.key]) keys[KEY[e.key]] = false; });
  function point(e) { var r = cv.getBoundingClientRect(); if (S) S.aim = (e.clientY - r.top) / scale; }
  on(cv, "pointermove", point); on(cv, "pointerdown", point);
  on(window, "blur", pause);
  on(document, "visibilitychange", function () { if (document.hidden) pause(); });
  on(document, "pageleave", function () { mode = "gone"; cancelAnimationFrame(raf); sized.disconnect(); seen.disconnect(); off.abort(); });
  var sized = new ResizeObserver(size); sized.observe(cv);
  var seen = new IntersectionObserver(function (es) { if (!es[es.length - 1].isIntersecting) pause(); }); seen.observe(cv);

  // a quiet picture behind the start card
  S = { t: 1, trips: 0, fat: 0, oh: true, tag: true, y: 300, v: 0, aim: null, bits: [], list: [], d: 0, home: 0, flash: 0, stuck: 0, seen: 0 };
  trip(); S.d = 420; size(); show(); box.classList.add("ready");
})();
