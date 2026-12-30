// HKUST(GZ) · Red Bird Plaza & Swan Creek
const CANVAS_W = 1449;
const CANVAS_H = 1086;

// Calibrated from the 1449x1086 base illustration (% of width, % of height)
export const MAP_SPOT_COORDS = {
  'spot-1': {x: 55.1, y: 25.2, zone: 'sediment'},
  'spot-2': {x: 40.9, y: 34.0, zone: 'algae'},
  'spot-3': {x: 29.7, y: 51.2, zone: 'sediment'},
  'spot-4': {x: 35.2, y: 58.4, zone: 'clear'},
  'spot-5': {x: 26.0, y: 84.3, zone: 'clear'},
  'spot-6': {x: 40.3, y: 87.9, zone: 'algae'}
};

// North (Library) -> South (Administration Building) Swan Creek centerline waypoints (% coords)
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
  cy: 84.5,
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

// English names follow the printed field guide. Keep the original reservation IDs.
export const SWAN_RIVER_SPOTS = [
  ['Upstream','sediment','The bank just south of the Library',
    'Mud and sand may settle along the bank where the current slows.',
    'Look for fine sediment near the bank. Avoid disturbing the bottom.'],
  ['Under the Footbridge','algae','The shaded bank under the first footbridge',
    'The current slows beneath the bridge. Algae and moss may grow on stones along the bank.',
    'Look for green strands or mats on the damp stones.'],
  ['Midstream Bend','sediment','The inner bank beyond the second footbridge',
    'Mud and sand may collect on the inner bank or streambed as the current slows.',
    'Look for fine silt, fallen leaves and darker patches along the bend.'],
  ['Downstream Reach','clear','The open channel by the Administration Building',
    'The channel widens here. Better circulation may keep the water clearer.',
    'Can you see the streambed? Compare the current near the bank with the open channel.'],
  ['Circular Pool at the Plaza','clear','The pool around the Red Bird sculpture',
    'Water circulates around the sculpture. Check how far you can see into the pool and look for aquatic life.',
    'Compare the pool with the upstream sites along Swan Creek.'],
  ['Shallows at the Plaza','algae','The sunlit outer rim of the pool at Red Bird Plaza',
    'Look for algae and moss on stones and step edges in the shallow water.',
    'Check the edges of the steps for green strands or mats.']
].map(([title,zone,landmark,map_prediction,sampling_tip],i)=>({
  id:'spot-'+(i+1),code:'Site '+(i+1),title,zone,landmark,map_prediction,sampling_tip,
  zone_label:{sediment:'Mud and sediment',algae:'Algae and moss',clear:'Clearer water'}[zone]
}));

export function showSiteDetails(){
  const detail=document.getElementById('spot-action-card');
  if(!detail || !window.matchMedia?.('(max-width: 959px)').matches)return;
  const box=detail.getBoundingClientRect();
  if(box.top<0 || box.bottom>window.innerHeight)
    detail.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}

function siteState(spot){
  if(!spot || (spot.pending && !spot.claimed))return 'unknown';
  return !spot.claimed?'free':spot.is_mine?'mine':'taken';
}

export function siteRow(spot,selected,onSelect){
  const row=el('li','creek-row');
  const state=siteState(spot);
  const button=el('button','creek-row-pick');
  button.type='button';
  button.dataset.state=state;
  button.dataset.zone=spot.zone;
  button.dataset.spot=spot.id;
  button.setAttribute('aria-pressed',String(spot.id===selected));
  button.setAttribute('aria-controls','spot-action-card');
  const who=state==='unknown'?'Not verified':state==='free'?'Available':state==='mine'?'Your group':spot.holder_display;
  button.append(el('span','creek-num',spot.id.slice(-1)),el('span','creek-name',spot.title),el('span','creek-owner',who));
  button.addEventListener('click',()=>{
    onSelect(spot.id);
    showSiteDetails();
  });
  row.append(button);
  return row;
}

// The PDF artwork is 1449 × 1086. Its right margin housed a printed key.
// Use the left 1080 units for the live map, with a separate responsive key.
const WIDTH=1080;
const tones={sediment:'#88451e',algae:'#1f6b37',clear:'#05659c'};
// Pin centre, full label box and short label box in illustration coordinates.
const labels=[
  [799,266,[844,190,224],[409,161,324],'Upstream'],
  [593,368,[105,254,366],[31,271,344],'Footbridge'],
  [428,550,[44,445,294],[30,464,256],'Bend'],
  [511,636,[673,548,353],[626,592,435],'Downstream'],
  [378,913,[20,797,340],[22,785,264],'Pool'],
  [584,951,[687,860,358],[710,889,346],'Shallows']
];

