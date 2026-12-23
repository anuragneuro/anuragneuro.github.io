/* The /brain/ page: a real human brain to turn, open up and click through.
   Shapes: Allen Human Reference Atlas 3D 2020 via the HuBMAP 3D library, CC BY 4.0 (credited on the page).
   The text for each part is in _data/brain.yml. three.js r160 (vendored). */
import * as THREE from "../vendor/three.module.min.js";
import { OrbitControls } from "../vendor/OrbitControls.js";

export function start() { // called each time the page opens, also when sound.js swaps pages
  const root = document.getElementById("atlas");
  if (root && !root.classList.contains("is-live")) init(root);
}

// colour, the direction to look from, and whether the part shows on the outside of a whole brain
// directions: x = the brain's own left, y = up, z = front. "extra" parts are drawn but share another part's entry.
const PARTS = {
  frontal: ["#86aecb", [0.75, 0.35, 1], 1], motor: ["#d38b8f", [1, 0.75, 0.15], 1], broca: ["#b59ad0", [1, 0.05, 0.55], 1],
  somato: ["#d6ae6a", [1, 0.8, -0.25], 1], parietal: ["#9cc29a", [0.8, 0.7, -0.75], 1], temporal: ["#cf9f7c", [1, -0.2, 0.15], 1],
  occipital: ["#74aaa8", [0.6, 0.15, -1], 1], auditory: ["#e0c07c", [1, 0.6, 0.15]], insula: ["#c987a5", [1, 0.15, 0.3]],
  cingulate: ["#a9b86f", [0.85, 0.4, 0.55]], hippocampus: ["#e0b659", [0.9, 0.35, 0.5]], parahippocampal: ["#c98f63", [0.75, -0.6, 0.35]],
  amygdala: ["#d9787c", [0.7, 0.1, 0.9]], fornix: ["#ddd3b8", [0.85, 0.45, 0.5]], caudate: ["#7fa6d6", [0.85, 0.4, 0.55]],
  putamen: ["#8fc0a0", [0.85, 0.3, 0.65]], pallidum: ["#c5a3d6", [0.6, 0.25, 0.9]], accumbens: ["#e39a74", [0.5, -0.1, 1]],
  nigra: ["#8d86b8", [0.6, 0.1, 0.9]], thalamus: ["#d6a86a", [0.8, 0.5, 0.45]], hypothalamus: ["#d98fa0", [0.8, 0, 0.7]],
  pineal: ["#e6c65c", [0.75, 0.35, -0.75]], callosum: ["#e2d9c5", [0.8, 0.6, 0.4]], ventricles: ["#6fa3cf", [0.85, 0.35, 0.55]],
  olfactory: ["#dcc36f", [0.5, -0.9, 0.5]], optic: ["#9fc7dc", [0.4, -0.9, 0.5]], midbrain: ["#b8a07e", [1, 0.05, -0.1]],
  pons: ["#c9ab88", [0.8, -0.35, 0.55]], medulla: ["#a98f78", [0.9, -0.35, 0.3]], cerebellum: ["#a99bc4", [0.6, -0.25, -1], 1],
};
const EXTRA = { chiasm: "optic", white: null, hindwhite: null };
const SHELL = ["frontal", "motor", "broca", "somato", "parietal", "temporal", "occipital", "auditory", "insula", "cingulate", "parahippocampal", "white", "hindwhite"];
const SIDES = { left: [1, 0.12, 0.1], front: [0, 0.1, 1], top: [0, 1, 0.001], back: [0, 0.15, -1], below: [0, -1, 0.001] };
const FAR = 520; // the camera distance at which the whole brain fits, in millimetres

