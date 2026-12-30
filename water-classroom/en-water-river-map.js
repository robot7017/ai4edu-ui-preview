// Animated Interactive Map for HKUST(GZ) Red Bird Plaza – Swan River
// ("港科广红鸟广场—天鹅小河生态观察总览图")
// Layer 1: High-res campus aerial illustration (/media/hkustgz-swan-river-map.webp, 1448x1086)
// Layer 2: 60fps Canvas 2D living-water overlay (North->South stream droplets passing under
//          the two pedestrian bridges, Red Bird Plaza circular fountain ripples & circulation,
//          3 eco-zone breathing halos, and spot-claim splash ripples).
// Layer 3: CSP-safe CSS-anchored interactive pins & live multi-machine lock badges (spot-1..spot-6).

const CANVAS_W = 1448;
const CANVAS_H = 1086;

// Calibrated from the 1448x1086 base illustration (% of width, % of height)
export const MAP_SPOT_COORDS = {
  'spot-1': {x: 55.1, y: 25.2, zone: 'sediment', badgeSide: 'left'},
  'spot-2': {x: 40.9, y: 34.0, zone: 'algae', badgeSide: 'right'},
  'spot-3': {x: 29.7, y: 51.2, zone: 'sediment', badgeSide: 'right'},
  'spot-4': {x: 35.2, y: 58.4, zone: 'clear', badgeSide: 'left'},
  'spot-5': {x: 26.0, y: 84.3, zone: 'clear', badgeSide: 'right'},
  'spot-6': {x: 40.3, y: 87.9, zone: 'algae', badgeSide: 'left'}
};

// North (Library) -> South (Administration Building) Swan River centerline waypoints (% coords)
const RIVER_WAYPOINTS = [
  [53.0, 16.4],
  [51.7, 18.9],
  [54.9, 22.8],
  [53.0, 27.4],
  [48.8, 30.1],
  [44.6, 32.5], // Under Bridge 1
  [40.1, 36.7],
  [38.5, 40.4],
  [40.7, 43.7],
  [41.2, 46.5], // Under Bridge 2
  [39.8, 50.6],
  [36.0, 54.6],
  [31.8, 58.6],
  [29.8, 61.3]
];

// Bridge deck y-intervals (% of height) where flowing water particles duck underneath
const BRIDGE_BANDS = [
  [31.1, 33.6],
  [44.7, 47.2]
];

// Red Bird Plaza circular fountain perspective ellipse (% of width/height)
const FOUNTAIN = {
  cx: 31.8,
  cy: 82.8,
  innerRx: 7.4,
  innerRy: 5.3,
  outerRx: 10.4,
  outerRy: 7.5
};

// Candidate eco-zone ellipses for subtle breathing highlight
const ECO_ZONES = [
  {id: 'spot-1', zone: 'sediment', cx: 54.4, cy: 27.5, rx: 3.7, ry: 2.3},
  {id: 'spot-2', zone: 'algae', cx: 42.1, cy: 35.8, rx: 3.8, ry: 2.1},
  {id: 'spot-3', zone: 'sediment', cx: 27.9, cy: 54.5, rx: 4.5, ry: 3.1},
  {id: 'spot-4', zone: 'clear', cx: 31.6, cy: 59.3, rx: 4.8, ry: 2.6}
];

const ZONE_COLORS = {
  sediment: {stroke: 'rgba(196, 134, 78, 0.82)', glow: 'rgba(217, 155, 92, 0.25)'},
  algae: {stroke: 'rgba(56, 178, 97, 0.86)', glow: 'rgba(72, 199, 116, 0.26)'},
  clear: {stroke: 'rgba(43, 155, 228, 0.88)', glow: 'rgba(66, 179, 245, 0.28)'}
};

