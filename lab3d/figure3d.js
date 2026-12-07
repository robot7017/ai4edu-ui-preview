/* ---------------------------------------------------------------------------
 * figure3d.js — LabMate 场景 3D 像素版
 * 程序化建两个人物（学生 / 老师），表面采样成点云，用方块像素渲染。
 * 滚动驱动：背影 → 转身 → 眼镜 → 平板 → 像素溶解 → 老师 → 教师端平板。
 * 颜色全部取自站点亮色版（米白纸底 + 深蓝墨线 + 青绿 + 砖橙）。
 * ------------------------------------------------------------------------- */
import * as THREE from "../vendor/three.module.min.js";

/* ---------- 配色：与 lab2 插画 / light.css 对齐 ---------- */
const C = {
  paper: 0xf7efe6, // 纸底
  ink: 0x24415a, // 主墨色（深蓝灰）
  ink2: 0x3c5b76, // 次墨色
  coat: 0xdfe7ee, // 白大褂（偏冷的浅灰蓝，纸底上才看得见）
  coat2: 0xc3d1de,
  skin: 0xd9b89a,
  hair: 0x2d3b45,
  shirt: 0x1f6f78, // 站点青绿
  teal: 0x1f6f78,
  orange: 0xb34519, // 站点砖橙
  screen: 0xeef4f2,
  screenInk: 0x1f6f78,
  lens: 0xbfdedb,
  eye: 0x24303a,
};

const PART = { COAT: 0, SKIN: 1, HAIR: 2, GLASS: 3, TABLET: 4, SHIRT: 5 };

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 工具：把一个 geometry 按面积均匀采样成点 ---------- */
function sampleGeometry(geo, count, out, color, part, rand) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position.array;
  const triCount = pos.length / 9;
  const areas = new Float32Array(triCount);
  let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), cr = new THREE.Vector3();
  for (let i = 0; i < triCount; i++) {
    a.fromArray(pos, i * 9); b.fromArray(pos, i * 9 + 3); c.fromArray(pos, i * 9 + 6);
    ab.subVectors(b, a); ac.subVectors(c, a); cr.crossVectors(ab, ac);
    areas[i] = cr.length() * 0.5;
    total += areas[i];
  }
  const cum = new Float32Array(triCount);
  let run = 0;
  for (let i = 0; i < triCount; i++) { run += areas[i]; cum[i] = run / total; }

  const col = new THREE.Color(color);
  for (let n = 0; n < count; n++) {
    // 二分找三角形
    const r = rand();
    let lo = 0, hi = triCount - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
    a.fromArray(pos, lo * 9); b.fromArray(pos, lo * 9 + 3); c.fromArray(pos, lo * 9 + 6);
    let u = rand(), v = rand();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const x = a.x + u * (b.x - a.x) + v * (c.x - a.x);
    const y = a.y + u * (b.y - a.y) + v * (c.y - a.y);
    const z = a.z + u * (b.z - a.z) + v * (c.z - a.z);
    // 轻微明度抖动，避免色块死板
    const j = 0.88 + rand() * 0.24;
    out.p.push(x, y, z);
    out.c.push(col.r * j, col.g * j, col.b * j);
    out.part.push(part);
  }
  if (g !== geo) g.dispose();
}

/* ---------- 工具：摆放一个 geometry ---------- */
function place(geo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const m = new THREE.Matrix4();
  m.compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], "XYZ")),
    new THREE.Vector3(...scale)
  );
  geo.applyMatrix4(m);
  return geo;
}

/* 两点之间的胶囊（手臂、腿） */
function limb(from, to, r1, r2) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r2, r1, len, 12, 1, false);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const dir = b.clone().sub(a).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

