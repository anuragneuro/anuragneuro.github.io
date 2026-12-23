/* Anurag Tyagi — site interactions. No external libraries. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var page = document.documentElement;
  function still() { return reduced || page.classList.contains("still"); } // no movement unless the reader asks for it

  // tells sound.js what just happened in a drawing; nothing is heard unless the reader has turned sound on
  function cue(detail) { document.dispatchEvent(new CustomEvent("cue", { detail: detail })); }

  /* ---------- Pause / play all animations ---------- */
  var motion = document.querySelectorAll("[data-motion]");
  function nameMotion() { motion.forEach(function (b) { b.textContent = still() ? "Play animations" : "Pause animations"; }); }
  if (!reduced) {
    motion.forEach(function (b) {
      b.hidden = false;
      b.addEventListener("click", function () {
        var off = page.classList.toggle("still");
        try { off ? localStorage.setItem("still", "1") : localStorage.removeItem("still"); } catch (e) {}
        nameMotion();
        document.dispatchEvent(new Event("motionchange"));
      });
    });
    nameMotion();
  }

  /* ---------- Mobile nav ---------- */
  var nav = document.querySelector(".nav");
  var toggle = document.querySelector(".nav-toggle");
  if (toggle) {
    var setMenu = function (open) { nav.classList.toggle("open", open); toggle.setAttribute("aria-expanded", String(open)); };
    toggle.addEventListener("click", function () { setMenu(!nav.classList.contains("open")); });
    nav.querySelectorAll(".nav-links a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); toggle.focus(); }
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach(function (el) { revealIO.observe(el); });

  /* ---------- Project animations: 4-step players ---------- */
  document.querySelectorAll(".anim").forEach(function (fig) {
    var caps = JSON.parse(fig.dataset.captions || "[]");
    var dots = fig.querySelector(".step-dots");
    var cap = fig.querySelector(".caption");
    var svg = fig.querySelector("svg"), step = 0, timer = null, manual = false, seen = false, unplay = null;
    cap.classList.add("cap-stack");
    var capSpans = caps.map(function (t) { var s = document.createElement("span"); s.textContent = t; cap.appendChild(s); return s; });
    caps.forEach(function (_, i) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = i + 1;
      b.setAttribute("aria-label", "Show step " + (i + 1));
      b.addEventListener("click", function () { manual = true; stop(); fig.classList.remove("play-" + (i + 1)); void fig.offsetWidth; show(i + 1); });
      dots.appendChild(b);
    });
    function show(n) {
      step = n;
      for (var i = 1; i <= caps.length; i++) { fig.classList.toggle("on-" + i, i <= n); if (i <= n) fig.classList.add("play-" + i); }
      // later layers fade out first; only then are their animations reset, so nothing snaps back in view
      clearTimeout(unplay);
      unplay = setTimeout(function () { for (var k = n + 1; k <= caps.length; k++) fig.classList.remove("play-" + k); }, 750);
      dots.querySelectorAll("button").forEach(function (b, i) { b.classList.toggle("on", i === n - 1); b.setAttribute("aria-pressed", String(i === n - 1)); });
      capSpans.forEach(function (s, i) { s.classList.toggle("on", i === n - 1); });
    }
    function tick() { show(step >= caps.length ? 1 : step + 1); }
    function start() { if (manual || timer || still()) return; if (step === 0) show(1); timer = setInterval(tick, 3400); }
    function stop() { clearInterval(timer); timer = null; }
    if (still()) { svg.setCurrentTime(2.6); svg.pauseAnimations(); show(caps.length); } // moving dots stop partway along their paths
    document.addEventListener("motionchange", function () {
      if (still()) { stop(); svg.pauseAnimations(); } else { svg.unpauseAnimations(); if (seen) start(); }
    });
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen = e.isIntersecting; seen ? start() : stop(); });
    }, { threshold: 0.45 }).observe(fig);
  });

  /* ---------- Lightbox ---------- */
  // <dialog> brings its own keyboard handling: Escape closes it and focus returns to the photo
  var lb = document.createElement("dialog");
  if (lb.showModal) {
    lb.className = "lightbox";
    lb.innerHTML = '<img alt=""><p></p><button class="btn btn-ghost" type="button">Close</button>';
    document.body.appendChild(lb);
    document.querySelectorAll(".shot img, .lab-strip img").forEach(function (img) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "zoom";
      b.setAttribute("aria-label", "Enlarge photo: " + img.alt);
      img.parentNode.insertBefore(b, img); b.appendChild(img);
      b.addEventListener("click", function () {
        var big = lb.querySelector("img");
        big.src = img.src; big.alt = img.alt;
        lb.setAttribute("aria-label", img.alt);
        lb.querySelector("p").textContent = img.alt;
        lb.showModal();
      });
    });
    lb.addEventListener("click", function () { lb.close(); });
  }

  /* ---------- Contact form → mailto ---------- */
  var form = document.getElementById("contact-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = new FormData(form);
      var body = f.get("message") + "\n\n— " + f.get("name");
      window.location.href = "mailto:" + form.dataset.to +
        "?subject=" + encodeURIComponent(f.get("subject")) +
        "&body=" + encodeURIComponent(body);
    });
  }

  /* ---------- Visit counter ---------- */
  // One browser session counts as one visit, so reloading or opening more pages does not inflate it.
  // Only the live site adds to the count; previews just read it. If the service is down, the line stays hidden.
  function countVisit() {
    var live = location.hostname === window.SITE_HOST, counted = false;
    try { counted = !!sessionStorage.getItem("visit-counted"); } catch (e) {}
    fetch("https://abacus.jasoncameron.dev/" + (live && !counted ? "hit/" : "get/") + window.VISIT_COUNTER, { referrerPolicy: "no-referrer" })
      .then(function (r) { if (!r.ok) throw new Error("counter " + r.status); return r.json(); })
      .then(function (d) {
        if (typeof d.value !== "number") return;
        if (live) try { sessionStorage.setItem("visit-counted", "1"); } catch (e) {}
        document.querySelectorAll("[data-visits]").forEach(function (el) { el.textContent = d.value.toLocaleString("en-US"); });
        document.querySelectorAll(".visits").forEach(function (el) { el.hidden = false; });
      })
      .catch(function () {});
  }
  if (window.VISIT_COUNTER && window.fetch) countVisit();

  /* ---------- Share options ---------- */
  // Class names avoid the word "share" because some ad blockers hide elements that use it.
  document.querySelectorAll("[data-spread]").forEach(function (box) {
    var open = box.querySelector("button"), list = document.createElement("span");
    var url = location.origin + location.pathname, u = encodeURIComponent(url), t = encodeURIComponent(document.title);
    list.className = "spread-list"; list.hidden = true;
    function add(name, act) {
      var b = document.createElement("button");
      b.type = "button"; b.textContent = name;
      b.addEventListener("click", function () { act(b); });
      list.appendChild(b);
    }
    function site(address) { return function () { window.open(address, "_blank", "noopener"); }; }
    add("LinkedIn", site("https://www.linkedin.com/sharing/share-offsite/?url=" + u));
    add("WhatsApp", site("https://wa.me/?text=" + t + "%20" + u));
    add("X", site("https://x.com/intent/post?text=" + t + "&url=" + u));
    add("Email", function () { location.href = "mailto:?subject=" + t + "&body=" + u; });
    add("Copy link", function (b) {
      function say(text) { b.textContent = text; setTimeout(function () { b.textContent = "Copy link"; }, 2500); }
      if (!navigator.clipboard) { say(url); return; }
      navigator.clipboard.writeText(url).then(function () { say("Link copied"); }, function () { say(url); });
    });
    if (navigator.share) add("More…", function () { navigator.share({ title: document.title, url: url }).catch(function () {}); });
    box.appendChild(list);
    open.addEventListener("click", function () {
      list.hidden = !list.hidden;
      open.setAttribute("aria-expanded", String(!list.hidden));
    });
  });

  /* ---------- Hero: gut microbes → metabolite signals → neurons ---------- */
  var cv = document.getElementById("hero-canvas");
  if (!cv) return;
  var ctx = cv.getContext("2d");
  var W, H, dpr, microbes = [], neurons = [], edges = [], signals = [], pulses = [], dust = [], sprites = {}, glow, big = 1;
  var CYAN = "134,174,203", MAG = "211,139,143", AMBER = "214,174,106";
  // the cursor stirs the scene: vx/vy is its smoothed speed, which carries nearby cells along
  var mouse = { x: -999, y: -999, lx: null, ly: null, vx: 0, vy: 0 };
  var REACH = 150;

  // A representation of a mixed community: shapes and colours stand for variety, not for named species.
  // swim: self-propelled. The others have no flagella and only drift, until the cursor stirs them.
  var KINDS = [
    { shape: "rod", col: "156,194,154", swim: true, tails: 3, n: 5 },
    { shape: "rod", col: "224,138,106", swim: true, tails: 1, n: 4 },
    { shape: "comma", col: "98,190,178", swim: true, tails: 1, n: 3 },
    { shape: "spiral", col: "176,148,214", swim: true, tails: 0, n: 3 },
    { shape: "pair", col: "222,184,104", swim: false, tails: 0, n: 3 },
    { shape: "chain", col: "216,132,160", swim: false, tails: 0, n: 3 },
    { shape: "cluster", col: "190,204,112", swim: false, tails: 0, n: 2 },
    { shape: "branched", col: "122,164,222", swim: false, tails: 0, n: 3 }
  ];
  var MIX = [];
  KINDS.forEach(function (k, i) { for (var c = 0; c < k.n; c++) MIX.push(i); });

  function rand(a, b) { return a + Math.random() * (b - a); }

  function regions() {
    var narrow = W < 760;
    return {
      gut: narrow ? [0.05 * W, 0.95 * W, 0.72 * H, 0.98 * H] : [0.52 * W, 0.97 * W, 0.56 * H, 0.94 * H],
      brain: narrow ? [0.06 * W, 0.94 * W, 0.06 * H, 0.3 * H] : [0.56 * W, 0.96 * W, 0.1 * H, 0.46 * H]
    };
  }

  /* Cell bodies and glows are drawn once and stamped each frame, so many cells stay cheap to draw. */
  var SPR = 64;
  function offscreen(size) {
    var c = document.createElement("canvas"), k = dpr * 1.3;
    c.width = c.height = Math.ceil(size * k);
    var x = c.getContext("2d");
    x.scale(k, k); x.translate(size / 2, size / 2); x.lineCap = x.lineJoin = "round";
    return { c: c, x: x };
  }
  function bodyPath(x, shape) {
    x.beginPath();
    if (shape === "rod") { x.moveTo(-6, 0); x.lineTo(6, 0); }
    else if (shape === "comma") { x.moveTo(-7, 2.5); x.quadraticCurveTo(0, -5, 7, 2.5); }
    else if (shape === "branched") { x.moveTo(-8, 0); x.lineTo(1, 0); x.lineTo(7, -5); x.moveTo(1, 0); x.lineTo(7, 5); }
  }
  var COCCI = {
    pair: [[-3.6, 0], [3.6, 0]],
    chain: [[-13, 1.5], [-6.6, -1], [0, 0.8], [6.6, -0.8], [13, 1.4]],
    cluster: [[0, 0], [6.4, 1], [-5.6, 3], [2.4, -6], [-4, -4.4], [1.6, 6.6]]
  };
  function makeSprites() {
    KINDS.forEach(function (k, i) {
      if (k.shape === "spiral") return; // its body undulates, so it is drawn live
      var o = offscreen(SPR), x = o.x, balls = COCCI[k.shape], w = k.shape === "branched" ? 5 : 7.5;
      function layer(style, grow) {
        x.fillStyle = x.strokeStyle = style;
        if (balls) balls.forEach(function (p) { x.beginPath(); x.arc(p[0], p[1], 3.7 + grow / 2, 0, 6.29); x.fill(); });
        else { x.lineWidth = w + grow; bodyPath(x, k.shape); x.stroke(); }
      }
      x.shadowColor = "rgba(" + k.col + ",.8)"; x.shadowBlur = 7 * dpr;
      layer("rgb(" + k.col + ")", 0);
      x.shadowBlur = 0;
      layer("rgba(17,22,27,.38)", -2); // darker inside leaves a bright membrane
      layer("rgba(" + k.col + ",.55)", -2.2);
      x.fillStyle = "rgba(255,255,255,.35)";
      (balls || [[-2, -1.2], [2.5, -1.2]]).forEach(function (p) {
        x.beginPath(); x.arc(p[0] - (balls ? 1 : 0), p[1] - (balls ? 1.1 : 0), 0.9, 0, 6.29); x.fill();
      });
      sprites[i] = o.c;
    });
    var g = offscreen(SPR), gr = g.x.createRadialGradient(0, 0, 0, 0, 0, SPR / 2);
    gr.addColorStop(0, "rgba(" + CYAN + ",.75)"); gr.addColorStop(0.35, "rgba(" + CYAN + ",.22)"); gr.addColorStop(1, "rgba(" + CYAN + ",0)");
    g.x.fillStyle = gr; g.x.fillRect(-SPR / 2, -SPR / 2, SPR, SPR);
    glow = g.c;
  }

  // evenly scattered points: of a few random tries, keep the one furthest from the rest
  function scatter(count, box, round) {
    var pts = [], mx = (box[0] + box[1]) / 2, my = (box[2] + box[3]) / 2;
    for (var i = 0; i < count; i++) {
      var best = null, bestD = -1;
      for (var t = 0; t < 7; t++) {
        var x = rand(box[0], box[1]), y = rand(box[2], box[3]), d = 1e9;
        if (round && Math.pow(Math.abs(x - mx) / (box[1] - mx), 2.4) + Math.pow(Math.abs(y - my) / (box[3] - my), 2.4) > 1) { t--; continue; } // keep to an oval
        pts.forEach(function (p) { d = Math.min(d, (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y)); });
        if (d > bestD) { bestD = d; best = [x, y]; }
      }
      pts.push(best);
    }
    return pts;
  }

  function wire() {
    var seen = {};
    function link(p, q) {
      var key = Math.min(p, q) + "-" + Math.max(p, q);
      if (p === q || seen[key]) return;
      seen[key] = 1;
      neurons[p].links.push(edges.length); neurons[q].links.push(edges.length);
      edges.push({ a: p, b: q, bend: rand(-0.16, 0.16) });
    }
    neurons.forEach(function (n, p) {
      var near = neurons.map(function (m, q) { return [(m.ox - n.ox) * (m.ox - n.ox) + (m.oy - n.oy) * (m.oy - n.oy), q]; })
        .sort(function (a, b) { return a[0] - b[0]; });
      for (var k = 1; k <= 5 && k < near.length; k++) link(p, near[k][1]);
      if (p % 3 === 0 && near.length > 14) link(p, near[8 + ((Math.random() * 6) | 0)][1]); // a few longer axons
    });
  }

  function build() {
    var oW = W, oH = H, oD = dpr;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    if (W === oW && H === oH && dpr === oD) return; // phones fire resize when the address bar moves
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    if (dpr !== oD) makeSprites();
    var R = regions(), g = R.gut, b = R.brain;
    if (oW && (oW < 760) === (W < 760)) { // same layout: stretch the scene instead of reshuffling it
      var kx = W / oW, ky = H / oH;
      microbes.forEach(function (m) { m.x *= kx; m.y *= ky; m.home = g; });
      neurons.forEach(function (n) { n.x *= kx; n.y *= ky; n.ox *= kx; n.oy *= ky; });
      signals.forEach(function (s) { s.sx *= kx; s.cx *= kx; s.sy *= ky; s.cy *= ky; });
      dust.forEach(function (d) { d.x *= kx; d.y *= ky; });
      return;
    }
    big = Math.min(1.6, Math.max(1, W / 1600)); // cells grow with a very wide window, as the text does
    var nM = W < 760 ? 58 : 130, nN = W < 760 ? 40 : 100;
    microbes = []; neurons = []; edges = []; signals = []; pulses = []; dust = [];
    scatter(nM, g).forEach(function (p, i) {
      var kind = MIX[i % MIX.length], swim = KINDS[kind].swim;
      microbes.push({ x: p[0], y: p[1], a: rand(0, 6.28), av: 0, v: swim ? rand(0.55, 1.15) : rand(0.12, 0.28),
        kx: 0, ky: 0, kind: kind, size: rand(0.75, 1.2) * big, home: g, ph: rand(0, 6.28), turn: rand(40, 260) });
    });
    microbes.sort(function (m, n) { return m.size - n.size; }); // larger cells in front
    scatter(nN, b, true).forEach(function (p, i) {
      neurons.push({ x: p[0], y: p[1], ox: p[0], oy: p[1], r: (i % 6 === 0 ? rand(4, 5.2) : rand(1.8, 3.4)) * big,
        flash: 0, hit: 0, near: 0, px: 0, py: 0, ph: rand(0, 6.28), links: [] });
    });
    wire();
    for (var k = 0; k < 70; k++) dust.push({ x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.4), v: rand(0.05, 0.25) });
  }

  function spawnSignal() {
    if (!microbes.length || !neurons.length) return;
    var m = microbes[(Math.random() * microbes.length) | 0], n = neurons[(Math.random() * neurons.length) | 0];
    signals.push({ sx: m.x, sy: m.y, n: n, cx: (m.x + n.x) / 2 + rand(-160, 60), cy: (m.y + n.y) / 2 + rand(-40, 40), t: 0, sp: rand(0.006, 0.011),
      col: Math.random() < 0.75 ? MAG : AMBER });
  }

  // a neuron that receives a signal passes it on to a few neighbours
  function relay(n) {
    n.hit = 1;
    cue({ name: "signal", x: n.x / W, y: (n.y - regions().brain[2]) / (regions().brain[3] - regions().brain[2]) });
    var from = neurons.indexOf(n);
    for (var i = 0; i < 3 && pulses.length < 60; i++) {
      pulses.push({ e: edges[n.links[(Math.random() * n.links.length) | 0]], from: from, t: 0, sp: rand(0.012, 0.022) });
    }
  }

  // turn an angle towards a target by at most `max`, the short way round
  function steer(a, target, max) {
    var d = Math.atan2(Math.sin(target - a), Math.cos(target - a));
    return a + Math.max(-max, Math.min(max, d));
  }

  function moveMicrobe(m, dt) {
    var swim = KINDS[m.kind].swim, h = m.home;
    // swimmers run, then tumble to a new heading; the rest turn slowly
    m.turn -= dt;
    if (m.turn < 0) { m.turn = rand(80, 300); m.av += swim ? rand(-0.07, 0.07) : rand(-0.012, 0.012); }
    m.av = (m.av + rand(-0.003, 0.003) * dt) * Math.pow(0.97, dt);
    m.a += m.av * dt;

    var dx = m.x - mouse.x, dy = m.y - mouse.y, dd = Math.sqrt(dx * dx + dy * dy);
    if (dd < REACH) {
      var f = 1 - dd / REACH; f *= f;
      m.kx += (dx / (dd || 1) * 0.6 + mouse.vx * 0.06) * f * dt;
      m.ky += (dy / (dd || 1) * 0.6 + mouse.vy * 0.06) * f * dt;
      if (swim) m.a = steer(m.a, Math.atan2(dy, dx), 0.14 * f * dt);
      else m.av += (mouse.vx * dy - mouse.vy * dx) * -0.000004 * f * dt; // drifting cells get spun
    }
    var damp = Math.pow(0.94, dt), kick = Math.sqrt(m.kx * m.kx + m.ky * m.ky), cap = Math.min(1, 7 / (kick || 1));
    m.kx *= damp * cap; m.ky *= damp * cap;
    m.ph += (swim ? 0.16 + kick * 0.03 : 0.04) * dt;
    m.x += (Math.cos(m.a) * m.v + m.kx) * dt;
    m.y += (Math.sin(m.a) * m.v + m.ky) * dt;

    // outside the gut area: head home, with a pull that grows with distance
    var ox = m.x < h[0] ? h[0] - m.x : m.x > h[1] ? h[1] - m.x : 0;
    var oy = m.y < h[2] ? h[2] - m.y : m.y > h[3] ? h[3] - m.y : 0;
    if (ox || oy) {
      m.a = steer(m.a, Math.atan2((h[2] + h[3]) / 2 - m.y, (h[0] + h[1]) / 2 - m.x), 0.04 * dt);
      m.kx += ox * 0.0015 * dt; m.ky += oy * 0.0015 * dt;
    }
  }

  function drawMicrobe(m) {
    var k = KINDS[m.kind], s, t;
    ctx.save();
    ctx.translate(m.x, m.y); ctx.rotate(m.a); ctx.scale(m.size, m.size);
    ctx.globalAlpha = Math.min(1, 0.6 + (m.size / big - 0.75) * 0.8);
    if (k.shape === "spiral") {
      ctx.beginPath();
      for (s = -14; s <= 14; s += 1.4) {
        var wy = Math.sin(s * 0.62 - m.ph) * 3.2;
        if (s === -14) ctx.moveTo(s, wy); else ctx.lineTo(s, wy);
      }
      ctx.strokeStyle = "rgba(" + k.col + ",.22)"; ctx.lineWidth = 6.5; ctx.stroke();
      ctx.strokeStyle = "rgb(" + k.col + ")"; ctx.lineWidth = 2.6; ctx.stroke();
    } else {
      if (k.tails) {
        ctx.strokeStyle = "rgba(" + k.col + ",.5)"; ctx.lineWidth = 1;
        for (t = 0; t < k.tails; t++) {
          var off = (t - (k.tails - 1) / 2) * 2.4;
          ctx.beginPath(); ctx.moveTo(-9, off);
          for (s = 1; s <= 8; s++) ctx.lineTo(-9 - s * 2.4, off * (1 + s * 0.22) + Math.sin(m.ph * 1.4 - s * 0.9 + t) * Math.min(3, s));
          ctx.stroke();
        }
      }
      ctx.drawImage(sprites[m.kind], -SPR / 2, -SPR / 2, SPR, SPR);
    }
    ctx.restore();
  }

  function bendPoint(e) {
    var a = neurons[e.a], b = neurons[e.b];
    return [(a.x + b.x) / 2 - (b.y - a.y) * e.bend, (a.y + b.y) / 2 + (b.x - a.x) * e.bend];
  }

  var last = 0, spawnAcc = 0, raf = 0;
  function frame(ts) {
    raf = 0;
    var dt = Math.min((ts - last) / 16.67 || 1, 3); last = ts;
    ctx.clearRect(0, 0, W, H);

    // cursor speed, smoothed and dying away when it rests
    var seen = mouse.lx !== null && mouse.x > -900, mk = Math.min(1, 0.3 * dt);
    mouse.vx += ((seen ? Math.max(-40, Math.min(40, (mouse.x - mouse.lx) / dt)) : 0) - mouse.vx) * mk;
    mouse.vy += ((seen ? Math.max(-40, Math.min(40, (mouse.y - mouse.ly) / dt)) : 0) - mouse.vy) * mk;
    mouse.lx = mouse.x > -900 ? mouse.x : null; mouse.ly = mouse.y;

    // dust
    dust.forEach(function (d) {
      d.y -= d.v * dt; if (d.y < -5) { d.y = H + 5; d.x = rand(0, W); }
      ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.28); ctx.fill();
    });

    // neurons + synaptic edges
    neurons.forEach(function (n) {
      n.ph += 0.018 * dt;
      var dx = n.ox - mouse.x, dy = n.oy - mouse.y, dd = Math.sqrt(dx * dx + dy * dy);
      var f = dd < REACH ? 1 - dd / REACH : 0, push = f * 26, ez = Math.min(1, 0.12 * dt);
      n.px += ((dd ? dx / dd * push : 0) - n.px) * ez;
      n.py += ((dd ? dy / dd * push : 0) - n.py) * ez;
      n.near += (f - n.near) * Math.min(1, 0.07 * dt);
      n.x = n.ox + Math.cos(n.ph) * 4 + n.px;
      n.y = n.oy + Math.sin(n.ph * 1.3) * 4 + n.py;
      // glow swells and fades instead of switching on in one frame
      n.hit = Math.max(0, n.hit - 0.012 * dt);
      n.flash += (n.hit * 0.6 - n.flash) * Math.min(1, 0.05 * dt);
    });
    edges.forEach(function (e) {
      var a = neurons[e.a], b = neurons[e.b], f = Math.min(1, Math.max(a.flash, b.flash) + Math.max(a.near, b.near) * 0.45), c = bendPoint(e);
      ctx.strokeStyle = "rgba(" + CYAN + "," + (0.2 + f * 0.4) + ")";
      ctx.lineWidth = 0.9 + f * 0.8;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(c[0], c[1], b.x, b.y); ctx.stroke();
    });
    for (var p = pulses.length - 1; p >= 0; p--) {
      var pu = pulses[p]; pu.t += pu.sp * dt;
      if (pu.t >= 1) { pulses.splice(p, 1); continue; }
      var na = neurons[pu.from], nb = neurons[pu.e.a === pu.from ? pu.e.b : pu.e.a], pc = bendPoint(pu.e), q = 1 - pu.t;
      ctx.fillStyle = "rgba(214,230,242," + Math.sin(pu.t * 3.14) * 0.8 + ")";
      ctx.beginPath();
      ctx.arc(q * q * na.x + 2 * q * pu.t * pc[0] + pu.t * pu.t * nb.x, q * q * na.y + 2 * q * pu.t * pc[1] + pu.t * pu.t * nb.y, 1.7, 0, 6.28);
      ctx.fill();
    }
    neurons.forEach(function (n) {
      var lit = Math.min(1, n.flash + n.near * 0.4), r = n.r + lit * 2.5, gs = r * 7;
      ctx.globalAlpha = 0.45 + lit * 0.5;
      ctx.drawImage(glow, n.x - gs / 2, n.y - gs / 2, gs, gs);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(" + CYAN + "," + (0.75 + lit * 0.25) + ")";
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 6.28); ctx.fill();
    });

    // microbes
    microbes.forEach(function (m) { moveMicrobe(m, dt); drawMicrobe(m); });

    // metabolite signals: gut → brain
    spawnAcc += dt;
    if (spawnAcc > (W < 760 ? 12 : 8)) { spawnAcc = 0; spawnSignal(); }
    for (var i = signals.length - 1; i >= 0; i--) {
      var sg = signals[i]; sg.t += sg.sp * dt;
      var ex = sg.n.x, ey = sg.n.y;
      var vis = Math.max(0, Math.min(1, sg.t / 0.08, (1 - sg.t) / 0.12)); // fade in and out at the ends
      for (var k = 0; k < 6; k++) {
        var tt = Math.max(0, sg.t - k * 0.018), u = 1 - tt;
        var x = u * u * sg.sx + 2 * u * tt * sg.cx + tt * tt * ex;
        var y = u * u * sg.sy + 2 * u * tt * sg.cy + tt * tt * ey;
        ctx.fillStyle = "rgba(" + sg.col + "," + (k === 0 ? 1 : 0.5 - k * 0.08) * vis + ")";
        if (k === 0) { ctx.shadowColor = "rgba(" + sg.col + "," + vis + ")"; ctx.shadowBlur = 6; }
        ctx.beginPath(); ctx.arc(x, y, k === 0 ? 3 : 2.2 - k * 0.3, 0, 6.28); ctx.fill();
        ctx.shadowBlur = 0;
      }
      if (sg.t >= 1) { relay(sg.n); signals.splice(i, 1); }
    }

    if (running && !raf) raf = requestAnimationFrame(frame);
  }

  var running = false;
  function play() { if (!running && !still()) { running = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); } }
  function pause() { running = false; }

  build();
  if (still()) { frame(16); } else { for (var w = 0; w < 6; w++) spawnSignal(); play(); }
  var onScreen = false;
  new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; onScreen ? play() : pause(); }).observe(cv);
  document.addEventListener("motionchange", function () { still() ? pause() : onScreen && play(); });
  window.addEventListener("resize", function () { if (!cv.isConnected) return; clearTimeout(build.t); build.t = setTimeout(function () { build(); if (still()) frame(last + 16); }, 150); });
  var hero = cv.parentElement;
  function track(e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }
  hero.addEventListener("pointermove", track);
  hero.addEventListener("pointerdown", track); // a tap on a phone stirs the cells too
  hero.addEventListener("pointerleave", function () { mouse.x = mouse.y = -999; });
})();