const navy='#0c3346';
function shape(parent,tag,attrs={},text){
  const child=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))child.setAttribute(key,value);
  if(text!==undefined)child.textContent=text;
  parent.append(child);
  return child;
}
function lettering(parent,x,y,size,text,fill='white',anchor='middle',weight=700){
  return shape(parent,'text',{x,y,fill,'font-size':size,'font-weight':weight,'text-anchor':anchor},text);
}
function decorate(svg,small){
  const layer=shape(svg,'g',{'aria-hidden':true,'pointer-events':'none'});
  const gradient=shape(shape(layer,'defs'),'linearGradient',{id:'creek-shade',x1:0,x2:0,y1:0,y2:1});
  shape(gradient,'stop',{offset:'0%','stop-color':'#052a38','stop-opacity':'.94'});
  shape(gradient,'stop',{offset:'65%','stop-color':'#052a38','stop-opacity':'.66'});
  shape(gradient,'stop',{offset:'100%','stop-color':'#052a38','stop-opacity':'0'});
  shape(layer,'rect',{width:WIDTH,height:small?177:149,fill:'url(#creek-shade)'});
  lettering(layer,32,small?53:43,small?33:24,'HKUST(GZ)   /   ECOLOGICAL OBSERVATION MAP','#e4f4ef','start').setAttribute('letter-spacing',small?1:3);
  lettering(layer,30,small?122:104,small?55:53,'Red Bird Plaza & Swan Creek','white','start',800);
  lettering(layer,1013,53,36,'N');
  shape(layer,'path',{d:'M1013 61 L1037 124 L1013 110 L989 124 Z',fill:'white',stroke:navy,'stroke-width':3});
  const place=(x,y,w,name,dark=false)=>{
    const size=small?35:23, h=small?57:41;
    shape(layer,'rect',{x:x-w/2,y:y-h/2,width:w,height:h,rx:h/2,
      fill:dark?navy:'white',stroke:dark?'white':navy,'stroke-width':2.8});
    lettering(layer,x,y+size*.34,size,name,dark?'white':navy);
  };
  if(!small){
    place(792,149,146,'Library');
    place(695,318,185,'Swan Creek',true);
    place(484,737,352,'Administration Building');
    place(462,1000,222,'Red Bird Plaza');
  }else{
    place(841,174,183,'Library');
    place(449,1040,304,'Red Bird Plaza');
  }
}

function drawSite(layer,index,small){
  const [cx,cy,large,compact,shortName]=labels[index];
  const [x,y,w]=small?compact:large;
  const h=small?148:99;
  const left=x<cx, edge=left?x+w:x;
  const zone=MAP_SPOT_COORDS['spot-'+(index+1)].zone;
  const color=tones[zone];
  const line={x1:cx,y1:cy,x2:edge,y2:y+h*.52,'stroke-linecap':'round'};
  shape(layer,'line',{...line,stroke:'white','stroke-width':small?15:10});
  shape(layer,'line',{...line,stroke:color,'stroke-width':small?8:5});
  const radius=small?43:29;
  const ring=shape(layer,'circle',{cx,cy,r:radius+9,fill:navy,stroke:'white','stroke-width':4,opacity:0});
  shape(layer,'circle',{cx,cy,r:radius,fill:color,stroke:'white','stroke-width':small?7:5});
  lettering(layer,cx,cy+(small?18:12),small?52:34,index+1);
  const edgeBox=shape(layer,'rect',{x:x-2,y:y-2,width:w+4,height:h+4,rx:19,fill:'white',stroke:'white','stroke-width':3});
  shape(layer,'rect',{x,y,width:w,height:h,rx:16,fill:'white',stroke:color,'stroke-width':4});
  const divider=small?80:52;
  shape(layer,'path',{d:'M'+x+' '+(y+divider)+'v-'+(divider-16)+'q0 -16 16 -16h'+(w-32)+'q16 0 16 16v'+(divider-16)+'Z',fill:color});
  const title=lettering(layer,x+w/2,y+(small?55:35),small?45:index===4?23:25,shortName);
  const owner=lettering(layer,x+w/2,y+(small?129:84),small?39:23,'Checking…',navy);
  // Keep the whole callout clickable, including its text and white space.
  shape(layer,'rect',{x,y,width:w,height:h,fill:'white','fill-opacity':0});
  return {ring,edgeBox,title,owner,shortName};
}