/* 简易可复现随机 */
function mulberry(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- 建一个人物 ---------- */
/* role: "student" | "teacher"
 * 站立，腰部原点在 y=0，头顶约 y=0.86。学生双手在身前托平板；
 * 老师单手托平板、另一手抬起，侧身一点。                                   */
function buildFigure(role, density) {
  const out = { p: [], c: [], part: [] };
  const rand = mulberry(role === "student" ? 1337 : 90210);
  const S = (geo, n, color, part) => sampleGeometry(geo, Math.max(1, Math.round(n * density)), out, color, part, rand);

  const teacher = role === "teacher";
  const H = teacher ? 0.0 : 0.0; // 身高差放在整体缩放里

  /* 躯干：上窄下宽的椭圆柱 = 白大褂 */
  S(place(new THREE.CylinderGeometry(0.165, 0.205, 0.56, 28, 6), {
    pos: [0, 0.24 + H, 0], scale: [1, 1, 0.64],
  }), 15000, C.coat, PART.COAT);

  /* 大褂下摆（稍微外张的一圈） */
  S(place(new THREE.CylinderGeometry(0.205, 0.225, 0.14, 28, 2), {
    pos: [0, -0.10 + H, 0], scale: [1, 1, 0.64],
  }), 4200, C.coat2, PART.COAT);

  /* 髋 + 一截腿：底部交给像素自己散开，不做硬裁切 */
  S(place(new THREE.CylinderGeometry(0.205, 0.175, 0.20, 24, 3), { pos: [0, -0.26 + H, 0], scale: [1, 1, 0.66] }), 3600, C.ink2, PART.COAT);
  S(place(new THREE.CylinderGeometry(0.082, 0.072, 0.30, 14, 3), { pos: [-0.082, -0.48 + H, 0], scale: [1, 1, 0.9] }), 1600, C.ink2, PART.COAT);
  S(place(new THREE.CylinderGeometry(0.082, 0.072, 0.30, 14, 3), { pos: [0.082, -0.48 + H, 0], scale: [1, 1, 0.9] }), 1600, C.ink2, PART.COAT);

  /* 肩 */
  S(place(new THREE.SphereGeometry(0.082, 18, 14), { pos: [-0.165, 0.46 + H, 0], scale: [1, 0.9, 0.78] }), 1500, C.coat, PART.COAT);
  S(place(new THREE.SphereGeometry(0.082, 18, 14), { pos: [0.165, 0.46 + H, 0], scale: [1, 0.9, 0.78] }), 1500, C.coat, PART.COAT);

  /* 大褂的门襟与领口 V（用两条薄片表示，像素化后就是一条深色缝） */
  S(place(new THREE.BoxGeometry(0.012, 0.52, 0.02), { pos: [0.014, 0.22 + H, 0.128] }), 700, C.coat2, PART.COAT);
  S(place(new THREE.BoxGeometry(0.10, 0.012, 0.02), { pos: [-0.052, 0.455 + H, 0.118], rot: [0, 0, -0.75] }), 400, C.coat2, PART.COAT);
  S(place(new THREE.BoxGeometry(0.10, 0.012, 0.02), { pos: [0.075, 0.455 + H, 0.118], rot: [0, 0, 0.75] }), 400, C.coat2, PART.COAT);

  /* 内搭（青绿，站点主色） */
  S(place(new THREE.CylinderGeometry(0.001, 0.062, 0.115, 3, 1), {
    pos: [0.012, 0.425 + H, 0.088], rot: [0, Math.PI, 0], scale: [1.15, 1, 0.42],
  }), 900, C.shirt, PART.SHIRT);

  /* 胸前口袋 */
  S(place(new THREE.BoxGeometry(0.085, 0.07, 0.012), { pos: [-0.10, 0.28 + H, 0.128] }), 450, C.coat2, PART.COAT);

  /* 脖子 */
  S(place(new THREE.CylinderGeometry(0.044, 0.05, 0.09, 14), { pos: [0, 0.535 + H, 0.008] }), 700, C.skin, PART.SKIN);

  /* 头 */
  S(place(new THREE.SphereGeometry(0.108, 26, 22), { pos: [0, 0.66 + H, 0.012], scale: [0.94, 1.1, 0.98] }), 12000, C.skin, PART.SKIN);

  /* 眼睛与眉毛 */
  S(place(new THREE.SphereGeometry(0.012, 10, 8), { pos: [-0.038, 0.676 + H, 0.097], scale: [1.25, 0.9, 0.6] }), 260, C.eye, PART.SKIN);
  S(place(new THREE.SphereGeometry(0.012, 10, 8), { pos: [0.038, 0.676 + H, 0.097], scale: [1.25, 0.9, 0.6] }), 260, C.eye, PART.SKIN);
  S(place(new THREE.BoxGeometry(0.034, 0.006, 0.008), { pos: [-0.040, 0.706 + H, 0.095], rot: [0, 0, 0.09] }), 170, C.hair, PART.SKIN);
  S(place(new THREE.BoxGeometry(0.034, 0.006, 0.008), { pos: [0.040, 0.706 + H, 0.095], rot: [0, 0, -0.09] }), 170, C.hair, PART.SKIN);

  /* 耳 */
  S(place(new THREE.SphereGeometry(0.028, 10, 8), { pos: [-0.102, 0.665 + H, 0.004], scale: [0.45, 1, 0.75] }), 300, C.skin, PART.SKIN);
  S(place(new THREE.SphereGeometry(0.028, 10, 8), { pos: [0.102, 0.665 + H, 0.004], scale: [0.45, 1, 0.75] }), 300, C.skin, PART.SKIN);

  /* 头发：上半球壳 + 后脑，学生是碎盖发，老师加一个发髻 */
  S(place(new THREE.SphereGeometry(0.119, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.50), {
    pos: [0, 0.662 + H, -0.004], rot: [-0.16, 0, 0], scale: [0.96, 1.14, 1.0],
  }), 4200, C.hair, PART.HAIR);
  S(place(new THREE.SphereGeometry(0.115, 22, 18, 0, Math.PI * 2, Math.PI * 0.30, Math.PI * 0.35), {
    pos: [0, 0.655 + H, -0.012], scale: [0.95, 1.1, 1.0],
  }), 2000, C.hair, PART.HAIR);
  if (teacher) {
    S(place(new THREE.SphereGeometry(0.055, 16, 14), { pos: [0, 0.715 + H, -0.115], scale: [1, 0.95, 0.9] }), 1400, C.hair, PART.HAIR);
  } else {
    /* 额前碎发 */
    S(place(new THREE.BoxGeometry(0.17, 0.045, 0.03), { pos: [-0.012, 0.725 + H, 0.085], rot: [0.35, 0, 0.12] }), 900, C.hair, PART.HAIR);
  }

  /* ---------------- 手臂 + 平板 ---------------- */
  /* 学生：双手在身前托平板，手肘内收；老师：左手托平板抬高，右手抬起指点 */
  let tablet, lHand, rHand;
  if (!teacher) {
    const shL = [-0.175, 0.44, 0], shR = [0.175, 0.44, 0];
    const elL = [-0.215, 0.235, 0.045], elR = [0.215, 0.235, 0.045];
    const wrL = [-0.125, 0.245, 0.225], wrR = [0.125, 0.245, 0.225];
    S(limb(shL, elL, 0.062, 0.05), 1700, C.coat, PART.COAT);
    S(limb(shR, elR, 0.062, 0.05), 1700, C.coat, PART.COAT);
    S(limb(elL, wrL, 0.05, 0.04), 1500, C.coat, PART.COAT);
    S(limb(elR, wrR, 0.05, 0.04), 1500, C.coat, PART.COAT);
    lHand = [-0.158, 0.262, 0.238]; rHand = [0.158, 0.262, 0.238];
    tablet = { pos: [0, 0.285, 0.255], rot: [-0.62, 0, 0] };
  } else {
    const shL = [-0.175, 0.44, 0], shR = [0.175, 0.44, 0];
    const elL = [-0.225, 0.245, 0.03], elR = [0.228, 0.268, 0.060];
    const wrL = [-0.145, 0.33, 0.215], wrR = [0.138, 0.398, 0.248];
    S(limb(shL, elL, 0.062, 0.05), 1700, C.coat, PART.COAT);
    S(limb(shR, elR, 0.062, 0.05), 1700, C.coat, PART.COAT);
    S(limb(elL, wrL, 0.05, 0.04), 1500, C.coat, PART.COAT);
    S(limb(elR, wrR, 0.05, 0.038), 1500, C.coat, PART.COAT);
    lHand = [-0.125, 0.345, 0.245]; rHand = [0.108, 0.404, 0.282];
    tablet = { pos: [-0.02, 0.375, 0.245], rot: [-0.52, 0.22, 0.04] };
  }
  S(place(new THREE.SphereGeometry(0.052, 14, 12), { pos: lHand, scale: [0.95, 0.62, 1.05] }), 700, C.skin, PART.SKIN);
  S(place(new THREE.SphereGeometry(0.052, 14, 12), { pos: rHand, scale: [0.95, 0.62, 1.05] }), 700, C.skin, PART.SKIN);

  /* 平板：外壳 + 亮起的屏幕 */
  const TW = teacher ? 0.26 : 0.30, TH = teacher ? 0.185 : 0.21;
  S(place(new THREE.BoxGeometry(TW, TH, 0.011), tablet), 7000, C.ink2, PART.TABLET);
  S(place(new THREE.BoxGeometry(TW - 0.028, TH - 0.028, 0.004), {
    pos: [tablet.pos[0] + Math.sin(tablet.rot[1]) * 0.008, tablet.pos[1] + Math.sin(-tablet.rot[0]) * 0.008, tablet.pos[2] + Math.cos(tablet.rot[0]) * 0.008],
    rot: tablet.rot,
  }), 11000, C.screen, PART.TABLET);
  /* 屏幕里的三条步骤（老师端用砖橙标出需要关注的一组） */
  const front = (dx, dy) => ({
    pos: [tablet.pos[0] + dx * Math.cos(tablet.rot[1]),
          tablet.pos[1] + dy * Math.cos(tablet.rot[0]),
          tablet.pos[2] + 0.010 + dy * Math.sin(-tablet.rot[0]) + dx * Math.sin(tablet.rot[1])],
    rot: tablet.rot,
  });
  for (let i = 0; i < 3; i++) {
    const y = (1 - i) * (TH * 0.26);
    S(place(new THREE.BoxGeometry(TW * 0.62, TH * 0.11, 0.003), front(-TW * 0.08, y)),
      900, teacher && i === 1 ? C.orange : C.screenInk, PART.TABLET);
  }

  /* ---------------- 眼镜（AR 眼镜：方镜框 + 镜腿 + 右上角摄像头） ---------------- */
  const gy = 0.675 + H, gz = 0.116;
  const rim = (cx) => {
    const sh = new THREE.Shape();
    const w = 0.056, h = 0.040, r = 0.012, x = cx - w / 2, y = -h / 2;
    sh.moveTo(x + r, y); sh.lineTo(x + w - r, y);
    sh.quadraticCurveTo(x + w, y, x + w, y + r); sh.lineTo(x + w, y + h - r);
    sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h); sh.lineTo(x + r, y + h);
    sh.quadraticCurveTo(x, y + h, x, y + h - r); sh.lineTo(x, y + r);
    sh.quadraticCurveTo(x, y, x + r, y);
    const hole = new THREE.Path();
    const iw = w - 0.013, ih = h - 0.013, ir = 0.008, ix = cx - iw / 2, iy = -ih / 2;
    hole.moveTo(ix + ir, iy); hole.lineTo(ix + iw - ir, iy);
    hole.quadraticCurveTo(ix + iw, iy, ix + iw, iy + ir); hole.lineTo(ix + iw, iy + ih - ir);
    hole.quadraticCurveTo(ix + iw, iy + ih, ix + iw - ir, iy + ih); hole.lineTo(ix + ir, iy + ih);
    hole.quadraticCurveTo(ix, iy + ih, ix, iy + ih - ir); hole.lineTo(ix, iy + ir);
    hole.quadraticCurveTo(ix, iy, ix + ir, iy);
    sh.holes.push(hole);
    return new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false });
  };
  S(place(rim(-0.038), { pos: [0, gy, gz - 0.006] }), 3200, C.ink, PART.GLASS);
  S(place(rim(0.038), { pos: [0, gy, gz - 0.006] }), 3200, C.ink, PART.GLASS);
  /* 鼻梁 */
  S(place(new THREE.BoxGeometry(0.022, 0.006, 0.01), { pos: [0, gy + 0.012, gz] }), 250, C.ink, PART.GLASS);
  /* 镜腿 */
  S(limb([-0.066, gy + 0.012, gz - 0.004], [-0.104, gy + 0.014, -0.045], 0.005, 0.005), 700, C.ink, PART.GLASS);
  S(limb([0.066, gy + 0.012, gz - 0.004], [0.104, gy + 0.014, -0.045], 0.005, 0.005), 700, C.ink, PART.GLASS);
  /* 右上角摄像头 */
  S(place(new THREE.SphereGeometry(0.0075, 10, 8), { pos: [0.064, gy + 0.019, gz + 0.004] }), 200, C.orange, PART.GLASS);
  /* 镜片里的 AR 画面（稀疏的青绿点，像素化后像一层薄薄的投影） */
  S(place(new THREE.PlaneGeometry(0.05, 0.034), { pos: [-0.038, gy, gz + 0.001] }), 700, C.lens, PART.GLASS);
  S(place(new THREE.PlaneGeometry(0.05, 0.034), { pos: [0.038, gy, gz + 0.001] }), 700, C.lens, PART.GLASS);

  /* 腰以下逐渐抽稀，底边交给像素，不留一条硬边 */
  const keep = { p: [], c: [], part: [] };
  for (let i = 0; i < out.part.length; i++) {
    const y = out.p[i * 3 + 1];
    const k = y > -0.12 ? 1 : Math.max(0, (y + 0.60) / 0.48);
    if (rand() < k * k) {
      keep.p.push(out.p[i * 3], y, out.p[i * 3 + 2]);
      keep.c.push(out.c[i * 3], out.c[i * 3 + 1], out.c[i * 3 + 2]);
      keep.part.push(out.part[i]);
    }
  }
  return keep;
}

