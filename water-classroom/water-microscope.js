import {createSpotSync} from './spot-sync.js?build=map12';
import {askClassroom} from './classroom-request.js?build=talk8';
import {buildPondSandboxSvg,buildStorySvg} from './visuals.js?build=gzbi1';
import {sampleIds, mountSamples, mountLab} from './field.js?build=talk8';
import {$, node, download, readJSON, writeJSON, storedToken} from './experiment-ui.js?build=gzbi1';

import {addPhotoFiles, renderPhotoGrid, openPhotoDialog} from './observation-photos.js?build=gzbi1';
import {
  WATER_TERMS,
  SAMPLE_INSPECTIONS,
  PART1_DETECTIVE_CLUES,
  DIMENSION_PUZZLE_ITEMS,
  BIOINDICATOR_STORY_SLIDES,
  POND_SANDBOX_REGIMES,
  PART2_CHECKS,
  MICROBES_GUIDE,
  PART3_QUIZ
} from './water-microbes-data.js?build=gzbi1';
import {createSwanRiverMap} from './water-river-map.js?build=map12';

const LEGACY_STORAGE_KEY = 'labmate.water_microscope.v1';
const STORAGE_PREFIX = 'labmate.water_microscope.v2.student.';
const CLIENT_ID_KEY = 'labmate.water_microscope.client_id';
const SVG_NS = 'http://www.w3.org/2000/svg';

function ensureClientId() {
  try {
    const existing = localStorage.getItem(CLIENT_ID_KEY);
    if (existing && /^[a-f0-9-]{36}$/i.test(existing)) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return crypto.randomUUID();
  }
}

const clientId = ensureClientId();
let accessToken = '';
let studentProfile = null;

const defaultLocalState = () => ({
  stage: 1,
  doneStages: {},
  lens: 'eye',
  openedClues: {},
  puzzleSolved: {},
  conjecture: '',
  p1CoachReply: '',
  storyIndex: 0,
  regime: 'balanced',
  p2Answers: {},
  activeMicrobe: 'paramecium',
  showAnnotations: true,
  visitedMicrobes: {paramecium: true},
  checkedFeatures: {},
  p3Answers: {},
  groupLabel: '',
  holderName: '',
  focusedSpotId: 'spot-2',
  zoneFilter: '',
  env: {
    matches_map: '现场核实与地图候选推测基本一致',
    turbidity: '微黄绿、有少量悬浮细屑',
    light: '连桥下光照较弱/阴湿',
    flow: '缓流岸边或转弯内侧沉积区',
    algae: '石面/台阶有明显绿色绒状或丝状藻附着',
    field_note: ''
  },
  hypothesis: {
    compare_spot_id: 'spot-4',
    question: '',
    predicted_organisms: '',
    reasoning: ''
  },
  p4CoachReply: '',
  photos: []
});

const state = defaultLocalState();
let activeStorageKey = '';
let progressSyncTimer = null;

function hydrateStudentState(saved) {
  const fresh = defaultLocalState();
  const merged = {...fresh, ...(saved || {})};
  merged.env = {...fresh.env, ...(saved?.env || {})};
  merged.hypothesis = {...fresh.hypothesis, ...(saved?.hypothesis || {})};
  if (!Array.isArray(merged.photos)) merged.photos = [];
  Object.assign(state, merged);
}

function saveLocal({syncServer = true} = {}) {
  if (!activeStorageKey) return;
  writeJSON(activeStorageKey, state);
  if (!syncServer || !studentProfile?.id) return;
  clearTimeout(progressSyncTimer);
  progressSyncTimer = setTimeout(() => {
    const {photos, ...serverSafe} = state;
    void apiRequest('/api/water/progress', {
      method: 'POST',
      body: {variant: 'card', state: serverSafe}
    }).catch(() => {});
  }, 350);
}

function svgEl(tag, attrs = {}) {
  const item = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) item.setAttribute(k, String(v));
  return item;
}

const SWAN_RIVER_SPOTS = [
  {
    id: 'spot-1',
    code: '点位1',
    title: '河道上游（候选）',
    zone: 'sediment',
    zone_label: '泥沙/沉积物较多（候选区）',
    landmark: '图书馆南侧上游缓流岸边',
    map_prediction: '靠近图书馆一侧的缓流/岸边，可能有泥沙沉积。',
    sampling_tip: '建议观察缓流岸边底质颜色，可吸取靠近表层沉积物上方的水层，留意勿吸入过多粗砂卡住盖玻片。'
  },
  {
    id: 'spot-2',
    code: '点位2',
    title: '连桥下缓流区（候选）',
    zone: 'algae',
    zone_label: '附着藻类/苔藓较多（候选区）',
    landmark: '第一座连桥下阴湿石面与岸边',
    map_prediction: '桥下光照较弱、流速较慢，石面或岸边可能附着较多藻类/苔藓。',
    sampling_tip: '建议观察桥下石块或护岸表面是否有绿色绒状/滑腻附着物，可用滴管贴近附着面吸取水样。'
  },
  {
    id: 'spot-3',
    code: '点位3',
    title: '中段转弯岸边（候选）',
    zone: 'sediment',
    zone_label: '泥沙/沉积物较多（候选区）',
    landmark: '第二座连桥南侧河道转弯内侧',
    map_prediction: '河道中段转弯处，流速减缓，内侧岸边或底部可能有较多泥沙/沉积物。',
    sampling_tip: '转弯内侧常积聚落叶碎屑与细泥，吸取碎屑边缘水滴更容易观察到底栖或食菌微生物。'
  },
  {
    id: 'spot-4',
    code: '点位4',
    title: '行政楼前下游（候选）',
    zone: 'clear',
    zone_label: '相对清澈水域（候选区）',
    landmark: '行政楼北侧开阔下游河面',
    map_prediction: '靠近行政楼的下游河段，河面较开阔、流动性较好，水体相对清澈。',
    sampling_tip: '观察能否清晰看到水下河床；开阔清水区生物密度可能较低，采样时可多备一份近岸表层水对比。'
  },
  {
    id: 'spot-5',
    code: '点位5',
    title: '红鸟广场环形水域（候选）',
    zone: 'clear',
    zone_label: '相对清澈水域（候选区）',
    landmark: '红鸟雕塑周围内圈循环水景',
    map_prediction: '红鸟雕塑周围的环形水域，水体循环流动、相对清澈，适合观察水质与水生生物。',
    sampling_tip: '人工循环水景与自然天鹅小河水体条件不同，非常适合与上游河道点位组做跨生境对照！'
  },
  {
    id: 'spot-6',
    code: '点位6',
    title: '红鸟广场外围浅水区（候选）',
    zone: 'algae',
    zone_label: '附着藻类/苔藓较多（候选区）',
    landmark: '红鸟广场东南侧外圈浅水台阶带',
    map_prediction: '广场外围的浅水带，水深较浅、光照充足，可能有较多附着藻类/苔藓（如石面、台阶边缘）。',
    sampling_tip: '阳光充足的浅水台阶边缘温度回升快，注意观察石缝与台阶边缘是否有丝状或片状藻类附着。'
  }
];

