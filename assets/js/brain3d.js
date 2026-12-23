/* Interactive 3D model of a working hypothesis:
   gut dysbiosis -> bile acid shift -> circulation -> neurovascular changes -> neuroinflammation -> neurodegeneration.
   Schematic, not to anatomical scale. Gauge values are illustrative, not data. three.js r160 (vendored). */
import * as THREE from "../vendor/three.module.min.js";
import { OrbitControls } from "../vendor/OrbitControls.js";

export function start() { // index.html calls this each time the front page opens
  const root = document.getElementById("brain3d");
  if (root) init(root);
}

function init(root) {
  const stage = root.querySelector(".b3-stage");
  const capEl = root.querySelector(".b3-caption"); capEl.classList.add("cap-stack");
  const titleEl = root.querySelector(".b3-steptitle");
  const dotsEl = root.querySelector(".b3-dots");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const still = () => reduced || document.documentElement.classList.contains("still"); // site.js sets the class

  /* ---------- steps (set up first, so the text also works where 3D cannot start) ---------- */
  const steps = [
    { t: "Gut dysbiosis", c: "Watch the gut: healthy microbes (green) are replaced by dysbiotic species (rose), and the gut wall becomes inflamed.", target: [0, -3.4, 0.2], dist: 4.2, cortex: 1, g: { bal: 40, sec: 30, flow: 100, inf: 8, vol: 100 } },
    { t: "Bile acid pool shifts", c: "Liver-made primary bile acids (ochre) are converted by the altered microbes into secondary bile acids (rose). The mix tips toward secondary forms.", target: [0, -3.3, 0.2], dist: 4.4, cortex: 1, g: { bal: 40, sec: 72, flow: 100, inf: 10, vol: 100 } },
    { t: "Into the circulation", c: "Bile acids are absorbed and carried in the blood alongside red blood cells, up to the brain's arteries.", target: [0, -1.6, 0.2], dist: 8.5, cortex: 0.5, g: { bal: 40, sec: 72, flow: 100, inf: 12, vol: 100 } },
    { t: "Neurovascular changes", c: "Two small vessels narrow and clot (gold rings). Red cells pile up behind the block and the vessel beyond goes grey. Elsewhere, bile acids leak through a loosened blood–brain barrier.", target: [0.05, -0.05, 0.1], dist: 3.9, cortex: 0.2, g: { bal: 40, sec: 72, flow: 55, inf: 25, vol: 100 } },
    { t: "Neuroinflammation", c: "Microglia switch on: they swell, pull in their branches, turn rose and release inflammatory signals (expanding waves). Neuronal firing becomes erratic.", target: [0, -0.05, 0], dist: 3.6, cortex: 0.18, g: { bal: 40, sec: 72, flow: 55, inf: 88, vol: 97 } },
    { t: "Neurodegeneration", c: "Neurons are lost, the hippocampus (gold) shrinks, the fluid-filled ventricles (blue) enlarge and the whole brain loses volume. This chain, early in Alzheimer's disease, is the hypothesis I am testing.", target: [0, 0, 0], dist: 4.3, cortex: 0.35, g: { bal: 40, sec: 72, flow: 50, inf: 80, vol: 84 } },
  ];
  let step = 0, stepT = 0, manual = false, timer = null;
  // while animations are paused, the model moves only for a few seconds after the reader does something
  let awakeUntil = 0, kick = () => {};
  const wake = () => { awakeUntil = performance.now() + 4500; kick(); };
  steps.forEach((s, i) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = i + 1; b.setAttribute("aria-label", "Step " + (i + 1) + ": " + s.t);
    b.addEventListener("click", () => { manual = true; clearInterval(timer); timer = null; go(i); });
    dotsEl.appendChild(b);
  });
  const capSpans = steps.map(s => { const e = document.createElement("span"); e.textContent = s.c; capEl.appendChild(e); return e; });
  const tgt = new THREE.Vector3(); let wantDist = 4.2, cortexOp = 1;
  function go(i) {
    step = i; stepT = 0; const s = steps[i];
    titleEl.textContent = (i + 1) + " · " + s.t; capSpans.forEach((e, k) => e.classList.toggle("on", k === i));
    dotsEl.querySelectorAll("button").forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-pressed", String(k === i)); });
    tgt.set(...s.target); wantDist = s.dist; cortexOp = s.cortex; wake();
  }
  go(0);
  // chosen from "The chain I'm testing" on the first screen, possibly before this file had loaded
  const pick = () => { const b = dotsEl.children[root.dataset.step]; if (b) b.click(); };
  root.addEventListener("pickstep", pick); pick();

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (e) { stage.innerHTML = '<p class="b3-fallback">Your browser could not start 3D graphics. Use the numbered buttons to read through the steps.</p>'; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.prepend(renderer.domElement);

  /* ---------- gauges (HTML overlay) ---------- */
  const gaugeDefs = [
    ["bal", "Microbiome balance", "#9cc29a"],
    ["sec", "Secondary bile acids", "#d38b8f"],
    ["flow", "Cerebral blood flow", "#c0606a"],
    ["inf", "Neuroinflammation", "#d6ae6a"],
    ["vol", "Brain volume", "#86aecb"],
  ];
  const gaugeBox = document.createElement("div");
  gaugeBox.className = "b3-gauges";
  gaugeBox.innerHTML = gaugeDefs.map(([k, l, c]) => `<div class="g" data-k="${k}"><span>${l}</span><b><i style="background:${c}"></i></b></div>`).join("") + '<p>illustrative, not measured data</p>';
  stage.appendChild(gaugeBox);
  const gaugeEls = {}; gaugeDefs.forEach(([k]) => gaugeEls[k] = gaugeBox.querySelector(`[data-k="${k}"] i`));
  const gauge = { bal: 88, sec: 30, flow: 100, inf: 6, vol: 100 };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(4.2, 0.2, 6.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 2.6, maxDistance: 14, autoRotate: !still(), autoRotateSpeed: 0.45 });
  controls.target.set(0, -3.2, 0.2);
  renderer.domElement.style.touchAction = "pan-y"; // on phones an up-down swipe scrolls the page; sideways turns the model, pinch zooms
  controls.addEventListener("start", () => { controls.autoRotate = false; wake(); });
  controls.addEventListener("change", () => { if (still()) kick(); });
  // a plain scroll moves the page; only Ctrl/⌘ + scroll (or a trackpad pinch) zooms, and the model stays where it was zoomed to
  const keepZoom = () => { wantDist = camera.position.distanceTo(controls.target); };
  stage.addEventListener("wheel", e => { if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); }, { capture: true });
  stage.addEventListener("wheel", keepZoom);
  stage.addEventListener("pointermove", e => { if (e.buttons) wake(); });
  stage.addEventListener("touchmove", e => { if (e.touches.length === 2) keepZoom(); }, { passive: true });

  scene.add(new THREE.HemisphereLight(0xf2ebe3, 0x26303a, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x86aecb, 0.9); rim.position.set(-5, 2, -4); scene.add(rim);

  /* ---------- noise ---------- */
  const P = new Uint8Array(512);
  { const p = [...Array(256).keys()]; let s = 7; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  function noise(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z), L = (a, b, t) => a + t * (b - a);
    const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    return L(L(L(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), L(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
      L(L(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), L(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }
  const C = h => new THREE.Color(h);

  /* ---------- brain ---------- */
  const brain = new THREE.Group(); scene.add(brain);
  const cortexGroup = new THREE.Group(); brain.add(cortexGroup); // this group shrinks in atrophy
  const cortexMat = new THREE.MeshPhysicalMaterial({ color: 0xd8b0a8, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.6, transparent: true });
  function hemisphere(side) {
    const g = new THREE.SphereGeometry(1, 180, 130), pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); const n = v.clone().normalize();
      const r1 = 1 - Math.abs(noise(n.x * 3.1 + side * 9, n.y * 3.6, n.z * 2.4));
      let d = 1 + 0.07 * Math.pow(r1, 3) + 0.012 * noise(n.x * 8, n.y * 8, n.z * 8);
      if (n.x * side < -0.25) d *= 1 - (Math.abs(n.x) - 0.25) * 0.55;
      v.copy(n).multiplyScalar(d); v.x *= 0.68; v.y *= 0.8; v.z *= 1.18;
      if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.55;
      if (v.y < 0 && v.z > -0.2 && v.z < 0.7) v.x += side * 0.06 * Math.sin((v.z + 0.2) / 0.9 * Math.PI) * (-v.y);
      pos.setXYZ(i, v.x + side * 0.37, v.y, v.z);
    }
    g.computeVertexNormals(); return new THREE.Mesh(g, cortexMat);
  }
  // fixed draw order for see-through parts; sorting by distance made them swap as the model turned
  const order = (m, n) => { m.renderOrder = n; return m; };
  cortexGroup.add(order(hemisphere(1), -2), order(hemisphere(-1), -2));
  const cbG = new THREE.SphereGeometry(1, 96, 64);
  { const p = cbG.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.035 * Math.sin(v.y * 34)); p.setXYZ(i, v.x * 0.62, v.y * 0.32, v.z * 0.4); } cbG.computeVertexNormals(); }
  const sideMat = new THREE.MeshPhysicalMaterial({ color: 0xc99f98, roughness: 0.7, transparent: true });
  const cerebellum = new THREE.Mesh(cbG, sideMat); order(cerebellum, -3); cerebellum.position.set(0, -0.58, -0.92); brain.add(cerebellum);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 1.0, 24), sideMat); order(stem, -3); stem.position.set(0, -0.95, -0.45); stem.rotation.x = 0.35; brain.add(stem);

  // lateral ventricles (enlarge with atrophy)
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x4b6a84, transparent: true, opacity: 0, roughness: 0.3 });
  const ventricles = [1, -1].map(s => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), ventMat); m.position.set(s * 0.17, 0.12, -0.02); m.scale.set(0.07, 0.1, 0.42); m.rotation.y = s * 0.12; order(m, -1); brain.add(m); return m; });

  // hippocampus
  const hippoMat = new THREE.MeshStandardMaterial({ color: 0xe0b56e, emissive: 0x3a2a10, roughness: 0.5, transparent: true, opacity: 0 });
  const hippos = [1, -1].map(s => {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.42, -0.32, 0.45), new THREE.Vector3(s * 0.5, -0.28, 0.1), new THREE.Vector3(s * 0.46, -0.12, -0.3), new THREE.Vector3(s * 0.3, 0.05, -0.5)]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.075, 12), hippoMat); cortexGroup.add(m); return m;
  });

  /* ---------- gut ---------- */
  const gut = new THREE.Group(); gut.position.set(0, -3.4, 0.2); scene.add(gut);
  const gutPts = []; for (let i = 0; i <= 80; i++) { const t = i / 80 * Math.PI * 5; gutPts.push(new THREE.Vector3(Math.cos(t) * (0.55 + 0.25 * Math.sin(t * 0.4)), (i / 80 - 0.5) * 0.9, Math.sin(t) * 0.55)); }
  const gutCurve = new THREE.CatmullRomCurve3(gutPts);
  const gutMat = new THREE.MeshPhysicalMaterial({ color: 0xc98b84, roughness: 0.55, transparent: true, opacity: 0.5, emissive: 0x000000 });
  gut.add(new THREE.Mesh(new THREE.TubeGeometry(gutCurve, 300, 0.13, 16), gutMat));
  const microbes = [], rodG = new THREE.CapsuleGeometry(0.025, 0.07, 4, 8), cocG = new THREE.SphereGeometry(0.03, 10, 8);
  for (let i = 0; i < 90; i++) {
    const m = new THREE.Mesh(i % 3 ? rodG : cocG, new THREE.MeshStandardMaterial({ color: 0x9cc29a, roughness: 0.4 }));
    m.userData = { t: Math.random(), off: new THREE.Vector3((Math.random() - .5) * .17, (Math.random() - .5) * .17, (Math.random() - .5) * .17), r: Math.random(), sp: 0.0005 + Math.random() * 0.0008 };
    m.rotation.set(Math.random() * 3, Math.random() * 3, 0); gut.add(m); microbes.push(m);
  }

  /* ---------- vessels ---------- */
  const vesselMat = new THREE.MeshStandardMaterial({ color: 0x9b3b40, roughness: 0.45, transparent: true, opacity: 0.55 });
  const trunk = new THREE.CatmullRomCurve3([new THREE.Vector3(0.5, -3.0, 0.4), new THREE.Vector3(0.9, -2.2, 0.5), new THREE.Vector3(0.35, -1.4, 0.2), new THREE.Vector3(0.12, -0.75, 0.05), new THREE.Vector3(0.1, -0.35, 0.1)]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(trunk, 80, 0.05, 10), vesselMat));
  const branchDefs = [
    [[0.1, -0.35, 0.1], [0.45, -0.15, 0.35], [0.7, 0.2, 0.55], [0.62, 0.55, 0.7]],
    [[0.1, -0.35, 0.1], [-0.4, -0.2, 0.3], [-0.72, 0.15, 0.4], [-0.6, 0.5, 0.2]],
    [[0.1, -0.35, 0.1], [0.4, -0.25, 0.0], [0.5, -0.2, -0.35], [0.6, 0.25, -0.7]],
    [[0.1, -0.35, 0.1], [-0.35, -0.25, -0.05], [-0.48, -0.15, -0.4], [-0.5, 0.3, -0.8]],
    [[0.1, -0.35, 0.1], [0.05, 0.1, 0.5], [0.1, 0.5, 0.9], [0.25, 0.75, 0.5]],
  ];
  const CLOT_T = 0.42;
  const branches = branchDefs.map((pts, i) => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const blocked = i === 0 || i === 3, all = c.getPoints(30), cut = Math.round(30 * CLOT_T);
    const up = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(all.slice(0, cut + 1)), 20, 0.03, 8), vesselMat.clone());
    const down = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(all.slice(cut)), 30, 0.03, 8), vesselMat.clone());
    brain.add(up, down);
    let clot = null, ring = null;
    if (blocked) {
      clot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), new THREE.MeshStandardMaterial({ color: 0x4a1418, roughness: 0.8 }));
      c.getPointAt(CLOT_T, clot.position); clot.scale.setScalar(0.01); brain.add(clot);
      ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 8, 40), new THREE.MeshBasicMaterial({ color: 0xd6ae6a, transparent: true, opacity: 0 }));
      ring.position.copy(clot.position); brain.add(ring);
    }
    return { c, up, down, blocked, clot, ring };
  });

  /* ---------- red blood cells (instanced) ---------- */
  const N_RBC = 220;
  const rbcMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 6), new THREE.MeshStandardMaterial({ color: 0xb8333b, roughness: 0.4 }), N_RBC);
  scene.add(rbcMesh);
  const rbc = Array.from({ length: N_RBC }, (_, i) => ({ seg: i < 60 ? "trunk" : "branch", b: i % 5, t: Math.random(), sp: 0.0025 + Math.random() * 0.0015, jit: new THREE.Vector3((Math.random() - .5) * .03, (Math.random() - .5) * .03, (Math.random() - .5) * .03), rot: Math.random() * 6 }));
  const dummy = new THREE.Object3D();

  /* ---------- bile acids ---------- */
  const baG = new THREE.SphereGeometry(0.045, 10, 8), colPrimary = C(0xd6ae6a), colSecondary = C(0xd38b8f);
  const bas = Array.from({ length: 60 }, (_, i) => {
    const m = new THREE.Mesh(baG, new THREE.MeshStandardMaterial({ color: colPrimary.clone(), emissive: 0x221505, roughness: 0.3 }));
    m.userData = { phase: "gut", t: Math.random(), b: i % 5, sp: 0.002 + Math.random() * 0.002, leak: new THREE.Vector3(), lt: 0, sec: Math.random() };
    scene.add(m); return m;
  });

  /* ---------- neurons, synapses, signals ---------- */
  const N_NEU = 240, nPos = [];
  for (let i = 0; i < N_NEU; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(0.55 + Math.random() * 0.35); v.x = v.x * 0.68 + Math.sign(v.x || 1) * 0.3; v.y *= 0.78; v.z *= 1.15; nPos.push(v); }
  // neurons far from the hippocampal region come first, so shrinking the draw range removes hippocampal ones first
  nPos.sort((a, b) => (Math.abs(b.y + 0.2) + Math.abs(b.z)) - (Math.abs(a.y + 0.2) + Math.abs(a.z)));
  const nG = new THREE.BufferGeometry().setFromPoints(nPos);
  const neuronMat = new THREE.PointsMaterial({ color: 0xf1e6c8, size: 0.055, transparent: true, opacity: 0, depthWrite: false });
  cortexGroup.add(new THREE.Points(nG, neuronMat));
  const edges = [];
  for (let i = 0; i < N_NEU; i++) for (let j = i + 1; j < N_NEU; j++) if (nPos[i].distanceTo(nPos[j]) < 0.2) edges.push([i, j]);
  const ePos = new Float32Array(edges.length * 6); edges.forEach(([a, b], k) => { ePos.set([nPos[a].x, nPos[a].y, nPos[a].z, nPos[b].x, nPos[b].y, nPos[b].z], k * 6); });
  const eG = new THREE.BufferGeometry(); eG.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
  const synMat = new THREE.LineBasicMaterial({ color: 0x86aecb, transparent: true, opacity: 0, depthWrite: false });
  cortexGroup.add(new THREE.LineSegments(eG, synMat));
  const sigMat = new THREE.MeshBasicMaterial({ color: 0xf6efd9, transparent: true, opacity: 0 });
  const signals = Array.from({ length: 50 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), sigMat); m.userData = { e: (Math.random() * edges.length) | 0, t: Math.random() }; cortexGroup.add(m); return m; });

  /* ---------- microglia with cytokine waves ---------- */
  const mgG = new THREE.IcosahedronGeometry(0.06, 1), restCol = C(0x86aecb);
  const microglia = Array.from({ length: 18 }, (_, i) => {
    const side = i % 2 ? 1 : -1, g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x86aecb, emissive: 0x0b1a24, roughness: 0.5 });
    g.add(new THREE.Mesh(mgG, mat));
    const procs = [];
    for (let k = 0; k < 6; k++) { const len = 0.16 + Math.random() * 0.1, pr = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.012, len, 5), mat); pr.position.y = len / 2; const h = new THREE.Group(); h.add(pr); h.rotation.set(Math.random() * 6.28, Math.random() * 6.28, 0); g.add(h); procs.push(h); }
    const wave = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xd38b8f, transparent: true, opacity: 0, depthWrite: false }));
    g.add(wave);
    g.position.set(side * (0.3 + Math.random() * 0.35), -0.3 + Math.random() * 0.6, -0.5 + Math.random() * 1.1);
    g.userData = { mat, procs, wave, ph: Math.random() * 6.28, emit: i % 2 === 0 };
    cortexGroup.add(g); return g;
  });

  const clock = new THREE.Clock();
  let raf = 0, lastTs = 0, drawn = false, rbcAll = 0;
  function size() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (drawn) renderer.render(scene, camera); /* resizing clears the canvas */ }
  new ResizeObserver(() => { if (stage.isConnected) size(); }).observe(stage); size();
  let visible = false;
  document.addEventListener("pageleave", () => { // sound.js swapped in another page: free the graphics memory
    visible = drawn = false; autoStep(); renderer.dispose(); renderer.forceContextLoss();
  }, { once: true });
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible) wake();
    autoStep();
  }, { threshold: 0.25 }).observe(root);
  function autoStep() {
    clearInterval(timer); timer = null;
    if (visible && !manual && !still()) timer = setInterval(() => go((step + 1) % steps.length), 8000);
  }
  kick = () => { if (visible && !raf) { clock.getDelta(); raf = requestAnimationFrame(loop); } };
  document.addEventListener("motionchange", () => { if (still()) { controls.autoRotate = false; awakeUntil = 0; } else kick(); autoStep(); });

  /* ---------- animate ---------- */
  const tmp = new THREE.Vector3(), grey = C(0x4d4f55), vRed = C(0x9b3b40);
  const healthyCol = C(0x9cc29a), dysCol = C(0xd38b8f), cortexHealthy = C(0xd8b0a8), cortexAtrophic = C(0xb9a19c);
  const ease = k => Math.min(1, stepT / k);

  function loop(ts) {
    raf = 0;
    if (!visible || (still() && ts > awakeUntil)) return;
    raf = requestAnimationFrame(loop);
    if (ts - lastTs < 12) return; // motion is tuned for 60 fps; skip extra frames on 120 Hz screens
    lastTs = ts;
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime; stepT += dt;

    // camera glides to the step's focus
    controls.target.lerp(tgt, 0.04);
    const dir = tmp.copy(camera.position).sub(controls.target), d = dir.length();
    dir.setLength(d + (wantDist - d) * 0.04); camera.position.copy(controls.target).add(dir);

    // gauges
    const gt = steps[step].g;
    for (const k in gauge) { gauge[k] += (gt[k] - gauge[k]) * 0.03; gaugeEls[k].style.width = gauge[k].toFixed(1) + "%"; }

    // brain shell, atrophy, ventricles, hippocampus
    cortexMat.opacity += (cortexOp - cortexMat.opacity) * 0.05; cortexMat.depthWrite = cortexMat.opacity > 0.9;
    sideMat.opacity = Math.max(0.25, cortexMat.opacity);
    const atrophy = step >= 5 ? ease(4) : 0;
    const sc = 1 - 0.1 * atrophy; cortexGroup.scale.setScalar(cortexGroup.scale.x + (sc - cortexGroup.scale.x) * 0.06);
    cortexMat.color.copy(cortexHealthy).lerp(cortexAtrophic, atrophy);
    ventMat.opacity += ((step >= 3 ? 0.55 : 0) - ventMat.opacity) * 0.05;
    ventricles.forEach(v => { v.visible = ventMat.opacity > 0.01; const k = 1 + 0.9 * atrophy; v.scale.set(0.07 * k, 0.1 * k, 0.42 * (1 + 0.25 * atrophy)); });
    hippoMat.opacity += ((step >= 3 ? 1 : 0) - hippoMat.opacity) * 0.05;
    hippos.forEach(h => { h.visible = hippoMat.opacity > 0.01; const s = 1 - 0.45 * atrophy; h.scale.setScalar(h.scale.x + (s - h.scale.x) * 0.06); });

    // gut + microbes: dysbiosis spreads during step 1
    const dysFrac = step === 0 ? 0.08 + 0.55 * ease(5) : 0.63;
    microbes.forEach(m => {
      const u = m.userData; u.t = (u.t + u.sp) % 1;
      gutCurve.getPointAt(u.t, m.position); m.position.add(u.off); m.rotation.x += 0.02; m.rotation.z += 0.015;
      m.material.color.lerp(u.r < dysFrac ? dysCol : healthyCol, 0.06);
    });
    const gutInfl = step === 0 ? ease(5) : 1;
    gutMat.emissive.setRGB(0.18 * gutInfl * (0.7 + 0.3 * Math.sin(time * 3)), 0.02 * gutInfl, 0.02 * gutInfl);
    gut.scale.setScalar(1 + 0.03 * gutInfl * Math.sin(time * 2.2));

    // red blood cells: flow, and pile up behind clots from step 4
    rbcAll += ((step >= 2 ? 1 : 0) - rbcAll) * 0.06;
    for (let i = 0; i < N_RBC; i++) {
      const r = rbc[i], br = branches[r.b];
      if (r.seg === "trunk") { r.t += r.sp; if (r.t >= 1) { r.seg = "branch"; r.t = 0; } trunk.getPointAt(Math.min(r.t, 1), dummy.position); }
      else {
        const jam = br.blocked && step >= 3;
        if (jam && r.t < CLOT_T) { const lim = CLOT_T - 0.02 - (i % 9) * 0.012; r.t = Math.min(lim, r.t + r.sp * 0.6); }
        else r.t += r.sp * 1.2;
        if (r.t >= 1) { r.seg = "trunk"; r.t = 0; r.b = (Math.random() * 5) | 0; }
        br.c.getPointAt(Math.min(r.t, 1), dummy.position); brain.localToWorld(dummy.position);
      }
      dummy.position.add(r.jit); r.rot += 0.05; dummy.rotation.set(r.rot, r.rot * 0.7, 0); 
      // cells shrink away at the end of a vessel and grow back at the start, rather than blinking
      const s = Math.max(0.0001, r.seg === "trunk" ? Math.min(1, r.t / 0.08) : Math.min(1, (1 - r.t) / 0.1) * rbcAll); dummy.scale.set(s, 0.45 * s, s);
      if ((branches[r.b].blocked && step >= 3 && r.seg === "branch" && r.t > CLOT_T)) dummy.scale.setScalar(0.0001);
      dummy.updateMatrix(); rbcMesh.setMatrixAt(i, dummy.matrix);
    }
    rbcMesh.instanceMatrix.needsUpdate = true;

    // vessels: clots and downstream hypoperfusion
    branches.forEach((b, i) => {
      const blocked = b.blocked && step >= 3;
      b.down.material.color.lerp(blocked ? grey : vRed, 0.03);
      b.up.material.opacity = b.down.material.opacity = cortexMat.opacity < 0.9 ? 0.9 : 0.55;
      b.up.material.emissive.setRGB(step === 3 ? 0.12 + 0.1 * Math.sin(time * 4 + i) : 0.03, 0.01, 0.01);
      if (b.clot) {
        const cs = blocked ? 1 : 0.01; b.clot.scale.setScalar(b.clot.scale.x + (cs - b.clot.scale.x) * 0.05);
        b.ring.material.opacity = blocked ? 0.5 + 0.4 * Math.sin(time * 5) : 0; b.ring.scale.setScalar(1 + 0.25 * Math.sin(time * 5)); b.ring.lookAt(camera.position);
      }
    });

    // bile acids
    bas.forEach(p => {
      const u = p.userData;
      if (u.phase === "gut") {
        u.t = (u.t + 0.0015) % 1; gutCurve.getPointAt(u.t, p.position); p.position.add(gut.position);
        p.material.color.lerp(step >= 1 && u.sec < 0.72 ? colSecondary : colPrimary, 0.04);
        if (step >= 2 && Math.random() < 0.012) { u.phase = "trunk"; u.t = 0; }
      } else if (u.phase === "trunk") {
        u.t += u.sp; trunk.getPointAt(Math.min(u.t, 1), p.position); if (u.t >= 1) { u.phase = "branch"; u.t = 0; }
      } else if (u.phase === "branch") {
        const br = branches[u.b]; u.t += u.sp * 1.4;
        if (br.blocked && step >= 3 && u.t > CLOT_T - 0.03 && u.t < CLOT_T + 0.1) u.t = CLOT_T - 0.03;
        br.c.getPointAt(Math.min(u.t, 1), p.position); brain.localToWorld(p.position);
        if (step >= 3 && !br.blocked && u.t > 0.3 && Math.random() < 0.03) { u.phase = "leak"; u.leak.randomDirection().multiplyScalar(0.004); u.lt = 0; }
        if (u.t >= 1) { u.phase = "gut"; u.t = Math.random(); p.scale.setScalar(0.01); }
      } else { p.position.add(u.leak); u.lt += dt; p.scale.setScalar(Math.max(0.01, 1 - u.lt / 2.5)); if (u.lt > 2.5) { u.phase = "gut"; u.t = Math.random(); } }
      if (u.phase !== "leak") p.scale.setScalar(p.scale.x + (1 - p.scale.x) * 0.06);
      p.visible = step >= 1;
    });

    // neurons, synapses, firing; loss in degeneration
    const neuOn = step >= 3;
    const alive = step >= 5 ? Math.round(N_NEU * (1 - 0.6 * atrophy)) : N_NEU;
    nG.setDrawRange(0, alive);
    neuronMat.opacity += ((neuOn ? 0.9 : 0) - neuronMat.opacity) * 0.05;
    synMat.opacity += ((neuOn ? (step >= 5 ? 0.06 : 0.16) : 0) - synMat.opacity) * 0.05;
    sigMat.opacity += ((neuOn ? (step >= 5 ? 0.35 : 0.95) : 0) - sigMat.opacity) * 0.06;
    const erratic = step === 4;
    signals.forEach((s, k) => {
      const u = s.userData; u.t += dt * (erratic ? 1.2 + Math.random() * 2.5 : 1.6);
      if (u.t >= 1) { u.t = 0; u.e = (Math.random() * edges.length) | 0; }
      const [a, b] = edges[u.e] || [0, 0];
      s.visible = neuOn && a < alive && b < alive && !(step >= 5 && k % 3);
      s.position.lerpVectors(nPos[a], nPos[b], u.t); s.scale.setScalar(Math.max(0.01, Math.sin(Math.PI * u.t)));
    });

    // microglia activation + cytokine waves
    microglia.forEach(g => {
      const u = g.userData, act = step >= 4;
      const s = act ? 1.55 + 0.12 * Math.sin(time * 3 + u.ph) : 1;
      g.scale.setScalar(g.scale.x + (s - g.scale.x) * 0.05);
      u.mat.color.lerp(act ? dysCol : restCol, 0.04);
      u.mat.emissive.setHex(act ? 0x2a0c0c : 0x0b1a24);
      u.procs.forEach(h => { h.scale.y += ((act ? 0.35 : 1 + 0.1 * Math.sin(time * 2 + u.ph)) - h.scale.y) * 0.05; });
      if (act && u.emit) { const w = (time * 0.5 + u.ph) % 1; u.wave.scale.setScalar(1 + w * 2.6); u.wave.material.opacity = (step >= 5 ? 0.07 : 0.14) * (1 - w); }
      else u.wave.material.opacity = 0;
      g.visible = step >= 3;
    });

    controls.update();
    renderer.render(scene, camera); drawn = true;
  }
}