function buildPolyline(points) {
  const px = points.map(([x, y]) => [x * CANVAS_W / 100, y * CANVAS_H / 100]);
  const segs = [];
  let total = 0;
  for (let i = 0; i < px.length - 1; i++) {
    const [x1, y1] = px[i];
    const [x2, y2] = px[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    segs.push({x1, y1, x2, y2, len, start: total});
    total += len;
  }
  return {
    total,
    sample(t) {
      const clamped = ((t % 1) + 1) % 1;
      const dist = clamped * total;
      const seg = segs.find(s => dist >= s.start && dist <= s.start + s.len) || segs[segs.length - 1];
      const u = seg.len > 0 ? (dist - seg.start) / seg.len : 0;
      const x = seg.x1 + (seg.x2 - seg.x1) * u;
      const y = seg.y1 + (seg.y2 - seg.y1) * u;
      const angle = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
      return {x, y, yPct: (y / CANVAS_H) * 100, angle};
    }
  };
}

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function createSwanRiverMap(container, {onSelectSpot = () => {}} = {}) {
  container.replaceChildren();
  const stage = el('div', 'swan-map-stage');

  const baseImg = el('img', 'swan-map-img');
  baseImg.src = './media/hkustgz-swan-river-map.webp';
  baseImg.width = CANVAS_W;
  baseImg.height = CANVAS_H;
  baseImg.alt = "Overview map of the ecological observation from Red Bird Plaza to Swan River at HKUST-GZ, including the library, two connecting bridges, the administration building, Red Bird Plaza and sites 1 to 6";
  baseImg.decoding = 'async';

  const canvas = el('canvas', 'swan-map-canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  canvas.setAttribute('aria-hidden', 'true');

  const pinsLayer = el('div', 'swan-map-pins');
  const liveBadge = el('div', 'swan-map-live-pill');
  const liveDot = el('span', 'swan-live-dot');
  const liveText = el('span', '', "Swan River dynamic water system sandbox · multi-device live sync");
  liveBadge.append(liveDot, liveText);

  stage.append(baseImg, canvas, pinsLayer, liveBadge);
  container.append(stage);

  const pinNodes = new Map();
  let currentSpots = [];
  let activeSpotId = '';
  let highlightZone = '';
  let splashes = [];
  let previousClaims = new Map();

  // Create the 6 interactive spot buttons + callout hotzones (zero inline styles!)
  for (const spotId of Object.keys(MAP_SPOT_COORDS)) {
    const meta = MAP_SPOT_COORDS[spotId];
    const wrapper = el('div', `swan-pin-wrap swan-pin--${meta.badgeSide}`);
    wrapper.dataset.spot = spotId;
    wrapper.dataset.zone = meta.zone;
    wrapper.dataset.status = 'free';

    const btn = el('button', 'swan-pin-btn');
    btn.type = 'button';
    btn.dataset.spot = spotId;
    const pulse = el('span', 'swan-pin-pulse');
    pulse.setAttribute('aria-hidden', 'true');
    const core = el('span', 'swan-pin-core');
    const icon = el('span', 'swan-pin-icon', spotId.replace('spot-', ''));
    core.append(icon);
    btn.append(pulse, core);

    const tag = el('button', 'swan-pin-tag');
    tag.type = 'button';
    const tagCode = el('strong', 'swan-pin-tag-code', `Site ${spotId.replace('spot-', '')}`);
    const tagOwner = el('span', 'swan-pin-tag-owner', "Available");
    tag.append(tagCode, tagOwner);

    const handlePick = () => onSelectSpot(spotId);
    btn.addEventListener('click', handlePick);
    tag.addEventListener('click', handlePick);

    // Also add transparent click-target over the printed callout box on the illustration!
    const cardHotzone = el('button', 'swan-callout-hotzone');
    cardHotzone.type = 'button';
    cardHotzone.dataset.spot = spotId;
    cardHotzone.setAttribute('aria-label', `View or claim site ${spotId.replace('spot-', '')}`);
    cardHotzone.addEventListener('click', handlePick);

    wrapper.append(btn, tag);
    pinsLayer.append(cardHotzone, wrapper);
    pinNodes.set(spotId, {wrapper, btn, icon, tagCode, tagOwner, cardHotzone});
  }

  // Canvas 2D Living-Water Animation Engine
  const ctx = canvas.getContext('2d');
  const riverPath = buildPolyline(RIVER_WAYPOINTS);
  const streamParticles = Array.from({length: 32}, (_, idx) => ({
    offset: idx / 32,
    speed: 0.042 + (idx % 5) * 0.004,
    lateral: ((idx % 3) - 1) * 5.5,
    radius: 2.3 + (idx % 4) * 0.75
  }));
  const ringParticles = Array.from({length: 26}, (_, idx) => ({
    baseAngle: (Math.PI * 2 * idx) / 26,
    ring: idx % 3 === 0 ? 'outer' : 'inner',
    speed: idx % 3 === 0 ? 0.24 : 0.36,
    size: 2.0 + (idx % 3) * 0.65
  }));

  let rafId = 0;
  let running = false;
  const reducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

  function underBridgeAlpha(yPct) {
    for (const [y0, y1] of BRIDGE_BANDS) {
      if (yPct >= y0 && yPct <= y1) return 0.12;
    }
    return 1;
  }

  function drawArrowHead(x, y, angle, size, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = `rgba(235, 252, 255, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(size * 1.3, 0);
    ctx.lineTo(-size * 0.9, -size * 0.78);
    ctx.lineTo(-size * 0.45, 0);
    ctx.lineTo(-size * 0.9, size * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFrame(timestamp) {
    if (!ctx) return;
    const t = timestamp * 0.001;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Eco-zone gentle breathing glow rings
    for (const zone of ECO_ZONES) {
      const isFocused = (!highlightZone || highlightZone === zone.zone) || activeSpotId === zone.id;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.3 + zone.cx);
      const palette = ZONE_COLORS[zone.zone];
      const cx = (zone.cx / 100) * CANVAS_W;
      const cy = (zone.cy / 100) * CANVAS_H;
      const rx = (zone.rx / 100) * CANVAS_W * (1 + pulse * 0.05);
      const ry = (zone.ry / 100) * CANVAS_H * (1 + pulse * 0.05);

      ctx.save();
      ctx.globalAlpha = isFocused ? (0.45 + pulse * 0.4) : 0.18;
      ctx.fillStyle = palette.glow;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineWidth = activeSpotId === zone.id ? 3.2 : 2;
      ctx.setLineDash([8, 6]);
      ctx.lineDashOffset = -t * 16;
      ctx.strokeStyle = palette.stroke;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Swan River North -> South flowing stream droplets & directional chevrons
    for (let i = 0; i < streamParticles.length; i++) {
      const p = streamParticles[i];
      const prog = (p.offset + t * p.speed) % 1;
      const pos = riverPath.sample(prog);
      const bridgeFade = underBridgeAlpha(pos.yPct);
      const edgeFade = prog < 0.08 ? prog / 0.08 : prog > 0.92 ? (1 - prog) / 0.08 : 1;
      const alpha = 0.76 * bridgeFade * edgeFade;
      if (alpha <= 0.04) continue;

      const nx = Math.cos(pos.angle + Math.PI / 2) * p.lateral;
      const ny = Math.sin(pos.angle + Math.PI / 2) * p.lateral;
      const px = pos.x + nx;
      const py = pos.y + ny;

      // Glowing tail streak
      const tailX = px - Math.cos(pos.angle) * 14;
      const tailY = py - Math.sin(pos.angle) * 14;
      const grad = ctx.createLinearGradient(tailX, tailY, px, py);
      grad.addColorStop(0, 'rgba(165, 243, 252, 0)');
      grad.addColorStop(1, `rgba(224, 252, 255, ${alpha})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = p.radius * 1.35;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(px, py);
      ctx.stroke();

      if (i % 7 === 0) {
        drawArrowHead(px, py, pos.angle, 5.2, alpha * 0.92);
      } else {
        ctx.fillStyle = `rgba(240, 253, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Red Bird Plaza circular fountain circulation & concentric water shimmer
    const fcx = (FOUNTAIN.cx / 100) * CANVAS_W;
    const fcy = (FOUNTAIN.cy / 100) * CANVAS_H;
    const irx = (FOUNTAIN.innerRx / 100) * CANVAS_W;
    const iry = (FOUNTAIN.innerRy / 100) * CANVAS_H;
    const orx = (FOUNTAIN.outerRx / 100) * CANVAS_W;
    const ory = (FOUNTAIN.outerRy / 100) * CANVAS_H;

    for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
      const ripple = ((t * 0.38 + ringIdx * 0.5) % 1);
      ctx.save();
      ctx.strokeStyle = `rgba(210, 248, 255, ${(1 - ripple) * 0.38})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(fcx, fcy, irx * (0.45 + ripple * 0.62), iry * (0.45 + ripple * 0.62), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const rp of ringParticles) {
      const theta = rp.baseAngle + t * rp.speed;
      const rx = rp.ring === 'outer' ? orx : irx;
      const ry = rp.ring === 'outer' ? ory : iry;
      const x = fcx + Math.cos(theta) * rx;
      const y = fcy + Math.sin(theta) * ry;
      const shimmer = 0.42 + 0.38 * Math.sin(t * 3.2 + rp.baseAngle * 3);
      ctx.fillStyle = rp.ring === 'outer'
        ? `rgba(167, 243, 208, ${shimmer})`
        : `rgba(224, 248, 255, ${shimmer})`;
      ctx.beginPath();
      ctx.arc(x, y, rp.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Spot-claim splash / lock shockwave ripples
    splashes = splashes.filter(splash => {
      const age = Math.max(0, timestamp - splash.born) / 950;
      if (age >= 1) return false;
      const sx = (splash.x / 100) * CANVAS_W;
      const sy = (splash.y / 100) * CANVAS_H;
      const ease = 1 - Math.pow(1 - age, 3);
      ctx.save();
      ctx.strokeStyle = splash.color.replace('ALPHA', String((1 - age) * 0.9));
      ctx.lineWidth = 4 * (1 - age) + 1.2;
      ctx.beginPath();
      ctx.arc(sx, sy, 12 + ease * 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return true;
    });

    if (running && !reducedMotion()) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  }

  function startAnimation() {
    if (running) return;
    running = true;
    if (reducedMotion()) {
      drawFrame(performance.now());
      return;
    }
    rafId = window.requestAnimationFrame(drawFrame);
  }

  function stopAnimation() {
    running = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function triggerSplash(spotId, mine = false) {
    const coord = MAP_SPOT_COORDS[spotId];
    if (!coord) return;
    splashes.push({
      x: coord.x,
      y: coord.y,
      born: performance.now(),
      color: mine ? 'rgba(14, 165, 233, ALPHA)' : 'rgba(245, 158, 11, ALPHA)'
    });
    if (reducedMotion()) drawFrame(performance.now());
  }

  function updateSpots(spots = [], {selectedSpotId = '', connectionLabel = ''} = {}) {
    currentSpots = Array.isArray(spots) ? spots : [];
    if (selectedSpotId) activeSpotId = selectedSpotId;
    liveText.textContent = spots.some(s=>s.pending) ? 'Class map · Not live' : connectionLabel || 'Class map synced';

    for (const spot of currentSpots) {
      const ui = pinNodes.get(spot.id);
      if (!ui) continue;

      const prevOwner = previousClaims.get(spot.id) || '';
      const nextOwner = spot.claimed ? spot.holder_display : '';
      if (prevOwner !== nextOwner && nextOwner) {
        triggerSplash(spot.id, spot.is_mine);
      }
      previousClaims.set(spot.id, nextOwner);

      let status = spot.pending ? 'unknown' : 'free';
      if (spot.claimed) {
        if (spot.is_mine) status = spot.status === 'verified' ? 'mine-verified' : 'mine';
        else status = 'taken';
      }
      ui.wrapper.dataset.status = status;
      ui.wrapper.dataset.active = activeSpotId === spot.id ? 'true' : 'false';
      ui.cardHotzone.dataset.status = status;

      ui.tagCode.textContent = spot.code;
      if (status === 'unknown') {
        ui.icon.textContent = spot.id.replace('spot-', '');
        ui.tagOwner.textContent = 'Not verified';
        ui.btn.setAttribute('aria-label', spot.code+' '+spot.title+' · Not verified');
      } else if (status === 'free') {
        ui.icon.textContent = spot.id.replace('spot-', '');
        ui.tagOwner.textContent = "Free · tap to claim";
        ui.btn.setAttribute('aria-label', `${spot.code} ${spot.title}, currently free and available`);
      } else if (status === 'mine' || status === 'mine-verified') {
        ui.icon.textContent = '🚩';
        ui.tagOwner.textContent = status === 'mine-verified'
          ? `Locked · ${spot.holder_display}`
          : `Selected by this group · ${spot.holder_display}`;
        ui.btn.setAttribute('aria-label', `${spot.code} ${spot.title}, claimed by this group (${spot.holder_display})`);
      } else {
        ui.icon.textContent = '🔒';
        ui.tagOwner.textContent = `Taken · ${spot.holder_display}`;
        ui.btn.setAttribute('aria-label', `${spot.code} ${spot.title}, already claimed by ${spot.holder_display}, cannot be chosen again`);
      }
    }
  }

  function setZoneFilter(zone = '') {
    highlightZone = zone;
    for (const [spotId, ui] of pinNodes) {
      const meta = MAP_SPOT_COORDS[spotId];
      ui.wrapper.dataset.dimmed = zone && meta.zone !== zone ? 'true' : 'false';
    }
    if (reducedMotion()) drawFrame(performance.now());
  }

  function setSelectedSpot(spotId = '') {
    activeSpotId = spotId;
    for (const [id, ui] of pinNodes) {
      ui.wrapper.dataset.active = id === spotId ? 'true' : 'false';
    }
    if (reducedMotion()) drawFrame(performance.now());
  }

  return {
    updateSpots,
    setZoneFilter,
    setSelectedSpot,
    startAnimation,
    stopAnimation,
    triggerSplash
  };
}