/* ---------- blog category filter ---------- */
document.querySelectorAll(".chips").forEach((bar) => {
  const cards = document.querySelectorAll(bar.dataset.filter + " .post-card");
  bar.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    bar.querySelectorAll(".chip").forEach((c) => { c.classList.toggle("on", c === b); c.setAttribute("aria-pressed", String(c === b)); });
    cards.forEach((card) => { card.style.display = !b.dataset.cat || card.dataset.cat === b.dataset.cat ? "" : "none"; });
  });
});

/* ---------- bile acid figure: a microbe turns cholic acid into deoxycholic acid ---------- */
(function () {
  const fig = document.getElementById("bileacid");
  if (!fig) return;
  const go = fig.querySelector(".ba-go");
  let timer = 0;
  const show = (done) => {
    fig.classList.remove("at");
    fig.classList.toggle("is-dca", done);
    document.dispatchEvent(new CustomEvent("cue", { detail: { name: done ? "bite" : "tap" } }));
    go.textContent = done ? "Start again" : "Let a gut microbe in";
  };
  go.hidden = false;
  go.addEventListener("click", () => {
    if (fig.classList.contains("at")) return; // the microbe is already on its way
    clearTimeout(timer);
    if (fig.classList.contains("is-dca")) return show(false);
    if (matchMedia("(prefers-reduced-motion:reduce)").matches || document.documentElement.classList.contains("still")) return show(true);
    fig.classList.add("at");
    timer = setTimeout(() => show(true), 950);
  });
})();

/* ---------- evidence jars ---------- */
document.querySelectorAll(".jar").forEach((jar, i, all) => {
  jar.addEventListener("click", () => {
    all.forEach((j) => {
      j.setAttribute("aria-pressed", String(j === jar));
      document.getElementById(j.getAttribute("aria-controls")).classList.toggle("on", j === jar);
    });
  });
});

/* ---------- posts: contents list built from the headings ---------- */
(function () {
  const toc = document.querySelector(".toc"), heads = [...document.querySelectorAll(".prose h2[id]")];
  if (!toc || heads.length < 2) return;
  const wide = matchMedia("(min-width:1000px)"), fit = () => { toc.open = wide.matches; };
  const links = heads.map((h) => {
    const a = document.createElement("a"), li = document.createElement("li");
    a.href = "#" + h.id; a.textContent = h.textContent;
    li.append(a); toc.querySelector("ol").append(li);
    return a;
  });
  fit(); wide.addEventListener("change", fit);
  toc.hidden = false;
  const mark = () => {
    const at = heads.filter((h) => h.getBoundingClientRect().top < 140).length - 1; // the last heading above the reading line
    links.forEach((a, i) => { i === at ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); });
  };
  addEventListener("scroll", mark, { passive: true }); mark();
})();