const variant='card';
const mapRound=new URLSearchParams(location.search).get('round')||'class';
const classKey='labmate.owner.'+variant+(mapRound==='class'?'':'.'+mapRound);
const record=readJSON(classKey)||{};
const sync = createSpotSync({
  spots: SWAN_RIVER_SPOTS, state, record, classKey,
  onUpdate: snapshot => applyServerSnapshot(snapshot),
  notify: (message, tone) => setMapToast(message, tone)
});
const ensureStudent=async()=>({profile:{id:'personal',name:'我',group:''}});
function logoutStudent(){}
function markExperimentVisited(){}

async function apiRequest(path,{body={}}={}){
  if(['/api/water/dialogue','/api/water/coach','/api/water/identify'].includes(path)){
    return askClassroom(path,body);
  }
  return sync.request(path, body);
}
function setupTerms() {
  const dl = $('glossary-list');
  dl.replaceChildren();
  for (const [title, desc] of Object.values(WATER_TERMS)) {
    dl.append(node('dt', '', title), node('dd', '', desc));
  }

  const dialog = $('glossary-dialog');
  $('open-glossary-btn').addEventListener('click', () => dialog.showModal());
  $('glossary-close-btn').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

  const drawer = $('term-drawer');
  $('term-drawer-close').addEventListener('click', () => { drawer.hidden = true; });

  document.addEventListener('click', event => {
    const btn = event.target.closest('.term');
    if (!btn) return;
    const entry = WATER_TERMS[btn.dataset.term];
    if (!entry) return;
    $('term-drawer-title').textContent = entry[0];
    $('term-drawer-text').textContent = entry[1];
    drawer.hidden = false;
  });
}

/* ==================== Stage Navigation ==================== */
let swanMap = null;

function setStage(stageNum, {scroll = true} = {}) {
  const num = [1, 2, 3, 4, 5].includes(Number(stageNum)) ? Number(stageNum) : 1;
  if (state.stage !== num && state.stage < 5) state.doneStages[state.stage] = true;
  state.stage = num;
  if (state.stage === 5) showSampleSite();
  if (state.stage !== 3) $('field-clip')?.pause();
  saveLocal();

  $('stage-progress-bar').dataset.progress = String(num);
  for (const tab of document.querySelectorAll('.stage-tab')) {
    const tNum = Number(tab.dataset.stage);
    if (tNum === num) tab.setAttribute('aria-current', 'step');
    else tab.removeAttribute('aria-current');
    tab.dataset.done = state.doneStages[tNum] ? 'true' : 'false';
  }
  for (const panel of document.querySelectorAll('.stage-panel')) {
    panel.hidden = Number(panel.dataset.panel) !== num;
  }

  if (swanMap) {
    if (num === 4) swanMap.startAnimation();
    else swanMap.stopAnimation();
  }
  if (scroll) $('workbench')?.scrollIntoView({behavior: 'smooth', block: 'start'});
}