export function createSwanRiverMap(container,{onSelectSpot=()=>{}}={}){
  container.replaceChildren();
  const stage=el('div','creek-frame');
  const baseImg=el('img','creek-art');
  baseImg.src='./media/swan-creek.webp';
  baseImg.width=CANVAS_W;
  baseImg.height=CANVAS_H;
  baseImg.alt='Swan Creek flows south from the Library past two footbridges to the pool at Red Bird Plaza.';
  baseImg.decoding='async';
  const canvas=el('canvas','creek-flow');
  canvas.width=CANVAS_W;
  canvas.height=CANVAS_H;
  canvas.setAttribute('aria-hidden','true');
  stage.append(baseImg,canvas);
  container.append(stage);
  const map=shape(stage,'svg',{viewBox:'0 0 '+WIDTH+' '+CANVAS_H,class:'creek-overlay',role:'group',
    'aria-label':'Red Bird Plaza and Swan Creek. Choose a numbered field site.',
    'font-family':'Arial, Helvetica, sans-serif'});
  const pinNodes=new Map();
  let activeSpotId='',highlightZone='',small;
  let splashes=[];
  const previousClaims=new Map();
  let currentSpots=[];
  function layout(width){
    if(!width || (width<540)===small)return;
    small=width<540;
    map.replaceChildren();
    pinNodes.clear();
    decorate(map,small);
    Object.keys(MAP_SPOT_COORDS).forEach((id,i)=>{
      const button=shape(map,'g',{class:'creek-pin',role:'button',tabindex:0,'data-spot':id,
        'aria-label':'Site '+(i+1),'aria-controls':'spot-action-card'});
      const parts=drawSite(button,i,small);
      const choose=()=>{ onSelectSpot(id); showSiteDetails(); };
      button.addEventListener('click',choose);
      button.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();choose();}
      });
      pinNodes.set(id,{button,...parts});
    });
    paint();
  }
  layout(stage.clientWidth || window.innerWidth || WIDTH);
  if(window.ResizeObserver){
    new window.ResizeObserver(([entry])=>layout(entry.contentRect.width)).observe(stage);
  }else{
    window.addEventListener('resize',()=>layout(stage.clientWidth));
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

    // 2. Swan Creek North -> South flowing stream droplets & directional chevrons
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

  function paint(){
    for(const [id,ui] of pinNodes){
      const spot=currentSpots.find(s=>s.id===id);
      const active=id===activeSpotId;
      const dim=highlightZone && MAP_SPOT_COORDS[id].zone!==highlightZone;
      const state=siteState(spot);
      const caption=state==='unknown'?'Unverified':state==='free'?'Available':
        state==='mine'?(small?'Yours':spot.holder_display+' (you)'):spot.holder_display;
      ui.owner.textContent=caption;
      ui.owner.setAttribute('fill',state==='free'?'#1c6136':state==='taken'?'#854122':navy);
      ui.title.textContent=small ? ui.shortName : (spot?.title || ui.shortName);
      ui.button.setAttribute('data-state',state);
      ui.button.setAttribute('aria-pressed',String(active));
      ui.button.setAttribute('aria-label',spot
        ? [spot.code,spot.title,spot.zone_label,state==='mine'?spot.holder_display+', your group':caption].join(', ') : 'Site '+id.slice(-1)+', checking availability');
      ui.button.setAttribute('opacity',dim?'.43':'1');
      ui.ring.setAttribute('opacity',active?'1':'0');
      ui.edgeBox.setAttribute('stroke',active?navy:'white');
      ui.edgeBox.setAttribute('stroke-width',active?'10':'3');
    }
  }
  function updateSpots(spots=[],{selectedSpotId=''}={}){
    currentSpots=Array.isArray(spots)?spots:[];
    if(selectedSpotId)activeSpotId=selectedSpotId;
    for(const spot of currentSpots){
      if(!pinNodes.has(spot.id))continue;
      const owner=spot.claimed?spot.holder_display:'';
      if(previousClaims.get(spot.id)!==owner && owner)triggerSplash(spot.id,spot.is_mine);
      previousClaims.set(spot.id,owner);
    }
    paint();
  }
  function setZoneFilter(zone=''){
    highlightZone=zone;
    paint();
    if(reducedMotion())drawFrame(performance.now());
  }
  function setSelectedSpot(id=''){
    activeSpotId=id;
    for(const row of document.querySelectorAll('.creek-row-pick'))
      row.setAttribute('aria-pressed',String(row.dataset.spot===id));
    paint();
    if(reducedMotion())drawFrame(performance.now());
  }
  return {updateSpots,setZoneFilter,setSelectedSpot,startAnimation,stopAnimation,triggerSplash};
}