const VERT = `
attribute float shade; varying vec3 vN; varying vec3 vP; varying float vAO;
void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; vAO = shade; gl_Position = projectionMatrix * p; }`;
const FRAG = `
uniform vec3 tint; uniform float glass; uniform float dim; uniform float lift; varying vec3 vN; varying vec3 vP; varying float vAO;
void main(){
  vec3 n = normalize(vN), v = normalize(-vP); if (dot(n, v) < 0.) n = -n;
  float key = max(dot(n, normalize(vec3(-.45, .7, .75))), 0.), fill = max(dot(n, normalize(vec3(.8, .1, .35))), 0.), edge = 1. - abs(dot(n, v));
  vec3 tissue = vec3(.80, .70, .65);
  vec3 c = mix(mix(tint, tissue, .16), tissue * .8, dim * .82);
  float ao = mix(.2, 1.05, smoothstep(.06, .85, vAO)); ao = mix(ao, .95, min(lift, .4) * 1.2);
  float spec = pow(max(dot(n, normalize(normalize(vec3(-.45, .7, .75)) + v)), 0.), 34.);
  c *= ao * (.34 + .78 * key + .22 * fill) * mix(1., .62, dim);
  c += spec * .13 * ao * (1. - dim * .6) + vec3(.53, .68, .8) * pow(edge, 3.) * .16 + tint * lift * .22;
  float ghost = .045 + .34 * pow(edge, 2.2) * (.4 + .6 * vAO);
  c = mix(c, vec3(.72, .80, .86), glass * .8);
  gl_FragColor = vec4(c, mix(1., ghost, glass));
  #include <colorspace_fragment>
}`;

