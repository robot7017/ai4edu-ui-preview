/* ---------------------------------------------------------------------------
 * figure3d.js — LabMate 场景 3D 像素版
 * 程序化建两个人物（学生 / 老师），表面连同法线一起采样成点云，用方块像素渲染。
 * 平板屏幕用 app 的真实截图逐点上色，所以推近之后界面是看得懂的。
 * 滚动驱动：背影 → 转身 → 眼镜 → 平板 → 像素溶解 → 老师 → 教师端平板。
 * ------------------------------------------------------------------------- */
import * as THREE from "../vendor/three.module.min.js";

/* ---------- 配色：与 lab2 插画 / light.css 对齐，无紫色 ---------- */
const C = {
  paper: 0xf7efe6,
  ink: 0x1d2a35,
  ink2: 0x33495e,
  coat: 0xeef2f6,
  coat2: 0xd3dde6,
  coatLine: 0x9fb0c0,
  skin: 0xe9c3a1,
  skinDark: 0xd0a07a,
  lip: 0xb9705f,
  lipLine: 0x8d4f42,
  eyeW: 0xf6f2ec,
  iris: 0x4a3524,
  pupil: 0x14191f,
  hair: 0x2b3640,
  hair2: 0x3a4854,
  shirt: 0x1f6f78,
  teal: 0x1f6f78,
  orange: 0xb34519,
  metal: 0x4a5a68,
  lens: 0xbfdedb,
};

const PART = { COAT: 0, SKIN: 1, HAIR: 2, GLASS: 3, TABLET: 4, SHIRT: 5 };
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

function mulberry(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- 按面积均匀采样一个 geometry，法线一起取出来 ---------- */
function sampleGeometry(geo, count, out, color, part, rand, emis) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position.array;
  const nor = g.attributes.normal.array;
  const triCount = pos.length / 9;
  const cum = new Float32Array(triCount);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < triCount; i++) {
    a.fromArray(pos, i * 9); b.fromArray(pos, i * 9 + 3); c.fromArray(pos, i * 9 + 6);
    ab.subVectors(b, a); ac.subVectors(c, a); cr.crossVectors(ab, ac);
    total += cr.length() * 0.5;
    cum[i] = total;
  }
  if (total <= 0) { if (g !== geo) g.dispose(); return; }
  for (let i = 0; i < triCount; i++) cum[i] /= total;

  const col = new THREE.Color(color);
  const spacing = Math.sqrt(total / count) * 1.25;
  for (let n = 0; n < count; n++) {
    const r = rand();
    let lo = 0, hi = triCount - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
    const o = lo * 9;
    let u = rand(), v = rand();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    out.p.push(
      pos[o] * w + pos[o + 3] * u + pos[o + 6] * v,
      pos[o + 1] * w + pos[o + 4] * u + pos[o + 7] * v,
      pos[o + 2] * w + pos[o + 5] * u + pos[o + 8] * v);
    const nx = nor[o] * w + nor[o + 3] * u + nor[o + 6] * v;
    const ny = nor[o + 1] * w + nor[o + 4] * u + nor[o + 7] * v;
    const nz = nor[o + 2] * w + nor[o + 5] * u + nor[o + 8] * v;
    const l = Math.hypot(nx, ny, nz) || 1;
    out.n.push(nx / l, ny / l, nz / l);
    const j = 0.95 + rand() * 0.10;
    out.c.push(col.r * j, col.g * j, col.b * j);
    out.part.push(part);
    out.emis.push(emis || 0);
    out.fix.push(spacing);
  }
  if (g !== geo) g.dispose();
}

function place(geo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  geo.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], "XYZ")),
    new THREE.Vector3(...scale)));
  return geo;
}

function limb(from, to, r1, r2, seg = 14) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const g = new THREE.CylinderGeometry(r2, r1, a.distanceTo(b), seg, 2, false);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}

