/* Interactive 3D model: gut dysbiosis -> bile acids -> neurovascular unit -> neuroinflammation -> neurodegeneration.
   A schematic of a working hypothesis, not anatomy to scale. Uses three.js (vendored). */
import * as THREE from "../vendor/three.module.min.js";
import { OrbitControls } from "../vendor/OrbitControls.js";

const root = document.getElementById("brain3d");
if (root) init(root);

function init(root) {
  const stage = root.querySelector(".b3-stage");
  const capEl = root.querySelector(".b3-caption");
  const titleEl = root.querySelector(".b3-steptitle");
  const dotsEl = root.querySelector(".b3-dots");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    stage.innerHTML = '<p class="b3-fallback">Your browser could not start 3D graphics. The step-by-step text below describes the model.</p>';
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(4.2, 0.2, 6.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = 14;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.5;
  controls.target.set(0, -1.2, 0);

  scene.add(new THREE.HemisphereLight(0xf2ebe3, 0x2a3440, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x86aecb, 0.8); rim.position.set(-5, 2, -4); scene.add(rim);

  /* ---------- small gradient noise ---------- */
  const P = new Uint8Array(512);
  { const p = [...Array(256).keys()]; let s = 7; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  function noise(x, y, z) {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
    x -= Math.floor(x); y -= Math.floor(y); z -= Math.floor(z);
    const u = fade(x), v = fade(y), w = fade(z);
    const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
    const L = (a, b, t) => a + t * (b - a);
    return L(L(L(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), L(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
      L(L(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), L(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
  }

  /* ---------- brain ---------- */
  const brain = new THREE.Group();
  scene.add(brain);
  const cortexMat = new THREE.MeshPhysicalMaterial({ color: 0xd8b0a8, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.6, transparent: true, opacity: 1, depthWrite: true });

  function hemisphere(side) {
    const g = new THREE.SphereGeometry(1, 180, 130);
    const pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = v.clone().normalize();
      // gyri: ridged noise stretched front-to-back
      const r1 = 1 - Math.abs(noise(n.x * 3.1 + side * 9, n.y * 3.6, n.z * 2.4));
      const r2 = noise(n.x * 8, n.y * 8, n.z * 8);
      let d = 1 + 0.07 * Math.pow(r1, 3) + 0.012 * r2;
      // medial wall flat
      if (n.x * side < -0.25) d *= 1 - (Math.abs(n.x) - 0.25) * 0.55;
      v.copy(n).multiplyScalar(d);
      v.x *= 0.68; v.y *= 0.8; v.z *= 1.18;
      if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.55; // flatter base
      // temporal lobe bulge
      if (v.y < 0 && v.z > -0.2 && v.z < 0.7) v.x += side * 0.06 * Math.sin((v.z + 0.2) / 0.9 * Math.PI) * (-v.y);
      pos.setXYZ(i, v.x + side * 0.37, v.y, v.z);
    }
    g.computeVertexNormals();
    return new THREE.Mesh(g, cortexMat);
  }
  brain.add(hemisphere(1), hemisphere(-1));

  const cbG = new THREE.SphereGeometry(1, 96, 64);
  { const p = cbG.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = 1 + 0.035 * Math.sin(v.y * 34); v.multiplyScalar(d); p.setXYZ(i, v.x * 0.62, v.y * 0.32, v.z * 0.4); }
    cbG.computeVertexNormals(); }
  const cerebellum = new THREE.Mesh(cbG, new THREE.MeshPhysicalMaterial({ color: 0xc99f98, roughness: 0.7, transparent: true }));
  cerebellum.position.set(0, -0.58, -0.92); brain.add(cerebellum);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 1.0, 24), new THREE.MeshPhysicalMaterial({ color: 0xc9a29b, roughness: 0.7, transparent: true }));
  stem.position.set(0, -0.95, -0.45); stem.rotation.x = 0.35; brain.add(stem);

  // hippocampus (both sides): curved tubes deep in the temporal lobes
  const hippoMat = new THREE.MeshStandardMaterial({ color: 0xe0b56e, emissive: 0x3a2a10, roughness: 0.5, transparent: true, opacity: 0 });
  const hippos = [1, -1].map(s => {
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.42, -0.32, 0.45), new THREE.Vector3(s * 0.5, -0.28, 0.1), new THREE.Vector3(s * 0.46, -0.12, -0.3), new THREE.Vector3(s * 0.3, 0.05, -0.5)]);
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.075, 12), hippoMat); brain.add(m); return m;
  });

  /* ---------- gut (below) ---------- */
  const gut = new THREE.Group(); gut.position.set(0, -3.4, 0.2); scene.add(gut);
  const gutPts = []; for (let i = 0; i <= 80; i++) { const t = i / 80 * Math.PI * 5; gutPts.push(new THREE.Vector3(Math.cos(t) * (0.55 + 0.25 * Math.sin(t * 0.4)), (i / 80 - 0.5) * 0.9, Math.sin(t) * 0.55)); }
  const gutCurve = new THREE.CatmullRomCurve3(gutPts);
  const gutMesh = new THREE.Mesh(new THREE.TubeGeometry(gutCurve, 300, 0.13, 16), new THREE.MeshPhysicalMaterial({ color: 0xc98b84, roughness: 0.55, transparent: true, opacity: 0.55 }));
  gut.add(gutMesh);
  // microbes along gut
  const microbes = [];
  const rodG = new THREE.CapsuleGeometry(0.025, 0.07, 4, 8);
  for (let i = 0; i < 70; i++) {
    const healthy = i % 4 !== 0;
    const m = new THREE.Mesh(rodG, new THREE.MeshStandardMaterial({ color: healthy ? 0x9cc29a : 0xd38b8f, roughness: 0.4 }));
    m.userData = { t: Math.random(), off: new THREE.Vector3((Math.random() - .5) * .16, (Math.random() - .5) * .16, (Math.random() - .5) * .16), healthy, sp: 0.0006 + Math.random() * 0.0008 };
    m.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    gut.add(m); microbes.push(m);
  }

  /* ---------- vessels: gut -> brain, then branches ---------- */
  const vesselMat = new THREE.MeshStandardMaterial({ color: 0x9b3b40, roughness: 0.45, emissive: 0x1a0505, transparent: true, opacity: 0.9 });
  const trunk = new THREE.CatmullRomCurve3([new THREE.Vector3(0.5, -3.0, 0.4), new THREE.Vector3(0.9, -2.2, 0.5), new THREE.Vector3(0.35, -1.4, 0.2), new THREE.Vector3(0.12, -0.75, 0.05), new THREE.Vector3(0.1, -0.35, 0.1)]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(trunk, 80, 0.045, 10), vesselMat));
  const branchDefs = [
    [[0.1, -0.35, 0.1], [0.45, -0.15, 0.35], [0.7, 0.2, 0.55], [0.62, 0.55, 0.7]],
    [[0.1, -0.35, 0.1], [-0.4, -0.2, 0.3], [-0.72, 0.15, 0.4], [-0.6, 0.5, 0.2]],
    [[0.1, -0.35, 0.1], [0.4, -0.25, 0.0], [0.5, -0.2, -0.35], [0.6, 0.25, -0.7]],
    [[0.1, -0.35, 0.1], [-0.35, -0.25, -0.05], [-0.48, -0.15, -0.4], [-0.5, 0.3, -0.8]],
    [[0.1, -0.35, 0.1], [0.05, 0.1, 0.5], [0.1, 0.5, 0.9], [0.25, 0.75, 0.5]],
  ];
  const branches = branchDefs.map(pts => {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(c, 50, 0.026, 8), vesselMat.clone());
    brain.add(mesh); return { c, mesh };
  });

  /* ---------- bile acid particles ---------- */
  const baG = new THREE.SphereGeometry(0.045, 10, 8);
  const colPrimary = new THREE.Color(0xd6ae6a), colSecondary = new THREE.Color(0xd38b8f);
  const bas = [];
  for (let i = 0; i < 46; i++) {
    const m = new THREE.Mesh(baG, new THREE.MeshStandardMaterial({ color: colPrimary.clone(), emissive: 0x221505, roughness: 0.3 }));
    m.userData = { phase: "gut", t: Math.random(), b: i % branches.length, sp: 0.002 + Math.random() * 0.002, leak: new THREE.Vector3(), lt: 0, sec: Math.random() < 0.7 };
    scene.add(m); bas.push(m);
  }

  /* ---------- microglia & neurons ---------- */
  const microglia = [];
  const mgG = new THREE.IcosahedronGeometry(0.06, 0);
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const body = new THREE.Mesh(mgG, new THREE.MeshStandardMaterial({ color: 0x86aecb, emissive: 0x0b1a24, roughness: 0.5 }));
    g.add(body);
    for (let k = 0; k < 5; k++) { // ramified processes
      const len = 0.16 + Math.random() * 0.1;
      const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, len, 5), body.material);
      pr.position.y = len / 2; const holder = new THREE.Group(); holder.add(pr);
      holder.rotation.set(Math.random() * 6.28, Math.random() * 6.28, 0); g.add(holder);
    }
    g.position.set(side * (0.3 + Math.random() * 0.35), -0.3 + Math.random() * 0.6, -0.5 + Math.random() * 1.1);
    g.userData = { body, ph: Math.random() * 6.28 };
    brain.add(g); microglia.push(g);
  }
  const neuronPts = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(0.82 + Math.random() * 0.1);
    v.x = v.x * 0.68 + Math.sign(v.x) * 0.3; v.y *= 0.78; v.z *= 1.15;
    neuronPts.set([v.x, v.y, v.z], i * 3);
  }
  const nG = new THREE.BufferGeometry(); nG.setAttribute("position", new THREE.BufferAttribute(neuronPts, 3));
  const neuronMat = new THREE.PointsMaterial({ color: 0xf1e6c8, size: 0.05, transparent: true, opacity: 0, depthWrite: false });
  const neurons = new THREE.Points(nG, neuronMat); brain.add(neurons);

  /* ---------- steps ---------- */
  const steps = [
    { t: "Gut dysbiosis", c: "The gut microbial community shifts out of balance (rose = dysbiotic species).", target: [0, -3.4, 0.2], dist: 4.4, cortex: 1 },
    { t: "Bile acid pool shifts", c: "Bacteria rewrite liver-made primary bile acids (ochre) into secondary bile acids (rose); dysbiosis changes this mix.", target: [0, -3.2, 0.2], dist: 4.6, cortex: 1 },
    { t: "Into the circulation", c: "Bile acids are absorbed and travel in the blood. Some reach the brain's vessels.", target: [0, -1.6, 0.2], dist: 8.5, cortex: 0.55 },
    { t: "Neurovascular changes", c: "At the blood–brain barrier, certain bile acids can loosen the tight junctions between endothelial cells and leak into brain tissue.", target: [0, -0.1, 0], dist: 4.6, cortex: 0.22 },
    { t: "Neuroinflammation", c: "Microglia, the brain's immune cells, switch from a resting, branched state (blue) to an activated, inflammatory state (rose).", target: [0, -0.1, 0], dist: 4.2, cortex: 0.18 },
    { t: "Neurodegeneration", c: "Chronic inflammation harms neurons, especially in memory regions like the hippocampus (gold), possibly early in Alzheimer's disease. This chain is the hypothesis I am testing.", target: [0, 0, 0], dist: 4.4, cortex: 0.3 },
  ];
  let step = 0, manual = false, timer = null;
  steps.forEach((s, i) => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = i + 1; b.setAttribute("aria-label", "Step " + (i + 1) + ": " + s.t);
    b.addEventListener("click", () => { manual = true; clearInterval(timer); timer = null; go(i); });
    dotsEl.appendChild(b);
  });
  const camTarget = new THREE.Vector3(), tgt = new THREE.Vector3();
  let wantDist = 5, cortexOp = 1;
  function go(i) {
    step = i;
    const s = steps[i];
    titleEl.textContent = (i + 1) + " · " + s.t;
    capEl.textContent = s.c;
    dotsEl.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
    tgt.set(...s.target); wantDist = s.dist; cortexOp = s.cortex;
  }
  go(0);

  /* ---------- sizing / visibility ---------- */
  function size() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(stage); size();
  let visible = false;
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !manual && !reduced && !timer) timer = setInterval(() => go((step + 1) % steps.length), 6000);
    if (!visible) { clearInterval(timer); timer = null; }
    if (visible) requestAnimationFrame(loop);
  }, { threshold: 0.25 }).observe(root);
  controls.addEventListener("start", () => { controls.autoRotate = false; });

  /* ---------- animate ---------- */
  const tmp = new THREE.Vector3(), clock = new THREE.Clock();
  function loop() {
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;

    // camera glide toward the step's focus
    controls.target.lerp(tgt, 0.04);
    const dir = tmp.copy(camera.position).sub(controls.target); const d = dir.length();
    dir.setLength(d + (wantDist - d) * 0.04); camera.position.copy(controls.target).add(dir);

    // cortex transparency
    cortexMat.opacity += (cortexOp - cortexMat.opacity) * 0.05;
    cortexMat.depthWrite = cortexMat.opacity > 0.9;
    cerebellum.material.opacity = stem.material.opacity = Math.max(0.25, cortexMat.opacity);
    hippoMat.opacity += ((step >= 3 ? 1 : 0) - hippoMat.opacity) * 0.05;
    const shrink = step >= 5 ? 0.82 + 0.04 * Math.sin(time * 2) : 1;
    hippos.forEach(h => h.scale.setScalar(h.scale.x + (shrink - h.scale.x) * 0.05));
    hippoMat.emissive.setHex(step >= 5 ? 0x4a2a10 : 0x3a2a10);

    // microbes drift; dysbiosis grows rose fraction
    microbes.forEach((m, i) => {
      m.userData.t = (m.userData.t + m.userData.sp) % 1;
      gutCurve.getPointAt(m.userData.t, m.position); m.position.add(m.userData.off);
      m.rotation.x += 0.02; m.rotation.z += 0.015;
      const dys = !m.userData.healthy || (step >= 0 && i % 3 === 0);
      m.material.color.lerp(new THREE.Color(dys ? 0xd38b8f : 0x9cc29a), 0.05);
    });

    // bile acids: gut -> trunk -> branch -> (leak)
    bas.forEach(p => {
      const u = p.userData;
      if (u.phase === "gut") {
        u.t = (u.t + 0.0015) % 1; gutCurve.getPointAt(u.t, p.position); p.position.add(gut.position);
        if (step >= 1 && u.sec) p.material.color.lerp(colSecondary, 0.03);
        if (step >= 2 && Math.random() < 0.01) { u.phase = "trunk"; u.t = 0; }
      } else if (u.phase === "trunk") {
        u.t += u.sp; trunk.getPointAt(Math.min(u.t, 1), p.position);
        if (u.t >= 1) { u.phase = "branch"; u.t = 0; }
      } else if (u.phase === "branch") {
        u.t += u.sp * 1.4; branches[u.b].c.getPointAt(Math.min(u.t, 1), p.position); brain.localToWorld(p.position);
        if (step >= 3 && u.t > 0.3 && Math.random() < 0.02) { u.phase = "leak"; u.leak.randomDirection().multiplyScalar(0.004); u.lt = 0; }
        if (u.t >= 1) { u.phase = "gut"; u.t = Math.random(); p.material.color.copy(colPrimary); }
      } else if (u.phase === "leak") {
        p.position.add(u.leak); u.lt += dt;
        if (u.lt > 2.2) { u.phase = "gut"; u.t = Math.random(); p.material.color.copy(colPrimary); }
      }
      p.visible = step >= 1 || u.phase === "gut";
    });

    // vessels pulse at neurovascular step
    branches.forEach((b, i) => { const k = step >= 3 ? 0.5 + 0.5 * Math.sin(time * 4 + i) : 0; b.mesh.material.emissive.setRGB(0.1 + 0.35 * k, 0.03, 0.03); });

    // microglia activation
    microglia.forEach(g => {
      const act = step >= 4;
      const s = act ? 1.6 + 0.15 * Math.sin(time * 3 + g.userData.ph) : 1;
      g.scale.setScalar(g.scale.x + (s - g.scale.x) * 0.05);
      g.userData.body.material.color.lerp(new THREE.Color(act ? 0xd38b8f : 0x86aecb), 0.04);
      g.userData.body.material.emissive.setHex(act ? 0x2a0c0c : 0x0b1a24);
      g.children.slice(1).forEach(h => h.scale.y += ((act ? 0.45 : 1) - h.scale.y) * 0.05); // processes retract
      g.visible = step >= 3;
    });

    // neurons: visible from step 3, fade at step 5
    const nOp = step >= 5 ? 0.25 + 0.15 * Math.sin(time * 1.5) : step >= 3 ? 0.85 : 0;
    neuronMat.opacity += (nOp - neuronMat.opacity) * 0.05;

    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
}
