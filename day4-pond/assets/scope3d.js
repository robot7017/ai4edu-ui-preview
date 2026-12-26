/* 第 3 章：可以转动的 3D 显微镜。模型用 Blender 做，导出 glTF。
   对外：window.Scope3D.mount(el) / highlight(key, tone) / view(name)
   点到某个部位时，在 el 上派发 "scope:pick" 事件，detail = 部位 key。 */
import * as THREE from "three";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const MODEL = "assets/models/microscope.glb?v=1";
const TARGET = new THREE.Vector3(0, 0.185, -0.03);
/* 视角：相机位置（相对 TARGET 的方向 + 距离） */
const VIEWS = {
  front: { dir: [0, 0.12, 1], dist: 1.22, label: "正面" },
  side: { dir: [1, 0.1, 0.02], dist: 1.22, label: "侧面" },
  back: { dir: [-0.35, 0.2, -1], dist: 1.22, label: "背面" },
  top: { dir: [0.0001, 1, 0.06], dist: 1.1, label: "从上往下" },
  under: { dir: [0.55, -0.3, 1], dist: 0.9, label: "从下往上" },
  three: { dir: [-0.62, 0.42, 1], dist: 1.25, label: "斜着看" }
};
/* 点按钮选部位时，转到最容易看清它的角度 */
const PART_VIEW = {
  switch: "three", bright: "side", lamp: "under", stage: "three", xy: "under",
  coarse: "side", fine: "side", objective: "under", nosepiece: "three", eyepiece: "side", camera: "three"
};
const TONE = { hot: new THREE.Color("#c4572f"), ok: new THREE.Color("#2f6f6a"), hover: new THREE.Color("#c9a34a") };

let inst = null;

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
}