function rrShape(s, x, y, w, h, r) {
  s.moveTo(x + r, y); s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/* ---------- 一只有五根指头的手 ----------
 * 本地坐标：掌心在原点，手指朝 +X，手背朝 +Z。
 * curl 手指弯曲（0 伸直 1 握住），point 让食指单独伸直。 */
function handParts(curl, point) {
  const P = [];
  const add = (g, col, c = 900) => P.push({ g, col, n: c });
  add(place(new THREE.SphereGeometry(0.030, 18, 14), { scale: [1.15, 1.25, 0.52] }), C.skin, 2600);
  add(place(new THREE.SphereGeometry(0.022, 14, 12), { pos: [-0.022, -0.006, 0], scale: [1, 1.2, 0.6] }), C.skin, 1300);
  const ys = [0.030, 0.010, -0.010, -0.029];
  const lens = [0.030, 0.033, 0.031, 0.025];
  for (let i = 0; i < 4; i++) {
    const k = point && i === 0 ? 0.05 : curl;
    const r = 0.0085 - i * 0.0006, y = ys[i], L = lens[i];
    const p0 = [0.030, y, 0];
    const p1 = [p0[0] + L, y, -L * 0.72 * k];
    const p2 = [p1[0] + L * 0.80 * (1 - 0.5 * k), y, p1[2] - L * 0.95 * k];
    add(limb(p0, p1, r, r * 0.94, 10), C.skin, 900);
    add(limb(p1, p2, r * 0.94, r * 0.82, 10), C.skin, 820);
    add(place(new THREE.SphereGeometry(r * 0.95, 10, 8), { pos: p1 }), C.skin, 320);
    add(place(new THREE.SphereGeometry(r * 0.86, 10, 8), { pos: p2 }), C.skinDark, 300);
  }
  const t0 = [0.004, -0.030, 0.014], t1 = [0.031, -0.047, -0.012], t2 = [0.055, -0.047, -0.030];
  add(limb(t0, t1, 0.0115, 0.010, 10), C.skin, 900);
  add(limb(t1, t2, 0.010, 0.0085, 10), C.skin, 780);
  add(place(new THREE.SphereGeometry(0.0088, 10, 8), { pos: t2 }), C.skinDark, 150);
  return P;
}

/* ---------- 一张脸：头、下颌、耳、眼、眉、鼻、嘴、脖子 ---------- */
function faceParts(hy, hz) {
  const P = [];
  const add = (g, col, n, part) => P.push({ g, col, n, part: part ?? PART.SKIN });
  add(place(new THREE.SphereGeometry(0.108, 32, 26), { pos: [0, hy, hz], scale: [0.94, 1.10, 0.98] }), C.skin, 40000);
  add(place(new THREE.SphereGeometry(0.070, 22, 18), { pos: [0, hy - 0.058, hz + 0.022], scale: [0.86, 0.82, 0.92] }), C.skin, 11000);
  add(place(new THREE.SphereGeometry(0.040, 18, 14), { pos: [0, hy - 0.092, hz + 0.030], scale: [0.95, 0.70, 0.85] }), C.skin, 4600);

  for (const sx of [-1, 1]) {
    add(place(new THREE.SphereGeometry(0.026, 14, 12), { pos: [sx * 0.102, hy - 0.004, hz - 0.012], scale: [0.42, 1.05, 0.78] }), C.skin, 900);
    add(place(new THREE.TorusGeometry(0.014, 0.0042, 8, 16), { pos: [sx * 0.110, hy - 0.004, hz - 0.012], rot: [0, Math.PI / 2, 0], scale: [0.9, 1.2, 1] }), C.skinDark, 420);
  }

  const ez = hz + 0.088;
  for (const sx of [-1, 1]) {
    add(place(new THREE.SphereGeometry(0.030, 16, 14), { pos: [sx * 0.040, hy + 0.017, ez - 0.013], scale: [1.15, 0.72, 0.35] }), C.skinDark, 900);
    add(place(new THREE.SphereGeometry(0.0155, 18, 16), { pos: [sx * 0.040, hy + 0.017, ez], scale: [1.30, 0.74, 0.55] }), C.eyeW, 1600);
    add(place(new THREE.SphereGeometry(0.0082, 14, 12), { pos: [sx * 0.040, hy + 0.016, ez + 0.0072], scale: [1, 1, 0.45] }), C.iris, 620);
    add(place(new THREE.SphereGeometry(0.0038, 10, 8), { pos: [sx * 0.040, hy + 0.016, ez + 0.0100], scale: [1, 1, 0.45] }), C.pupil, 240);
    add(place(new THREE.TorusGeometry(0.019, 0.0030, 8, 18, Math.PI * 0.92), { pos: [sx * 0.040, hy + 0.0205, ez + 0.002], scale: [1.08, 0.72, 0.6] }), C.skinDark, 620);
    add(place(new THREE.BoxGeometry(0.044, 0.0078, 0.010), { pos: [sx * 0.042, hy + 0.047, ez - 0.002], rot: [0, 0, sx * -0.13] }), C.hair, 760, PART.HAIR);
  }

  add(place(new THREE.BoxGeometry(0.016, 0.052, 0.020), { pos: [0, hy - 0.002, ez + 0.003], rot: [0.22, 0, 0] }), C.skin, 1200);
  add(place(new THREE.SphereGeometry(0.0135, 14, 12), { pos: [0, hy - 0.030, ez + 0.015], scale: [1, 0.85, 1] }), C.skin, 700);
  for (const sx of [-1, 1])
    add(place(new THREE.SphereGeometry(0.0082, 10, 8), { pos: [sx * 0.0135, hy - 0.033, ez + 0.008], scale: [0.8, 0.8, 1] }), C.skinDark, 260);

  add(place(new THREE.SphereGeometry(0.019, 18, 14), { pos: [0, hy - 0.058, ez + 0.004], scale: [1.35, 0.42, 0.45] }), C.lip, 900);
  add(place(new THREE.SphereGeometry(0.018, 18, 14), { pos: [0, hy - 0.067, ez + 0.004], scale: [1.25, 0.40, 0.45] }), C.lip, 820);
  add(place(new THREE.BoxGeometry(0.042, 0.0035, 0.008), { pos: [0, hy - 0.0625, ez + 0.008] }), C.lipLine, 420);

  add(place(new THREE.CylinderGeometry(0.046, 0.054, 0.10, 18, 2), { pos: [0, hy - 0.128, hz + 0.004] }), C.skinDark, 4200);
  return P;
}

/* ---------- 建一个人物 ---------- */
function buildFigure(role, density, screenImg) {
  const out = { p: [], n: [], c: [], part: [], emis: [], fix: [] };
  const rand = mulberry(role === "student" ? 1337 : 90210);
  const S = (geo, n, color, part, emis) =>
    sampleGeometry(geo, Math.max(1, Math.round(n * density)), out, color, part, rand, emis);
  const teacher = role === "teacher";

  /* ---- 白大褂与身体 ---- */
  S(place(new THREE.CylinderGeometry(0.168, 0.206, 0.56, 36, 10), { pos: [0, 0.24, 0], scale: [1, 1, 0.66] }), 32000, C.coat, PART.COAT);
  S(place(new THREE.CylinderGeometry(0.206, 0.228, 0.15, 36, 4), { pos: [0, -0.105, 0], scale: [1, 1, 0.66] }), 8000, C.coat, PART.COAT);
  S(place(new THREE.CylinderGeometry(0.200, 0.172, 0.20, 28, 4), { pos: [0, -0.27, 0], scale: [1, 1, 0.68] }), 4400, C.ink2, PART.COAT);
  for (const sx of [-1, 1])
    S(place(new THREE.CylinderGeometry(0.080, 0.070, 0.32, 18, 4), { pos: [sx * 0.082, -0.50, 0], scale: [1, 1, 0.92] }), 2200, C.ink2, PART.COAT);
  for (const sx of [-1, 1])
    S(place(new THREE.SphereGeometry(0.084, 22, 18), { pos: [sx * 0.166, 0.455, 0], scale: [1, 0.92, 0.80] }), 2800, C.coat, PART.COAT);

  S(place(new THREE.BoxGeometry(0.010, 0.56, 0.018), { pos: [0.016, 0.215, 0.126] }), 900, C.coatLine, PART.COAT);
  for (const [sx, rz] of [[-1, -0.62], [1, 0.62]]) {
    S(place(new THREE.BoxGeometry(0.105, 0.016, 0.030), { pos: [sx * 0.062, 0.448, 0.112], rot: [0.25, 0, rz] }), 1200, C.coat2, PART.COAT);
    S(place(new THREE.BoxGeometry(0.058, 0.014, 0.026), { pos: [sx * 0.058, 0.500, 0.070], rot: [0.5, 0, rz * 0.55] }), 760, C.coat2, PART.COAT);
  }
  for (let i = 0; i < 3; i++)
    S(place(new THREE.SphereGeometry(0.0075, 10, 8), { pos: [0.016, 0.345 - i * 0.085, 0.132], scale: [1, 1, 0.5] }), 200, C.coatLine, PART.COAT);
  S(place(new THREE.BoxGeometry(0.090, 0.075, 0.012), { pos: [-0.105, 0.272, 0.128] }), 800, C.coat, PART.COAT);
  S(place(new THREE.BoxGeometry(0.090, 0.009, 0.014), { pos: [-0.105, 0.308, 0.130] }), 260, C.coatLine, PART.COAT);
  S(place(new THREE.CylinderGeometry(0.001, 0.060, 0.110, 3, 1), { pos: [0.014, 0.428, 0.090], rot: [0, Math.PI, 0], scale: [1.18, 1, 0.45] }), 1500, C.shirt, PART.SHIRT);

  /* ---- 脸 ---- */
  const HY = 0.665, HZ = 0.012;
  for (const f of faceParts(HY, HZ)) S(f.g, f.n, f.col, f.part);

  /* ---- 头发 ---- */
  S(place(new THREE.SphereGeometry(0.121, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), {
    pos: [0, HY - 0.004, HZ - 0.016], rot: [-0.15, 0, 0], scale: [0.97, 1.16, 1.02] }), 20000, C.hair, PART.HAIR);
  S(place(new THREE.SphereGeometry(0.117, 28, 22, 0, Math.PI * 2, Math.PI * 0.30, Math.PI * 0.34), {
    pos: [0, HY - 0.012, HZ - 0.022], scale: [0.96, 1.12, 1.02] }), 6000, C.hair, PART.HAIR);
  const clumps = teacher
    ? [[-0.072, 0.758, 0.046, 0.9], [0.058, 0.762, 0.040, 0.8], [-0.100, 0.718, -0.018, 0.75], [0.100, 0.718, -0.018, 0.75]]
    : [[-0.055, 0.742, 0.076, 1.0], [0.012, 0.752, 0.080, 0.9], [0.072, 0.736, 0.062, 0.85], [-0.098, 0.715, 0.026, 0.8], [0.098, 0.715, 0.026, 0.8]];
  for (const [x, y, z, k] of clumps)
    S(place(new THREE.SphereGeometry(0.034 * k, 16, 12), { pos: [x, y, z], scale: [1.5, 0.62, 0.9] }), 1800, C.hair2, PART.HAIR);
  if (teacher) {
    S(place(new THREE.SphereGeometry(0.056, 20, 16), { pos: [0, 0.722, -0.118], scale: [1, 0.96, 0.92] }), 5000, C.hair, PART.HAIR);
    S(place(new THREE.TorusGeometry(0.040, 0.010, 8, 22), { pos: [0, 0.722, -0.090], rot: [Math.PI / 2, 0, 0] }), 900, C.hair2, PART.HAIR);
  } else {
    S(place(new THREE.BoxGeometry(0.175, 0.040, 0.034), { pos: [-0.010, 0.734, 0.080], rot: [0.40, 0, 0.10] }), 2600, C.hair2, PART.HAIR);
  }

  /* ---- 手臂 / 手 / 平板 ---- */
  const T = teacher
    ? { pos: [-0.015, 0.370, 0.252], rot: [-0.50, 0.24, 0.03], w: 0.265, h: 0.188 }
    : { pos: [0.000, 0.288, 0.258], rot: [-0.60, 0.00, 0.00], w: 0.305, h: 0.214 };

  const arms = teacher
    ? [[[-0.172, 0.440, 0], [-0.228, 0.248, 0.030], [-0.158, 0.330, 0.214]],
       [[0.172, 0.440, 0], [0.230, 0.266, 0.058], [0.136, 0.392, 0.246]]]
    : [[[-0.172, 0.440, 0], [-0.216, 0.232, 0.045], [-0.158, 0.252, 0.224]],
       [[0.172, 0.440, 0], [0.216, 0.232, 0.045], [0.158, 0.252, 0.224]]];
  for (const [sh, el, wr] of arms) {
    S(limb(sh, el, 0.064, 0.050), 2800, C.coat, PART.COAT);
    S(limb(el, wr, 0.050, 0.038), 2600, C.coat, PART.COAT);
    S(place(new THREE.SphereGeometry(0.050, 16, 14), { pos: el }), 1000, C.coat, PART.COAT);
    const d = new THREE.Vector3(...wr).sub(new THREE.Vector3(...el)).normalize().multiplyScalar(-0.024);
    S(limb([wr[0] + d.x, wr[1] + d.y, wr[2] + d.z], wr, 0.045, 0.043, 16), 800, C.coat2, PART.COAT);
  }

  const hands = teacher
    ? [{ pos: [-0.152, 0.320, 0.238], rot: [-0.32, -0.34, 0.22], curl: 0.95, point: false, flip: 1 },
       { pos: [0.126, 0.396, 0.272], rot: [-0.12, 0.62, -0.18], curl: 0.88, point: true, flip: -1 }]
    : [{ pos: [-0.154, 0.250, 0.238], rot: [-0.55, -0.24, 0.10], curl: 0.95, point: false, flip: 1 },
       { pos: [0.154, 0.250, 0.238], rot: [-0.55, 0.24, -0.10], curl: 0.95, point: false, flip: -1 }];
  for (const h of hands)
    for (const part of handParts(h.curl, h.point))
      S(place(part.g, { pos: h.pos, rot: h.rot, scale: [h.flip, 1, 1] }), part.n, part.col, PART.SKIN);

  /* 平板：外壳 + 金属边 */
  const shell = new THREE.ExtrudeGeometry(
    rrShape(new THREE.Shape(), -T.w / 2, -T.h / 2, T.w, T.h, 0.012), { depth: 0.013, bevelEnabled: false });
  S(place(shell, { pos: T.pos, rot: T.rot }), 11000, C.ink, PART.TABLET);
  S(place(new THREE.TorusGeometry(T.w * 0.5, 0.0035, 6, 40), { pos: T.pos, rot: T.rot, scale: [1, T.h / T.w, 1] }), 1400, C.metal, PART.TABLET);

  /* 屏幕：真实截图逐点上色 */
  if (screenImg) {
    const sw = T.w - 0.026, sh = T.h - 0.026;
    const cols = Math.max(48, Math.round(142 * Math.sqrt(density)));
    const nR = Math.max(32, Math.round(cols * sh / sw));
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...T.pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(T.rot[0], T.rot[1], T.rot[2], "XYZ")),
      new THREE.Vector3(1, 1, 1));
    const nm = new THREE.Matrix3().setFromMatrix4(m);
    const v = new THREE.Vector3(), nv = new THREE.Vector3(0, 0, 1).applyMatrix3(nm).normalize();
    const d = screenImg.data, IW = screenImg.width, IH = screenImg.height;
    const pxw = (sw / cols) * 1.34;   /* 屏幕像素略大于格距，才不会漏出底下的外壳 */
    for (let j = 0; j < nR; j++) {
      for (let i = 0; i < cols; i++) {
        const fx = (i + 0.5) / cols, fy = (j + 0.5) / nR;
        v.set((fx - 0.5) * sw, (0.5 - fy) * sh, 0.0168).applyMatrix4(m);
        const o = (Math.min(IH - 1, Math.floor(fy * IH)) * IW + Math.min(IW - 1, Math.floor(fx * IW))) * 4;
        out.p.push(v.x, v.y, v.z);
        out.n.push(nv.x, nv.y, nv.z);
        out.c.push(Math.pow(d[o] / 255, 1.35), Math.pow(d[o + 1] / 255, 1.35), Math.pow(d[o + 2] / 255, 1.35));
        out.part.push(PART.TABLET);
        out.emis.push(1);
        out.fix.push(pxw);
      }
    }
  }

  /* ---- AR 眼镜 ---- */
  const gy = HY + 0.013, gz = HZ + 0.120;
  const rim = (cx) => {
    const w = 0.060, h = 0.042;
    const s = rrShape(new THREE.Shape(), cx - w / 2, -h / 2, w, h, 0.013);
    s.holes.push(rrShape(new THREE.Path(), cx - (w - 0.012) / 2, -(h - 0.012) / 2, w - 0.012, h - 0.012, 0.009));
    return new THREE.ExtrudeGeometry(s, { depth: 0.013, bevelEnabled: false });
  };
  S(place(rim(-0.040), { pos: [0, gy, gz - 0.007] }), 4400, C.ink, PART.GLASS);
  S(place(rim(0.040), { pos: [0, gy, gz - 0.007] }), 4400, C.ink, PART.GLASS);
  S(place(new THREE.BoxGeometry(0.022, 0.007, 0.011), { pos: [0, gy + 0.012, gz] }), 320, C.ink, PART.GLASS);
  for (const sx of [-1, 1]) {
    S(limb([sx * 0.070, gy + 0.013, gz - 0.005], [sx * 0.108, gy + 0.015, HZ - 0.050], 0.0055, 0.0055, 10), 900, C.ink, PART.GLASS);
    S(place(new THREE.PlaneGeometry(0.052, 0.036), { pos: [sx * 0.040, gy, gz + 0.0015] }), 200, C.lens, PART.GLASS, 0.5);
  }
  S(place(new THREE.CylinderGeometry(0.0062, 0.0062, 0.007, 12), { pos: [0.066, gy + 0.020, gz + 0.001], rot: [Math.PI / 2, 0, 0] }), 300, C.metal, PART.GLASS);
  S(place(new THREE.SphereGeometry(0.0035, 8, 8), { pos: [0.066, gy + 0.020, gz + 0.006] }), 140, C.orange, PART.GLASS, 0.8);

  /* ---- 底部自然收尾 ---- */
  const keep = { p: [], n: [], c: [], part: [], emis: [], fix: [] };
  for (let i = 0; i < out.part.length; i++) {
    const y = out.p[i * 3 + 1];
    const k = y > -0.12 ? 1 : Math.max(0, (y + 0.62) / 0.50);
    if (rand() < k * k) {
      keep.p.push(out.p[i * 3], y, out.p[i * 3 + 2]);
      keep.n.push(out.n[i * 3], out.n[i * 3 + 1], out.n[i * 3 + 2]);
      keep.c.push(out.c[i * 3], out.c[i * 3 + 1], out.c[i * 3 + 2]);
      keep.part.push(out.part[i]); keep.emis.push(out.emis[i]); keep.fix.push(out.fix[i]);
    }
  }
  return keep;
}