/* ==================== Part 1: Two Beakers, Vote, Clues & 3D Toolbox ==================== */
function renderLens() {
  const spec = SAMPLE_INSPECTIONS[state.lens] || SAMPLE_INSPECTIONS.eye;
  $('beaker-stage').dataset.lens = spec.id;
  $('sample-a-obs').textContent = spec.sampleA;
  $('sample-b-obs').textContent = spec.sampleB;
  $('lens-question').textContent = '思考提示：' + spec.prompt;
  for (const btn of document.querySelectorAll('[data-lens]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.lens === spec.id));
  }
}

function renderVoteBoard(blindVotes) {
  if (!blindVotes) return;
  const total = Number(blindVotes.total) || 0;
  const a = Number(blindVotes.sample_a) || 0;
  const b = Number(blindVotes.sample_b) || 0;
  const u = Number(blindVotes.unsure) || 0;
  $('vote-total-label').textContent = total ? `投票已记录` : '等待第一台机器投票…';

  const pct = count => (total > 0 ? Math.round((count / total) * 100) : 0);
  $('bar-a').setAttribute('width', String(pct(a)));
  $('bar-b').setAttribute('width', String(pct(b)));
  $('bar-u').setAttribute('width', String(pct(u)));
  $('pct-a').textContent = `${a} (${pct(a)}%)`;
  $('pct-b').textContent = `${b} (${pct(b)}%)`;
  $('pct-u').textContent = `${u} (${pct(u)}%)`;

  const mine = blindVotes.my_vote?.choice || '';
  for (const btn of document.querySelectorAll('[data-vote]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.vote === mine));
  }
}

function renderDetectiveClues() {
  const host = $('clue-cards-host');
  host.replaceChildren();
  for (const clue of PART1_DETECTIVE_CLUES) {
    const isOpen = !!state.openedClues[clue.id];
    const card = node('article', 'clue-card');
    card.dataset.open = String(isOpen);
    card.append(
      node('span', 'badge-pill', clue.badge),
      node('h4', '', clue.frontTitle),
      node('p', 'muted-note', clue.frontPrompt)
    );
    const toggle = node('button', isOpen ? 'btn-ghost' : 'btn-secondary', isOpen ? '收起线索推理' : '翻转查看科学线索 →');
    toggle.type = 'button';
    toggle.addEventListener('click', () => {
      state.openedClues[clue.id] = !state.openedClues[clue.id];
      saveLocal();
      renderDetectiveClues();
    });
    card.append(toggle);
    if (isOpen) {
      const reveal = node('div', 'clue-reveal');
      reveal.append(node('strong', '', clue.backTitle), node('p', '', clue.backText));
      card.append(reveal);
    }
    host.append(card);
  }
}

function renderDimensionPuzzle() {
  const host = $('dimension-puzzle-host');
  host.replaceChildren();
  const dims = [
    ['physical', '物理'],
    ['chemical', '化学'],
    ['biological', '生物']
  ];
  let solvedCount = 0;
  for (const item of DIMENSION_PUZZLE_ITEMS) {
    const picked = state.puzzleSolved[item.id] || '';
    const solved = picked === item.answer;
    if (solved) solvedCount++;

    const row = node('div', 'puzzle-item');
    row.dataset.solved = String(solved);
    row.append(node('span', 'puzzle-item-title', item.text));

    const group = node('div', 'dim-btn-group');
    for (const [dimKey, dimLabel] of dims) {
      const btn = node('button', 'dim-btn', dimLabel);
      btn.type = 'button';
      btn.disabled = solved;
      if (picked === dimKey) btn.dataset.state = solved ? 'correct' : 'wrong';
      btn.addEventListener('click', () => {
        state.puzzleSolved[item.id] = dimKey;
        saveLocal();
        const fb = $('dimension-feedback');
        if (dimKey === item.answer) {
          fb.dataset.tone = 'ok';
          fb.textContent = `✓ 「${item.text}」属于${dimLabel}判断指标！`;
        } else {
          fb.dataset.tone = 'warn';
          fb.textContent = `再想想：${item.hint}`;
        }
        renderDimensionPuzzle();
      });
      group.append(btn);
    }
    row.append(group);
    host.append(row);
  }
  $('puzzle-progress').textContent = `已归位 ${solvedCount} / ${DIMENSION_PUZZLE_ITEMS.length}`;
}

/* ==================== Part 2: Story SVG Deck & Pond Sandbox ==================== */
function renderStorySlide() {
  const idx = Math.max(0, Math.min(BIOINDICATOR_STORY_SLIDES.length - 1, state.storyIndex));
  state.storyIndex = idx;
  const slide = BIOINDICATOR_STORY_SLIDES[idx];
  $('story-tag').textContent = slide.tag;
  $('story-headline').textContent = slide.headline;
  $('story-body').textContent = slide.body;
  $('story-visual').replaceChildren(buildStorySvg(slide.visual));
  $('story-prev').disabled = idx === 0;
  $('story-next').disabled = idx === BIOINDICATOR_STORY_SLIDES.length - 1;

  const dots = $('story-dots');
  dots.replaceChildren();
  BIOINDICATOR_STORY_SLIDES.forEach((s, i) => {
    const dot = node('button', 'story-dot');
    dot.type = 'button';
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-label', s.headline);
    dot.setAttribute('aria-selected', String(i === idx));
    dot.addEventListener('click', () => {
      state.storyIndex = i;
      saveLocal();
      renderStorySlide();
    });
    dots.append(dot);
  });
}

function renderPondSandbox() {
  const regime = POND_SANDBOX_REGIMES[state.regime] || POND_SANDBOX_REGIMES.balanced;
  for (const btn of document.querySelectorAll('[data-regime]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.regime === regime.id));
  }
  $('sandbox-pond-svg-host').replaceChildren(buildPondSandboxSvg(regime));
  $('sb-clarity').textContent = regime.clarityLabel;
  $('sb-species').textContent = regime.speciesCount;
  $('sb-density').textContent = regime.totalDensity;
  $('sb-do').textContent = regime.doTrend;
  $('sb-takeaway').textContent = regime.takeaway;
}

function renderQuestionCards(hostId, items, stateBucket) {
  const host = $(hostId);
  host.replaceChildren();
  for (const q of items) {
    const picked = state[stateBucket][q.id] || '';
    const solved = picked === q.correct;
    const card = node('article', 'check-card');
    card.append(node('strong', '', q.stem));

    const opts = node('div', 'check-options');
    for (const opt of q.options) {
      const btn = node('button', 'check-opt', opt.text);
      btn.type = 'button';
      btn.disabled = solved;
      if (picked === opt.id) btn.dataset.state = solved ? 'correct' : 'retry';
      btn.addEventListener('click', () => {
        state[stateBucket][q.id] = opt.id;
        saveLocal();
        renderQuestionCards(hostId, items, stateBucket);
      });
      opts.append(btn);
    }
    card.append(opts);

    if (picked) {
      const fb = node('p', 'feedback-box', solved ? q.explain : (q.hint || '再观察一下题干中的关键特征线索，换个角度想想！'));
      fb.dataset.tone = solved ? 'ok' : 'warn';
      card.append(fb);
    }
    host.append(card);
  }
}

/* ==================== Part 3: 8 Pond Microbes Detective Field Guide ==================== */
function renderMicrobesExplorer() {
  const active = MICROBES_GUIDE.find(m => m.id === state.activeMicrobe) || MICROBES_GUIDE[0];
  state.activeMicrobe = active.id;
  mountSamples(active.id);
  state.visitedMicrobes[active.id] = true;

  const grid = $('microbe-grid');
  grid.replaceChildren();
  for (const item of MICROBES_GUIDE) {
    const btn = node('button', 'microbe-thumb-btn');
    btn.type = 'button';
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(item.id === active.id));
    btn.dataset.visited = state.visitedMicrobes[item.id] ? 'true' : 'false';

    const img = node('img');
    img.src = item.photo;
    img.alt = item.name;
    img.loading = 'lazy';
    btn.append(img, node('strong', '', item.name), node('small', '', item.shortCue.split(' · ')[0]));
    btn.addEventListener('click', event => {
      if (event.isTrusted) document.querySelector('.sample-bar [aria-expanded="true"]')?.click();
      state.activeMicrobe = item.id;
      state.visitedMicrobes[item.id] = true;
      saveLocal();
      renderMicrobesExplorer();
    });
    btn.dataset.id = item.id;
    if (sampleIds[item.id]) btn.dataset.samples = '实拍';
    grid.append(btn);
  }

  const mainImg = $('microbe-img');
  mainImg.src = active.photo;
  mainImg.alt = active.photoAlt;
  $('microbe-motion-pill').textContent = active.motionBadge;
  $('microbe-category').textContent = `${active.category} · ${active.latin}`;
  $('microbe-title').textContent = active.name;
  $('microbe-seen-badge').textContent = `已探索 ${Object.keys(state.visitedMicrobes).length} / ${MICROBES_GUIDE.length}`;

  // Structural annotation SVG overlay + numbered legend
  const overlay = $('microbe-overlay-svg');
  const legend = $('microbe-annotation-legend');
  overlay.replaceChildren();
  legend.replaceChildren();
  $('toggle-annotations-btn').setAttribute('aria-pressed', String(state.showAnnotations));
  $('toggle-annotations-btn').textContent = state.showAnnotations ? '隐藏特征透视标注' : '显示特征透视标注';
  overlay.hidden = !state.showAnnotations;

  active.annotations.forEach((anno, index) => {
    const num = index + 1;
    overlay.append(
      svgEl('line', {x1: anno.x, y1: anno.y, x2: anno.tx, y2: anno.ty, class: 'anno-line'}),
      svgEl('circle', {cx: anno.x, cy: anno.y, r: 3.4, class: 'anno-target'}),
      svgEl('circle', {cx: anno.tx, cy: anno.ty, r: 3.8, class: 'anno-badge-circle'})
    );
    const label = svgEl('text', {x: anno.tx, y: anno.ty, class: 'anno-badge-num'});
    label.textContent = String(num);
    overlay.append(label);

    const li = node('li');
    li.append(node('span', 'anno-num-chip', String(num)), node('span', '', anno.label));
    legend.append(li);
  });

  // Feature observation checkboxes
  const chipsHost = $('microbe-feature-chips');
  chipsHost.replaceChildren();
  const checkedMap = state.checkedFeatures[active.id] || {};
  for (const feat of active.observeChips) {
    const pressed = !!checkedMap[feat];
    const chip = node('button', 'feature-chip', (pressed ? '✓ ' : '○ ') + feat);
    chip.type = 'button';
    chip.setAttribute('aria-pressed', String(pressed));
    chip.addEventListener('click', () => {
      if (!state.checkedFeatures[active.id]) state.checkedFeatures[active.id] = {};
      state.checkedFeatures[active.id][feat] = !pressed;
      saveLocal();
      renderMicrobesExplorer();
    });
    chipsHost.append(chip);
  }

  $('microbe-inspiration').textContent = active.waterInspiration;
  $('microbe-why').textContent = active.whyMechanism;
  $('microbe-boundary').textContent = active.boundaryTip;
}

/* ==================== Part 4: Multi-Machine Swan River Map & Hypothesis ==================== */
let latestServerSnapshot = null;
let clearSiteNotes;
let syncedSiteId = null;
let siteRevision = 0;

function showSampleSite() {
  const site = latestServerSnapshot?.my_claim;
  $('lab-site').textContent = site ? site.code + " · 本组水样" : "现场水样";
}

function setMapToast(message = '', tone = 'info') {
  const box = $('map-action-toast');
  box.textContent = message;
  box.dataset.tone = tone === 'warn' ? 'warn' : tone === 'ok' ? 'ok' : '';
}

function renderSelectedSpotCard() {
  const host = $('spot-action-card');
  host.replaceChildren();
  const spots = latestServerSnapshot?.spots || [];
  const spot = spots.find(s => s.id === state.focusedSpotId) || spots[0];
  if (!spot) {
    host.append(node('p', 'muted-small', '正在载入天鹅小河—红鸟广场候选点位…'));
    return;
  }

  const zoneChip = node('span', 'spot-zone-chip', spot.zone_label);
  zoneChip.dataset.zone = spot.zone;
  host.append(
    zoneChip,
    node('h3', '', `${spot.code} · ${spot.title}`),
    node('p', 'muted-small', `位置地标：${spot.landmark}`),
    node('p', '', `地图候选特征：${spot.map_prediction}`),
    node('p', 'muted-note', `采样提示：${spot.sampling_tip}`),
    node('p', 'verify-caution', '现场核实提醒：本图为公开资料与地形推测，泥沙、苔藓与清澈分布请到场观察核实！')
  );

  const mine = latestServerSnapshot.my_claim;
  if (spot.pending && !spot.claimed) {
    host.append(node('p','muted-small','未核实此点是否可选。请重新连接，或请已联网的电脑代选。'));
  } else if (!spot.claimed && mine && !mine.can_manage) {
    host.append(node('p', 'muted-note', `本组已选 ${mine.code}。仅认领设备可更换点位。`));
  } else if (!spot.claimed) {
    const claimBtn = node('button', 'btn-primary', mine
      ? `改选 ${spot.code}`
      : `认领 ${spot.code}（锁定给本组）`);
    if (mine) host.append(node('p', 'muted-note', '换点前请保存记录。改选成功后会清空旧点位的假设和照片。'));
    claimBtn.type = 'button';
    claimBtn.addEventListener('click', () => void claimSpot(spot.id));
    host.append(claimBtn);
  } else if (spot.is_mine) {
    const statusText = spot.status === 'verified'
      ? `✅ 本组（${spot.holder_display}）已确认现场记录并锁定假设`
      : `🚩 本组（${spot.holder_display}）当前已认领该点位`;
    host.append(node('p', 'badge-pill', statusText));
    if (!spot.can_manage) {
      host.append(node('p', 'muted-note', "你可以在本机记录实验。仅认领设备可释放或更换点位。"));
      return;
    }
    const releaseBtn = node('button', 'btn-ghost', spot.status === 'verified' ? '解锁并重新选择点位' : '释放该点位，换一个观察点');
    releaseBtn.type = 'button';
    releaseBtn.addEventListener('click', () => void releaseMySpot(spot.status === 'verified'));
    host.append(releaseBtn);
  } else {
    const lockedMsg = node('p', 'feedback-box', `🔒 该点位已被【${spot.holder_display}】抢先认领，其他机器不能重复选择。你可以将它选为下方假设的“跨生境对照参考点”！`);
    lockedMsg.dataset.tone = 'warn';
    host.append(lockedMsg);
  }
}

function renderClassRosterAndCompareOptions() {
  const spots = latestServerSnapshot?.spots || [];
  $('claimed-counter').textContent = !latestServerSnapshot?.synced ? (latestServerSnapshot?.copy ? '非实时' : '待核对') : `已认领 ${latestServerSnapshot?.claimed_count || 0} / ${spots.length || 6}`;
  $('round-label').textContent = `第 ${latestServerSnapshot?.round_number || 1} 轮课堂采样`;

  const ul = $('class-roster-list');
  ul.replaceChildren();
  for (const spot of spots) {
    const li = node('li', 'roster-row');
    const rowState = spot.pending && !spot.claimed ? 'unknown' : !spot.claimed ? 'free' : spot.is_mine ? 'mine' : 'taken';
    li.dataset.state = rowState;
    const left = node('span', '', `${spot.code} ${spot.title.replace('（候选）', '')}`);
    const rightText = spot.pending && !spot.claimed ? '待核对' : !spot.claimed
      ? '空闲可选'
      : spot.is_mine
        ? `🚩 本组 · ${spot.holder_display}${spot.status === 'verified' ? ' (已提假设)' : ''}`
        : `🔒 ${spot.holder_display}${spot.status === 'verified' ? ' (已提假设)' : ''}`;
    const right = node('span', 'roster-owner', rightText);
    li.append(left, right);
    li.addEventListener('click', () => {
      state.focusedSpotId = spot.id;
      swanMap?.setSelectedSpot(spot.id);
      renderSelectedSpotCard();
    });
    ul.append(li);
  }

  // Populate cross-habitat comparison dropdown
  const mySpot = latestServerSnapshot?.my_claim || null;
  const compareSelect = $('hyp-compare-select');
  const prevVal = state.hypothesis.compare_spot_id || compareSelect.value;
  compareSelect.replaceChildren();
  for (const spot of spots) {
    if (mySpot && spot.id === mySpot.id) continue;
    const peerNote = spot.pending && !spot.claimed ? ' — 待核对' : spot.claimed ? ` — 已由【${spot.holder_display}】认领，可跨组对比！` : ' — 当前暂未认领';
    const opt = node('option', '', `${spot.code} ${spot.title.replace('（候选）', '')}（${spot.zone_label.replace('（候选区）', '')}）${peerNote}`);
    opt.value = spot.id;
    compareSelect.append(opt);
  }
  if ([...compareSelect.options].some(o => o.value === prevVal)) {
    compareSelect.value = prevVal;
  } else if (compareSelect.options.length) {
    compareSelect.value = compareSelect.options[0].value;
    state.hypothesis.compare_spot_id = compareSelect.value;
  }

  // Update hypothesis header banner
  if (mySpot) {
    $('hyp-spot-banner').textContent = `当前本组锁定点位：${mySpot.code}「${mySpot.title}」（${mySpot.zone_label}） · 认领身份：${mySpot.holder_display}`;
    $('p4-lock-stamp').hidden = mySpot.status !== 'verified';
    $('handoff-summary-card').hidden = mySpot.status !== 'verified';
    if (mySpot.status === 'verified') {
      $('handoff-title').textContent = `${mySpot.code}「${mySpot.title.replace('（候选）', '')}」采样方案与假设已就位！`;
      $('handoff-summary-text').textContent = `研究问题：${state.hypothesis.question} ｜ 预测观察对象：${state.hypothesis.predicted_organisms || '待补充'}`;
    }
  } else {
    $('hyp-spot-banner').textContent = '尚未认领点位：请先在上方天鹅小河—红鸟广场动态地图中点击一个绿色空闲点位！';
    $('p4-lock-stamp').hidden = true;
    $('handoff-summary-card').hidden = true;
  }
}

function applyServerSnapshot(snapshot, {connectionLabel = ''} = {}) {
  if (!snapshot || !Array.isArray(snapshot.spots)) return;
  const previous = syncedSiteId;
  const current = snapshot.my_claim?.id;
  const myHolderId = latestServerSnapshot?.me?.holder_id || studentProfile?.id || clientId;
  latestServerSnapshot = {
    ...(latestServerSnapshot || {}),
    ...snapshot,
    me: snapshot.me || latestServerSnapshot?.me || {holder_id: myHolderId}
  };

  // Only a confirmed change of this group's claim invalidates the sample.
  // Offline snapshots and other groups' updates must leave the draft intact.
  if (snapshot.synced || snapshot.copy) {
    syncedSiteId = current;
    if (previous && previous !== current) {
      siteRevision++;
      clearSiteNotes();
    }
    if (current && current !== previous) state.focusedSpotId = current;
  }
  if (state.stage === 5) showSampleSite();

  renderVoteBoard(snapshot.blind_votes);
  swanMap?.updateSpots(snapshot.spots, {
    selectedSpotId: state.focusedSpotId,
    connectionLabel
  });
  renderSelectedSpotCard();
  renderClassRosterAndCompareOptions();
}

async function refreshWaterState() {
  try {
    const snap = await apiRequest('/api/water/state?variant=card');
    if (snap.me) {
      $('access-banner').hidden = !snap.me.requires_access_code;
      if (snap.me.profile_name && !state.holderName) {
        state.holderName = snap.me.profile_name;
        $('holder-name-input').value = state.holderName;
      }
    }
    applyServerSnapshot(snap);
  } catch (error) {
    setMapToast(error.message, 'warn');
  }
}

async function claimSpot(spotId) {
  state.groupLabel = $('group-label-input').value.trim();
  state.holderName = $('holder-name-input').value.trim();
  if (!/^[1-6]$/.test(state.groupLabel)) {
    setMapToast("请先在地图上方选择本组组号。", 'warn');
    $('group-label-input').focus();
    return;
  }
  saveLocal();
  try {
    const result = await apiRequest('/api/water/spots/claim', {
      method: 'POST',
      body: {
        spot_id: spotId,
        group_label: state.groupLabel,
        holder_name: state.holderName
      }
    });
    state.focusedSpotId = spotId;
    applyServerSnapshot(result);
    const claimed = result.spots?.find(s => s.id === spotId);
    setMapToast(`已成功为本组锁定 ${claimed?.code || spotId}「${claimed?.title || ''}」！`, 'ok');
  } catch (error) {
    if (error.data?.spots) applyServerSnapshot(error.data);
    setMapToast(error.message, 'warn');
  }
}

async function releaseMySpot(reopen = false) {
  if (!latestServerSnapshot?.my_claim?.can_manage) return;
  try {
    const result = await apiRequest('/api/water/spots/release', {
      method: 'POST',
      body: {reopen}
    });
    applyServerSnapshot(result);
    setMapToast('已释放原采样点位，现在可以在地图上重新挑选空闲候选点位。', 'info');
  } catch (error) {
    if (error.data?.spots) applyServerSnapshot(error.data);
    setMapToast(error.message, 'warn');
  }
}

/* ==================== Export Markdown Report ==================== */
function exportMarkdownSummary() {
  const mySpot = latestServerSnapshot?.my_claim;
  const lines = [
    '# 校园水体微观生态观察与显微镜水质检测 · 前四步探究档案',
    '',
    `- 小组 / 姓名：${[state.groupLabel, state.holderName].filter(Boolean).join(' · ') || '未填写'}`,
    `- 导出时间：${new Date().toLocaleString('zh-CN')}`,
    '',
    '## 1. 提出问题与初始猜想',
    `- 第一直觉盲投：${latestServerSnapshot?.blind_votes?.my_vote?.choice || '未记录'}`,
    `- 初始猜想：${state.conjecture || '未填写'}`,
    state.p1CoachReply ? `- Dr. Pipette 启发追问：${state.p1CoachReply}` : '',
    '',
    '## 2. 已探索的池塘常见生物图鉴',
    `- 已查看图鉴（${Object.keys(state.visitedMicrobes).length}/${MICROBES_GUIDE.length}）：${Object.keys(state.visitedMicrobes).map(id => MICROBES_GUIDE.find(m => m.id === id)?.name || id).join('、')}`,
    '',
    '## 3. 港科广红鸟广场—天鹅小河采样点与现场环境核实',
    `- 锁定观察点位：${mySpot ? `${mySpot.code} ${mySpot.title}（${mySpot.zone_label}）` : '尚未锁定'}`,
    `- 与地图推测对比：${state.env.matches_map}`,
    `- 水色与泥沙：${state.env.turbidity} ｜ 光照：${state.env.light} ｜ 水流：${state.env.flow} ｜ 附着藻类/苔藓：${state.env.algae}`,
    state.env.field_note ? `- 现场补充记录：${state.env.field_note}` : '',
    '',
    '## 4. 本组研究问题与假设',
    `- 跨生境对照参考点：${state.hypothesis.compare_spot_id}`,
    `- 研究问题：${state.hypothesis.question || '未填写'}`,
    `- 预测观察到的生物特征：${state.hypothesis.predicted_organisms || '未填写'}`,
    `- 生态与机理依据（为什么）：${state.hypothesis.reasoning || '未填写'}`,
    state.p4CoachReply ? `- Dr. Pipette 假设点评：${state.p4CoachReply}` : ''
  ].filter(Boolean);

  download(lines.join('\n'), '天鹅小河显微镜水质探究_前四步记录.md', 'text/markdown;charset=utf-8');
}

/* ==================== Bootstrap & Event Wiring ==================== */
async function init() {
  mountLab($('field-lab'), apiRequest, () => {
    state.doneStages ||= {};
    state.doneStages[5] = true;
    saveLocal();
    document.querySelector('.stage-tab[data-stage="5"]').dataset.done='true';
    $('tab-sub-5').textContent='已完成首次识别';
  });
  setupTerms();

  // Enforce 1-student-1-record login & isolated per-student storage
  try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch {}
  const me = await ensureStudent({redirect: true, next: '/water-microscope'});
  if (me?.profile) {
    studentProfile = me.profile;
    activeStorageKey = STORAGE_PREFIX + me.profile.id;
    const localSaved = readJSON(activeStorageKey);
    hydrateStudentState(localSaved);

    try {
      const initialSnap = await apiRequest('/api/water/state?variant=card');
      if (!localSaved && initialSnap?.my_progress) {
        hydrateStudentState(initialSnap.my_progress);
        writeJSON(activeStorageKey, state);
      }
    } catch {}

    const badge = $('student-badge');
    badge.textContent = '课堂版';
    badge.hidden = false;
    const switchBtn = $('switch-student-btn');
    if (switchBtn) {
      switchBtn.hidden = false;
      switchBtn.addEventListener('click', async () => {
        switchBtn.disabled = true;
        await logoutStudent({redirect: true, next: '/water-microscope'});
      });
    }
    markExperimentVisited('water-microscope', me.profile.id);
    if (!state.holderName) state.holderName = me.profile.name || '';
    if (!state.groupLabel && me.profile.group) state.groupLabel = me.profile.group;
  }

  // Access code form
  $('access-form').addEventListener('submit', async event => {
    event.preventDefault();
    const code = $('access-code-input').value.trim();
    if (!code) return;
    $('access-status').textContent = '正在核对邀请码…';
    try {
      const check = await fetch('/api/access', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code})
      });
      if (!check.ok) throw new Error('邀请码不正确，请与老师核对后重试。');
      accessToken = code;
      try { sessionStorage.setItem('labmate_trial_code', code); localStorage.setItem('labmate_trial_code', code); } catch {}
      $('access-banner').hidden = true;
      $('access-status').textContent = '';
      await refreshWaterState();
    } catch (err) {
      $('access-status').textContent = err.message;
    }
  });

  // Stage navigation buttons
  for (const tab of document.querySelectorAll('.stage-tab')) {
    tab.addEventListener('click', () => setStage(Number(tab.dataset.stage), {scroll: false}));
  }
  for (const gotoBtn of document.querySelectorAll('[data-goto-stage]')) {
    gotoBtn.addEventListener('click', () => setStage(Number(gotoBtn.dataset.gotoStage), {scroll: true}));
  }

  // Part 1 wiring
  for (const btn of document.querySelectorAll('[data-lens]')) {
    btn.addEventListener('click', () => {
      state.lens = btn.dataset.lens;
      saveLocal();
      renderLens();
    });
  }
  for (const btn of document.querySelectorAll('[data-vote]')) {
    btn.addEventListener('click', async () => {
      try {
        const snap = await apiRequest('/api/water/vote', {
          method: 'POST',
          body: {choice: btn.dataset.vote, reason: state.conjecture}
        });
        applyServerSnapshot(snap);
      } catch (err) {
        if (err.status === 401) $('access-banner').hidden = false;
      }
    });
  }

  $('p1-conjecture-input').value = state.conjecture;
  if (state.p1CoachReply) {
    const bubble = $('p1-coach-reply');
    bubble.replaceChildren(node('strong', '', 'Dr. Pipette 启发追问'), node('p', '', state.p1CoachReply));
    bubble.hidden = false;
  }
  $('p1-conjecture-input').addEventListener('input', e => {
    state.conjecture = e.target.value;
    saveLocal();
  });
  $('p1-ask-coach-btn').addEventListener('click', async () => {
    const btn = $('p1-ask-coach-btn');
    btn.disabled = true;
    btn.textContent = 'Dr. Pipette 正在思考…';
    try {
      const res = await apiRequest('/api/water/coach', {
        method: 'POST',
        body: {
          phase: 'part1_conjecture',
          choice: latestServerSnapshot?.blind_votes?.my_vote?.choice || '',
          conjecture: state.conjecture
        }
      });
      state.p1CoachReply = res.reply;
      saveLocal();
      const bubble = $('p1-coach-reply');
      bubble.replaceChildren(node('strong', '', 'Dr. Pipette 启发追问（不剧透答案）'), node('p', '', res.reply));
      bubble.hidden = false;
    } catch (err) {
      if (err.status === 401) $('access-banner').hidden = false;
      $('p1-coach-reply').hidden = false;
      $('p1-coach-reply').textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = '请 Dr. Pipette 追问启发';
    }
  });

  renderLens();
  renderDetectiveClues();
  renderDimensionPuzzle();

  // Part 2 wiring
  $('story-prev').addEventListener('click', () => { state.storyIndex--; saveLocal(); renderStorySlide(); });
  $('story-next').addEventListener('click', () => { state.storyIndex++; saveLocal(); renderStorySlide(); });
  for (const btn of document.querySelectorAll('[data-regime]')) {
    btn.addEventListener('click', () => {
      state.regime = btn.dataset.regime;
      saveLocal();
      renderPondSandbox();
    });
  }
  renderStorySlide();
  renderPondSandbox();
  renderQuestionCards('p2-checks-host', PART2_CHECKS, 'p2Answers');

  // Part 3 wiring
  $('toggle-annotations-btn').addEventListener('click', () => {
    state.showAnnotations = !state.showAnnotations;
    saveLocal();
    renderMicrobesExplorer();
  });
  renderMicrobesExplorer();
  renderQuestionCards('p3-quiz-host', PART3_QUIZ, 'p3Answers');

  // Part 4 wiring: Animated Swan River Map + Sync + Hypothesis
  $('holder-name-input').value = state.holderName;
  $('holder-name-input').addEventListener('input', e => { state.holderName = e.target.value; saveLocal(); });

  swanMap = createSwanRiverMap($('swan-river-map-host'), {
    onSelectSpot(spotId) {
      state.focusedSpotId = spotId;
      saveLocal();
      swanMap.setSelectedSpot(spotId);
      renderSelectedSpotCard();
    }
  });

  for (const pill of document.querySelectorAll('[data-zone-filter]')) {
    pill.addEventListener('click', () => {
      const z = pill.dataset.zoneFilter || '';
      state.zoneFilter = z;
      for (const p of document.querySelectorAll('[data-zone-filter]')) {
        p.setAttribute('aria-pressed', String((p.dataset.zoneFilter || '') === z));
      }
      swanMap.setZoneFilter(z);
    });
  }

  // Quick organism chips in Part 4
  const quickHost = $('organism-quick-chips');
  for (const m of MICROBES_GUIDE) {
    const chip = node('button', 'quick-chip', `+ ${m.name}`);
    chip.type = 'button';
    chip.addEventListener('click', () => {
      const cur = $('hyp-organisms-input').value.trim();
      if (!cur.includes(m.name)) {
        $('hyp-organisms-input').value = cur ? `${cur}、${m.name}` : m.name;
        state.hypothesis.predicted_organisms = $('hyp-organisms-input').value;
        saveLocal();
      }
    });
    quickHost.append(chip);
  }

  // Restore Part 4 form fields
  const envBindings = [
    ['env-matches-select', 'matches_map'],
    ['env-turbidity-select', 'turbidity'],
    ['env-light-select', 'light'],
    ['env-flow-select', 'flow'],
    ['env-algae-select', 'algae'],
    ['env-note-input', 'field_note']
  ];
  for (const [domId, key] of envBindings) {
    const input = $(domId);
    if (state.env[key]) input.value = state.env[key];
    input.addEventListener('input', () => { state.env[key] = input.value; saveLocal(); });
    input.addEventListener('change', () => { state.env[key] = input.value; saveLocal(); });
  }

  const hypBindings = [
    ['hyp-compare-select', 'compare_spot_id'],
    ['hyp-question-input', 'question'],
    ['hyp-organisms-input', 'predicted_organisms'],
    ['hyp-reasoning-input', 'reasoning']
  ];
  for (const [domId, key] of hypBindings) {
    const input = $(domId);
    if (state.hypothesis[key]) input.value = state.hypothesis[key];
    input.addEventListener('input', () => { state.hypothesis[key] = input.value; saveLocal(); });
    input.addEventListener('change', () => { state.hypothesis[key] = input.value; saveLocal(); });
  }

  // Field photo upload via existing observation-photos.js toolkit
  const refreshPhotos = () => {
    renderPhotoGrid($('field-photo-grid'), state.photos, {
      onOpen: openPhotoDialog,
      onRemove(target) {
        state.photos = state.photos.filter(p => p.id !== target.id);
        saveLocal();
        refreshPhotos();
      }
    });
  };
  refreshPhotos();
  clearSiteNotes = () => {
    const fresh = defaultLocalState();
    state.hypothesis = fresh.hypothesis;
    state.env = fresh.env;
    state.p4CoachReply = '';
    state.photos = [];
    for (const [id, key] of envBindings) $(id).value = state.env[key];
    for (const [id, key] of hypBindings) $(id).value = state.hypothesis[key];
    $('p4-coach-reply').hidden = true;
    $('p4-coach-reply').replaceChildren();
    $('p4-submit-status').textContent = '';
    $('field-photo-error').textContent = '';
    $('field-photo-input').value = '';
    refreshPhotos();
    for (const stage of [4, 5]) {
      delete state.doneStages[stage];
      document.querySelector(`.stage-tab[data-stage="${stage}"]`).dataset.done = 'false';
    }
    $('field-lab').dispatchEvent(new Event('lab-clear'));
    $('tab-sub-5').textContent='采样后 · 上传与追问';
    saveLocal({syncServer: false});
  };

  $('field-photo-input').addEventListener('change', async event => {
    const revision = siteRevision;
    const result = await addPhotoFiles(state.photos, event.target.files);
    if (revision !== siteRevision) return;
    state.photos = result.photos;
    $('field-photo-error').textContent = result.errors.join(' ');
    event.target.value = '';
    saveLocal();
    refreshPhotos();
  });

  if (state.p4CoachReply) {
    const bubble = $('p4-coach-reply');
    bubble.replaceChildren(node('strong', '', 'Dr. Pipette 假设教练反馈'), node('p', '', state.p4CoachReply));
    bubble.hidden = false;
  }

  $('p4-ask-coach-btn').addEventListener('click', async () => {
    const btn = $('p4-ask-coach-btn');
    const revision = siteRevision;
    btn.disabled = true;
    btn.textContent = 'Dr. Pipette 正在审阅逻辑…';
    try {
      const spotId = latestServerSnapshot?.my_claim?.id || state.focusedSpotId;
      const res = await apiRequest('/api/water/coach', {
        method: 'POST',
        body: {
          phase: 'part4_hypothesis',
          spot_id: spotId,
          compare_spot_id: state.hypothesis.compare_spot_id,
          env: state.env,
          question: state.hypothesis.question,
          predicted_organisms: state.hypothesis.predicted_organisms,
          reasoning: state.hypothesis.reasoning
        }
      });
      if (revision !== siteRevision) return;
      state.p4CoachReply = res.reply;
      saveLocal();
      const bubble = $('p4-coach-reply');
      bubble.replaceChildren(node('strong', '', 'Dr. Pipette 假设教练（引导思考，不代写答案）'), node('p', '', res.reply));
      bubble.hidden = false;
    } catch (err) {
      if (revision !== siteRevision) return;
      if (err.status === 401) $('access-banner').hidden = false;
      $('p4-submit-status').textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = '请 Dr. Pipette 点评假设逻辑';
    }
  });

  $('p4-lock-verify-btn').addEventListener('click', async () => {
    const status = $('p4-submit-status');
    status.classList.remove('error');
    const site = latestServerSnapshot?.my_claim;
    if (!site?.is_mine || !/^[1-6]$/.test($('group-label-input').value)) {
      status.classList.add('error');
      status.textContent = "请先选择组号并确认本组已认领采样点。";
      return;
    }
    const revision = siteRevision;
    status.textContent = "正在核对本组点位…";
    try {
      const snap = await apiRequest('/api/water/spots/verify', {
        method: 'POST',
        body: {spot_id: site.id, env: {...state.env}, hypothesis: {...state.hypothesis}}
      });
      if (revision !== siteRevision) return;
      applyServerSnapshot(snap);
      if (snap.my_claim?.id !== site.id || snap.my_claim.status !== 'verified') return;
      state.doneStages[4] = true;
      saveLocal();
      status.textContent = '✅ 已锁定本组假设。';
    } catch (err) {
      if (revision !== siteRevision) return;
      if (err.data?.spots) applyServerSnapshot(err.data);
      status.classList.add('error');
      status.textContent = err.message;
    }
  });

  $('export-notes-btn').addEventListener('click', exportMarkdownSummary);
  $('record-completion-btn').addEventListener('click', async () => {
    const btn = $('record-completion-btn');
    btn.disabled = true;
    try {
      saveLocal();
      btn.textContent = '✓ 已保存到本浏览器';
    } catch {
      btn.textContent = '请检查浏览器存储权限';
    }
  });

  if(location.pathname==='/observe') state.stage=5;
  setStage(state.stage, {scroll: false});
  if(location.pathname==='/observe') $('workbench').scrollIntoView({block:'start'});
  await refreshWaterState();
  void sync.start();
}

void init();