async function init(root) {
  const $ = (q) => root.querySelector(q), $$ = (q) => [...root.querySelectorAll(q)];
  const stage = $(".atlas-stage"), load = $(".atlas-load"), tip = $(".atlas-tip"), pin = $(".atlas-pin");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const still = () => reduced || document.documentElement.classList.contains("still");
  const links = $$("[data-part]"), order = links.map((a) => a.dataset.part);
  const nameOf = (id) => root.querySelector(`[data-part="${id}"]`).textContent.trim();
  const cancel = new AbortController(), on = { signal: cancel.signal };
  root.classList.add("is-live");
  links.forEach((a) => { a.querySelector("i").style.background = PARTS[a.dataset.part][0]; });

  let chosen = null, view = "whole", apart = 0, ready = false, gone = false;
  document.addEventListener("pageleave", () => { gone = true; cancel.abort(); }, { once: true });

  /* ---------- choosing a part: works without 3D too ---------- */
  function choose(id, opts = {}) {
    chosen = id;
    $$(".atlas-part").forEach((p) => p.classList.toggle("on", p.id === "part-" + id));
    $(".atlas-hello").hidden = !!id; $(".atlas-step").hidden = !id;
    links.forEach((a) => { a.dataset.part === id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); });
    if (id) {
      const a = links[order.indexOf(id)], box = $(".atlas-list");
      if (box.scrollHeight > box.clientHeight + 4) { // keep the chosen name in sight, without moving the page
        const y = a.getBoundingClientRect().top - box.getBoundingClientRect().top;
        if (y < 40 || y > box.clientHeight - 60) box.scrollTop += y - box.clientHeight / 2;
      }
    }
    if (ready) { if (id && !opts.stay) flyTo(id); else if (!id) home(); restyle(); }
  }
  links.forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault(); choose(a.dataset.part);
    const r = stage.getBoundingClientRect(); // on a phone the list sits below the brain
    if (r.bottom < 200) stage.scrollIntoView({ behavior: still() ? "instant" : "smooth", block: "center" });
  }));
  $$("[data-step-part]").forEach((b) => b.addEventListener("click", () => choose(order[(order.indexOf(chosen) + +b.dataset.stepPart + order.length) % order.length])));
  $(".atlas-clear").addEventListener("click", () => choose(null));
  choose(null);

  /* ---------- load ---------- */
  const fail = (text) => { load.hidden = false; load.textContent = text; };
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
  catch (e) { fail("Your browser could not start 3D graphics. You can still read about each part from the list."); return; }
  document.addEventListener("pageleave", () => { renderer.dispose(); renderer.forceContextLoss(); }, { once: true });
  load.hidden = false;
  let data;
  try {
    const r = await fetch(root.dataset.file); if (!r.ok) throw new Error(r.status);
    data = await r.arrayBuffer();
  } catch (e) { if (!gone) fail("The 3D brain did not load. Reload the page to try again."); return; }
  if (gone) return;

  /* ---------- scene ---------- */
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 10, 2000);
  const world = new THREE.Group(); scene.add(world);
  const headLen = new DataView(data).getUint32(0, true), base = 4 + headLen;
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, headLen)));
  const meshes = [], centres = {}, bounds = {};
  head.parts.forEach((p) => {
    const raw = new Int16Array(data, base + p.p, p.v * 3), pos = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) pos[i] = raw[i] / head.scale;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("shade", new THREE.BufferAttribute(new Uint8Array(data, base + p.a, p.v), 1, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, base + p.f, p.i), 1));
    g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    const id = p.id in EXTRA ? EXTRA[p.id] : p.id, c = g.boundingBox.getCenter(new THREE.Vector3());
    if (p.id === id) { centres[id] = c; bounds[id] = g.boundingBox.clone(); }
    (p.id === "chiasm" ? [1] : [1, -1]).forEach((side) => { // the right half is the left half mirrored
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
        uniforms: { tint: { value: new THREE.Color(id ? PARTS[id][0] : "#cdbfae") }, glass: { value: 0 }, dim: { value: 0 }, lift: { value: 0 } } });
      const m = new THREE.Mesh(g, mat); m.scale.x = side; m.renderOrder = 2;
      const mask = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide }));
      mask.renderOrder = 1; mask.scale.x = side; mask.visible = false; // lets only the nearest glass surface show
      const out = c.clone(); out.x *= side; if (p.id === "chiasm") out.x = 0;
      const u = { part: p.id, id, side, mask, out, now: { glass: 0, dim: 0, lift: 0, show: 1 }, want: { glass: 0, dim: 0, lift: 0, show: 1 } };
      m.userData = u; meshes.push(m); world.add(m, mask);
    });
  });
  stage.prepend(renderer.domElement);
  renderer.domElement.setAttribute("aria-hidden", "true");
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: !still(), dampingFactor: 0.09, enablePan: false, minDistance: 110, maxDistance: FAR, rotateSpeed: 0.75, zoomSpeed: 0.9 });
  renderer.domElement.style.touchAction = "pan-y"; // on phones an up-down swipe scrolls the page; sideways turns the brain, pinch zooms

  /* ---------- draw only when something changes ---------- */
  let raf = 0, last = 0, fly = null, apartNow = 0, slow = 0;
  const kick = () => { if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  controls.addEventListener("change", kick);
  controls.addEventListener("start", () => { fly = null; });

  function restyle() {
    const outer = chosen && PARTS[chosen][2], shellGone = view === "deep";
    meshes.forEach((m) => {
      const u = m.userData, w = u.want, mine = chosen && u.id === chosen && !(chosen === "broca" && u.side < 0);
      w.show = (view === "half" && u.side < 0) || (shellGone && SHELL.includes(u.part) && !mine) ? 0 : 1;
      w.glass = chosen && !mine && !outer ? 1 : 0;
      w.dim = chosen && !mine && outer ? 1 : 0;
      w.lift = mine ? 0.35 : u.id && u.id === hover ? 0.6 : 0;
    });
    $$("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === view)));
    kick();
  }

  const target = new THREE.Vector3(), spin = new THREE.Spherical(), v3 = new THREE.Vector3();
  function flight(dir, dist, look) { // swings the camera round the brain rather than through it
    const from = new THREE.Spherical().setFromVector3(v3.copy(camera.position).sub(controls.target));
    const to = new THREE.Spherical().setFromVector3(new THREE.Vector3(...dir)); to.radius = Math.max(controls.minDistance, Math.min(dist * fit() * roomFor(apartNow), controls.maxDistance));
    to.theta = from.theta + Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
    fly = { from, to, a: controls.target.clone(), b: look.clone(), t: still() ? 1 : 0 }; kick();
  }
  const roomFor = (a) => 1 + a * 0.62; // pulled apart, the brain needs more room
  const fit = () => Math.max(1, 1.12 / camera.aspect); // step back on narrow screens
  function flyTo(id) {
    const outer = PARTS[id][2], dir = PARTS[id][1].slice(), b = bounds[id], size = b.getSize(v3).length();
    if (view === "half" && !outer) dir[0] = -Math.abs(dir[0]); // the cut face looks to the right
    if (view === "deep" && SHELL.includes(id)) view = "whole";
    const paired = view !== "half" && !outer;
    target.copy(centres[id]); if (paired) target.x = 0; // both sides are lit, so look between them
    target.multiplyScalar(outer ? 0.35 : 1);
    flight(dir, outer ? 430 : Math.min(420, 250 + size * 2.1), target);
  }
  function home() { flight(view === "half" ? [-1, 0.12, 0.12] : view === "deep" ? [0.85, 0.35, 0.6] : [1, 0.25, 0.55], view === "deep" ? 350 : 445, target.set(0, view === "deep" ? -8 : 4, 0)); }

  const damp = (a, b, k) => (Math.abs(a - b) < 0.004 ? b : a + (b - a) * k);
  function frame(ts) {
    raf = -1; if (gone || !stage.isConnected) return; // stays set while drawing, so a change during the drawing cannot start a second loop
    const dt = Math.min(250, ts - last); last = ts; let busy = false;
    slow = dt > 70 ? slow + 1 : 0; // on a slow graphics chip, draw fewer pixels rather than fewer frames
    if (slow > 3 && renderer.getPixelRatio() > 0.6) { slow = 0; renderer.setPixelRatio(Math.max(0.6, renderer.getPixelRatio() * 0.7)); }
    const k = still() ? 1 : 1 - Math.exp(-dt / 130);
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / 900); const e = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      controls.target.lerpVectors(fly.a, fly.b, e);
      spin.set(fly.from.radius + (fly.to.radius - fly.from.radius) * e, fly.from.phi + (fly.to.phi - fly.from.phi) * e, fly.from.theta + (fly.to.theta - fly.from.theta) * e).makeSafe();
      camera.position.copy(controls.target).add(v3.setFromSpherical(spin));
      if (fly.t >= 1) fly = null; else busy = true;
    }
    const a = damp(apartNow, apart, k); if (a !== apartNow) {
      const grow = roomFor(a) / roomFor(apartNow); apartNow = a; busy = true;
      camera.position.sub(controls.target).multiplyScalar(grow).add(controls.target);
      if (fly) { fly.from.radius *= grow; fly.to.radius *= grow; }
    }
    meshes.forEach((m) => {
      const u = m.userData, n = u.now, w = u.want;
      for (const key in n) { const x = damp(n[key], w[key], k); if (x !== n[key]) { n[key] = x; busy = true; } }
      const uni = m.material.uniforms, clear = Math.max(n.glass, 1 - n.show), see = n.show > 0.02;
      uni.glass.value = clear; uni.dim.value = n.dim; uni.lift.value = n.lift;
      m.visible = see; const t = clear > 0.01;
      if (m.material.transparent !== t) { m.material.transparent = t; m.material.depthWrite = !t; m.material.needsUpdate = true; }
      u.mask.visible = see && t && w.show > 0;
      m.position.copy(u.out).multiplyScalar(apartNow * 0.95); u.mask.position.copy(m.position);
    });
    controls.maxDistance = FAR * fit() * roomFor(Math.max(apartNow, apart));
    if (controls.update()) busy = true;
    renderer.render(scene, camera); label();
    raf = busy ? requestAnimationFrame(frame) : 0;
  }

  /* ---------- names on the model ---------- */
  function label() {
    if (!chosen) { pin.hidden = true; return; }
    const b = bounds[chosen], side = view === "half" || PARTS[chosen][2] || chosen === "broca" ? 1 : camera.position.x < 0 ? -1 : 1;
    v3.set(centres[chosen].x * side, b.max.y, centres[chosen].z);
    v3.addScaledVector(centres[chosen].clone().setX(centres[chosen].x * side), apartNow * 0.95).project(camera);
    pin.hidden = false; pin.textContent = nameOf(chosen);
    const W = stage.clientWidth, H = stage.clientHeight, half = pin.offsetWidth / 2 + 8;
    pin.style.transform = `translate(${Math.max(half, Math.min(W - half, (v3.x + 1) / 2 * W))}px,${Math.max(100, Math.min(H - 120, (1 - v3.y) / 2 * H - 14))}px) translate(-50%,-100%)`;
  }
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(); let hover = null, wait = 0;
  function pick(e) {
    const r = renderer.domElement.getBoundingClientRect();
    mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(mouse, camera);
    const hits = ray.intersectObjects(meshes.filter((m) => m.userData.want.show), false);
    const solid = hits.find((h) => !h.object.userData.want.glass); // the solid part inside the glass comes first
    const h = solid || hits[0]; if (!h) return null;
    if (h.object.userData.id) return h.object.userData.id;
    const next = hits.find((x) => x.object.userData.id && x.distance - h.distance < 6); // white matter shows through between ridges
    return next ? next.object.userData.id : null;
  }
  function setHover(id) { if (id === hover) return; hover = id; renderer.domElement.style.cursor = id ? "pointer" : ""; restyle(); }
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch" || e.buttons || e.target !== renderer.domElement) { tip.hidden = true; if (!e.buttons) setHover(null); return; }
    if (wait) return;
    wait = requestAnimationFrame(() => {
      wait = 0; if (gone) return; const id = pick(e), r = stage.getBoundingClientRect(); setHover(id);
      tip.hidden = !id || id === chosen; if (id) tip.textContent = nameOf(id);
      tip.style.transform = `translate(${Math.min(e.clientX - r.left + 16, r.width - tip.offsetWidth - 8)}px,${e.clientY - r.top + 18}px)`;
    });
  });
  stage.addEventListener("pointerleave", () => { tip.hidden = true; setHover(null); });
  let down = null;
  renderer.domElement.addEventListener("pointerdown", (e) => { down = e.isPrimary ? [e.clientX, e.clientY] : null; });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    down = null; const id = pick(e); tip.hidden = true;
    if (id && id !== chosen) { document.dispatchEvent(new CustomEvent("cue", { detail: { name: "tap" } })); choose(id); }
  });

  /* ---------- controls ---------- */
  // Scrolling up over the brain zooms in. Scrolling down zooms back out and, once the whole brain shows, scrolls the page as usual.
  // A scroll that began on the page keeps moving the page, so nobody gets caught on the way past.
  let passing = 0;
  window.addEventListener("wheel", (e) => { if (!renderer.domElement.contains(e.target)) passing = e.timeStamp; }, { passive: true, ...on });
  stage.addEventListener("wheel", (e) => {
    const far = camera.position.distanceTo(controls.target) > FAR * fit() * roomFor(apartNow) - 3;
    if (!e.ctrlKey && ((e.deltaY > 0 && far) || e.timeStamp - passing < 250)) { passing = e.timeStamp; e.stopPropagation(); } else fly = null;
  }, { capture: true, passive: true });
  $$("[data-zoom]").forEach((b) => b.addEventListener("click", () => {
    const off = v3.copy(camera.position).sub(controls.target); flight(off.toArray(), off.length() * b.dataset.zoom / fit() / roomFor(apartNow), controls.target);
  }));
  $$("[data-side]").forEach((b) => b.addEventListener("click", () => {
    const d = camera.position.distanceTo(controls.target) / fit() / roomFor(apartNow); flight(SIDES[b.dataset.side], Math.max(d, 380), target.set(0, 4, 0));
  }));
  $$("[data-view]").forEach((b) => b.addEventListener("click", () => {
    view = b.dataset.view;
    if ((view === "deep" && SHELL.includes(chosen)) || (view === "half" && chosen && PARTS[chosen][2])) choose(null); // it would be hidden, or on the far side
    chosen ? flyTo(chosen) : home(); restyle();
  }));
  const slider = $("#atlas-apart");
  slider.addEventListener("input", () => { apart = slider.value / 100; controls.maxDistance = FAR * 1.62 * fit(); kick(); });
  document.addEventListener("motionchange", () => { controls.enableDamping = !still(); }, on);

  function size() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    controls.maxDistance = FAR * 1.62 * fit(); if (raf > 0) cancelAnimationFrame(raf); last = performance.now(); frame(last);
  }
  camera.position.set(250, 90, 420);
  load.hidden = true; $(".atlas-views").hidden = $(".atlas-tools").hidden = false; slider.value = 0;
  const ro = new ResizeObserver(size); ro.observe(stage); cancel.signal.addEventListener("abort", () => ro.disconnect());
  ready = true; size(); restyle(); chosen ? flyTo(chosen) : home();
  const asked = location.hash.replace("#part-", ""); if (!chosen && order.includes(asked)) choose(asked);
}
