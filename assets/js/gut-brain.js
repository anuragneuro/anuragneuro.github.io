/* From gut to brain (/play/): steer a molecule made by gut microbes along a real route to the brain.
   The text and its sources are in _data/journeys.yml, the molecular shapes in _data/molecules.json (made with RDKit).
   Each leg is a flight down a closed loop of tube, so it lasts until the traveller finds the way out.
   Molecules, cells and distances are not to scale. three.js r160 (vendored). */
import * as THREE from "../vendor/three.module.min.js";

export function start() { // called each time the page opens, also when sound.js swaps pages
  const root = document.getElementById("gb");
  if (root && !root.classList.contains("is-live")) init(root);
}

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
const EV = { known: "Well established", people: "Seen in people", animals: "Seen in animals", lab: "Seen in the lab", open: "Not known yet" };
const GROUP = 24; // how many molecules set out together

/* ---------- building shapes ---------- */
function join(parts) { // several shapes into one, each with its own colour
  const pos = [], nor = [], col = [], idx = []; let n = 0;
  parts.forEach(([g, colour, m]) => {
    if (m) g.applyMatrix4(m);
    const p = g.attributes.position, q = g.attributes.normal, c = new THREE.Color(colour), own = g.attributes.color;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(q.getX(i), q.getY(i), q.getZ(i)); own ? col.push(own.getX(i), own.getY(i), own.getZ(i)) : col.push(c.r, c.g, c.b); }
    const ix = g.index; for (let i = 0; i < (ix ? ix.count : p.count); i++) idx.push(n + (ix ? ix.getX(i) : i));
    n += p.count; g.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); return g;
}
const place = (p, s = 1, q) => new THREE.Matrix4().compose(p, q || new THREE.Quaternion(), typeof s === "number" ? V(s, s, s) : s);
function rod(a, b, r1, r2, seg = 7) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r1, d.length(), seg, 1, true);
  g.applyMatrix4(place(a.clone().add(b).multiplyScalar(0.5), 1, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()))); return g;
}
function limb(points, r1, r2, seg = 7) { // a tapering, bending tube
  const c = new THREE.CatmullRomCurve3(points), n = points.length * 4, g = new THREE.TubeGeometry(c, n, 1, seg, false), p = g.attributes.position, at = V();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, at); const r = mix(r1, r2, Math.pow(i / n, 0.7)); for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; p.setXYZ(k, at.x + (p.getX(k) - at.x) * r, at.y + (p.getY(k) - at.y) * r, at.z + (p.getZ(k) - at.z) * r); } }
  return g;
}
function lump(r, rough, detail = 3) { // an uneven ball
  const g = new THREE.SphereGeometry(r, 8 * detail, 6 * detail), p = g.attributes.position, v = V(), a = rnd(0, 9);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const u = v.clone().divideScalar(r); v.multiplyScalar(1 + rough * (Math.sin(u.x * 3.1 + a) * Math.cos(u.y * 3.7 + a) + 0.5 * Math.sin(u.z * 6.3 + u.x * 4 + a))); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const ATOM = { C: ["#7b858d", 0.42], H: ["#eef0ee", 0.27], O: ["#d8605a", 0.41], N: ["#6d92d8", 0.42], S: ["#e2c04f", 0.5] };
function molecule(m) { // balls and sticks, from the calculated 3D shape
  const parts = [], at = m.a.map((a) => V(a[1], a[2], a[3])); let far = 0;
  m.a.forEach((a, i) => { far = Math.max(far, at[i].length()); parts.push([new THREE.SphereGeometry(ATOM[a[0]][1], 14, 10), ATOM[a[0]][0], place(at[i])]); });
  m.b.forEach(([i, j, order]) => {
    const mid = at[i].clone().add(at[j]).multiplyScalar(0.5), side = at[j].clone().sub(at[i]).cross(V(0, 0, 1)).normalize().multiplyScalar(order > 1 ? 0.13 : 0);
    for (let k = 0; k < Math.min(order, 2); k++) { const o = side.clone().multiplyScalar(k ? -1 : 1), r = order > 1 ? 0.09 : 0.13; parts.push([rod(at[i].clone().add(o), mid.clone().add(o), r, r), ATOM[m.a[i][0]][0]], [rod(mid.clone().add(o), at[j].clone().add(o), r, r), ATOM[m.a[j][0]][0]]); }
  });
  const g = join(parts), s = (1.15 + far * 0.13) / far; // small ones are drawn larger than life next to big ones
  g.scale(s, s, s); return g;
}
function bacterium(colour, long) {
  const parts = [[new THREE.CapsuleGeometry(1.15, long, 8, 18).rotateX(Math.PI / 2), colour]];
  for (let k = 0; k < 5; k++) { const a = rnd(0, TAU), r = rnd(0.1, 0.7), z = long / 2 + 1; parts.push([limb([0, 1, 2, 3, 4].map((i) => V(Math.cos(a) * r + Math.sin(i * 1.7 + k) * 0.5, Math.sin(a) * r + Math.cos(i * 1.7 + k) * 0.5, z + i * 1.4)), 0.07, 0.03, 5), "#e6dfcf"]); }
  for (let k = 0; k < 46; k++) { const a = rnd(0, TAU), z = rnd(-long / 2, long / 2); parts.push([rod(V(Math.cos(a) * 1.1, Math.sin(a) * 1.1, z), V(Math.cos(a) * 1.65, Math.sin(a) * 1.65, z + rnd(-0.2, 0.2)), 0.025, 0.012, 4), colour]); }
  return join(parts);
}
function redCell() { // the biconcave disc
  const pts = []; for (let i = 0; i <= 18; i++) { const x = i / 18, h = 0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * (0.21 + 2 * x * x - 1.12 * x ** 4); pts.push(new THREE.Vector2(x, -h)); }
  for (let i = 17; i >= 0; i--) pts.push(new THREE.Vector2(pts[i].x, -pts[i].y));
  const g = new THREE.LatheGeometry(pts, 26); g.computeVertexNormals(); return join([[g, "#97393b"]]);
}
function brainCell(kind) {
  const look = { neuron: ["#b9c6d6", 1.7, 6, 13, 0.55, 2], microglia: ["#d99a8c", 0.95, 7, 7, 0.26, 3], astrocyte: ["#a5c79f", 1.25, 11, 8.5, 0.32, 2] }[kind], [colour, soma, arms, reach, thick, splits] = look;
  const parts = [[lump(soma, 0.13), colour]];
  const grow = (from, dir, len, r, left) => {
    const pts = [from]; let p = from, d = dir.clone();
    for (let i = 0; i < 4; i++) { d.add(V(rnd(-0.35, 0.35), rnd(-0.35, 0.35), rnd(-0.35, 0.35))).normalize(); p = p.clone().addScaledVector(d, len / 4); pts.push(p); }
    parts.push([limb(pts, r, r * 0.42, 6), colour]);
    if (left > 0) for (let k = 0; k < 2; k++) grow(p, d.clone().add(V(rnd(-0.9, 0.9), rnd(-0.9, 0.9), rnd(-0.9, 0.9))).normalize(), len * 0.62, r * 0.5, left - 1);
  };
  for (let i = 0; i < arms; i++) { const y = 1 - 2 * (i + 0.5) / arms, a = i * 2.4, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q); grow(d.clone().multiplyScalar(soma * 0.8), d, reach * rnd(0.5, 0.75), thick, splits); }
  return join(parts);
}
function fibreStrand() {
  const parts = []; for (let k = 0; k < 6; k++) { const o = V(rnd(-0.7, 0.7), rnd(-0.7, 0.7), 0); parts.push([limb([-7, -3.5, 0, 3.5, 7].map((z) => V(o.x + rnd(-1, 1), o.y + rnd(-1, 1), z)), 0.2, 0.13, 6), k % 2 ? "#b79a63" : "#8f7a52"]); }
  return join(parts);
}