/* ---------- 把采样结果变成一个 Points ---------- */
function makePoints(data, seedBase) {
  const n = data.part.length;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(data.p, 3));
  g.setAttribute("aColor", new THREE.Float32BufferAttribute(data.c, 3));
  g.setAttribute("aPart", new THREE.Float32BufferAttribute(data.part, 1));

  const rand = mulberry(seedBase);
  const seed = new Float32Array(n), scat = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = data.p[i * 3], y = data.p[i * 3 + 1], z = data.p[i * 3 + 2];
    // 越靠上的点越晚消失：溶解像是从脚下往上抽走
    const low = Math.max(0, (-0.05 - y) / 0.75);          // 腰以下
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
    transparent: true,
    depthTest: true,
    depthWrite: true,
    uniforms: {
      uDissolve: { value: 1 },
      uSize: { value: 0.0065 },
      uProj: { value: 900 },
      uPixel: { value: 0 },
      uFocus: { value: -1 },
      uFocusMix: { value: 0 },
      uPaper: { value: new THREE.Color(C.paper) },
      uAccent: { value: new THREE.Color(C.teal) },
      uDpr: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute vec3 aScatter;
      attribute float aSeed;
      attribute float aPart;
      uniform float uDissolve, uSize, uProj, uPixel, uFocus, uFocusMix, uDpr;
      uniform vec3 uPaper, uAccent;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        /* 0 = 实体，1 = 完全散开。按 aSeed 错开，像素一粒粒退场 */
        float t = clamp((uDissolve - aSeed * 0.8) / 0.22, 0.0, 1.0);
        vec3 pos = mix(position, aScatter, t * t);
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;

        /* 点的边长按世界尺寸算，再投影到屏幕：缩放时表面始终盖满，不漏缝 */
        float chunky = 1.0 + uPixel * 3.2 + t * 2.2;
        float px = uSize * chunky * uProj / max(0.05, -mv.z);
        gl_PointSize = clamp(px, 1.0, 90.0) * uDpr;

        vec3 col = aColor;
        float focused = step(abs(aPart - uFocus), 0.4);
        /* 高亮：目标部件转成强调色，其余向纸色靠拢 */
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 hot = mix(col, uAccent, 0.42 * (1.0 - lum)) * (0.94 + 0.06 * lum);
        col = mix(col, hot, focused * uFocusMix);
        col = mix(col, mix(col, uPaper, 0.44), (1.0 - focused) * uFocusMix);
        vColor = col;
        vAlpha = 1.0 - t;
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 d = abs(gl_PointCoord - 0.5);
        if (max(d.x, d.y) > 0.40) discard;      /* 方块像素，留一点缝 */
        if (vAlpha < 0.03) discard;
        gl_FragColor = vec4(vColor, vAlpha);
      }
    `,
  });
  return new THREE.Points(g, mat);
}

/* ---------- 时间线 ---------- */
/* dS / dT：学生、老师的溶解量（1 = 散开不可见）
 * focus：高亮哪个部件；px：额外的像素块感                                  */
const KEYS = [
  { p: 0.00, cam: [0.00, 0.52, 2.55], tgt: [0, 0.40, 0], rot: Math.PI, dS: 0.88, dT: 1, focus: -1, px: 1.0, ps: 0.0115 },
  { p: 0.11, cam: [0.00, 0.50, 2.05], tgt: [0, 0.40, 0], rot: Math.PI, dS: 0.00, dT: 1, focus: -1, px: 0.18, ps: 0.009 },
  { p: 0.22, cam: [0.30, 0.50, 1.98], tgt: [0, 0.40, 0], rot: Math.PI * 0.52, dS: 0, dT: 1, focus: -1, px: 0.06, ps: 0.0085 },
  { p: 0.33, cam: [0.00, 0.50, 1.90], tgt: [0, 0.40, 0], rot: 0, dS: 0, dT: 1, focus: -1, px: 0, ps: 0.008 },
  { p: 0.45, cam: [0.06, 0.70, 1.00], tgt: [0, 0.672, 0.03], rot: 0, dS: 0, dT: 1, focus: PART.GLASS, px: 0, ps: 0.003 },
  { p: 0.53, cam: [0.06, 0.70, 0.90], tgt: [0, 0.672, 0.03], rot: 0, dS: 0, dT: 1, focus: PART.GLASS, px: 0, ps: 0.0026 },
  { p: 0.63, cam: [0.02, 0.53, 1.28], tgt: [0, 0.370, 0.16], rot: 0, dS: 0, dT: 1, focus: PART.TABLET, px: 0, ps: 0.003 },
  { p: 0.71, cam: [0.02, 0.51, 1.20], tgt: [0, 0.362, 0.17], rot: 0, dS: 0, dT: 1, focus: PART.TABLET, px: 0, ps: 0.0026 },
  { p: 0.79, cam: [0.00, 0.50, 1.95], tgt: [0, 0.40, 0], rot: 0, dS: 0, dT: 1, focus: -1, px: 0.25, ps: 0.008 },
  { p: 0.86, cam: [0.00, 0.50, 2.05], tgt: [0, 0.40, 0], rot: 0, dS: 0.97, dT: 0.9, focus: -1, px: 1.0, ps: 0.012 },
  { p: 0.92, cam: [0.00, 0.50, 1.95], tgt: [0, 0.40, 0], rot: 0, dS: 1, dT: 0, focus: -1, px: 0.18, ps: 0.009 },
  { p: 1.00, cam: [0.22, 0.56, 1.18], tgt: [0.00, 0.42, 0.19], rot: 0, dS: 1, dT: 0, focus: PART.TABLET, px: 0, ps: 0.0028 },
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
    rot: L(a.rot, b.rot),
    dS: L(a.dS, b.dS),
    dT: L(a.dT, b.dT),
    px: L(a.px, b.px),
    ps: L(a.ps, b.ps),
    focus: t < 0.5 ? a.focus : b.focus,
    focusMix: a.focus === b.focus ? (a.focus < 0 ? 0 : 1) : (a.focus < 0 ? t : 1 - t),
    focusPart: a.focus < 0 ? b.focus : a.focus,
  };
}

/* ---------- 挂载 ---------- */
export function mount(host) {
  const canvas = document.createElement("canvas");
  canvas.className = "s3d-canvas";
  host.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);

  const pivot = new THREE.Group();
  scene.add(pivot);

  const density = Math.min(1, Math.max(0.42, innerWidth / 1400));
  const student = makePoints(buildFigure("student", density), 7);
  const teacher = makePoints(buildFigure("teacher", density), 11);
  teacher.scale.setScalar(1.03);
  pivot.add(student, teacher);

  /* 地面上的一圈淡网格，和插画里的地砖呼应 */


  const tgt = new THREE.Vector3();
  let p = 0, shown = -1;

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
    const s = sample(p);
    const proj = host.clientHeight / (2 * Math.tan((camera.fov * Math.PI / 180) / 2));
    const off = host.clientWidth >= 1000 ? 0.26 : 0;
    /* 窄屏：文字压在下方，把人物整体抬到画面上部 */
    const dy = host.clientWidth < 760 ? -0.15 : 0;
    pivot.position.x = off;
    camera.position.set(s.cam[0] + off, s.cam[1] + dy, s.cam[2]);
    tgt.set(s.tgt[0] + off, s.tgt[1] + dy, s.tgt[2]);
    camera.lookAt(tgt);
    pivot.rotation.y = s.rot;

    for (const [o, d] of [[student, s.dS], [teacher, s.dT]]) {
      const u = o.material.uniforms;
      u.uDissolve.value = d;
      u.uPixel.value = s.px;
      u.uSize.value = s.ps;
      u.uProj.value = proj;
      u.uFocus.value = s.focusPart;
      u.uFocusMix.value = s.focusMix;
      u.uAccent.value.set(p > 0.88 ? C.orange : C.teal);
      o.visible = d < 0.999;
    }
    renderer.render(scene, camera);
  }

  /* 旁白：由 data-step 的小节控制 */
  const steps = [...host.parentElement.querySelectorAll("[data-at]")];
  function captions() {
    let k = 0;
    steps.forEach((el, i) => { if (p >= parseFloat(el.dataset.at)) k = i; });
    if (k !== shown) {
      shown = k;
      steps.forEach((el, i) => el.classList.toggle("on", i === k));
    }
  }

  let raf = 0, pending = false;
  function frame() {
    pending = false;
    resizeIfNeeded();
    draw();
    captions();
  }
  let lw = 0, lh = 0;
  function resizeIfNeeded() {
    if (host.clientWidth !== lw || host.clientHeight !== lh) {
      lw = host.clientWidth; lh = host.clientHeight; resize();
    }
  }
  function request() { if (!pending) { pending = true; raf = requestAnimationFrame(frame); } }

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

  /* 不想要动效的人：停在正面，不跟滚动 */
  if (reduce) {
    removeEventListener("scroll", onScroll);
    p = 0.35; draw(); captions();
  }
  return { get p() { return p; }, set p(v) { p = v; draw(); captions(); } };
}

document.querySelectorAll("[data-s3d]").forEach((el) => {
  try { window.__s3d = mount(el); } catch (e) { console.error(e); }
});
