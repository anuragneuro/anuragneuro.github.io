/* Sound for the site. Every sound is made here with the Web Audio API, so there are no audio files or licences.
   It stays off until the reader presses the Sound button in the menu. Then quiet music plays on every page.
   The sounds are decoration, not data. */
(function () {
  "use strict";
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || !document.querySelector("[data-sound]")) return;

  var VOLUME = 0.28; // everything at once; the levels below only set the balance between sounds
  var on = false, ctx = null, out, room, music, lastSignal = 0;

  // remembered only until the tab is closed, so every new visit starts silent
  function saved() { try { return sessionStorage.getItem("sound") === "1"; } catch (e) { return false; } }
  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /* ---------- the room: everything passes a gentle limiter, and most sounds get a soft echo ---------- */
  function start() {
    ctx = new AC();
    var limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -14; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.25;
    out = ctx.createGain(); out.gain.value = VOLUME;
    out.connect(limit); limit.connect(ctx.destination);

    var n = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = ir.getChannelData(ch), low = 0;
      for (var i = 0; i < n; i++) { // noise that fades and loses its brightness, like a small hall
        var t = i / n;
        low += (Math.random() * 2 - 1 - low) * (0.5 - 0.42 * t);
        d[i] = low * Math.pow(1 - t, 3.2);
      }
    }
    room = ctx.createConvolver(); room.buffer = ir;
    var wet = ctx.createGain(); wet.gain.value = 0.55;
    room.connect(wet); wet.connect(out);
  }

  // one soft struck tone. o: when, level, length, pan (-1 to 1), partials [[ratio, level], ...]
  function tone(freq, o) {
    var t = ctx.currentTime + (o.when || 0), mix = ctx.createGain(), end = mix;
    if (ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = o.pan || 0; mix.connect(end); }
    end.connect(out); end.connect(room);
    (o.partials || [[1, 1], [2, 0.18], [3.01, 0.05]]).forEach(function (p) {
      var osc = ctx.createOscillator(), g = ctx.createGain(), len = o.length / Math.sqrt(p[0]); // high partials die first
      osc.frequency.setValueAtTime(freq * p[0] * (o.from || 1), t);
      if (o.from) osc.frequency.exponentialRampToValueAtTime(freq * p[0], t + 0.09);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(o.level * p[1], t + (o.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(g); g.connect(mix);
      osc.start(t); osc.stop(t + len + 0.05);
    });
  }

  function noise(o) {
    var t = ctx.currentTime + (o.when || 0), n = Math.floor(ctx.sampleRate * o.length), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = "bandpass"; f.frequency.value = o.freq; f.Q.value = 1.2; g.gain.value = o.level;
    s.connect(f); f.connect(g); g.connect(out); s.start(t);
  }

  /* ---------- background music: four slow chords that melt into each other, with a few stray notes on top ---------- */
  var CHORDS = [[50, 57, 62, 66], [47, 54, 57, 62], [43, 50, 59, 66], [45, 52, 57, 62]]; // D, B minor 7, G major 7, A with a fourth
  var LEVELS = [0.016, 0.014, 0.011, 0.008], HOLD = 13; // loudness of each voice, and seconds per chord
  function startMusic() {
    var next = ctx.currentTime, note = next + 4, turn = 0, last = 5;
    music = ctx.createBiquadFilter(); music.type = "lowpass"; music.frequency.value = 700; music.Q.value = 0.3;
    music.connect(out); music.connect(room);
    function chord(at) {
      CHORDS[turn++ % CHORDS.length].forEach(function (n, i) {
        var g = ctx.createGain(), t = at + i * 0.7; // the voices enter one after another
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(LEVELS[i], t + 5);
        g.gain.setValueAtTime(LEVELS[i], t + HOLD - 3);
        g.gain.linearRampToValueAtTime(0, t + HOLD + 4);
        g.connect(music);
        [-4, 4].forEach(function (cents) {
          var osc = ctx.createOscillator();
          osc.type = "triangle"; osc.frequency.value = hz(n); osc.detune.value = cents;
          osc.connect(g); osc.start(t); osc.stop(t + HOLD + 4.1);
        });
      });
    }
    (function plan() { // looks a little ahead, so a busy page never makes a gap
      var now = ctx.currentTime;
      if (now + 2 > next) { chord(Math.max(now, next)); next = Math.max(now, next) + HOLD; }
      if (now + 1 > note) {
        last = Math.max(3, Math.min(SCALE.length - 1, last + Math.floor(Math.random() * 5) - 2)); // wanders by small steps
        tone(hz(SCALE[last]), { when: Math.max(0, note - now), level: 0.026, length: 2.6, attack: 0.03, pan: Math.random() - 0.5 });
        note += 2.5 + Math.random() * 4;
      }
      setTimeout(plan, 500);
    })();
  }

  /* ---------- the sounds ---------- */
  var SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81]; // D major pentatonic: any two notes, and all four chords, sit well together
  var GLASS = [[1, 1], [2.32, 0.3], [4.25, 0.1]];
  // the six steps of the 3D model: a full chord that slowly loses its notes. [note, seconds from the start]
  var STEPS = [
    [[62, 0], [69, 0.11], [74, 0.22], [78, 0.33]],
    [[62, 0], [69, 0.11], [72, 0.22], [78, 0.33]],
    [[57, 0], [62, 0.09], [69, 0.18], [72, 0.27], [76, 0.36]],
    [[62, 0], [69, 0.11], [72, 0.62]],
    [[62, 0], [65, 0.09], [63, 0.2], [65, 0.29], [63, 0.4]],
    [[62, 0], [57, 0.55]]
  ];
  var CUES = {
    tap: function () { tone(hz(74), { level: 0.26, length: 0.18, from: 1.25, partials: [[1, 1], [2, 0.12]] }); },
    note: function (o) { tone(hz(SCALE[o.i % SCALE.length]), { level: 0.1, length: 0.9 }); },
    step: function (o) { (STEPS[o.i] || []).forEach(function (n) { tone(hz(n[0]), { when: n[1], level: 0.09, length: 1.9 }); }); },
    // a struck jar rings lower the fuller it is, as a real glass does
    jar: function (o) { tone(hz(81 - 12 * o.fill), { level: 0.22, length: 1.7, attack: 0.003, partials: GLASS }); },
    bite: function () {
      tone(hz(66), { level: 0.3, length: 0.22, from: 0.45, partials: [[1, 1]] });
      tone(hz(78), { when: 0.1, level: 0.14, length: 0.18, from: 0.5, partials: [[1, 1]] });
      tone(hz(74), { when: 0.24, level: 0.12, length: 1.2 });
    },
    photo: function () { noise({ freq: 2600, length: 0.05, level: 0.5 }); noise({ when: 0.085, freq: 1700, length: 0.08, level: 0.42 }); },
    on: function () { [62, 69, 76].forEach(function (n, i) { tone(hz(n), { when: i * 0.1, level: 0.1, length: 1.6 }); }); },
    // a metabolite reaches a neuron: neurons further up sound higher, and left and right follow the picture
    signal: function (o) {
      var i = Math.round((1 - o.y) * (SCALE.length - 1));
      tone(hz(SCALE[Math.max(0, Math.min(SCALE.length - 1, i))]), { level: 0.022 + Math.random() * 0.012, length: 1.5, attack: 0.02, pan: o.x * 1.2 - 0.6 });
    }
  };

  // browsers allow sound only after a click, tap or key press, and phones may stop it again after a call
  function wake() {
    if (!ctx) start();
    return (ctx.state === "running" ? Promise.resolve() : ctx.resume()).then(function () { if (on && !music) startMusic(); });
  }
  function play(name, o) { if (on) wake().then(function () { if (on) CUES[name](o || {}); }).catch(function () {}); }

  // site.js reports what happens in the drawings
  document.addEventListener("cue", function (e) {
    if (!on || !ctx || ctx.state !== "running") return;
    if (e.detail.name === "signal") { // many arrive at once; let through about one a second
      if (ctx.currentTime < lastSignal) return;
      lastSignal = ctx.currentTime + 0.7 + Math.random() * 1.2;
    }
    CUES[e.detail.name](e.detail);
  });

  function place(el) { return [].indexOf.call(el.parentNode.children, el); }
  document.addEventListener("click", function (e) {
    var el = on && e.target.closest && e.target.closest("a, button, summary");
    if (!el || el.matches("[data-sound]")) return;
    if (el.matches(".b3-dots button")) play("step", { i: place(el) });
    else if (el.matches(".step-dots button")) play("note", { i: place(el) });
    else if (el.matches(".jar")) play("jar", { fill: 1 - el.querySelector(".jar-fluid").getAttribute("y") / 170 });
    else if (el.matches(".zoom")) play("photo");
    else if (el.matches("[data-step], .ba-go")) wake(); // these set off their own sound a moment later
    else play("tap");
  }, true);

  function show() {
    var button = document.querySelector("[data-sound]");
    button.hidden = false; button.setAttribute("aria-pressed", String(on));
  }
  function set(value) {
    on = value; show();
    try { on ? sessionStorage.setItem("sound", "1") : sessionStorage.removeItem("sound"); } catch (e) {}
    if (on) { if (ctx) out.gain.setTargetAtTime(VOLUME, ctx.currentTime, 0.02); play("on"); }
    else if (ctx) { // fade, so nothing clicks, then let the audio hardware rest
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      setTimeout(function () { if (!on) ctx.suspend(); }, 500);
    }
  }
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-sound]")) set(!on); });

  // after a reload with sound on, some browsers wait for the first click, tap or key press
  ["click", "keydown", "touchend"].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (!on || (e.target.closest && e.target.closest("[data-sound]"))) return;
      if (!ctx || ctx.state !== "running") wake().catch(function () {});
    }, { passive: true });
  });
  document.addEventListener("visibilitychange", function () { // silent in a background tab
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on) ctx.resume().catch(function () {});
  });
  window.addEventListener("pageshow", function (e) { if (e.persisted && saved() !== on) set(saved()); });

  /* ---------- music that carries on from page to page ---------- */
  // Opening a page normally stops all sound. While sound is on, a link to another page of this site
  // swaps the page's content instead, so the music never breaks. Any problem falls back to a normal visit.
  var here = location.pathname, spots = {}, visit = 0;
  function swap(url, back) {
    var mine = ++visit;
    fetch(url.href).then(function (r) {
      if (!r.ok) throw new Error("page " + r.status);
      return r.text();
    }).then(function (html) {
      if (mine !== visit) return; // another link was chosen meanwhile
      var next = new DOMParser().parseFromString(html, "text/html");
      if (!next.querySelector("[data-sound]")) throw new Error("not a page of this site");
      spots[here] = scrollY;
      if (!back) history.pushState(null, "", url.href);
      here = url.pathname;
      history.scrollRestoration = "manual";
      document.dispatchEvent(new Event("pageleave"));
      document.title = next.title;
      ['link[rel="canonical"]', 'meta[name="description"]'].forEach(function (q) {
        var a = document.head.querySelector(q), b = next.head.querySelector(q);
        if (a && b) a.replaceWith(b);
      });
      document.body.replaceWith(document.adoptNode(next.body));
      show();
      document.querySelectorAll("body script").forEach(function (old) { // parsed scripts do not run by themselves
        if (/\/sound\.js/.test(old.src)) return;
        var s = document.createElement("script");
        [].forEach.call(old.attributes, function (a) { s.setAttribute(a.name, a.value); });
        s.async = false; s.textContent = old.textContent;
        old.replaceWith(s);
      });
      var goal = !back && url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (goal) goal.scrollIntoView({ behavior: "instant" });
      else window.scrollTo({ top: back && spots[here] || 0, behavior: "instant" });
      var main = document.querySelector("main");
      if (main) { main.tabIndex = -1; main.focus({ preventScroll: true }); } // screen readers continue from the new page
    }).catch(function () { if (mine === visit) location.href = url.href; });
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || !on || !ctx || ctx.state !== "running" || e.defaultPrevented) return;
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target || a.hasAttribute("download")) return;
    var url = new URL(a.href);
    if (url.origin !== location.origin || !/\/$/.test(url.pathname) || (url.pathname === here && url.hash)) return;
    e.preventDefault();
    if (url.pathname === here) { window.scrollTo({ top: 0 }); return; } // already on this page; a reload would stop the music
    swap(url);
  });
  window.addEventListener("popstate", function () { if (location.pathname !== here) swap(new URL(location.href), true); });

  on = saved(); show();
  if (on) wake().catch(function () {}); // starts at once where the browser allows it; most wait for a click
})();