/* ---------- surfaces ---------- */
function bumps(cells, depth) { // rounded cells as two repeating textures: relief, and shade in the creases
  const N = 256, h = new Float32Array(N * N), pts = [];
  for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) pts.push([(i + 0.5 + rnd(-0.3, 0.3)) / cells * N, (j + 0.5 + rnd(-0.3, 0.3)) / cells * N]);
  const size = N / cells;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let a = 1e9, b = 1e9, cx = Math.floor(x / size), cy = Math.floor(y / size);
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const p = pts[((cx + i + cells) % cells) * cells + (cy + j + cells) % cells]; let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const e = Math.min(1, (b - a) / size * 1.9); h[y * N + x] = e * e * (3 - 2 * e) * depth;
  }
  for (let pass = 0; pass < 2; pass++) { const g = h.slice(), M = N - 1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) t += g[((y + j) & M) * N + ((x + i) & M)]; h[y * N + x] = t / 9; } } // soft creases do not sparkle
  const px = new Uint8Array(N * N * 4), tone = new Uint8Array(N * N * 4), v = V();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { v.set(h[y * N + (x + N - 1) % N] - h[y * N + (x + 1) % N], h[((y + N - 1) % N) * N + x] - h[((y + 1) % N) * N + x], 0.3).normalize(); px.set([v.x * 127 + 128, v.y * 127 + 128, v.z * 127 + 128, 255], (y * N + x) * 4); const k = 120 + 135 * h[y * N + x] / depth; tone.set([k, k, k, 255], (y * N + x) * 4); }
  return [px, tone].map((d) => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; });
}
function glowDot() {
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

/* The places on the way. r: the tube's radius at distance s and angle a. */
const PLACES = {
  gut: { size: 12, speed: 11, r: (s, a) => 13.4 - 3.6 * Math.pow(Math.abs(Math.cos(s * Math.PI / 23)), 7) + 0.7 * Math.cos(3 * a), base: "#b98a80", deep: "#8a4a4a", fog: "#2b1716", far: 88, key: "#ffe2cf", ahead: "#ff9f80", cells: 14, tile: [13, 6], rough: 0.36 },
  liver: { size: 7.4, speed: 12, r: (s, a) => 8.6 - 1.5 * Math.pow(Math.abs(Math.sin(a * 3 + Math.floor(s / 7) % 2) * Math.sin(s * Math.PI / 7)), 0.6), base: "#a8604c", deep: "#5d2a24", fog: "#25100d", far: 66, key: "#ffd9c4", ahead: "#ff7d58", cells: 9, tile: [7, 5], rough: 0.42 },
  artery: { size: 11, speed: 21, r: (s, a) => 12.2 + 0.35 * Math.sin(a * 14 + Math.sin(s / 9)), base: "#a8625c", deep: "#6d2526", fog: "#2a0d0f", far: 92, key: "#ffd6cc", ahead: "#ff6a5c", cells: 10, tile: [26, 5], rough: 0.34 },
  capillary: { size: 5.4, speed: 9, r: (s, a) => 6.4 - 0.5 * Math.pow(Math.max(0, Math.sin(s / 7 + a)), 6), base: "#b9797f", deep: "#5b3a4a", fog: "#1d1320", far: 60, key: "#ffe0dc", ahead: "#e59aa4", cells: 12, tile: [9, 4], rough: 0.38, seams: true },
  nerve: { size: 7, speed: 26, r: (s, a) => 8 + 0.3 * Math.sin(a * 9) - 0.5 * Math.pow(Math.max(0, Math.cos(s / 6)), 10), base: "#6b86a3", deep: "#34465e", fog: "#0e1826", far: 88, key: "#dcecff", ahead: "#8fc6ff", cells: 9, tile: [18, 5], rough: 0.4 },
  brain: { size: 10, speed: 9, r: null, fog: "#10151f", far: 84, key: "#e6eefc", ahead: "#9bb7e0" },
};

function init(root) {
  const $ = (q) => root.querySelector(q), stage = $(".gb-stage"), data = JSON.parse($("#gb-data").textContent), shapes = JSON.parse($("#gb-shapes").textContent);
  const card = $(".gb-card"), pick = $(".gb-pick"), say = $(".gb-say"), hold = $(".gb-hold"), fade = $(".gb-fade"), tally = $(".gb-tally"), map = $(".gb-map");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)"), still = () => reduced.matches || document.documentElement.classList.contains("still");
  const cancel = new AbortController(), on = (el, type, fn, o) => el.addEventListener(type, fn, { signal: cancel.signal, ...o });
  const cue = (detail) => document.dispatchEvent(new CustomEvent("cue", { detail }));
  root.classList.add("is-live");
  let gone = false, renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); }
  catch (e) { $(".gb-fail").hidden = false; pick.hidden = true; return; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  let sharp = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(sharp);
  const cv = renderer.domElement; cv.setAttribute("aria-hidden", "true"); stage.prepend(cv);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 160);
  const sky = new THREE.HemisphereLight("#fff", "#443", 1.1), key = new THREE.DirectionalLight("#fff", 1.7), ahead = new THREE.PointLight("#fff", 60, 60, 1.3); scene.add(sky, key, key.target, ahead);
  const dot = glowDot(), skins = {}, geo = {};
  const once = (name, make) => geo[name] || (geo[name] = make());
  const solid = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, ...o });

  /* ---------- the loop of tube that every place is built on ---------- */
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU, r = 86 + 17 * Math.sin(i * 2.1); return V(Math.cos(a) * r, 13 * Math.sin(i * 1.7), Math.sin(a) * r); }), true, "catmullrom", 0.5);
  loop.arcLengthDivisions = 900; const LONG = loop.getLength(), STEPS = 420, frames = [];
  for (let i = 0; i < STEPS; i++) { const p = loop.getPointAt(i / STEPS), t = loop.getTangentAt(i / STEPS), right = t.clone().cross(V(0, 1, 0)).normalize(); frames.push({ p, t, right, up: right.clone().cross(t).normalize() }); }
  const f = { p: V(), t: V(), right: V(), up: V() };
  function at(s) { // position and directions at distance s
    const x = ((s / LONG % 1) + 1) % 1 * STEPS, i = Math.floor(x) % STEPS, k = x - Math.floor(x), a = frames[i], b = frames[(i + 1) % STEPS];
    for (const n in f) f[n].copy(a[n]).lerp(b[n], k); return f;
  }
  const spot = (s, x, y, out = V()) => { const q = at(s); return out.copy(q.p).addScaledVector(q.right, x).addScaledVector(q.up, y); };

  /* ---------- a place ---------- */
  let world = null, env = null, flock = [];
  function build(name) {
    if (world) { scene.remove(world); world.traverse((o) => { if (o.userData.own) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) o.material.dispose(); }); }
    env = PLACES[name]; env.name = name; if (env.r) env.wall = seam(env.r); world = new THREE.Group(); flock = []; scene.add(world);
    scene.background = new THREE.Color(env.fog); scene.fog = new THREE.Fog(env.fog, env.far * 0.22, env.far);
    key.color.set(env.key); ahead.color.set(env.ahead); sky.color.set(env.key); sky.groundColor.set(env.deep || "#26324a");
    if (env.r) tube();
    if (name === "gut") { herd(once("rod1", () => bacterium("#86a86f", 2.6)), 26, { spread: 0.86, spin: 0.25, size: [0.5, 0.95] }); herd(once("rod2", () => bacterium("#c69a5e", 0.8)), 22, { spread: 0.86, spin: 0.3, size: [0.4, 0.8] }); herd(once("rod3", () => bacterium("#a688b8", 4.2)), 14, { spread: 0.8, spin: 0.2, size: [0.4, 0.7] }); herd(once("strand", fibreStrand), 12, { spread: 0.7, spin: 0.1, size: [0.6, 1.1] }); specks("#e9c9a8", 260, 0.22); }
    if (name === "liver") { herd(once("rbc", redCell), 26, { spread: 0.62, spin: 0.9, size: [1.5, 1.7], drift: 0.62, bump: true }); specks("#ffd0a8", 120, 0.14); }
    if (name === "artery") { herd(once("rbc", redCell), 150, { spread: 0.86, spin: 1, size: [1.6, 1.95], drift: 0.7, bump: true }); herd(once("white", () => join([[lump(2.3, 0.05, 4), "#e6ddd2"]])), 4, { spread: 0.6, spin: 0.2, size: [0.9, 1.1], drift: 0.55, bump: true }); specks("#ffc7b0", 160, 0.15); }
    if (name === "capillary") { herd(once("rbc", redCell), 4, { spread: 0.1, spin: 0.15, size: [2.8, 3], drift: 0.35, bump: true, file: true }); specks("#ffd9d0", 90, 0.1); }
    if (name === "nerve") {
      const g = once("tubule", () => join([[new THREE.CylinderGeometry(0.13, 0.13, 16, 6).rotateX(Math.PI / 2), "#a9c4e2"]])); herd(g, 110, { spread: 0.93, inner: 0.62, spin: 0, size: [1, 1], fixed: true }); specks("#bfe0ff", 260, 0.2, 3.4);
    }
    if (name === "brain") {
      [["neuron", 26, [0.9, 1.5]], ["astrocyte", 18, [0.7, 1.1]], ["microglia", 14, [0.7, 1]]].forEach(([k, n, size]) => herd(once(k, () => brainCell(k)), n, { spread: 3.2, inner: 0.95, spin: 0, size, fixed: true })); specks("#cfe0ff", 320, 0.12, 0, 3);
    }
  }
  const SEAM = 14, seam = (fn) => (s, a) => { const x = ((s % LONG) + LONG) % LONG, k = (x - LONG + SEAM) / SEAM; return k <= 0 ? fn(x, a) : mix(fn(x, a), fn(x - LONG, a), k * k * (3 - 2 * k)); }; // the loop's end has to meet its start
  function tube() {
    const A = 44, R = STEPS, pos = [], col = [], uv = [], idx = [], base = new THREE.Color(env.base), deep = new THREE.Color(env.deep), c = new THREE.Color();
    const laps = Math.round(LONG / env.tile[0]);
    for (let i = 0; i <= R; i++) for (let j = 0; j <= A; j++) {
      const s = i / R * LONG, a = j / A * TAU, r = env.wall(i < R ? s : 0, a), q = frames[i % R]; const x = Math.cos(a) * r, y = Math.sin(a) * r;
      pos.push(q.p.x + q.right.x * x + q.up.x * y, q.p.y + q.right.y * x + q.up.y * y, q.p.z + q.right.z * x + q.up.z * y);
      let t = 0.5 + 0.28 * Math.sin(s / 5 + 3 * a) * Math.sin(s / 13 - a) + 0.12 * Math.sin(s * 1.9 + a * 7);
      if (env.seams) { const e = Math.abs(((s / 22 + a / TAU) % 1) - 0.5); if (e > 0.47) t = -0.35; }
      c.copy(deep).lerp(base, clamp(0.35 + t * 0.8, 0, 1)); col.push(c.r, c.g, c.b); uv.push(i / R * laps, j / A * env.tile[1]);
      if (i < R && j < A) { const n = i * (A + 1) + j; idx.push(n, n + 1, n + A + 1, n + 1, n + A + 2, n + A + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const skin = env.name === "nerve" ? null : skins[env.name] || (skins[env.name] = bumps(env.cells, 1)); // a nerve fibre is one long cell, so its wall has no cells in it
    const m = new THREE.Mesh(g, solid({ roughness: env.rough, ...(env.name === "nerve" ? {} : { normalMap: skin[0], map: skin[1] }), normalScale: new THREE.Vector2(0.8, 0.8), side: THREE.DoubleSide })); m.userData.own = true; m.frustumCulled = false; world.add(m);
  }
  const AHEAD = 96, BEHIND = 16;
  function herd(g, n, o) { // many copies that always fill the stretch around the traveller
    const mesh = new THREE.InstancedMesh(g, solid({ roughness: o.bump ? 0.5 : 0.6 }), n), items = []; mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) items.push(toss({ s: S.s - BEHIND + (i + Math.random()) / n * (AHEAD + BEHIND), q: new THREE.Quaternion().random(), axis: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), size: rnd(...o.size) }, o));
    if (o.file) items.forEach((it) => it.q.identity());
    flock.push({ mesh, items, o }); world.add(mesh);
  }
  function toss(it, o) { const a = rnd(0, TAU), r = env.size * Math.sqrt(rnd((o.inner || 0) ** 2, o.spread ** 2)); it.x = Math.cos(a) * r; it.y = Math.sin(a) * r; return it; }
  function specks(colour, n, size, flow = 0, wide = 0.95) { // small bright grains that show how fast you move
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: colour, size: size * 3, map: dot, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.userData.own = true;
    const items = []; for (let i = 0; i < n; i++) items.push(toss({ s: S.s - BEHIND + Math.random() * (AHEAD + BEHIND) }, { spread: wide })); flock.push({ dots: m, items, o: { spread: wide, flow } }); world.add(m);
  }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), v1 = V(), v2 = V(), basis = new THREE.Matrix4();
  const facing = (s, out) => { const q = at(s); return out.setFromRotationMatrix(basis.makeBasis(q.right, q.up, v2.copy(q.t).negate())); };
  function moveFlock(dt, moved) {
    flock.forEach(({ mesh, dots, items, o }) => {
      items.forEach((it, i) => {
        if (o.drift) it.s += moved * o.drift; if (o.flow) it.s += o.flow * 9 * dt;
        if (it.s < S.s - BEHIND) { it.s += AHEAD + BEHIND; if (!o.file) toss(it, o); } else if (it.s > S.s + AHEAD) it.s -= AHEAD + BEHIND;
        spot(it.s, it.x, it.y, v1);
        if (dots) { dots.geometry.attributes.position.setXYZ(i, v1.x, v1.y, v1.z); return; }
        facing(it.s, q4); if (o.fixed && env.name === "nerve") q5.copy(q4); else { if (o.spin && !still()) it.q.premultiply(q5.setFromAxisAngle(it.axis, o.spin * dt)); q5.copy(q4).multiply(it.q); }
        const grow = clamp((S.s + AHEAD - it.s) / 14, 0.01, 1) * (o.fixed ? 1 : clamp((it.s - S.s + 6) / 5, 0.001, 1)); // nothing big sits right in front of the camera
        mesh.setMatrixAt(i, m4.compose(v1, q5, v2.setScalar(it.size * grow)));
      });
      if (dots) dots.geometry.attributes.position.needsUpdate = true; else mesh.instanceMatrix.needsUpdate = true;
    });
  }

  /* ---------- the traveller and its group ---------- */
  const body = new THREE.Group(), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: "#ffe6bd", transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.setScalar(5.5);
  const hero = new THREE.Mesh(new THREE.BufferGeometry(), solid({ roughness: 0.28 })), spark = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 2), new THREE.MeshBasicMaterial({ color: "#eaf6ff" })), band = new THREE.InstancedMesh(new THREE.BufferGeometry(), solid({ roughness: 0.32 }), GROUP - 1);
  const wave = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 9, 48, 14, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending })); // a nerve signal is a change that runs along the membrane, so the wall lights up
  { const p = wave.geometry.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = Math.exp(-((p.getZ(i) / 1.9) ** 2)); c.set([0.45 * k, 0.75 * k, k], i * 3); } wave.geometry.setAttribute("color", new THREE.BufferAttribute(c, 3)); }
  wave.visible = false; wave.frustumCulled = false; band.frustumCulled = false; body.add(hero, spark, halo); scene.add(body, band, wave);
  const mates = Array.from({ length: GROUP - 1 }, (_, i) => ({ a: i * 2.4, r: 1 + Math.sqrt(i + 1) * 0.42, back: 1.2 + i * 0.32, x: 0, y: 0, lost: 1, q: new THREE.Quaternion().random(), axis: V(rnd(-1, 1), 1, rnd(-1, 1)).normalize(), ox: 0, oy: 0 }));
  function wear(id) { hero.geometry = band.geometry = once("mol-" + id, () => molecule(shapes[id])); }
  function lose(n) { // the ones at the back go first
    S.left = Math.max(1, S.left - n); mates.forEach((m, i) => { if (i >= S.left - 1 && m.lost === 0) { m.lost = 0.01; const a = rnd(0, TAU); m.ox = Math.cos(a) * 9; m.oy = Math.sin(a) * 9; } }); count();
  }
  function count() { tally.hidden = mode === "end" || !S.mol || S.signal || !S.made; tally.querySelector("b").textContent = S.left; }

  /* ---------- goals: the things to steer into ---------- */
  const labels = Array.from({ length: 4 }, () => { const e = document.createElement("span"); e.className = "gb-label"; e.hidden = true; e.setAttribute("aria-hidden", "true"); stage.append(e); return e; });
  let goals = [];
  function ring(colour, r, dark) {
    const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.13, 12, 40), new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.45, roughness: 0.35 })); t.userData.own = true;
    const c = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: dark, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); c.userData.own = true;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: colour, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(r * 5); g.add(c, t, s); return g;
  }
  function addGoal(o) { // o: kind, s, x, y, r (how close counts), mesh, text, wall (angle, if it sits on the wall)
    if (o.wall !== undefined) { const r = env.wall(o.s, o.wall) - 0.3; o.x = Math.cos(o.wall) * r; o.y = Math.sin(o.wall) * r; }
    const p = spot(o.s, o.x, o.y); o.mesh.position.copy(p); facing(o.s, q4);
    if (o.wall !== undefined) { const q = at(o.s), inward = V().addScaledVector(q.right, -Math.cos(o.wall)).addScaledVector(q.up, -Math.sin(o.wall)); o.mesh.quaternion.setFromUnitVectors(V(0, 0, 1), inward); } else o.mesh.quaternion.copy(q4).multiply(o.turn || new THREE.Quaternion());
    world.add(o.mesh); goals.push(o);
  }
  function clearGoals() { goals.forEach((g) => { world.remove(g.mesh); g.mesh.traverse((o) => { if (o.userData.own) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }); goals = []; }
  const LEGS = {
    make: { place: "gut", say: (m) => m.make.do, wait: 2, wave(m, s) {
      const kinds = ["rod2", "rod3", "rod1"], look = { rod1: ["#9cc27f", 2.6], rod2: ["#d6a562", 0.8], rod3: ["#b592c8", 4.2] };
      for (let i = 0; i < 4; i++) { const good = i === 1 || i === 3, k = good ? "rod1" : kinds[i % 2], a = rnd(0, TAU), r = rnd(1.5, 6.5), g = new THREE.Group(), b = new THREE.Mesh(once("big" + k, () => bacterium(...look[k])), solid({ emissive: good ? "#4c7a35" : "#000", emissiveIntensity: 0.55 })); b.scale.setScalar(1.75); g.add(b);
        if (good) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: "#c9f0a8", transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); h.scale.setScalar(15); g.add(h); }
        addGoal({ kind: good ? "yes" : "no", s: s + i * 17, x: Math.cos(a) * r, y: Math.sin(a) * r, r: 3.6, mesh: g, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(-0.5, 0.5), rnd(0.5, 1.2), 0)), text: good ? m.make.goal : "" }); } } },
    wall: { place: "gut", say: (m) => m.wall.do, wait: 1.5, wave(m, s) {
      addGoal({ kind: "yes", s, wall: Math.PI, r: 4.6, mesh: ring("#e0716c", 2.7, "#4c1013"), text: "Blood vessel" });
      if (m.nerve) addGoal({ kind: "nerve", s, wall: 0, r: 4.6, mesh: ring("#86bdf0", 2.7, "#0f2a47"), text: m.nervewall.goal }); } },
    liver: { place: "liver", say: (m) => m.liver.do, wait: 7, wave(m, s) {
      if (m.liver.become) { const g = new THREE.Group(), e = new THREE.Mesh(once("enzyme", () => join([[lump(1.7, 0.2, 4), "#e3b45f"], [lump(1.1, 0.25, 3), "#c98a4a", place(V(1.5, 0.7, 0.2))], [lump(1, 0.2, 3), "#efcf86", place(V(-1.3, 0.9, 0.4))]])), solid({ emissive: "#8a5a14", emissiveIntensity: 0.5 })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: "#ffd98a", transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); h.scale.setScalar(12); g.add(e, h);
        addGoal({ kind: "yes", s, wall: rnd(0, TAU), r: 3.6, mesh: g, text: m.liver.goal }); }
      else addGoal({ kind: "yes", s, x: rnd(-2, 2), y: rnd(-2, 2), r: 3.4, mesh: ring("#e59a86", 3, "#2a0d10"), text: "Way out" }); } },
    body: { place: "artery", say: () => "The heart pumps you everywhere at once. Take the branch that leads to the brain.", wait: 5, wave(m, s) {
      const turn = rnd(0, TAU); [["yes", "Brain", "#f0b1b5"], ["no", "Kidneys", "#a9705f"], ["no", "Muscles", "#a9705f"]].forEach(([kind, text, c], i) => { const a = turn + i * TAU / 3; addGoal({ kind, s, x: Math.cos(a) * 6.6, y: Math.sin(a) * 6.6, r: 3.6, mesh: ring(c, 3.2, "#26080b"), text }); }); } },
    barrier: { place: "capillary", say: (m) => m.barrier.do, wait: 5, wave(m, s) { addGoal({ kind: "yes", s, wall: rnd(0, TAU), r: 3.1, mesh: ring("#bcd9ee", 1.5, "#101c33"), text: "Crossing point" }); } },
    brain: { place: "brain", say: (m) => m.brain.do, wait: 4, wave(m, s) {
      const g = new THREE.Group(), c = new THREE.Mesh(once(m.brain.cell, () => brainCell(m.brain.cell)), solid({ emissive: { microglia: "#8a3c2c", astrocyte: "#3f6e38", neuron: "#3a557c" }[m.brain.cell], emissiveIntensity: 0.6 })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: "#ffe9d2", transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); c.scale.setScalar(1.25); h.scale.setScalar(20); g.add(c, h);
      addGoal({ kind: "yes", s, x: rnd(-4, 4), y: rnd(-3, 3), r: 4.4, mesh: g, text: m.brain.goal }); } },
    nerve: { place: "nerve", say: () => "You are now an electrical signal in the vagus nerve. Pass through the rings, where channels open, to keep it going.", wait: 1.5, wave(m, s) {
      if (S.rings >= 6) return addGoal({ kind: "yes", s, x: 0, y: 0, r: 8, mesh: ring("#d9ecff", 5, "#1b3658"), text: "Brainstem" });
      for (let i = 0; i < 4; i++) { const a = rnd(0, TAU), r = rnd(0.5, 3.6); addGoal({ kind: "ring", s: s + i * 26, x: Math.cos(a) * r, y: Math.sin(a) * r, r: 3.1, mesh: ring("#8fd0ff", 2.5, "#12304f"), text: i || S.rings ? "" : "Channels" }); } } },
  };
  const BLOOD = ["make", "wall", "liver", "body", "barrier", "brain"], NERVE = ["make", "wall", "nerve"], STOPS = { make: "gut", wall: "gut", liver: "liver", body: "heart", barrier: "brain", brain: "brain", nerve: "nerve" };

  /* ---------- the state of a journey ---------- */
  let S = { s: 0, x: 0, y: 0, tx: 0, ty: 0, slow: 0, t: 0, left: GROUP, leg: null, rings: 0 }, mode = "pick", keys = {}, raf = 0, last = 0, flash = 0, safe = 0, brain3d = null;
  function setLeg(name) {
    const L = LEGS[name], fresh = L.place !== env.name; clearGoals(); if (fresh) build(L.place); Object.assign(S, { leg: name, t: 0, slow: 0 }); moveFlock(0, 0);
    tell(L.say(S.mol)); showMap(); count();
  }
  function begin(id) {
    S.mol = data.molecules.find((m) => m.id === id); S.route = BLOOD; S.signal = S.made = false; S.left = GROUP; S.rings = 0; S.x = S.y = S.tx = S.ty = 0; brainOff();
    mates.forEach((m) => { m.lost = 1; }); wear(S.mol.start); hero.visible = true; spark.visible = false; halo.material.color.set("#ffe6bd"); setLeg("make"); play();
    stage.scrollIntoView({ block: "center", behavior: "instant" });
  }
  function next() {
    const i = S.route.indexOf(S.leg), to = S.route[i + 1]; if (!to) return;
    dip(() => { if (to === "nerve") { S.signal = true; hero.visible = false; spark.visible = true; halo.material.color.set("#9fd4ff"); mates.forEach((m) => { m.lost = 1; }); } setLeg(to); play(); });
  }
  function dip(fn) { // through black, so a change of place reads as a change of place
    if (still()) return fn();
    mode = "wait"; card.hidden = true; fade.classList.add("on"); setTimeout(() => { if (gone) return; fn(); fade.classList.remove("on"); }, 420);
  }
  function hit(g) {
    if (g.kind === "ring") { S.rings++; cue({ name: "note", i: S.rings }); flash = 1; g.mesh.visible = false; if (S.rings >= 6) clearGoals(); return; }
    if (g.kind === "no") {
      if (S.leg === "make") { if (S.slow <= 0) { S.slow = 0.6; tell("That microbe cannot use you. Look for the label."); } return; }
      cue({ name: "jar", fill: 0.9 }); lose(2); tell(g.text === "Kidneys" ? "Some of you went to the kidneys. The blood brings the rest round again." : "Some of you went to the muscles. The blood brings the rest round again."); clearGoals(); S.t = LEGS.body.wait - 2.5; return;
    }
    cue({ name: "bite" }); flash = 1; clearGoals(); const m = S.mol;
    if (S.leg === "make") { S.made = true; wear(m.mol); mates.forEach((x) => { x.lost = 0; }); count(); return stop(m.make); }
    if (S.leg === "wall") { S.route = g.kind === "nerve" ? NERVE : BLOOD; showMap(); if (g.kind !== "nerve") lose(m.wall.lost || 0); return stop(g.kind === "nerve" ? m.nervewall : m.wall); }
    if (S.leg === "liver") { if (m.liver.become) wear(m.liver.become); lose(m.liver.lost || 0); return stop(m.liver); }
    if (S.leg === "body") return stop({ title: "Up towards the brain", text: "One branch of the blood stream climbs through the neck. The rest goes to every other organ, and so do the molecules in it.", ev: "known" });
    if (S.leg === "barrier") { lose(m.barrier.lost || 0); return stop(m.barrier); }
    arrive();
  }
  const proof = (o) => `<p class="gb-ev"><span class="gb-chip is-${o.ev}">${EV[o.ev]}</span>${o.src ? ` <a href="${data.sources[o.src].url}" target="_blank" rel="noopener">${data.sources[o.src].t.replace("&", "&amp;")}</a>` : ""}</p>`; // our own text, from _data/journeys.yml
  function stop(o) {
    mode = "card"; card.className = "gb-card"; card.innerHTML = `<h2>${o.title}</h2><p>${o.text}</p>${proof(o)}<button class="btn btn-primary" type="button">Carry on</button>`;
    card.hidden = false; hud(); const b = card.querySelector("button"); b.addEventListener("click", next, { once: true }); b.focus({ preventScroll: true });
  }
  function arrive() {
    const m = S.mol, list = S.signal ? m.nervefound : m.found;
    dip(() => {
      mode = "end"; clearGoals(); count(); tell("Compare it with another molecule, or read every finding below."); card.className = "gb-card is-end";
      card.innerHTML = `<h2>${S.signal ? "Your signal reached the brainstem" : `${S.left} of ${GROUP} reached the brain`}</h2><p class="muted">${S.signal ? "The vagus nerve ends in the lit part, the medulla. On this route the molecule itself stays in the gut." : "Blood reaches every part of the brain, so no single target is lit. The number is part of the game, not a measurement."}</p><h3>What ${S.signal ? "the signal" : (m.id === "indole" ? "indoxyl sulfate" : m.id === "tmao" ? "TMAO" : m.name.toLowerCase())} may do here</h3><ul>${list.map((o) => `<li>${o.text}${proof(o)}</li>`).join("")}</ul><p class="gb-again">${m.nerve ? `<button class="btn btn-primary" type="button" data-other>${S.signal ? "Try the blood route" : "Try the nerve route"}</button>` : ""}<button class="btn ${m.nerve ? "btn-ghost" : "btn-primary"}" type="button" data-pick>Choose another molecule</button></p>`;
      card.hidden = false; hud(); if (stage.getBoundingClientRect().top < 60) stage.scrollIntoView({ block: "start", behavior: "instant" }); showMap(); brainOn();
      const other = card.querySelector("[data-other]"); if (other) other.addEventListener("click", () => begin(m.id));
      card.querySelector("[data-pick]").addEventListener("click", () => { brainOff(); idle(); pick.querySelector("button").focus({ preventScroll: true }); });
      card.querySelector("h2").tabIndex = -1; card.querySelector("h2").focus({ preventScroll: true });
    });
  }

  /* ---------- the brain at the end: the same atlas shapes as the 3D brain page ---------- */
  const GLASS = ["frontal", "motor", "broca", "somato", "parietal", "temporal", "occipital", "cerebellum", "midbrain", "pons", "medulla"];
  function brainOff() { if (brain3d) brain3d.group.visible = false; if (world) world.visible = true; body.visible = band.visible = true; }
  async function brainOn() {
    if (!brain3d) {
      try {
        const r = await fetch(root.dataset.brain); if (!r.ok) throw new Error(r.status); const buf = await r.arrayBuffer(); if (gone) return;
        const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), group = new THREE.Group(), lit = [];
        head.parts.filter((p) => GLASS.includes(p.id)).forEach((p) => {
          const raw = new Int16Array(buf, 4 + n + p.p, p.v * 3), pos = new Float32Array(raw.length); for (let i = 0; i < raw.length; i++) pos[i] = raw[i] / head.scale / 10;
          const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, 4 + n + p.f, p.i), 1)); g.computeVertexNormals();
          [1, -1].forEach((side) => {
            const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color("#a9c1da") }, lit: { value: 0 } },
              vertexShader: "varying vec3 n; varying vec3 p; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); p = q.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * q; }",
              fragmentShader: "uniform vec3 tint; uniform float lit; varying vec3 n; varying vec3 p; void main(){ float e = 1. - abs(dot(normalize(n), normalize(-p))); gl_FragColor = vec4(tint * mix(.012 + .15 * pow(e, 2.2), .35 + .5 * e, lit), 1.); }" });
            const m = new THREE.Mesh(g, mat); m.scale.x = side; m.frustumCulled = false; group.add(m); if (p.id === "medulla") lit.push(m);
          });
        });
        scene.add(group); brain3d = { group, lit };
      } catch (e) { return; } // the findings stand on their own without the picture
    }
    if (mode !== "end") return;
    brain3d.lit.forEach((m) => { m.material.uniforms.lit.value = S.signal ? 1 : 0; m.material.uniforms.tint.value.set(S.signal ? "#ffb066" : "#a9c1da"); });
    world.visible = body.visible = band.visible = wave.visible = false; brain3d.group.visible = true; loopOn();
  }

  /* ---------- each moment ---------- */
  function update(dt) {
    const run = mode === "play"; S.t += run ? dt : 0; flash = Math.max(0, flash - dt * 1.6); safe = Math.max(0, safe - dt); S.slow = Math.max(0, S.slow - dt);
    const wide = env.size - 1.9, dir = [(keys.right ? 1 : 0) - (keys.left ? 1 : 0), (keys.up ? 1 : 0) - (keys.down ? 1 : 0)];
    if (run) { S.tx += dir[0] * dt * wide * 2.1; S.ty += dir[1] * dt * wide * 2.1; } else if (mode === "pick") { S.tx = Math.sin(S.s / 13) * 1.5; S.ty = Math.cos(S.s / 17); }
    const far = Math.hypot(S.tx, S.ty); if (far > wide) { S.tx *= wide / far; S.ty *= wide / far; }
    const ease = 1 - Math.exp(-dt * 7), vx = (S.tx - S.x) * ease, vy = (S.ty - S.y) * ease; S.x += vx; S.y += vy;
    const moved = env.speed * dt * (run ? (S.slow > 0 ? 0.35 : 1) : mode === "wait" ? 0.4 : 0.22); S.s += moved; moveFlock(dt, moved);

    if (run) {
      flock.forEach(({ items, o }) => { if (o.bump) items.forEach((it) => { // red cells nudge you aside
        const dx = S.x - it.x, dy = S.y - it.y, d = Math.hypot(dx, dy), near = it.size * 0.95 + 0.6; if (Math.abs(it.s - S.s) < 1.6 && d < near) { const k = (near - d) / (d || 1); S.x += dx * k * 0.5 + 0.01; S.y += dy * k * 0.5; S.slow = Math.max(S.slow, 0.12); } }); });
      const edge = Math.hypot(S.x, S.y) > wide * 0.94;
      if (S.leg === "liver" && !S.mol.liver.become && edge && safe <= 0 && S.left > 1) { safe = 0.9; lose(1); cue({ name: "tap" }); tell("A liver cell took one of you. Keep to the middle."); }
      if (!goals.length && S.t > LEGS[S.leg].wait) LEGS[S.leg].wave(S.mol, S.s + Math.min(72, env.far * 0.85));
      for (const g of goals) {
        const ds = g.s - S.s; if (ds < 1.8 && ds > -2 && !g.done && Math.hypot(g.x - S.x, g.y - S.y) < g.r) { g.done = true; hit(g); break; }
      }
      if (mode === "play" && goals.length && goals.every((g) => g.s < S.s - 4)) clearGoals(); // missed: more will come
    }
    goals.forEach((g) => { if (g.kind === "yes" && !still()) g.mesh.scale.setScalar(1 + 0.05 * Math.sin(performance.now() / 260)); });

    spot(S.s, S.x, S.y, body.position); facing(S.s, q4);
    if (!still()) hero.rotation.set(S.s * 0.045, S.s * 0.06, 0); else hero.rotation.set(0.3, 0.5, 0);
    wave.visible = S.leg === "nerve" && mode !== "end"; if (wave.visible) { spot(S.s + 5, 0, 0, wave.position); facing(S.s + 5, wave.quaternion); wave.material.opacity = 0.4 + flash * 0.4; }
    body.quaternion.copy(q4); halo.scale.setScalar(5.5 + flash * 5); halo.material.opacity = 0.34 + flash * 0.3; body.scale.setScalar(S.leg === "barrier" || S.leg === "brain" || S.leg === "liver" ? 0.8 : 1);
    mates.forEach((m, i) => {
      if (m.lost > 0 && m.lost < 1) m.lost = Math.min(1, m.lost + dt * 0.9);
      const lag = 1 - Math.exp(-dt * (6 - i * 0.13)); m.x += (S.x - m.x) * lag; m.y += (S.y - m.y) * lag;
      const r = m.r * (env.size < 8 ? 0.6 : 1), a = m.a + (still() ? 0 : S.s * 0.03); let x = m.x + Math.cos(a) * r + m.ox * (m.lost % 1), y = m.y + Math.sin(a) * r + m.oy * (m.lost % 1); const d = Math.hypot(x, y), lim = env.size - 0.8; if (!m.lost && d > lim) { x *= lim / d; y *= lim / d; }
      const s = S.s + 1.6 - m.back * 0.55 - (m.lost < 1 ? m.lost * 10 : 0); if (!still()) m.q.premultiply(q5.setFromAxisAngle(m.axis, dt * 0.8));
      band.setMatrixAt(i, m4.compose(spot(s, x, y, v1), m.q, v2.setScalar(m.lost >= 1 ? 0 : 0.42 * (1 - m.lost * 0.6))));
    }); band.instanceMatrix.needsUpdate = true;

    const back = env.size < 6 ? 6.4 : 8.4; spot(S.s - back, S.x * 0.6, S.y * 0.6 + 1.1, camera.position); camera.up.copy(at(S.s - back).up); camera.lookAt(spot(S.s + 11, S.x * 0.42, S.y * 0.42, v1));
    key.position.copy(camera.position).addScaledVector(camera.up, 4); key.target.position.copy(body.position); spot(S.s + 15, 0, 1, ahead.position); ahead.intensity = 38 + flash * 45;
  }
  function names() {
    const W = stage.clientWidth, H = stage.clientHeight, put = []; let k = 0;
    if (mode === "play" || mode === "pause") goals.forEach((g) => {
      if (!g.text || k >= labels.length || g.s < S.s + 0.5 || g.done) return; v1.copy(g.mesh.position); const d = v1.distanceTo(camera.position); if (d > env.far * 0.8) return;
      v1.addScaledVector(camera.up, g.r * 0.95).project(camera); if (v1.z > 1) return; const e = labels[k++]; e.textContent = g.text; e.hidden = false; e.className = "gb-label is-" + g.kind; const half = e.offsetWidth / 2 + 6, x = clamp((v1.x + 1) / 2 * W, half, W - half), y = clamp((1 - v1.y) / 2 * H, 96, H - 10);
      if (put.some((q) => Math.abs(q[0] - x) < q[2] + half && Math.abs(q[1] - y) < 32)) { k--; return; } // the nearer one keeps its name
      put.push([x, y, half]); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    });
    for (; k < labels.length; k++) labels[k].hidden = true;
  }
  let slow = 0;
  function frame(now) {
    raf = 0; if (gone || !stage.isConnected) return; const gap = now - last, dt = Math.min(0.05, gap / 1000 || 0); last = now;
    slow = gap > 45 && gap < 400 ? slow + 1 : Math.max(0, slow - 1); if (slow > 12 && sharp > 0.7) { slow = 0; sharp = Math.max(0.7, sharp * 0.8); renderer.setPixelRatio(sharp); } // fewer pixels rather than fewer frames
    if (brain3d && brain3d.group.visible) {
      const a = still() ? 0.9 : now / 5200, wide = stage.clientHeight - cv.clientHeight < 3, d = wide ? 33 : 21; scene.background.set("#11161b"); scene.fog.color.set("#11161b"); camera.up.set(0, 1, 0); camera.position.set(Math.sin(a) * d, 5, Math.cos(a) * d); camera.lookAt(0, wide ? -1 : 0, 0);
      const W = stage.clientWidth, H = stage.clientHeight; wide ? camera.setViewOffset(W, H, -W * 0.24, 0, W, H) : camera.clearViewOffset(); // beside the text, or above it on a phone
    } else { if (camera.view && camera.view.enabled) camera.clearViewOffset(); update(dt); }
    renderer.render(scene, camera); names();
    if (mode === "pause" || (still() && mode !== "play") || !seen) return; raf = requestAnimationFrame(frame);
  }
  function loopOn() { if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  /* ---------- words, map, buttons ---------- */
  function tell(text) { if (say.textContent !== text) say.textContent = text; }
  function hud() { hold.hidden = mode !== "play"; root.classList.toggle("playing", mode === "play"); root.classList.toggle("is-done", mode === "end"); $(".gb-paused").hidden = mode !== "pause"; pick.hidden = mode !== "pick"; if (mode === "play" || mode === "pick") card.hidden = true; }
  function showMap() {
    const here = S.leg ? S.route.indexOf(S.leg) : -1, order = (S.route || BLOOD), nerve = order === NERVE; map.dataset.route = S.leg ? (nerve ? "nerve" : S.leg === "make" || S.leg === "wall" ? "" : "blood") : ""; map.dataset.at = mode === "end" ? "brain" : S.leg ? STOPS[S.leg] : "";
    root.querySelectorAll(".gb-steps li").forEach((li) => { const i = order.indexOf(li.dataset.leg); li.hidden = i < 0; li.classList.toggle("on", i === here && mode !== "end"); li.classList.toggle("done", i > -1 && (i < here || mode === "end")); });
  }
  function play() { mode = "play"; keys = {}; hud(); count(); loopOn(); }
  function pause() { if (mode === "play") { mode = "pause"; hud(); $(".gb-paused button").focus({ preventScroll: true }); } }
  function idle() { mode = "pick"; S.leg = null; S.made = false; S.mol = null; S.route = BLOOD; clearGoals(); if (!env || env.name !== "gut") build("gut"); mates.forEach((m) => { m.lost = 0; }); hero.visible = true; spark.visible = false; halo.material.color.set("#ffe6bd"); wear("dca"); tell("Steer with your mouse, a finger or the arrow keys."); showMap(); hud(); count(); loopOn(); }
  pick.querySelectorAll("[data-mol]").forEach((b) => { on(b, "click", () => begin(b.dataset.mol)); const peek = () => { if (mode === "pick") { wear(data.molecules.find((m) => m.id === b.dataset.mol).mol); loopOn(); } }; on(b, "pointerenter", peek); on(b, "focus", peek); });
  on($(".gb-paused button"), "click", play); on(hold, "click", pause);
  const KEY = { ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right" };
  on(document, "keydown", (e) => { if (mode !== "play" || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === "Escape" || e.key === "p" || e.key === "P") { e.preventDefault(); pause(); } else if (KEY[e.key]) { e.preventDefault(); keys[KEY[e.key]] = true; } });
  on(document, "keyup", (e) => { if (KEY[e.key]) keys[KEY[e.key]] = false; });
  let grip = null;
  const steer = (e) => {
    if (mode !== "play") return; const r = cv.getBoundingClientRect(), reach = (env.size - 1.9) * 1.12;
    if (e.pointerType === "mouse") { const m = Math.min(r.width, r.height) / 2; S.tx = clamp((e.clientX - r.left - r.width / 2) / m, -1, 1) * reach; S.ty = clamp((r.top + r.height / 2 - e.clientY) / m, -1, 1) * reach; }
    else if (grip) { const k = reach / 105; S.tx = grip.tx + (e.clientX - grip.x) * k; S.ty = grip.ty - (e.clientY - grip.y) * k; } // a finger drags from wherever it lands
  };
  on(cv, "pointerdown", (e) => { grip = { x: e.clientX, y: e.clientY, tx: S.x, ty: S.y }; steer(e); }); on(cv, "pointermove", steer); on(window, "pointerup", () => { grip = null; });
  on(window, "blur", pause); on(document, "visibilitychange", () => { if (document.hidden) pause(); }); on(document, "motionchange", loopOn);

  function size() { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = camera.aspect < 0.9 ? 76 : 62; camera.updateProjectionMatrix(); if (!raf) { last = performance.now(); frame(last); } }
  let seen = true;
  build("gut"); idle();
  const ro = new ResizeObserver(size); ro.observe(cv);
  const io = new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; seen ? loopOn() : pause(); }); io.observe(stage);
  on(document, "pageleave", () => { gone = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); cancel.abort(); renderer.dispose(); renderer.forceContextLoss(); });
  root.classList.add("ready");
}
