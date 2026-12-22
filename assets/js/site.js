/* Anurag Tyagi — site interactions. No external libraries. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Mobile nav ---------- */
  var nav = document.querySelector(".nav");
  var toggle = document.querySelector(".nav-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll(".nav-links a").forEach(function (a) {
      a.addEventListener("click", function () { nav.classList.remove("open"); });
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll(".reveal").forEach(function (el) { revealIO.observe(el); });

  /* ---------- Count-up stats ---------- */
  var countIO = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || "", t0 = null;
      countIO.unobserve(el);
      if (reduced) { el.textContent = end + suf; return; }
      function step(ts) {
        if (!t0) t0 = ts;
        var p = Math.min((ts - t0) / 1200, 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + (p === 1 ? suf : "");
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll("[data-count]").forEach(function (el) { countIO.observe(el); });

  /* ---------- Project animations: 4-step players ---------- */
  document.querySelectorAll(".anim").forEach(function (fig) {
    var caps = JSON.parse(fig.dataset.captions || "[]");
    var dots = fig.querySelector(".step-dots");
    var cap = fig.querySelector(".caption");
    var step = 0, timer = null, manual = false, unplay = null;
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
      dots.querySelectorAll("button").forEach(function (b, i) { b.classList.toggle("on", i === n - 1); });
      capSpans.forEach(function (s, i) { s.classList.toggle("on", i === n - 1); });
    }
    function tick() { show(step >= caps.length ? 1 : step + 1); }
    function start() { if (manual || timer) return; if (step === 0) show(1); timer = setInterval(tick, 3400); }
    function stop() { clearInterval(timer); timer = null; }
    if (reduced) { show(caps.length); return; }
    new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.isIntersecting ? start() : stop(); });
    }, { threshold: 0.45 }).observe(fig);
  });

  /* ---------- Lightbox ---------- */
  var lb = document.createElement("div");
  lb.className = "lightbox";
  lb.innerHTML = '<img alt=""><p class="mono"></p>';
  document.body.appendChild(lb);
  document.querySelectorAll(".shot img, .lab-strip img").forEach(function (img) {
    img.addEventListener("click", function () {
      lb.querySelector("img").src = img.src;
      lb.querySelector("img").alt = img.alt;
      lb.querySelector("p").textContent = img.alt;
      lb.classList.add("open");
    });
  });
  lb.addEventListener("click", function () { lb.classList.remove("open"); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") lb.classList.remove("open"); });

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

  /* ---------- Hero: gut microbes → metabolite signals → neurons ---------- */
  var cv = document.getElementById("hero-canvas");
  if (!cv) return;
  var ctx = cv.getContext("2d");
  var W, H, dpr, microbes = [], neurons = [], edges = [], signals = [], dust = [];
  var mouse = { x: -999, y: -999 };
  var LIME = "156,194,154", CYAN = "134,174,203", MAG = "211,139,143";

  function rand(a, b) { return a + Math.random() * (b - a); }

  function regions() {
    var narrow = W < 760;
    return {
      gut: narrow ? [0.05 * W, 0.95 * W, 0.68 * H, 0.97 * H] : [0.52 * W, 0.97 * W, 0.58 * H, 0.94 * H],
      brain: narrow ? [0.1 * W, 0.9 * W, 0.06 * H, 0.3 * H] : [0.58 * W, 0.95 * W, 0.1 * H, 0.44 * H]
    };
  }

  function build() {
    var oW = W, oH = H, oD = dpr;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    if (W === oW && H === oH && dpr === oD) return; // phones fire resize when the address bar moves
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var R = regions(), g = R.gut, b = R.brain;
    if (oW && (oW < 760) === (W < 760)) { // same layout: stretch the scene instead of reshuffling it
      var kx = W / oW, ky = H / oH;
      microbes.forEach(function (m) { m.x *= kx; m.y *= ky; m.home = g; });
      neurons.forEach(function (n) { n.x *= kx; n.y *= ky; n.ox *= kx; n.oy *= ky; });
      signals.forEach(function (s) { s.sx *= kx; s.cx *= kx; s.sy *= ky; s.cy *= ky; });
      dust.forEach(function (d) { d.x *= kx; d.y *= ky; });
      return;
    }
    var nM = W < 760 ? 26 : 46, nN = W < 760 ? 16 : 28;
    microbes = []; neurons = []; edges = []; signals = []; dust = [];
    for (var i = 0; i < nM; i++) {
      microbes.push({ x: rand(g[0], g[1]), y: rand(g[2], g[3]), a: rand(0, 6.28), av: 0, v: rand(0.15, 0.45),
        rod: Math.random() < 0.65, len: rand(10, 18), home: g, ph: rand(0, 6.28) });
    }
    for (var j = 0; j < nN; j++) {
      var nx = rand(b[0], b[1]), ny = rand(b[2], b[3]);
      neurons.push({ x: nx, y: ny, ox: nx, oy: ny, r: rand(2.5, 4.5), flash: 0, hit: 0, px: 0, py: 0, ph: rand(0, 6.28) });
    }
    var maxD = Math.max(90, (b[1] - b[0]) / 4.2);
    for (var p = 0; p < nN; p++) for (var q = p + 1; q < nN; q++) {
      var dx = neurons[p].ox - neurons[q].ox, dy = neurons[p].oy - neurons[q].oy;
      if (dx * dx + dy * dy < maxD * maxD) edges.push([p, q]);
    }
    for (var k = 0; k < 70; k++) dust.push({ x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.4), v: rand(0.05, 0.25) });
  }

  function spawnSignal() {
    if (!microbes.length || !neurons.length) return;
    var m = microbes[(Math.random() * microbes.length) | 0], n = neurons[(Math.random() * neurons.length) | 0];
    signals.push({ sx: m.x, sy: m.y, n: n, cx: (m.x + n.x) / 2 + rand(-160, 60), cy: (m.y + n.y) / 2 + rand(-40, 40), t: 0, sp: rand(0.006, 0.011),
      col: Math.random() < 0.75 ? MAG : "214,174,106" });
  }

  // turn an angle towards a target by at most `max`, the short way round
  function steer(a, target, max) {
    var d = Math.atan2(Math.sin(target - a), Math.cos(target - a));
    return a + Math.max(-max, Math.min(max, d));
  }

  var last = 0, spawnAcc = 0, raf = 0;
  function frame(ts) {
    raf = 0;
    var dt = Math.min((ts - last) / 16.67 || 1, 3); last = ts;
    ctx.clearRect(0, 0, W, H);

    // dust
    dust.forEach(function (d) {
      d.y -= d.v * dt; if (d.y < -5) { d.y = H + 5; d.x = rand(0, W); }
      ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 6.28); ctx.fill();
    });

    // neurons + synaptic edges
    neurons.forEach(function (n) {
      n.ph += 0.01 * dt;
      var dx = n.ox - mouse.x, dy = n.oy - mouse.y, dd = Math.sqrt(dx * dx + dy * dy);
      var push = dd < 120 ? (120 - dd) / 120 * 18 : 0;
      var ez = Math.min(1, 0.12 * dt);
      n.px += ((dd ? dx / dd * push : 0) - n.px) * ez;
      n.py += ((dd ? dy / dd * push : 0) - n.py) * ez;
      n.x = n.ox + Math.cos(n.ph) * 3 + n.px;
      n.y = n.oy + Math.sin(n.ph * 1.3) * 3 + n.py;
      // glow swells and fades instead of switching on in one frame
      n.hit = Math.max(0, n.hit - 0.012 * dt);
      n.flash += (n.hit * 0.6 - n.flash) * Math.min(1, 0.05 * dt);
    });
    edges.forEach(function (e) {
      var a = neurons[e[0]], b = neurons[e[1]], f = Math.max(a.flash, b.flash);
      ctx.strokeStyle = "rgba(" + CYAN + "," + (0.12 + f * 0.5) + ")";
      ctx.lineWidth = 1 + f;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
    neurons.forEach(function (n) {
      var r = n.r + n.flash * 4;
      ctx.shadowColor = "rgba(" + CYAN + ",1)"; ctx.shadowBlur = 4 + n.flash * 12;
      ctx.fillStyle = "rgba(" + CYAN + "," + (0.7 + n.flash * 0.3) + ")";
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 6.28); ctx.fill();
    });
    ctx.shadowBlur = 0;

    // microbes
    microbes.forEach(function (m) {
      m.av = (m.av + rand(-0.004, 0.004) * dt) * Math.pow(0.97, dt); m.a += m.av * dt; m.ph += 0.05 * dt;
      var dx = m.x - mouse.x, dy = m.y - mouse.y, dd = dx * dx + dy * dy;
      if (dd < 100 * 100) { m.a = steer(m.a, Math.atan2(dy, dx), 0.12 * dt); }
      m.x += Math.cos(m.a) * m.v * dt; m.y += Math.sin(m.a) * m.v * dt;
      var h = m.home;
      if (m.x < h[0] || m.x > h[1] || m.y < h[2] || m.y > h[3]) {
        m.a = steer(m.a, Math.atan2((h[2] + h[3]) / 2 - m.y, (h[0] + h[1]) / 2 - m.x), 0.03 * dt);
      }
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a);
      ctx.shadowColor = "rgba(" + LIME + ",.9)"; ctx.shadowBlur = 4;
      ctx.fillStyle = "rgba(" + LIME + ",.85)";
      if (m.rod) {
        var L = m.len, w = 6;
        ctx.beginPath(); ctx.moveTo(-L / 2 + w / 2, -w / 2); ctx.lineTo(L / 2 - w / 2, -w / 2);
        ctx.arc(L / 2 - w / 2, 0, w / 2, -1.57, 1.57); ctx.lineTo(-L / 2 + w / 2, w / 2);
        ctx.arc(-L / 2 + w / 2, 0, w / 2, 1.57, 4.71); ctx.fill();
        // flagellum
        ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(" + LIME + ",.35)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-L / 2, 0);
        for (var s = 1; s <= 6; s++) ctx.lineTo(-L / 2 - s * 3, Math.sin(m.ph + s) * 3);
        ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(-3.5, 0, 3.5, 0, 6.28); ctx.arc(3.5, 0, 3.5, 0, 6.28); ctx.fill();
      }
      ctx.restore();
    });

    // metabolite signals: gut → brain
    spawnAcc += dt;
    if (spawnAcc > 14) { spawnAcc = 0; spawnSignal(); }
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
      if (sg.t >= 1) { sg.n.hit = 1; signals.splice(i, 1); }
    }

    if (running && !raf) raf = requestAnimationFrame(frame);
  }

  var running = false;
  function play() { if (!running && !reduced) { running = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); } }
  function pause() { running = false; }

  build();
  if (reduced) { frame(16); } else { for (var w = 0; w < 6; w++) spawnSignal(); play(); }
  new IntersectionObserver(function (es) { es[0].isIntersecting ? play() : pause(); }).observe(cv);
  window.addEventListener("resize", function () { clearTimeout(build.t); build.t = setTimeout(build, 150); });
  var hero = cv.parentElement;
  hero.addEventListener("pointermove", function (e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
  hero.addEventListener("pointerleave", function () { mouse.x = mouse.y = -999; });
})();

/* ---------- blog category filter ---------- */
document.querySelectorAll(".chips").forEach((bar) => {
  const cards = document.querySelectorAll(bar.dataset.filter + " .post-card");
  bar.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    bar.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c === b));
    cards.forEach((card) => { card.style.display = !b.dataset.cat || card.dataset.cat === b.dataset.cat ? "" : "none"; });
  });
});
