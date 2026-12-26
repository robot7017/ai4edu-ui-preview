/* 黑天鹅池塘普查 · 手绘插图
   所有生物、显微镜和池塘剖面都是手写的 SVG，没有用照片或生成图，
   形状按教科书常见外形画，只用来帮学生认“类”，大小不按比例。 */
(function () {
  "use strict";
  const INK = "#23302c";
  let uid = 0;
  const id = (p) => p + "-" + (++uid);
  const f = (n) => Math.round(n * 10) / 10;

  /* ---------- 单个生物：以 (0,0) 为中心的 <g> ---------- */
  function diatom() {
    let s = `<path d="M-66 0C-40 -24 40 -24 66 0C40 24 -40 24 -66 0Z" fill="#c9a352" fill-opacity=".5" stroke="${INK}" stroke-width="1.6"/>`;
    s += `<path d="M-57 0C-35 -18 35 -18 57 0C35 18 -35 18 -57 0Z" fill="none" stroke="${INK}" stroke-width=".7" opacity=".45"/>`;
    let st = "";
    for (let x = -56; x <= 56; x += 5.6) {
      if (Math.abs(x) < 8) continue;
      const h = 17.2 * Math.cos(Math.PI * x / 132);
      if (h < 6) continue;
      st += `M${f(x)} ${f(-h + 2.6)}V-4.2M${f(x)} 4.2V${f(h - 2.6)}`;
    }
    s += `<path d="${st}" stroke="${INK}" stroke-width=".75" opacity=".6"/>`;
    s += `<path d="M-55 0H-6M6 0H55" stroke="${INK}" stroke-width="1.3"/>`;
    s += `<circle r="3.6" fill="#efe2bf" stroke="${INK}" stroke-width="1"/><circle cx="-56" r="1.6" fill="${INK}"/><circle cx="56" r="1.6" fill="${INK}"/>`;
    return s;
  }

  function spirogyra() {
    const c = id("sg");
    let rib = "M-72 0";
    for (let x = -72; x <= 72; x += 1.5) rib += `L${f(x)} ${f(8.5 * Math.sin(x * Math.PI / 9))}`;
    let dots = "";
    for (let x = -66; x <= 66; x += 9) dots += `<circle cx="${x}" cy="${f(8.5 * Math.sin(x * Math.PI / 9))}" r="1.5" fill="#f2f6ea" stroke="${INK}" stroke-width=".5"/>`;
    return `<defs><clipPath id="${c}"><rect x="-71" y="-12" width="142" height="24" rx="12"/></clipPath></defs>
      <rect x="-72" y="-13" width="144" height="26" rx="13" fill="#e6f0dc" stroke="${INK}" stroke-width="1.6"/>
      <g clip-path="url(#${c})"><path d="${rib}" fill="none" stroke="#5c9a3b" stroke-width="5" stroke-linecap="round" opacity=".9"/>${dots}</g>
      <path d="M-36 -13V13M0 -13V13M36 -13V13" stroke="${INK}" stroke-width="1.1"/>`;
  }

  function chlorella() {
    const cell = (x, y, r, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><circle r="${r}" fill="#e9f2df" stroke="${INK}" stroke-width="1.3"/><path d="M${-r * .7} ${-r * .3}A${r * .75} ${r * .75} 0 1 0 ${r * .7} ${-r * .3}C${r * .3} ${r * .1} ${-r * .3} ${r * .1} ${-r * .7} ${-r * .3}Z" fill="#5c9a3b" opacity=".85"/></g>`;
    return cell(-14, -6, 11, 10) + cell(12, -10, 9, 120) + cell(4, 13, 10, 230);
  }

  function bubble(r) {
    r = r || 22;
    return `<circle r="${r}" fill="#fbfaf5" stroke="#262b28" stroke-width="${f(r * .26)}"/>
      <circle r="${f(r * .5)}" fill="#ffffff"/>
      <path d="M${f(-r * .45)} ${f(-r * .15)}A${f(r * .48)} ${f(r * .48)} 0 0 1 ${f(-r * .05)} ${f(-r * .48)}" fill="none" stroke="#9aa39d" stroke-width="${f(Math.max(1, r * .07))}" stroke-linecap="round"/>`;
  }

  function fiber() {
    return `<path d="M-64 18C-40 4 -24 12 -4 0S36 -14 64 -20" fill="none" stroke="#6d6f68" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M-64 18C-40 4 -24 12 -4 0S36 -14 64 -20" fill="none" stroke="#c9c6bb" stroke-width=".8" stroke-linecap="round"/>`;
  }

  function debris() {
    return `<path d="M-20 -6L-8 -16L6 -10L10 2L-2 10L-16 6Z" fill="#6b604f" fill-opacity=".75" stroke="${INK}" stroke-width="1"/>
      <path d="M14 8L24 4L28 14L18 18Z" fill="#8a7d66" fill-opacity=".7" stroke="${INK}" stroke-width=".8"/>
      <path d="M-30 12L-24 10L-22 16L-29 18Z" fill="#4f4a40" fill-opacity=".7"/>
      <circle cx="4" cy="-22" r="2.2" fill="#5d5546"/><circle cx="-34" cy="-4" r="1.6" fill="#5d5546"/>`;
  }

  function paramecium() {
    const body = "M-60 -2C-58 -18 -30 -23 0 -20C30 -18 56 -15 60 0C58 15 32 21 2 20C-16 19 -24 9 -34 10C-46 12 -60 12 -60 -2Z";
    let hairs = "";
    for (let i = 0; i < 64; i++) {
      const t = i / 64 * Math.PI * 2, x = 61 * Math.cos(t), y = 20.5 * Math.sin(t);
      const nx = Math.cos(t) / 61, ny = Math.sin(t) / 20.5, l = Math.hypot(nx, ny);
      hairs += `M${f(x)} ${f(y)}l${f(nx / l * 4)} ${f(ny / l * 4)}`;
    }
    const cv = (x, y) => {
      let r = `<circle cx="${x}" cy="${y}" r="3.6" fill="#ffffff" stroke="${INK}" stroke-width=".9"/>`;
      for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; r += `<path d="M${f(x + 4.4 * Math.cos(a))} ${f(y + 4.4 * Math.sin(a))}l${f(4 * Math.cos(a))} ${f(4 * Math.sin(a))}" stroke="${INK}" stroke-width=".8"/>`; }
      return r;
    };
    return `<path d="${hairs}" stroke="${INK}" stroke-width=".7" opacity=".7"/>
      <path d="${body}" fill="#e6ece2" stroke="${INK}" stroke-width="1.6"/>
      <ellipse cx="6" cy="1" rx="14" ry="8" fill="#cfd8c8" stroke="${INK}" stroke-width=".9"/>
      <path d="M-8 13C-16 10 -26 6 -32 8" fill="none" stroke="${INK}" stroke-width="1"/>
      <circle cx="-14" cy="-8" r="3" fill="#ddcca2"/><circle cx="24" cy="-9" r="2.6" fill="#ddcca2"/><circle cx="30" cy="8" r="2.2" fill="#ddcca2"/><circle cx="-24" cy="2" r="2" fill="#ddcca2"/>
      ${cv(-40, -6)}${cv(42, -3)}`;
  }

  function vorticella(contracted) {
    let rim = "";
    for (let i = 0; i <= 10; i++) { const x = -19 + i * 3.8; rim += `M${f(x)} -33c-1.5 -4 1 -6 0 -9`; }
    const stalk = contracted
      ? (() => { let p = "M0 8"; for (let y = 8; y <= 46; y += 1) p += `L${f(5 * Math.sin((y - 8) * 0.95))} ${y}`; return p + "L0 46"; })()
      : "M0 8C3 24 -3 40 1 56C3 66 -1 72 0 78";
    const shift = contracted ? 32 : 0;
    return `<g transform="translate(0 ${shift / 2})">
      <path d="M-26 ${78 - shift}C-20 ${70 - shift} 14 ${68 - shift} 28 ${80 - shift}" fill="#8a7d66" fill-opacity=".55" stroke="${INK}" stroke-width="1.1"/>
      <path d="${stalk}" transform="translate(0 0)" fill="none" stroke="${INK}" stroke-width="1.7"/>
      <path d="${rim}" fill="none" stroke="${INK}" stroke-width=".8" opacity=".75"/>
      <path d="M-21 -32C-22 -12 -10 6 0 8C10 6 22 -12 21 -32Z" fill="#e6ece2" stroke="${INK}" stroke-width="1.6"/>
      <ellipse cy="-32" rx="22" ry="5" fill="#f3f6f0" stroke="${INK}" stroke-width="1.3"/>
      <path d="M-9 -22C-15 -8 6 0 11 -12" fill="none" stroke="#9aa38f" stroke-width="3" stroke-linecap="round"/>
      <circle cx="8" cy="-24" r="2.8" fill="#ffffff" stroke="${INK}" stroke-width=".8"/></g>`;
  }

  function rotifer() {
    const disc = (cx, cy) => {
      let r = `<circle cx="${cx}" cy="${cy}" r="8.5" fill="#eef2ea" stroke="${INK}" stroke-width="1.2"/>`;
      let l = "";
      for (let k = 0; k < 14; k++) { const a = Math.PI * 0.45 + k * Math.PI * 1.1 / 13; l += `M${f(cx + 8.5 * Math.cos(a))} ${f(cy + 8.5 * Math.sin(a))}l${f(5 * Math.cos(a))} ${f(5 * Math.sin(a))}`; }
      return r + `<path d="${l}" stroke="${INK}" stroke-width=".8" opacity=".8"/>`;
    };
    return `<path d="M34 0C42 -3 50 -3 56 0C50 3 42 3 34 0Z" fill="#eef2ea" stroke="${INK}" stroke-width="1"/>
      <path d="M48 -2L62 -1M48 2L62 1" stroke="${INK}" stroke-width="1"/><path d="M58 -1.5L70 -5M58 1.5L70 5" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M-46 -15C-26 -27 18 -24 34 -8C42 0 42 0 34 8C18 24 -26 27 -46 15C-52 8 -52 -8 -46 -15Z" fill="#e7ede3" stroke="${INK}" stroke-width="1.6"/>
      <path d="M-30 -18C-20 -20 -10 -20 0 -19M-30 18C-20 20 -10 20 0 19" fill="none" stroke="${INK}" stroke-width=".7" opacity=".5"/>
      ${disc(-55, -10)}${disc(-55, 10)}
      <circle cx="-30" r="7" fill="#d4c7a6" stroke="${INK}" stroke-width="1"/><path d="M-34 -3L-26 3M-34 3L-26 -3" stroke="${INK}" stroke-width=".9"/>
      <ellipse cx="6" rx="16" ry="9" fill="#cdbd8f" fill-opacity=".8" stroke="${INK}" stroke-width=".9"/>
      <circle cx="-44" cy="-2" r="1.8" fill="#b4432c"/>`;
  }

  function anabaena() {
    let s = "";
    const n = 12;
    for (let i = 0; i < n; i++) {
      const x = -66 + i * 12, y = 10 * Math.sin(i / (n - 1) * Math.PI * 1.4 - .4);
      const het = i === 7;
      s += `<circle cx="${f(x)}" cy="${f(y)}" r="${het ? 7.2 : 6.2}" fill="${het ? "#eef3ec" : "#4b9187"}" fill-opacity="${het ? 1 : .62}" stroke="${INK}" stroke-width="1.2"/>`;
      if (het) s += `<circle cx="${f(x - 5.4)}" cy="${f(y)}" r="1.4" fill="${INK}"/><circle cx="${f(x + 5.4)}" cy="${f(y)}" r="1.4" fill="${INK}"/>`;
    }
    return s;
  }

  function euglena() {
    let plast = "";
    const pts = [[-20, -4], [-8, 3], [4, -5], [14, 4], [24, -2], [-12, -7], [8, 6], [30, 2]];
    pts.forEach(([x, y], i) => { plast += `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="2.4" transform="rotate(${i * 37} ${x} ${y})" fill="#5c9a3b" opacity=".85"/>`; });
    return `<path d="M-52 -1C-66 -8 -74 4 -86 -2S-100 -12 -108 -6" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M-52 0C-42 -14 20 -16 46 -4C52 -1 52 1 46 4C20 16 -42 14 -52 0Z" fill="#dcebcd" stroke="${INK}" stroke-width="1.6"/>
      <path d="M-30 -10L-20 10M-14 -12L-4 12M2 -12L12 12M18 -11L28 9" stroke="${INK}" stroke-width=".5" opacity=".35"/>
      ${plast}<circle cx="-2" cy="1" r="5" fill="#c9d5bd" stroke="${INK}" stroke-width=".8"/>
      <circle cx="-41" cy="-3" r="3.2" fill="#c8452c"/>`;
  }

  function amoeba() {
    let dots = "";
    const g = [[-22, 8], [-10, 20], [14, -22], [28, 6], [-30, -6], [6, 24], [22, 18], [-4, -20], [34, -8], [-16, -24], [12, 10], [-26, 22]];
    g.forEach(([x, y]) => { dots += `<circle cx="${x}" cy="${y}" r="1.3" fill="#7d8676"/>`; });
    return `<path d="M-40 -10C-62 -30 -32 -46 -14 -30C-4 -50 24 -46 20 -24C40 -32 64 -12 44 4C66 20 40 42 18 28C8 48 -24 46 -20 26C-46 36 -66 14 -40 -10Z" fill="#eef1ea" stroke="${INK}" stroke-width="1.6"/>
      <path d="M-34 -8C-50 -24 -30 -36 -16 -24M24 -20C36 -24 54 -10 40 2" fill="none" stroke="${INK}" stroke-width=".6" opacity=".4"/>
      ${dots}<circle cx="2" cy="2" r="8" fill="#d6dccf" stroke="${INK}" stroke-width="1"/><circle cx="-18" cy="-12" r="5" fill="#ffffff" stroke="${INK}" stroke-width=".8"/>`;
  }

  const G = { diatom, spirogyra, chlorella, bubble, fiber, debris, paramecium, vorticella, rotifer, anabaena, euglena, amoeba };

  /* ---------- 图鉴卡用的整图 ---------- */
  const card = {
    diatom: () => `<svg viewBox="-80 -50 160 100" aria-hidden="true"><g transform="rotate(-12)">${diatom()}</g></svg>`,
    green: () => `<svg viewBox="-80 -50 160 100" aria-hidden="true"><g transform="translate(-6 10) rotate(-8) scale(.88)">${spirogyra()}</g><g transform="translate(50 -28) scale(.62)">${chlorella()}</g></svg>`,
    cyano: () => `<svg viewBox="-80 -50 160 100" aria-hidden="true"><g transform="rotate(-6)">${anabaena()}</g></svg>`,
    euglena: () => `<svg viewBox="-80 -50 160 100" aria-hidden="true"><g transform="translate(26 2) rotate(-8) scale(.8)">${euglena()}</g></svg>`,
    ciliate: () => `<svg viewBox="-80 -50 160 100" aria-hidden="true"><g transform="rotate(-10) scale(1.02)">${paramecium()}</g></svg>`,
    vorticella: () => `<svg viewBox="-80 -60 160 120" aria-hidden="true"><g transform="translate(-34 -8) scale(.82)">${vorticella(false)}</g><g transform="translate(34 4) scale(.82)">${vorticella(true)}</g></svg>`,
    amoeba: () => `<svg viewBox="-80 -50 160 100" aria-hidden="true">${amoeba()}</svg>`,
    rotifer: () => `<svg viewBox="-80 -50 160 100" aria-hidden="true"><g transform="translate(4 0) rotate(-8) scale(1.02)">${rotifer()}</g></svg>`,
    nonliving: () => `<svg viewBox="-80 -50 160 100" aria-hidden="true"><g transform="translate(-42 -8)">${bubble(22)}</g><g transform="translate(-6 28)">${bubble(8)}</g><g transform="translate(30 -18) scale(.62) rotate(-18)">${fiber()}</g><g transform="translate(44 24) scale(.9)">${debris()}</g></svg>`
  };

  /* ---------- 首页的“视野” ---------- */
  function field() {
    const c = id("fv");
    return `<svg class="field-svg" viewBox="-200 -200 400 400" role="img" aria-label="显微镜视野里的池塘微生物示意图">
      <defs>
        <clipPath id="${c}"><circle r="190"/></clipPath>
        <radialGradient id="${c}-v"><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1b2522" stop-opacity=".38"/></radialGradient>
      </defs>
      <circle r="196" fill="#1d2724"/>
      <g clip-path="url(#${c})">
        <circle r="190" fill="#f7f4e8"/>
        <g class="drift d1"><g transform="translate(-92 -70) rotate(-18) scale(.92)">${diatom()}</g></g>
        <g class="drift d2"><g transform="translate(70 96) rotate(14) scale(.8)">${spirogyra()}</g></g>
        <g class="swim"><g transform="scale(.82)">${paramecium()}</g></g>
        <g transform="translate(96 -66) scale(.95)"><g class="vort">${vorticella(false)}</g></g>
        <g class="drift d3"><g transform="translate(-112 70) scale(.9)">${bubble(20)}</g></g>
        <g transform="translate(-60 120) scale(.55)">${bubble(14)}</g>
        <g class="drift d4"><g transform="translate(-24 -132) rotate(10) scale(.56)">${anabaena()}</g></g>
        <g transform="translate(138 38) rotate(64) scale(.5)">${fiber()}</g>
        <g transform="translate(-150 -8) scale(.6)">${debris()}</g>
        <circle r="190" fill="url(#${c}-v)"/>
      </g>
      <circle r="190" fill="none" stroke="#1d2724" stroke-width="3"/>
    </svg>`;
  }

  /* ---------- 池塘剖面（示意） ---------- */
  function pond(opts) {
    opts = opts || {};
    const c = id("pd");
    const mark = (k, x, y, label) => `<g class="pmark" data-point="${k}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${k} ${label}">
        <circle r="23" class="pmark-halo"/><circle r="16" class="pmark-dot"/><text y="5.5" text-anchor="middle" class="pmark-t">${k}</text></g>`;
    let reeds = "";
    [[780, 232], [804, 224], [826, 214], [850, 202], [868, 192], [742, 240]].forEach(([x, y], i) => {
      const top = 62 + (i % 3) * 14;
      reeds += `<path d="M${x} ${y}C${x - 3} ${y - 60} ${x + 4} ${y - 110} ${x + (i % 2 ? 6 : -4)} ${top}" fill="none" stroke="#4f7a39" stroke-width="2.4" stroke-linecap="round"/>`;
      reeds += `<path d="M${x + 1} ${y - 70}c10 -14 18 -18 26 -18c-8 6 -16 12 -26 18Z" fill="#6f9a47" opacity=".9"/>`;
    });
    let weed = "";
    [[690, 246], [716, 244], [734, 240], [884, 186]].forEach(([x, y]) => {
      weed += `<path d="M${x} ${y}c-8 -14 8 -24 0 -38s8 -22 2 -34" fill="none" stroke="#5c8a3e" stroke-width="2" stroke-linecap="round" opacity=".85"/>`;
    });
    let rays = "";
    [[150, 0], [196, 0], [242, 0]].forEach(([x], i) => { rays += `<path d="M${x - 40} 128L${x + 6} 128L${x - 20 + i * 4} 196L${x - 60 + i * 4} 196Z" fill="#f2cf6d" opacity="${.16 + i * .04}"/>`; });
    return `<svg class="pond-svg" viewBox="0 0 960 330" role="img" aria-label="黑天鹅池塘剖面示意图，标出三个采样点">
      <defs>
        <linearGradient id="${c}-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe2dc"/><stop offset="1" stop-color="#7ea6a0"/></linearGradient>
        <pattern id="${c}-e" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V10" stroke="#b9a988" stroke-width="1.2"/></pattern>
        <clipPath id="${c}-wc"><path d="M40 128H920V150C880 176 830 206 760 236C640 284 430 300 336 266C252 236 170 170 40 128Z"/></clipPath>
      </defs>
      <circle cx="96" cy="50" r="22" fill="#f2cf6d" stroke="${INK}" stroke-width="1.4"/>
      <path d="M96 14V4M96 96V86M60 50H50M142 50H132M70 24L63 17M122 76L129 83M122 24L129 17M70 76L63 83" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M0 128V112C120 106 260 110 400 104C560 100 760 108 960 110V128Z" fill="#e4dccb"/><path d="M300 112l4 -8l3 8M330 110l3 -7l4 7M640 106l4 -8l3 8M676 108l3 -6l4 6M820 110l4 -8l3 8" fill="none" stroke="#9fb08a" stroke-width="1.2"/>
      <path d="M500 128V60" stroke="#6b5a43" stroke-width="7" stroke-linecap="round"/>
      <path d="M500 74C468 74 424 66 408 48C394 30 418 10 448 14C460 -2 502 -4 516 10C542 2 578 14 578 36C596 48 582 72 552 72C534 78 518 76 500 74Z" fill="#7c9b62" stroke="${INK}" stroke-width="1.4"/>
      <path d="M0 128H40C170 170 252 236 336 266C430 300 640 284 760 236C830 206 880 176 920 150V128H960V330H0Z" fill="#e7dcc4"/>
      <path d="M0 128H40C170 170 252 236 336 266C430 300 640 284 760 236C830 206 880 176 920 150V128H960V330H0Z" fill="url(#${c}-e)" opacity=".55"/>
      <path d="M40 128H920V150C880 176 830 206 760 236C640 284 430 300 336 266C252 236 170 170 40 128Z" fill="url(#${c}-w)"/>
      <g clip-path="url(#${c}-wc)">${rays}<path d="M404 128H596L590 300H410Z" fill="#2b4643" opacity=".15"/></g>
      ${weed}${reeds}
      <path d="M960 150H900" stroke="#7d7a70" stroke-width="12"/><path d="M960 150H900" stroke="#a9a69a" stroke-width="7"/>
      <path d="M892 146c-10 2 -18 6 -26 4M892 154c-10 3 -20 3 -30 8" fill="none" stroke="#f7f4e8" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M40 128H920" stroke="${INK}" stroke-width="1.6"/>
      <path d="M0 128H40C170 170 252 236 336 266C430 300 640 284 760 236C830 206 880 176 920 150V128H960" fill="none" stroke="${INK}" stroke-width="1.6"/>
      <g class="rov" transform="translate(410 204)"><rect x="-18" y="-10" width="36" height="20" rx="6" fill="#f6efe0" stroke="${INK}" stroke-width="1.4"/><circle cx="8" r="4.5" fill="#2f6f6a"/><path d="M-18 -4H-26M-18 4H-26" stroke="${INK}" stroke-width="1.4"/><path d="M0 -10C-6 -40 -26 -62 -56 -76" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/><ellipse cx="-58" cy="-77" rx="7" ry="3.5" fill="#d9a326" stroke="${INK}" stroke-width="1"/></g>
      ${opts.depth === false ? "" : `<g class="dim"><path d="M560 132V236" stroke="${INK}" stroke-width="1"/><path d="M554 132H566M554 236H566" stroke="${INK}" stroke-width="1"/><text x="572" y="190" class="dim-t">最深约 1 m</text></g>`}
      ${mark("P1", 170, 160, "向阳的浅水岸边")}${mark("P2", 500, 236, "背阴或较深的地方")}${mark("P3", 806, 176, "水草或进水口附近")}
    </svg>`;
  }

  /* ---------- 显微镜（侧面示意，带可点部位） ---------- */
  function scope() {
    const knurl = (cx, cy, r, n) => { let p = ""; for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; p += `M${f(cx + r * .78 * Math.cos(a))} ${f(cy + r * .78 * Math.sin(a))}L${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`; } return `<path d="${p}" stroke="${INK}" stroke-width=".8" opacity=".6"/>`; };
    return `<svg class="scope-svg" viewBox="40 6 320 420" role="img" aria-label="显微镜示意图，可以点各个部位">
      <g class="part" data-part="camera"><rect x="186" y="16" width="44" height="30" rx="4" fill="#d9d4c6" stroke="${INK}" stroke-width="1.5"/><circle cx="208" cy="31" r="7" fill="#3d4a46"/><rect x="200" y="46" width="16" height="66" fill="#ece7da" stroke="${INK}" stroke-width="1.5"/></g>
      <g class="part" data-part="eyepiece"><g transform="rotate(-34 158 118)"><rect x="148" y="52" width="22" height="66" rx="3" fill="#ece7da" stroke="${INK}" stroke-width="1.5"/><rect x="144" y="40" width="30" height="16" rx="3" fill="#cfc8b8" stroke="${INK}" stroke-width="1.5"/></g></g>
      <path d="M126 112H296C306 112 312 120 312 130V160H126Z" fill="#f2eee3" stroke="${INK}" stroke-width="1.6"/>
      <path d="M250 160H302L306 382H246Z" fill="#f2eee3" stroke="${INK}" stroke-width="1.6"/>
      <g class="part" data-part="nosepiece"><path d="M138 160H202L196 176H144Z" fill="#cfc8b8" stroke="${INK}" stroke-width="1.5"/></g>
      <g class="part" data-part="objective"><rect x="160" y="176" width="20" height="34" rx="2" fill="#ece7da" stroke="${INK}" stroke-width="1.5"/><rect x="164" y="210" width="12" height="8" fill="#d9d4c6" stroke="${INK}" stroke-width="1.2"/><path d="M160 186H180" stroke="#b5452f" stroke-width="2.4"/><g transform="rotate(24 150 176)"><rect x="142" y="176" width="16" height="24" rx="2" fill="#ece7da" stroke="${INK}" stroke-width="1.3"/></g><g transform="rotate(-24 192 176)"><rect x="184" y="176" width="16" height="24" rx="2" fill="#ece7da" stroke="${INK}" stroke-width="1.3"/></g></g>
      <g class="part" data-part="stage"><rect x="96" y="236" width="160" height="11" rx="2" fill="#ddd7c8" stroke="${INK}" stroke-width="1.6"/><rect x="122" y="230" width="94" height="6" fill="#e4eef0" stroke="${INK}" stroke-width="1.1"/><ellipse cx="170" cy="229" rx="6" ry="2" fill="#7ea6a0"/><path d="M118 229H136M204 229H222" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/></g>
      <rect x="156" y="247" width="28" height="20" fill="#e5e0d3" stroke="${INK}" stroke-width="1.3"/>
      <path d="M163 267L177 267L174 372L166 372Z" fill="#f2cf6d" opacity=".35"/>
      <g class="part" data-part="xy"><rect x="232" y="247" width="6" height="44" fill="#cfc8b8" stroke="${INK}" stroke-width="1.2"/><rect x="226" y="262" width="18" height="9" rx="2" fill="#bdb6a6" stroke="${INK}" stroke-width="1.2"/><rect x="224" y="278" width="22" height="11" rx="2" fill="#bdb6a6" stroke="${INK}" stroke-width="1.2"/></g>
      <g class="part" data-part="coarse"><circle cx="276" cy="300" r="27" fill="#d9d4c6" stroke="${INK}" stroke-width="1.6"/>${knurl(276, 300, 27, 36)}</g>
      <g class="part" data-part="fine"><circle cx="276" cy="300" r="11.5" fill="#ece7da" stroke="${INK}" stroke-width="1.5"/>${knurl(276, 300, 11.5, 18)}</g>
      <path d="M70 382H330C338 382 344 388 344 396V412C344 418 338 422 330 422H70C62 422 56 418 56 412V396C56 388 62 382 70 382Z" fill="#f2eee3" stroke="${INK}" stroke-width="1.6"/>
      <g class="part" data-part="lamp"><ellipse cx="170" cy="380" rx="20" ry="5" fill="#f2cf6d" stroke="${INK}" stroke-width="1.3"/></g>
      <g class="part" data-part="bright"><circle cx="262" cy="402" r="11" fill="#d9d4c6" stroke="${INK}" stroke-width="1.5"/><path d="M262 393V400" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></g>
      <g class="part" data-part="switch"><rect x="300" y="394" width="24" height="16" rx="3" fill="#3d4a46" stroke="${INK}" stroke-width="1.3"/><rect x="304" y="397" width="8" height="10" rx="1.5" fill="#f2eee3"/></g>
    </svg>`;
  }

  window.Art = { G, card, field, pond, scope };
})();