function mount(el) {
  if (inst && inst.el === el) return inst;
  if (inst) inst.dispose();
  if (!webglOK()) { el.classList.add("no3d"); return null; }

  const stage = el.querySelector(".s3-canvas");
  const tag = el.querySelector(".s3-tag");
  const W = () => stage.clientWidth, H = () => stage.clientHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.75;

  const camera = new THREE.PerspectiveCamera(30, W() / H(), 0.01, 20);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.45;
  controls.maxDistance = 1.9;
  controls.enablePan = false;
  controls.rotateSpeed = 0.8;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.7;

  const key = new THREE.DirectionalLight(0xfff4e2, 2.2);
  key.position.set(-0.35, 1.5, 0.55);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -0.35; key.shadow.camera.right = 0.35; key.shadow.camera.top = 0.35; key.shadow.camera.bottom = -0.35;
  key.shadow.camera.near = 0.1; key.shadow.camera.far = 3;
  key.shadow.radius = 6; key.shadow.bias = -0.0004;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xe8f0ff, 0.6);
  fill.position.set(1, 0.4, 0.6);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xfff8ec, 0xb9ad98, 0.5));

  const ground = new THREE.Mesh(new THREE.CircleGeometry(0.6, 64), new THREE.ShadowMaterial({ opacity: 0.12 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.0055;
  ground.receiveShadow = true;
  scene.add(ground);

  const parts = {};        // key -> [mesh]
  const pickables = [];    // 能点的部位
  const solids = [];       // 所有网格，挡住后面的部位
  let model = null;
  let selected = null, selTone = "hot", hovered = null;

  new GLTFLoader().load(MODEL, (g) => {
    model = g.scene;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      solids.push(o);
      o.material = o.material.clone();
      o.material.userData.baseEmissive = o.material.emissive ? o.material.emissive.clone() : new THREE.Color(0);
      o.material.userData.baseEI = o.material.emissiveIntensity || 1;
      let p = o, k = null;
      while (p) { if (p.userData && p.userData.part) { k = p.userData.part; break; } p = p.parent; }
      if (k && k !== "base" && k !== "arm") {
        o.userData.partKey = k;
        if (/Knob|Wheel|Rocker|Stage$|LampGlass|ObjBody10|NosepieceGrip|EyeCup|CameraBody/.test(o.name)) o.userData.anchor = true;
        (parts[k] = parts[k] || []).push(o);
        pickables.push(o);
      }
    });
    scene.add(model);
    el.classList.add("ready");
    if (selected) paint();
  }, undefined, () => { el.classList.add("no3d"); });

  /* 视角 */
  let tween = null;
  function setView(name, ms = 900) {
    const v = VIEWS[name]; if (!v) return;
    const d = new THREE.Vector3(...v.dir).normalize().multiplyScalar(v.dist);
    const from = camera.position.clone().sub(controls.target);
    const to = d;
    // 在球面上插值，避免穿过模型
    const fs = new THREE.Spherical().setFromVector3(from), ts = new THREE.Spherical().setFromVector3(to);
    let dt = ts.theta - fs.theta; if (dt > Math.PI) dt -= 2 * Math.PI; if (dt < -Math.PI) dt += 2 * Math.PI;
    tween = { t0: performance.now(), ms, fs, ts, dt };
    controls.autoRotate = false;
    el.querySelectorAll("[data-s3view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.s3view === name)));
  }
  function stepTween(now) {
    if (!tween) return;
    let u = Math.min(1, (now - tween.t0) / tween.ms);
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const s = new THREE.Spherical(
      tween.fs.radius + (tween.ts.radius - tween.fs.radius) * e,
      tween.fs.phi + (tween.ts.phi - tween.fs.phi) * e,
      tween.fs.theta + tween.dt * e
    );
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));
    camera.lookAt(controls.target);
    if (u >= 1) tween = null;
  }
  const start = new THREE.Vector3(...VIEWS.three.dir).normalize().multiplyScalar(VIEWS.three.dist);
  camera.position.copy(TARGET).add(start);
  camera.lookAt(TARGET);

  /* 高亮 */
  function tint(mesh, color, strength) {
    const m = mesh.material;
    if (!m.emissive) return;
    if (color) { m.emissive.copy(color); m.emissiveIntensity = strength; }
    else { m.emissive.copy(m.userData.baseEmissive); m.emissiveIntensity = m.userData.baseEI; }
  }
  function paint(pulse = 1) {
    for (const k in parts) {
      const on = k === selected, hov = k === hovered && !on;
      parts[k].forEach((m) => tint(m, on ? TONE[selTone] : hov ? TONE.hover : null, on ? 0.55 * pulse : 0.35));
    }
  }
  function highlight(k, tone = "hot") { selected = k; selTone = tone; paint(); }

  /* 部位名牌 */
  const box = new THREE.Box3(), center = new THREE.Vector3();
  function placeTag() {
    if (!selected || !parts[selected] || !tag) { if (tag) tag.hidden = true; return; }
    // 两边都有的旋钮（粗准焦、细准焦），名牌指向离镜头近的那一边
    let best = null, bd = Infinity;
    for (const m of parts[selected]) {
      box.setFromObject(m); box.getCenter(center);
      const d = center.distanceTo(camera.position) - (m.userData.side || 0);
      if (m.userData.anchor && d < bd) { bd = d; best = center.clone(); }
    }
    if (!best) { box.makeEmpty(); parts[selected].forEach((m) => box.expandByObject(m)); box.getCenter(center); best = center.clone(); }
    center.copy(best);
    const p = center.clone().project(camera);
    const x = (p.x * 0.5 + 0.5) * W(), y = (-p.y * 0.5 + 0.5) * H();
    const visible = p.z < 1 && x > 0 && x < W() && y > 0 && y < H();
    tag.hidden = !visible;
    if (visible) { tag.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; }
  }

  /* 点选：按下和抬起距离很近才算“点”，拖动不算 */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  function hit(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(solids, false)[0];
    return h ? h.object.userData.partKey || null : null;
  }
  const cv = renderer.domElement;
  cv.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; controls.autoRotate = false; tween = null; });
  cv.addEventListener("pointerup", (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    down = null;
    if (moved > 8) return;
    const k = hit(e);
    if (k) el.dispatchEvent(new CustomEvent("scope:pick", { detail: k, bubbles: true }));
  });
  cv.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || down) return;
    const k = hit(e);
    if (k !== hovered) { hovered = k; cv.style.cursor = k ? "pointer" : "grab"; paint(); }
  });
  cv.addEventListener("pointerleave", () => { if (hovered) { hovered = null; paint(); } });

  /* 尺寸、可见性、循环 */
  const ro = new ResizeObserver(() => {
    const w = W(), h = H(); if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  });
  ro.observe(stage);
  let visible = true;
  const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; });
  io.observe(stage);

  let raf = 0, alive = true;
  function loop(now) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    if (!el.isConnected) { dispose(); return; }
    if (!visible || document.hidden) return;
    stepTween(now);
    controls.update();
    if (selected && model) paint(0.75 + 0.25 * Math.sin(now / 260));
    placeTag();
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(loop);

  function dispose() {
    alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); controls.dispose();
    scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    pmrem.dispose(); renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.remove();
    if (inst && inst.el === el) inst = null;
  }

  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-s3view]"); if (b) setView(b.dataset.s3view);
  });

  inst = { el, highlight, view: setView, partView: (k) => PART_VIEW[k] && setView(PART_VIEW[k]), dispose };
  return inst;
}

window.Scope3D = {
  mount,
  highlight: (k, tone) => inst && inst.highlight(k, tone),
  view: (n) => inst && inst.view(n),
  partView: (k) => inst && inst.partView(k)
};
const pending = document.querySelector(".s3[data-autostart]");
if (pending) mount(pending);
document.dispatchEvent(new Event("scope3d:ready"));