/* ---------- 点云 ---------- */
function makePoints(data, seedBase) {
  const n = data.part.length;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(data.p, 3));
  g.setAttribute("aNormal", new THREE.Float32BufferAttribute(data.n, 3));
  g.setAttribute("aColor", new THREE.Float32BufferAttribute(data.c, 3));
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(data.part, 1));
  g.setAttribute("aEmis", new THREE.Float32BufferAttribute(data.emis, 1));
  g.setAttribute("aFix", new THREE.Float32BufferAttribute(data.fix, 1));

  const rand = mulberry(seedBase);
  const seed = new Float32Array(n), scat = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = data.p[i * 3], y = data.p[i * 3 + 1], z = data.p[i * 3 + 2];
    const low = Math.max(0, (-0.05 - y) / 0.75);
    seed[i] = Math.min(0.999, Math.max(0, 0.70 * rand() + 0.30 * (1 - (y + 0.3) / 1.2) - low * 0.55));
    const r = 0.25 + rand() * 0.75;
    scat[i * 3] = x * 0.5 + (rand() - 0.5) * 1.6 * r;
    scat[i * 3 + 1] = 0.25 + (rand() - 0.5) * 1.2 * r;
    scat[i * 3 + 2] = z * 0.5 + (rand() - 0.5) * 1.2 * r;
  }
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  g.setAttribute("aScatter", new THREE.BufferAttribute(scat, 3));
  g.computeBoundingSphere();

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: true, depthWrite: true,
    uniforms: {
      uDissolve: { value: 1 }, uSize: { value: 0.0065 }, uProj: { value: 900 },
      uPixel: { value: 0 }, uFocus: { value: -1 }, uFocusMix: { value: 0 },
      uPaper: { value: new THREE.Color(C.paper) }, uAccent: { value: new THREE.Color(C.teal) },
      uDpr: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute vec3 aScatter; attribute vec3 aNormal;
      attribute float aSeed; attribute float aPart; attribute float aEmis; attribute float aFix;
      uniform float uDissolve, uSize, uProj, uPixel, uFocus, uFocusMix, uDpr;
      uniform vec3 uPaper, uAccent;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float t = clamp((uDissolve - aSeed * 0.8) / 0.22, 0.0, 1.0);
        vec3 pos = mix(position, aScatter, t * t);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float chunky = 1.0 + uPixel * 3.2 + t * 2.2;
        float base = aFix > 0.0 ? max(aFix, uSize) : uSize;
        gl_PointSize = clamp(base * chunky * uProj / max(0.05, -mv.z), 1.0, 90.0) * uDpr;

        /* 世界空间的三盏灯：转身的时候明暗跟着变，不再像一张剪纸 */
        vec3 nw = normalize(mat3(modelMatrix) * aNormal);
        float key  = max(dot(nw, normalize(vec3(-0.40, 0.55, 0.90))), 0.0);
        float fill = max(dot(nw, normalize(vec3( 0.85, 0.10, 0.25))), 0.0);
        float rim  = max(dot(nw, normalize(vec3( 0.00, 0.35,-1.00))), 0.0);
        float sh = 0.50 + 0.58 * key + 0.18 * fill + 0.12 * rim;
        sh = mix(sh, 1.0, aEmis);                 /* 屏幕自己发光，不吃灯 */
        vec3 col = clamp(aColor * sh, 0.0, 1.0);

        float focused = step(abs(aPart - uFocus), 0.4);
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 hot = mix(col, uAccent, 0.34 * (1.0 - lum) * (1.0 - aEmis));
        col = mix(col, hot, focused * uFocusMix);
        col = mix(col, mix(col, uPaper, 0.26), (1.0 - focused) * uFocusMix);
        /* 背面的点直接丢掉：闭合曲面上，朝后的点本来就不该被看见，
           随机采样留下的缝隙会让它们漏出来，变成白大褂上的灰斑 */
        vec3 vn = normalize(normalMatrix * aNormal);
        float facing = dot(vn, normalize(-mv.xyz));
        float keep = smoothstep(-0.16, 0.02, facing);
        keep = max(keep, aEmis);
        keep = max(keep, t);                      /* 散开的时候不再剔除 */
        vColor = col; vAlpha = (1.0 - t) * keep;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vec2 d = abs(gl_PointCoord - 0.5);
        if (max(d.x, d.y) > 0.42) discard;
        if (vAlpha < 0.03) discard;
        gl_FragColor = vec4(vColor, vAlpha);
      }
    `,
  });
  return new THREE.Points(g, mat);
}

/* ---------- 时间线 ---------- */
const KEYS = [
  { p: 0.00, cam: [0.00, 0.52, 2.55], tgt: [0, 0.40, 0], rot: Math.PI, dS: 0.88, dT: 1, focus: -1, px: 1.0, ps: 0.0115 },
  { p: 0.11, cam: [0.00, 0.50, 2.05], tgt: [0, 0.40, 0], rot: Math.PI, dS: 0.00, dT: 1, focus: -1, px: 0.18, ps: 0.0078 },
  { p: 0.22, cam: [0.30, 0.50, 1.98], tgt: [0, 0.40, 0], rot: Math.PI * 0.52, dS: 0, dT: 1, focus: -1, px: 0.06, ps: 0.0074 },
  { p: 0.33, cam: [0.00, 0.50, 1.88], tgt: [0, 0.40, 0], rot: 0, dS: 0, dT: 1, focus: -1, px: 0, ps: 0.0072 },
  { p: 0.45, cam: [0.06, 0.70, 1.00], tgt: [0, 0.675, 0.03], rot: 0, dS: 0, dT: 1, focus: PART.GLASS, px: 0, ps: 0.0030 },
  { p: 0.53, cam: [0.06, 0.70, 0.88], tgt: [0, 0.675, 0.03], rot: 0, dS: 0, dT: 1, focus: PART.GLASS, px: 0, ps: 0.0026 },
  { p: 0.63, cam: [0.02, 0.53, 1.24], tgt: [0, 0.358, 0.16], rot: 0, dS: 0, dT: 1, focus: PART.TABLET, px: 0, ps: 0.0030 },
  { p: 0.71, cam: [0.02, 0.50, 1.10], tgt: [0, 0.345, 0.17], rot: 0, dS: 0, dT: 1, focus: PART.TABLET, px: 0, ps: 0.0025 },
  { p: 0.79, cam: [0.00, 0.50, 1.95], tgt: [0, 0.40, 0], rot: 0, dS: 0, dT: 1, focus: -1, px: 0.25, ps: 0.0074 },
  { p: 0.86, cam: [0.00, 0.50, 2.05], tgt: [0, 0.40, 0], rot: 0, dS: 0.97, dT: 0.9, focus: -1, px: 1.0, ps: 0.0120 },
  { p: 0.92, cam: [0.00, 0.50, 1.95], tgt: [0, 0.40, 0], rot: 0, dS: 1, dT: 0, focus: -1, px: 0.18, ps: 0.0078 },
  { p: 1.00, cam: [0.22, 0.58, 1.14], tgt: [0.00, 0.425, 0.19], rot: 0, dS: 1, dT: 0, focus: PART.TABLET, px: 0, ps: 0.0026 },
];
const smooth = (t) => t * t * (3 - 2 * t);
function sample(p) {
  let i = 0;
  while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = smooth(THREE.MathUtils.clamp((p - a.p) / (b.p - a.p || 1), 0, 1));
  const L = (x, y) => x + (y - x) * t;
  return {
    cam: [L(a.cam[0], b.cam[0]), L(a.cam[1], b.cam[1]), L(a.cam[2], b.cam[2])],
    tgt: [L(a.tgt[0], b.tgt[0]), L(a.tgt[1], b.tgt[1]), L(a.tgt[2], b.tgt[2])],
    rot: L(a.rot, b.rot), dS: L(a.dS, b.dS), dT: L(a.dT, b.dT),
    px: L(a.px, b.px), ps: L(a.ps, b.ps),
    focusMix: a.focus === b.focus ? (a.focus < 0 ? 0 : 1) : (a.focus < 0 ? t : 1 - t),
    focusPart: a.focus < 0 ? b.focus : a.focus,
  };
}

/* ---------- 读一张图，变成可以逐像素取色的数据 ---------- */
async function imageData(url, w) {
  const img = new Image();
  img.decoding = "async";
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
  const h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const cx = cv.getContext("2d", { willReadFrequently: true });
  cx.imageSmoothingQuality = "high";
  cx.drawImage(img, 0, 0, w, h);
  return cx.getImageData(0, 0, w, h);
}

/* ---------- 挂载 ---------- */
export async function mount(host) {
  const canvas = document.createElement("canvas");
  canvas.className = "s3d-canvas";
  host.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
  const pivot = new THREE.Group();
  scene.add(pivot);

  let imgS = null, imgT = null;
  try {
    [imgS, imgT] = await Promise.all([
      imageData(host.dataset.screenStudent || "screen-student.jpg", 360),
      imageData(host.dataset.screenTeacher || "screen-teacher.jpg", 360),
    ]);
  } catch (e) { console.warn("screen images unavailable", e); }

  const density = Math.min(1, Math.max(0.45, innerWidth / 1400));
  const student = makePoints(buildFigure("student", density, imgS), 7);
  const teacher = makePoints(buildFigure("teacher", density, imgT), 11);
  teacher.scale.setScalar(1.03);
  pivot.add(student, teacher);

  const tgt = new THREE.Vector3();
  let p = 0, shown = -1, lw = 0, lh = 0;

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 760 ? 40 : 32;
    camera.updateProjectionMatrix();
    for (const o of [student, teacher]) o.material.uniforms.uDpr.value = dpr;
  }

  function draw() {
    if (host.clientWidth !== lw || host.clientHeight !== lh) {
      lw = host.clientWidth; lh = host.clientHeight; resize();
    }
    const s = sample(p);
    const proj = host.clientHeight / (2 * Math.tan((camera.fov * Math.PI / 180) / 2));
    const off = host.clientWidth >= 1000 ? 0.26 : 0;
    const dy = host.clientWidth < 760 ? -0.15 : 0;
    pivot.position.x = off;
    camera.position.set(s.cam[0] + off, s.cam[1] + dy, s.cam[2]);
    tgt.set(s.tgt[0] + off, s.tgt[1] + dy, s.tgt[2]);
    camera.lookAt(tgt);
    pivot.rotation.y = s.rot;
    for (const [o, d] of [[student, s.dS], [teacher, s.dT]]) {
      const u = o.material.uniforms;
      u.uDissolve.value = d; u.uPixel.value = s.px; u.uSize.value = s.ps; u.uProj.value = proj;
      u.uFocus.value = s.focusPart; u.uFocusMix.value = s.focusMix;
      u.uAccent.value.set(p > 0.88 ? C.orange : C.teal);
      o.visible = d < 0.999;
    }
    renderer.render(scene, camera);
  }

  const steps = [...host.parentElement.querySelectorAll("[data-at]")];
  function captions() {
    let k = 0;
    steps.forEach((el, i) => { if (p >= parseFloat(el.dataset.at)) k = i; });
    if (k !== shown) { shown = k; steps.forEach((el, i) => el.classList.toggle("on", i === k)); }
  }

  let pending = false;
  function frame() { pending = false; draw(); captions(); }
  function request() { if (!pending) { pending = true; requestAnimationFrame(frame); } }

  const track = host.closest("[data-s3d-track]") || host.parentElement;
  function onScroll() {
    const r = track.getBoundingClientRect();
    const span = r.height - innerHeight;
    p = THREE.MathUtils.clamp(span > 0 ? -r.top / span : 0, 0, 1);
    request();
  }
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { lw = 0; onScroll(); }, { passive: true });

  resize(); onScroll(); draw(); captions();
  host.classList.add("is-3d");
  if (reduce) { removeEventListener("scroll", onScroll); p = 0.35; draw(); captions(); }
  return { get p() { return p; }, set p(v) { p = v; draw(); captions(); } };
}

for (const el of document.querySelectorAll("[data-s3d]")) {
  mount(el).then((h) => { window.__s3d = h; }).catch((e) => console.error(e));
}
