import {createSpotSync} from './spot-sync.js?build=spots1';
import {dimensionReply, recoverClues} from './p1-progress.js?build=dialogue4';
import {scenarioReply, recoverScenario, showShortAnswers} from './p2-progress.js?build=dialogue4';
import {designReply} from './p4-progress.js?build=dialogue3';
import {renderPractice,checkExampleReply,practiceMessage} from './p1-practice.js?build=gzbi6';
import {askClassroom} from './classroom-request.js?build=dialogue3';
import {buildPondSandboxSvg,buildStorySvg} from './visuals.js?build=gzbi1';
import {sampleIds, mountSamples, mountLab} from './field.js?build=gzbi1';
import {$, node, download, readJSON, writeJSON, storedToken} from './experiment-ui.js?build=gzbi1';

import {WATER_TERMS, SAMPLE_INSPECTIONS, POND_SANDBOX_REGIMES} from './water-microbes-data.js?build=gzbi1';
import {DIMENSION_LABELS, STARTER_DRILLS, REMEDIATION_DRILLS, CONCISE_MICROBES} from './water-guided-data.js?build=gzbi1';
import {createSwanRiverMap} from './water-river-map.js?build=clues1';

const LEGACY_STORAGE_KEY = 'labmate.water_microscope_guided.v1';
const STORAGE_PREFIX = 'labmate.water_microscope_guided.v2.student.';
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
let activeStorageKey = '';
let progressSyncTimer = null;

const VOTE_LABELS = {
  sample_a: '样本 A（较清澈）更干净',
  sample_b: '样本 B（较浑浊）生态更好',
  unsure: '光靠肉眼清澈度说不准'
};

const defaultState = () => ({
  stage: 1,
  doneStages: {},
  lens: 'eye',
  inspectedLenses: {eye: true, swirl: false, close: false},
  hasVoted: false,
  voteChoice: '',
  p1History: [],
  p1Practice: null,
  uncovered: {physical: false, chemical: false, biological: false},
  p1DialogueReady: false,
  drillQueue: STARTER_DRILLS.map(q => q.id),
  drillIndex: 0,
  drillAttempts: {},
  drillCompleted: false,
  p2IntroHistory: [
    {
      role: 'assistant',
      content: '假设昨晚一股有机污水流进小河，今早水又清了。对原来生活在这里的鱼和小虫，你有什么猜想？'
    }
  ],
  p2SandboxUnlocked: false,
  p2NeedsHint: false,
  p2SandboxExplored: false,
  regime: 'balanced',
  p2ReflectStep: 1,
  p2ReflectDone: false,
  p2ReflectHistory: [
    {
      role: 'assistant',
      content: '结合刚才拨动的沙盘情境③想一想：如果显微镜下一滴水里生物密密麻麻特别多，能说明水质一定更好吗？为什么？'
    }
  ],
  activeMicrobe: 'paramecium',
  showAnnotations: true,
  visitedMicrobes: {paramecium: true},
  openWhy: false,
  openPitfall: false,
  groupLabel: '',
  holderName: '',
  focusedSpotId: 'spot-2',
  zoneFilter: '',
  env: {
    turbidity: '微黄绿有细屑',
    light: '桥下阴湿缓流',
    algae: '石面有绿藻/苔藓附着'
  },
  designSlots: {
    target_organisms: '',
    prediction: '',
    reasoning: ''
  },
  p4History: [],
  siteDrafts: {},
  protocolGenerated: false,
  protocolChecks: {}
});

const ALL_DRILLS = new Map([
  ...STARTER_DRILLS,
  ...REMEDIATION_DRILLS.physical,
  ...REMEDIATION_DRILLS.chemical,
  ...REMEDIATION_DRILLS.biological
].map(item => [item.id, item]));

const state = defaultState();

function hydrateStudentState(saved) {
  const fresh = defaultState();
  const src = saved && typeof saved === 'object' ? saved : {};
  const merged = {...fresh, ...src};
  merged.uncovered = {
    physical: !!src.uncovered?.physical,
    chemical: !!src.uncovered?.chemical,
    biological: !!src.uncovered?.biological
  };
  const allThree = merged.uncovered.physical && merged.uncovered.chemical && merged.uncovered.biological;
  if (!allThree) {
    merged.p1DialogueReady = false;
    merged.drillCompleted = false;
  }
  if (!merged.hasVoted) {
    merged.uncovered = {physical: false, chemical: false, biological: false};
    merged.p1DialogueReady = false;
    merged.drillCompleted = false;
    merged.p1History = [];
    merged.p1Practice = null;
  }
  merged.env = {...fresh.env, ...(src.env || {})};
  merged.inspectedLenses = {
    eye: src.inspectedLenses?.eye !== false,
    swirl: !!src.inspectedLenses?.swirl,
    close: !!src.inspectedLenses?.close
  };
  merged.protocolChecks = src.protocolChecks && typeof src.protocolChecks === 'object' ? {...src.protocolChecks} : {};
  merged.designSlots = {...fresh.designSlots, ...(src.designSlots || {})};
  merged.visitedMicrobes = {...fresh.visitedMicrobes, ...(src.visitedMicrobes || {})};
  if (!Array.isArray(merged.drillQueue) || !merged.drillQueue.length) {
    merged.drillQueue = STARTER_DRILLS.map(q => q.id);
  }
  if (!Array.isArray(merged.p1History)) merged.p1History = [];
  if (!Array.isArray(merged.p2IntroHistory) || !merged.p2IntroHistory.length) {
    merged.p2IntroHistory = fresh.p2IntroHistory;
  }
  if (!Array.isArray(merged.p2ReflectHistory) || !merged.p2ReflectHistory.length) {
    merged.p2ReflectHistory = fresh.p2ReflectHistory;
  }
  if (!Array.isArray(merged.p4History)) merged.p4History = [];
  // Localize lesson prompts without changing students' answers or tutor replies.
  for(const key of ['p2IntroHistory','p2ReflectHistory']){
    if(merged[key]?.[0]?.role==='assistant' && fresh[key]?.[0]) merged[key][0]={...fresh[key][0]};
  }
  recoverClues(merged, english);
  recoverScenario(merged, english);
  // Existing sessions may still have extra mandatory reviews from the old quiz.
  merged.drillQueue = STARTER_DRILLS.map(q => q.id);
  if (merged.drillIndex >= merged.drillQueue.length && merged.p1DialogueReady) {
    merged.drillCompleted = true;
    merged.drillIndex = merged.drillQueue.length - 1;
  }
  Object.assign(state, merged);
}

function saveLocal({syncServer = true} = {}) {
  if (!activeStorageKey) return;
  writeJSON(activeStorageKey, state);
  if (!syncServer || !studentProfile?.id) return;
  clearTimeout(progressSyncTimer);
  progressSyncTimer = setTimeout(() => {
    void apiRequest('/api/water/progress', {
      method: 'POST',
      body: {variant: 'guided', state}
    }).catch(() => {});
  }, 260);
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

const english = document.documentElement.lang.startsWith('en');
const variant='guided';
const classKey='labmate.owner.'+variant;
const record=readJSON(classKey)||{};
const cachedSite=record.claim?.id;
const sync=createSpotSync({
  spots:SWAN_RIVER_SPOTS, state, record, classKey,
  onUpdate:applySnapshot, notify:setMapToast
});
const ensureStudent=async()=>({profile:{id:'personal',name:'我',group:''}});
function logoutStudent(){}
function markExperimentVisited(){}

async function apiRequest(path,{body={}}={}){
  if (path === '/api/water/dialogue') {
    const ask = (turn = body) => askClassroom(path, turn).catch(error => {
      if (!error.tutorUnavailable) throw error;
      return {failure:error};
    });
    if (body.mode === 'part1_dimensions') return dimensionReply(body, english, ask);
    if (body.mode === 'part2_intro' || body.mode === 'part2_reflection') return scenarioReply(body, english, ask);
    return ask();
  }
  if (path === '/api/water/coach' || path === '/api/water/identify') {
    return askClassroom(path,body);
  }
  return sync.request(path,body);
}
function renderChatLog(containerId, messages = []) {
  const host = $(containerId);
  host.replaceChildren();
  for (const msg of messages) {
    // Keep prior notes intact but hide premature rubric lists from older versions.
    if (containerId === 'p1-chat-log' && !state.p1DialogueReady && msg.role === 'assistant' && !msg.dialogue &&
        /物理.{0,16}化学|化学.{0,16}生物|physical.{0,24}chemical|chemical.{0,24}biological/i.test(msg.content)) continue;
    const isTutor = msg.role === 'assistant';
    const row = node('div', `chat-turn ${isTutor ? 'chat-turn--tutor' : 'chat-turn--student'}`);
    row.append(
      node('span', 'chat-speaker', isTutor ? (msg.note ? (english ? 'Field note' : '课堂提示') : msg.provider === '连接提示' ? '连接提示' : 'Dr. Pipette') : (studentProfile?.name || '我')),
      node('p', 'chat-text', msg.content)
    );
    host.append(row);
  }
  host.scrollTop = host.scrollHeight;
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

/* ==================== Stage Progression & Lock Rules ==================== */
let swanMap = null;
let gateNoticeTimer = null;

function isStageUnlocked(stageNum) {
  if (stageNum === 5) return isStageUnlocked(4) && record.claim?.status==='verified';
  if (stageNum <= 1) return true;
  if (stageNum === 2) return !!state.drillCompleted;
  if (stageNum === 3) return !!state.drillCompleted && !!state.p2ReflectDone;
  if (stageNum === 4) {
    return !!state.drillCompleted && !!state.p2ReflectDone && Object.keys(state.visitedMicrobes).length >= 3;
  }
  return false;
}

function showStageGateNotice(targetStage) {
  const box = $('stage-gate-notice');
  const reasons = {
    5: '请先在第 4 步确认实验方案，带回水样后就能上传显微照片或视频。',
    2: '请先完成当前「第 1 步」：投出第一直觉 → 在问答中提出三种不同的判断依据 → 完成特征归类小测，完成后立即解锁第 2 步！',
    3: '请先完成「第 2 步」：完成污水情景问答 → 拨动池塘沙盘 → 完成两句思辨对话，完成后立即解锁第 3 步！',
    4: '请先在「第 3 步」点击查看至少 3 种常见水生生物的特征卡，带着线索再去天鹅小河选点设计实验！'
  };
  box.textContent = reasons[targetStage] || '请先按顺序完成当前步骤的引导任务。';
  box.hidden = false;
  clearTimeout(gateNoticeTimer);
  gateNoticeTimer = setTimeout(() => { box.hidden = true; }, 5200);
  const activeCard = document.querySelector(`.stage-panel[data-panel="${state.stage}"] [data-step-focus="true"]`);
  activeCard?.scrollIntoView({behavior: 'smooth', block: 'center'});
}

function updateStageTabsUI() {
  const s2 = isStageUnlocked(2);
  const s3 = isStageUnlocked(3);
  const s4 = isStageUnlocked(4);
  const lockMap = {1: false, 2: !s2, 3: !s3, 4: !s4, 5: !isStageUnlocked(5)};
  $('to-lab').disabled=lockMap[5];
  $('lab-hint').textContent=lockMap[5]?'先确认实验方案，完成采样后再进入显微观察。':'请准备好本组的显微照片或视频。';
  $('tab-sub-5').textContent=lockMap[5]?'采样后解锁':state.doneStages?.[5]?'已完成首次识别':'上传照片或视频';
  const doneMap = {
    1: !!state.drillCompleted,
    2: !!state.p2ReflectDone,
    3: Object.keys(state.visitedMicrobes).length >= 3 && s3,
    5: !!state.doneStages?.[5],
    4: record.claim?.status === 'verified'
  };

  $('tab-sub-1').textContent = doneMap[1] ? '✓ 三角度与小测已完成' : '进行中 · 盲投推导';
  $('tab-sub-2').textContent = lockMap[2] ? '待完成第 1 步后解锁' : doneMap[2] ? '✓ 生物指示已完成' : '已解锁 · 情景推演';
  $('tab-sub-3').textContent = lockMap[3] ? '待完成第 2 步后解锁' : doneMap[3] ? `✓ 已浏览 ${Object.keys(state.visitedMicrobes).length}/8 种` : '已解锁 · 特征速记';
  $('tab-sub-4').textContent = lockMap[4] ? '待完成第 3 步后解锁' : doneMap[4] ? '✓ 已锁定出发方案' : '已解锁 · 抢点与猜想';

  for (const tab of document.querySelectorAll('.stage-tab')) {
    const tNum = Number(tab.dataset.stage);
    const locked = !!lockMap[tNum];
    tab.dataset.locked = String(locked);
    tab.dataset.done = doneMap[tNum] ? 'true' : 'false';
    if (tNum === state.stage) tab.setAttribute('aria-current', 'step');
    else tab.removeAttribute('aria-current');
  }
}

function setStage(stageNum, {scroll = true} = {}) {
  const requested = [1, 2, 3, 4, 5].includes(Number(stageNum)) ? Number(stageNum) : 1;
  if (!isStageUnlocked(requested)) {
    showStageGateNotice(requested);
    return;
  }
  $('stage-gate-notice').hidden = true;
  state.stage = requested;
  if (state.stage === 5) $('lab-site').textContent = record.claim ? SWAN_RIVER_SPOTS.find(s=>s.id===record.claim.id)?.code+' · 本组水样' : '现场水样';
  if (state.stage !== 3) $('field-clip')?.pause();
  saveLocal();

  $('stage-progress-bar').dataset.progress = String(requested);
  updateStageTabsUI();

  for (const panel of document.querySelectorAll('.stage-panel')) {
    panel.hidden = Number(panel.dataset.panel) !== requested;
  }
  if (swanMap) {
    if (requested === 4) swanMap.startAnimation();
    else swanMap.stopAnimation();
  }
  if (scroll) $('workbench')?.scrollIntoView({behavior: 'smooth', block: 'start'});
}

function setFocusState(el, mode) {
  if (!el) return;
  if (mode === 'focus') {
    el.dataset.stepFocus = 'true';
    delete el.dataset.stepDone;
  } else if (mode === 'done') {
    delete el.dataset.stepFocus;
    el.dataset.stepDone = 'true';
  } else {
    delete el.dataset.stepFocus;
    delete el.dataset.stepDone;
  }
}

/* ==================== PART 1: 3-Dimension Inspection -> Blind Vote -> Derive 3 Angles -> Quiz ==================== */
const LENS_BUTTON_LABELS = {
  eye: '① 看清澈度',
  swirl: '② 轻摇看悬浮物',
  close: '③ 读气味记录'
};

function inspectedLensCount() {
  return ['eye', 'swirl', 'close'].filter(k => !!state.inspectedLenses?.[k]).length;
}

function renderLens() {
  const spec = SAMPLE_INSPECTIONS[state.lens] || SAMPLE_INSPECTIONS.eye;
  if (!state.inspectedLenses || typeof state.inspectedLenses !== 'object') {
    state.inspectedLenses = {eye: true, swirl: false, close: false};
  }
  state.inspectedLenses[spec.id] = true;

  $('beaker-stage').dataset.lens = spec.id;
  $('sample-a-obs').textContent = spec.sampleA;
  $('sample-b-obs').textContent = spec.sampleB;

  for (const btn of document.querySelectorAll('.lens-dim-btn[data-lens]')) {
    const key = btn.dataset.lens;
    const visited = !!state.inspectedLenses[key];
    const active = key === spec.id;
    btn.setAttribute('aria-pressed', String(active));
    btn.dataset.visited = String(visited);
    btn.textContent = `${visited ? '✓ ' : ''}${LENS_BUTTON_LABELS[key] || btn.textContent}`;
  }

  const count = inspectedLensCount();
  const progressBadge = $('p1-lens-progress');
  if (progressBadge) {
    progressBadge.textContent = count >= 3 ? '✓ 3 / 3 个维度已全部检查' : `已检查 ${count} / 3 个维度`;
  }

  const missingLabels = ['eye', 'swirl', 'close']
    .filter(k => !state.inspectedLenses[k])
    .map(k => LENS_BUTTON_LABELS[k]);
  const clueEl = $('p1-lens-clue');
  if (clueEl) {
    clueEl.textContent = missingLabels.length
      ? '还可以观察「' + missingLabels.join('」「') + '」。'
      : '哪处差别最影响你的判断？请先投一票。';
  }
}

function renderVoteBoard(blindVotes) {
  if (!blindVotes) return;
  const total = Number(blindVotes.total) || 0;
  const a = Number(blindVotes.sample_a) || 0;
  const b = Number(blindVotes.sample_b) || 0;
  const u = Number(blindVotes.unsure) || 0;
  $('vote-total-label').textContent = total ? `投票已记录` : '等待投票…';
  const pct = c => (total > 0 ? Math.round((c / total) * 100) : 0);
  $('bar-a').setAttribute('width', String(pct(a)));
  $('bar-b').setAttribute('width', String(pct(b)));
  $('bar-u').setAttribute('width', String(pct(u)));
  $('pct-a').textContent = `${a} (${pct(a)}%)`;
  $('pct-b').textContent = `${b} (${pct(b)}%)`;
  $('pct-u').textContent = `${u} (${pct(u)}%)`;

  const mine = state.hasVoted ? (state.voteChoice || blindVotes.my_vote?.choice || '') : '';
  for (const btn of document.querySelectorAll('[data-vote]')) {
    btn.setAttribute('aria-pressed', String(Boolean(mine) && btn.dataset.vote === mine));
  }
}

function renderPart1({newlyDerived = [], scrollTarget = ''} = {}) {
  const litList = [];
  if (state.uncovered.physical) litList.push('✓ 物理角度');
  if (state.uncovered.chemical) litList.push('✓ 化学角度');
  if (state.uncovered.biological) litList.push('✓ 生物角度');

  const litCount = litList.length;
  const allThree = litCount === 3;
  if (!allThree) {
    state.p1DialogueReady = false;
    state.drillCompleted = false;
  } else if (allThree && state.hasVoted) {
    state.p1DialogueReady = true;
  }

  // Render 3 dynamic angle discovery chips (strictly unlit and unnamed until derived!)
  const slotHost = $('p1-discovery-slots');
  slotHost.replaceChildren();
  for (const label of litList) {
    const chip = node('span', 'slot-chip', label);
    chip.dataset.lit = 'true';
    slotHost.append(chip);
  }
  for (let i = litCount; i < 3; i++) {
    const chip = node('span', 'slot-chip', '○ 待发现');
    chip.dataset.lit = 'false';
    slotHost.append(chip);
  }
  $('p1-discovery-count').textContent = allThree
    ? '已推导出 3 / 3 个角度'
    : `已推导出 ${litCount} / 3 个角度`;

  const toast = $('p1-unlock-toast');
  toast.hidden = !newlyDerived.length;
  toast.textContent = allThree
    ? '三种判断依据都找到了。试试下方的归类小测吧。'
    : '刚才的回答提供了' + newlyDerived.join('、') + '的证据。';

  // Strict step-by-step visibility gating in Part 1
  const voteCard = $('p1-vote-card');
  const voteTag = $('p1-vote-step-tag');
  const chatCard = $('p1-dialogue-card');
  const chatTag = $('p1-chat-step-tag');
  const drillCard = $('p1-drill-section');
  const drillTag = $('p1-drill-step-tag');

  if (!state.hasVoted) {
    // Sub-step 1 active: ONLY Beakers + Blind Vote visible
    setFocusState(voteCard, 'focus');
    voteTag.textContent = '从这里开始';
    voteTag.dataset.done = 'false';
    chatCard.hidden = true;
    drillCard.hidden = true;

    const checkedDims = inspectedLensCount();
    $('p1-guide-bar').dataset.complete = 'false';
    $('p1-guide-kicker').textContent = '从这里开始 · 1/3';
    $('p1-guide-text').textContent = checkedDims < 3
      ? `切换三个观察角度，对比两杯水，再投出你的第一票。`
      : '已完成观察。选出你倾向的答案，再和导师讨论。';
    $('p1-step-pill-1').dataset.state = 'active';
    $('p1-step-pill-2').dataset.state = 'locked';
    $('p1-step-pill-3').dataset.state = 'locked';
    $('p1-footer-hint').textContent = `第 1 小步进行中：先检查 3 个观察维度（${checkedDims}/3），再投出第一直觉。`;
  } else if (!state.p1DialogueReady) {
    // Sub-step 2 active: Vote done, Dialogue visible, Downstream Quiz STRICTLY HIDDEN
    setFocusState(voteCard, 'done');
    voteTag.textContent = '✓ 已完成盲投';
    voteTag.dataset.done = 'true';

    chatCard.hidden = false;
    setFocusState(chatCard, 'focus');
    chatTag.textContent = '当前步骤';
    chatTag.dataset.done = 'false';
    $('p1-chat-form').hidden = false;
    $('p1-chat-done-banner').hidden = true;

    drillCard.hidden = true;
    renderChatLog('p1-chat-log', state.p1History);

    $('p1-guide-bar').dataset.complete = 'false';
    $('p1-guide-kicker').textContent = '当前任务 · 2/3';
    $('p1-guide-text').textContent = `你会用哪三种不同的证据比较两杯水？已经找到 ${litCount} 条，可以继续写想法，也可以做一道对比例题。`;
    $('p1-step-pill-1').dataset.state = 'done';
    $('p1-step-pill-2').dataset.state = 'active';
    $('p1-step-pill-3').dataset.state = 'locked';
    $('p1-footer-hint').textContent = `再找 ${3 - litCount} 条线索就能做小测。卡住时可以点「看个例子」。`;
  } else {
    // Sub-step 3 active (or all of Stage 1 done): All 3 angles derived -> Quiz NOW unlocks!
    setFocusState(voteCard, 'done');
    voteTag.textContent = '✓ 已完成盲投';
    voteTag.dataset.done = 'true';

    chatCard.hidden = false;
    setFocusState(chatCard, 'done');
    chatTag.textContent = '✓ 三角度已集齐';
    chatTag.dataset.done = 'true';
    $('p1-chat-form').hidden = true;
    $('p1-chat-done-banner').hidden = false;
    renderChatLog('p1-chat-log', state.p1History);

    drillCard.hidden = false;
    renderActiveDrill();

    $('p1-step-pill-1').dataset.state = 'done';
    $('p1-step-pill-2').dataset.state = 'done';

    if (!state.drillCompleted) {
      setFocusState(drillCard, 'focus');
      drillTag.textContent = '当前步骤';
      drillTag.dataset.done = 'false';
      $('p1-guide-bar').dataset.complete = 'false';
      $('p1-guide-kicker').textContent = '当前任务 · 3/3';
      $('p1-guide-text').textContent = '三个检测角度已全部推导出！请完成下方刚刚出现的「特征归类小测」，巩固无误后解锁第 2 步。';
      $('p1-step-pill-3').dataset.state = 'active';
      $('p1-footer-hint').textContent = '第 3 小步进行中：完成上方特征归类小测即可进入第 2 步。';
    } else {
      setFocusState(drillCard, 'done');
      drillTag.textContent = '✓ 小测已通关';
      drillTag.dataset.done = 'true';
      $('p1-guide-bar').dataset.complete = 'true';
      $('p1-guide-kicker').textContent = '第 1 步已完成';
      $('p1-guide-text').textContent = '物理、化学、生物三大检测角度已全部推导并巩固完成！点击下方按钮进入第 2 步。';
      $('p1-step-pill-3').dataset.state = 'done';
      $('p1-footer-hint').textContent = '✓ 第 1 步全部完成，可以进入第 2 步认识“生物指示”啦！';
    }
  }

  renderPractice(state,saveLocal);
  $('p1-next-stage-btn').disabled = !state.drillCompleted;
  updateStageTabsUI();

  if (scrollTarget === 'chat') {
    chatCard.scrollIntoView({behavior: 'smooth', block: 'center'});
    $('p1-chat-input')?.focus();
  } else if (scrollTarget === 'drill') {
    drillCard.scrollIntoView({behavior: 'smooth', block: 'center'});
  }
}

function renderActiveDrill() {
  const host = $('drill-active-box');
  host.replaceChildren();
  const total = state.drillQueue.length;
  const idx = Math.min(state.drillIndex, total - 1);
  state.drillIndex = Math.max(0, idx);

  if (state.drillCompleted) {
    $('drill-counter').textContent = `全部通关 (${total} / ${total})`;
    const doneBox = node('div', 'drill-explain-box');
    doneBox.dataset.kind = 'correct';
    doneBox.append(
      node('strong', '', '✓ 三道归类小测已完成。'),
      node('p', '', '点击下方按钮，进入第 2 步认识生物指示。')
    );
    const replayBtn = node('button', 'btn-ghost', '再练一遍归类题');
    replayBtn.type = 'button';
    replayBtn.addEventListener('click', () => {
      state.drillQueue = STARTER_DRILLS.map(q => q.id);
      state.drillIndex = 0;
      state.drillAttempts = {};
      state.drillCompleted = false;
      saveLocal();
      renderPart1();
    });
    host.append(doneBox, replayBtn);
    return;
  }

  const qId = state.drillQueue[state.drillIndex];
  const q = ALL_DRILLS.get(qId) || STARTER_DRILLS[0];
  $('drill-counter').textContent = `第 ${state.drillIndex + 1} / ${total} 题`;

  if (q.badge) {
    const row = node('div', 'drill-badge-row');
    row.append(node('span', 'rem-pill', `${q.badge} · 针对刚才易混点的强化练习`));
    host.append(row);
  }

  host.append(node('p', 'drill-stem', q.stem));

  const attempt = state.drillAttempts[q.id] || null;
  const choiceRow = node('div', 'drill-choice-row');
  for (const [dimKey, dimLabel] of Object.entries(DIMENSION_LABELS)) {
    const btn = node('button', 'drill-choice-btn', dimLabel);
    btn.type = 'button';
    btn.disabled = !!attempt;
    if (attempt) {
      if (dimKey === q.answer) btn.dataset.state = 'correct';
      else if (dimKey === attempt.picked) btn.dataset.state = 'wrong';
    }
    btn.addEventListener('click', () => {
      const correct = dimKey === q.answer;
      state.drillAttempts[q.id] = {picked: dimKey, correct};
      saveLocal();
      renderActiveDrill();
    });
    choiceRow.append(btn);
  }
  host.append(choiceRow);

  if (attempt) {
    const exp = node('div', 'drill-explain-box');
    exp.dataset.kind = attempt.correct ? 'correct' : 'wrong';
    if (attempt.correct) {
      exp.append(node('strong', '', '✓ 判断准确'), node('p', '', q.correctExplain));
    } else {
      const specificWhy = q.wrongExplain?.[attempt.picked] || '注意区分测量对象是物理状态、溶解化学成分还是活体生物。';
      exp.append(
        node('strong', '', `✗ 这里容易混淆（应归为：${DIMENSION_LABELS[q.answer]}）`),
        node('p', '', specificWhy),
        node('p', '', `正确判断思路：${q.correctExplain}`)
      );
      const extra = REMEDIATION_DRILLS[q.answer]?.[0];
      if (extra) {
        const review = node('details', 'review-example');
        review.append(node('summary', '', english ? 'Optional example' : '再看一道例题（可选）'),
          node('p', '', extra.stem), node('p', '', extra.correctExplain));
        exp.append(review);
      }
    }
    const isLast = state.drillIndex >= state.drillQueue.length - 1;
    const nextBtn = node('button', 'btn-primary', isLast ? '完成巩固小测，解锁第 2 步 ✓' : '下一题 →');
    nextBtn.type = 'button';
    nextBtn.addEventListener('click', () => {
      if (isLast) state.drillCompleted = true;
      else state.drillIndex++;
      saveLocal();
      renderPart1();
    });
    host.append(exp, nextBtn);
  }
}

/* ==================== PART 2: Sewage Q&A -> Pond Sandbox -> Short Reflection ==================== */
function renderPart2({scrollTarget = ''} = {}) {
  const introCard = $('p2-intro-card');
  const introBadge = $('p2-intro-badge');
  const sandboxCard = $('p2-sandbox-section');
  const sandboxTag = $('p2-sandbox-tag');
  const reflectCard = $('p2-reflect-section');
  const reflectBadge = $('p2-reflect-badge');

  renderChatLog('p2-intro-log', state.p2IntroHistory);
  $('p2-intro-form').hidden = !!state.p2SandboxUnlocked;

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

  renderChatLog('p2-reflect-log', state.p2ReflectHistory);
  $('p2-reflect-form').hidden = !!state.p2ReflectDone;
  showShortAnswers($('p2-intro-form'), state.p2NeedsHint && !state.p2SandboxUnlocked, english);
  showShortAnswers($('p2-reflect-form'), state.p2NeedsHint && state.p2SandboxExplored, english);

  if (!state.p2SandboxUnlocked) {
    setFocusState(introCard, 'focus');
    introBadge.textContent = '从这里开始';
    introBadge.dataset.done = 'false';
    sandboxCard.hidden = true;
    reflectCard.hidden = true;

    $('p2-guide-bar').dataset.complete = 'false';
    $('p2-guide-kicker').textContent = '从这里开始 · 1/3';
    $('p2-guide-text').textContent = '先回答下方「污水情景问题」，和导师一起推导出什么是“生物指示”后，开启互动池塘沙盘。';
    $('p2-step-pill-1').dataset.state = 'active';
    $('p2-step-pill-2').dataset.state = 'locked';
    $('p2-step-pill-3').dataset.state = 'locked';
    $('p2-footer-hint').textContent = '第 1 小步进行中：请先完成上方情景问答。';
  } else if (!state.p2SandboxExplored) {
    setFocusState(introCard, 'done');
    introBadge.textContent = '✓ 已引出生物指示';
    introBadge.dataset.done = 'true';

    sandboxCard.hidden = false;
    setFocusState(sandboxCard, 'focus');
    sandboxTag.textContent = '当前步骤';
    sandboxTag.dataset.done = 'false';
    $('p2-sandbox-cta-row').hidden = false;
    reflectCard.hidden = true;

    $('p2-guide-bar').dataset.complete = 'false';
    $('p2-guide-kicker').textContent = '当前任务 · 2/3';
    $('p2-guide-text').textContent = '点击下方沙盘的三种池塘环境按钮（毒物排入 / 自然清洁 / 富营养静水），观察生物群落变化后开启思辨对话。';
    $('p2-step-pill-1').dataset.state = 'done';
    $('p2-step-pill-2').dataset.state = 'active';
    $('p2-step-pill-3').dataset.state = 'locked';
    $('p2-footer-hint').textContent = '第 2 小步进行中：点击切换沙盘环境按钮后开启思辨问答。';
  } else {
    setFocusState(introCard, 'done');
    introBadge.textContent = '✓ 已引出生物指示';
    introBadge.dataset.done = 'true';

    sandboxCard.hidden = false;
    setFocusState(sandboxCard, 'done');
    sandboxTag.textContent = '✓ 已探索沙盘';
    sandboxTag.dataset.done = 'true';
    $('p2-sandbox-cta-row').hidden = true;

    reflectCard.hidden = false;
    $('p2-step-pill-1').dataset.state = 'done';
    $('p2-step-pill-2').dataset.state = 'done';

    if (!state.p2ReflectDone) {
      setFocusState(reflectCard, 'focus');
      reflectBadge.textContent = `当前步骤 · 思辨 ${state.p2ReflectStep} / 2`;
      reflectBadge.dataset.done = 'false';
      $('p2-guide-bar').dataset.complete = 'false';
      $('p2-guide-kicker').textContent = '当前任务 · 3/3';
      $('p2-guide-text').textContent = `完成下方两句简短思辨对话（当前第 ${state.p2ReflectStep}/2 问），完成后解锁 8 种常见水生生物速记卡。`;
      $('p2-step-pill-3').dataset.state = 'active';
      $('p2-footer-hint').textContent = `第 3 小步进行中：完成思辨问答（${state.p2ReflectStep}/2）即可进入第 3 步。`;
    } else {
      setFocusState(reflectCard, 'done');
      reflectBadge.textContent = '✓ 思辨完成';
      reflectBadge.dataset.done = 'true';
      $('p2-guide-bar').dataset.complete = 'true';
      $('p2-guide-kicker').textContent = '第 2 步已完成';
      $('p2-guide-text').textContent = '思辨已完成。点击下方进入第 3 步认识常见生物。';
      $('p2-step-pill-3').dataset.state = 'done';
      $('p2-footer-hint').textContent = '✓ 第 2 步全部完成，请点击按钮进入第 3 步！';
    }
  }

  $('p2-next-stage-btn').disabled = !state.p2ReflectDone;
  updateStageTabsUI();

  if (scrollTarget === 'sandbox') {
    sandboxCard.scrollIntoView({behavior: 'smooth', block: 'center'});
  } else if (scrollTarget === 'reflect') {
    reflectCard.scrollIntoView({behavior: 'smooth', block: 'center'});
    $('p2-reflect-input')?.focus();
  }
}

/* ==================== PART 3: Concise 8-Organism Flashcards ==================== */
function renderConciseMicrobes() {
  const active = CONCISE_MICROBES.find(m => m.id === state.activeMicrobe) || CONCISE_MICROBES[0];
  state.activeMicrobe = active.id;
  mountSamples(active.id);
  state.visitedMicrobes[active.id] = true;

  const grid = $('microbe-grid');
  grid.replaceChildren();
  for (const item of CONCISE_MICROBES) {
    const btn = node('button', 'microbe-thumb-btn');
    btn.type = 'button';
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(item.id === active.id));
    btn.dataset.visited = state.visitedMicrobes[item.id] ? 'true' : 'false';
    const img = node('img');
    img.src = item.photo;
    img.alt = item.name;
    img.loading = 'lazy';
    btn.append(img, node('strong', '', item.name));
    btn.addEventListener('click', event => {
      if (event.isTrusted) document.querySelector('.sample-bar [aria-expanded="true"]')?.click();
      state.activeMicrobe = item.id;
      state.visitedMicrobes[item.id] = true;
      state.openWhy = false;
      state.openPitfall = false;
      saveLocal();
      renderConciseMicrobes();
    });
    btn.dataset.id = item.id;
    if (sampleIds[item.id]) btn.dataset.samples = '实拍';
    grid.append(btn);
  }

  const seenCount = Object.keys(state.visitedMicrobes).length;
  const readyForStage4 = seenCount >= 3;

  $('microbe-img').src = active.photo;
  $('microbe-img').alt = active.name + '光学显微照片';
  $('microbe-motion-pill').textContent = active.motionBadge;
  $('microbe-title').textContent = `${active.name}（${active.latin}）`;
  $('microbe-tagline').textContent = active.tagline;
  $('microbe-seen-badge').textContent = `已浏览 ${seenCount} / ${CONCISE_MICROBES.length}`;

  if (!readyForStage4) {
    $('p3-guide-bar').dataset.complete = 'false';
    $('p3-guide-kicker').textContent = '当前任务';
    $('p3-guide-text').textContent = `点击下方不同生物头像浏览核心「形态特征 + 水质启发」（再浏览 ${3 - seenCount} 种即可解锁第 4 步采样选点）。`;
    $('p3-footer-hint').textContent = `还需点击浏览 ${3 - seenCount} 种生物即可解锁第 4 步。`;
  } else {
    $('p3-guide-bar').dataset.complete = 'true';
    $('p3-guide-kicker').textContent = '已达解锁条件';
    $('p3-guide-text').textContent = `已浏览 ${seenCount} / 8 种常见水生生物！你可继续查看其余生物图卡，或点击下方前往天鹅小河选点设计实验。`;
    $('p3-footer-hint').textContent = '✓ 已认识常见指示生物，可以进入第 4 步选点与实验设计啦！';
  }
  $('p3-next-stage-btn').disabled = !readyForStage4;
  updateStageTabsUI();

  const overlay = $('microbe-overlay-svg');
  const legend = $('microbe-annotation-legend');
  overlay.replaceChildren();
  legend.replaceChildren();
  $('toggle-annotations-btn').setAttribute('aria-pressed', String(state.showAnnotations));
  $('toggle-annotations-btn').textContent = state.showAnnotations ? '隐藏结构标注' : '显示结构标注';
  overlay.hidden = !state.showAnnotations;
  legend.hidden = !state.showAnnotations;

  active.annotations.forEach((anno, idx) => {
    const num = idx + 1;
    overlay.append(
      svgEl('line', {x1: anno.x, y1: anno.y, x2: anno.tx, y2: anno.ty, class: 'anno-line'}),
      svgEl('circle', {cx: anno.x, cy: anno.y, r: 3.4, class: 'anno-target'}),
      svgEl('circle', {cx: anno.tx, cy: anno.ty, r: 3.8, class: 'anno-badge-circle'})
    );
    const t = svgEl('text', {x: anno.tx, y: anno.ty, class: 'anno-badge-num'});
    t.textContent = String(num);
    overlay.append(t);

    const li = node('li');
    li.append(node('span', 'anno-num-chip', String(num)), node('span', '', anno.label));
    legend.append(li);
  });

  $('microbe-features-list').replaceChildren(...active.features.map(f => node('li', '', f)));
  $('microbe-inspirations-list').replaceChildren(...active.inspirations.map(i => node('li', '', i)));

  $('btn-toggle-why').setAttribute('aria-expanded', String(state.openWhy));
  $('btn-toggle-why').textContent = state.openWhy ? '收起“为什么能指示水质” ▲' : '为什么它可以指示水质？ ▼';
  $('drawer-why').hidden = !state.openWhy;
  $('microbe-why-text').textContent = active.whyDeep;

  $('btn-toggle-pitfall').setAttribute('aria-expanded', String(state.openPitfall));
  $('btn-toggle-pitfall').textContent = state.openPitfall ? '收起“显微镜防坑指南” ▲' : '显微镜观察防坑指南 ▼';
  $('drawer-pitfall').hidden = !state.openPitfall;
  $('microbe-pitfall-text').textContent = active.pitfallTip;
}

/* ==================== PART 4: Multi-Machine Swan River Map + Guided Design ==================== */
let latestSnapshot = null;
let sseSource = null;
let pollTimer = null;

function setMapToast(message = '', tone = 'info') {
  const box = $('map-action-toast');
  box.textContent = message;
  box.dataset.tone = tone === 'warn' ? 'warn' : tone === 'ok' ? 'ok' : '';
}

function syncMissionInputsFromSlots() {
  $('slot-target-input').value = state.designSlots.target_organisms || '';
  $('slot-prediction-input').value = state.designSlots.prediction || '';
  $('slot-reasoning-input').value = state.designSlots.reasoning || '';
  renderPart4DesignProgress();
}

function renderPart4DesignProgress() {
  const myClaim = latestSnapshot?.my_claim || null;
  const hasTarget = !!state.designSlots.target_organisms?.trim();
  const hasPred = !!state.designSlots.prediction?.trim();
  const hasReason = !!state.designSlots.reasoning?.trim();
  const allSlotsReady = hasTarget && hasPred && hasReason;
  const isVerified = myClaim?.status === 'verified';

  const setChip = (id, lit, litText, unlitText) => {
    const el = $(id);
    el.dataset.lit = String(lit);
    el.textContent = lit ? litText : unlitText;
  };
  setChip('p4-chip-target', hasTarget, '✓ 观察生物', '○ 观察生物');
  setChip('p4-chip-prediction', hasPred, '✓ 预测现象', '○ 预测现象');
  setChip('p4-chip-reasoning', hasReason, '✓ 推测原因', '○ 推测原因');

  const targetStr = state.designSlots.target_organisms || '';
  for (const card of document.querySelectorAll('.habitat-hint-card')) {
    const picked = !!card.dataset.orgName && targetStr.includes(card.dataset.orgName);
    card.dataset.selected = String(picked);
    const cue = card.querySelector('.habitat-pick-cue');
    if (cue) cue.textContent = picked ? '✓ 已选为目标' : '+ 带入对话';
  }

  $('p4-locked-hint').hidden = !!myClaim;
  $('p4-design-section').hidden = !myClaim;

  if (!myClaim) {
    setFocusState($('spot-action-card'), 'focus');
    $('p4-guide-bar').dataset.complete = 'false';
    $('p4-guide-kicker').textContent = '从这里开始 · 1/3';
    $('p4-guide-text').textContent = '先选择本组组号，在下方地图点一个绿色空闲点位，再点击「认领」按钮锁定给本组，认领后自动开启实验设计对话。';
    $('p4-step-pill-1').dataset.state = 'active';
    $('p4-step-pill-2').dataset.state = 'locked';
    $('p4-step-pill-3').dataset.state = 'locked';
  } else if (!allSlotsReady) {
    setFocusState($('spot-action-card'), 'done');
    setFocusState($('p4-dialogue-card'), 'focus');
    setFocusState($('p4-mission-card'), 'idle');
    $('p4-chat-step-tag').textContent = '当前步骤';
    $('p4-chat-step-tag').dataset.done = 'false';

    $('p4-guide-bar').dataset.complete = 'false';
    $('p4-guide-kicker').textContent = '当前任务 · 2/3';
    $('p4-guide-text').textContent = myClaim.code + ' · ' + designReply({slots:state.designSlots},null,english).reply;
    $('p4-step-pill-1').dataset.state = 'done';
    $('p4-step-pill-2').dataset.state = 'active';
    $('p4-step-pill-3').dataset.state = 'locked';
  } else if (!isVerified) {
    setFocusState($('spot-action-card'), 'done');
    setFocusState($('p4-dialogue-card'), 'done');
    setFocusState($('p4-mission-card'), 'focus');
    $('p4-chat-step-tag').textContent = '✓ 三要素已齐备';
    $('p4-chat-step-tag').dataset.done = 'true';

    $('p4-guide-bar').dataset.complete = 'false';
    $('p4-guide-kicker').textContent = '最后一步 · 3/3';
    $('p4-guide-text').textContent = '观察目标、预测与原因都已成型！核对下方「本组实验出发任务卡」，点击「确认问题与猜想，生成完整实验方案」。';
    $('p4-step-pill-1').dataset.state = 'done';
    $('p4-step-pill-2').dataset.state = 'done';
    $('p4-step-pill-3').dataset.state = 'active';
  } else {
    setFocusState($('spot-action-card'), 'done');
    setFocusState($('p4-dialogue-card'), 'done');
    setFocusState($('p4-mission-card'), 'done');
    $('p4-chat-step-tag').textContent = '✓ 三要素已齐备';
    $('p4-chat-step-tag').dataset.done = 'true';

    $('p4-guide-bar').dataset.complete = 'true';
    $('p4-guide-kicker').textContent = '实验方案已生成';
    $('p4-guide-text').textContent = `已锁定 ${myClaim.code} 并生成本组专属《完整实验执行方案》！请对照最下方 5 个步骤依次完成取样、制片与显微镜验证。`;
    $('p4-step-pill-1').dataset.state = 'done';
    $('p4-step-pill-2').dataset.state = 'done';
    $('p4-step-pill-3').dataset.state = 'done';
  }
  renderExperimentProtocol();
  updateStageTabsUI();
}

function buildProtocolData() {
  const myClaim = latestSnapshot?.my_claim || null;
  const targetStr = (state.designSlots.target_organisms || '').trim();
  const predStr = (state.designSlots.prediction || '').trim();
  const reasonStr = (state.designSlots.reasoning || '').trim();
  if (!myClaim || !targetStr || !predStr || !reasonStr) return null;

  const isLocked = myClaim.status === 'verified' || !!state.protocolGenerated;
  if (!isLocked) return null;

  let matchedMicrobes = CONCISE_MICROBES.filter(m =>
    targetStr.toLowerCase().includes(m.name.toLowerCase().replace(/s$/, '')) || (m.id === 'green-algae' && /pediastrum|scenedesmus|盘星藻|栅藻/i.test(targetStr))
  );
  if (!matchedMicrobes.length) {
    const fallbackByZone = {
      sediment: ['paramecium', 'vorticella'],
      algae: ['diatom', 'vorticella', 'spirogyra'],
      clear: ['diatom', 'green-algae', 'rotifer']
    }[myClaim.zone] || ['diatom', 'paramecium'];
    matchedMicrobes = CONCISE_MICROBES.filter(m => fallbackByZone.includes(m.id));
  }

  const fastSwimmers = matchedMicrobes.filter(m => ['paramecium', 'euglena', 'rotifer'].includes(m.id));
  const spots = latestSnapshot?.spots || [];
  const compareSpot = spots.find(s => s.id !== myClaim.id && s.zone !== myClaim.zone && s.claimed)
    || spots.find(s => s.id !== myClaim.id && s.zone !== myClaim.zone)
    || spots.find(s => s.id !== myClaim.id)
    || null;

  const groupIdentity = [state.groupLabel, state.holderName].filter(Boolean).join(' · ') || '本组实验台';
  const spotCleanTitle = myClaim.title.replace('（候选）', '');
  const compareDesc = compareSpot
    ? `${compareSpot.code}「${compareSpot.title.replace('（候选）', '')}」${compareSpot.claimed ? `（可与 ${compareSpot.holder_display} 交换数据）` : '（跨生境对照点）'}`
    : '相邻不同流速/光照分区的实验组';

  const microHabitatWhere = matchedMicrobes
    .map(m => `${m.name}（${m.likelyWhere.replace('最易出现在：', '')}）`)
    .join('；');

  const steps = [
    {
      key: 'step1_prep',
      title: '步骤一 · 器材清点、贴标与组内分工',
      duration: '约 2 分钟',
      bullets: [
        `容器贴标防混淆：准备洁净采样瓶 1 个，贴上「${myClaim.code} · ${groupIdentity}」标签，配专用巴氏滴管 2 支（不同采样点严禁混用滴管）。`,
        `显微镜台就位：检查光学显微镜（4×、10×、40× 物镜）、洁净载玻片 2 张、盖玻片 2 片、镊子、吸水纸${fastSwimmers.length ? `，并备好极少量脱脂棉纤维（专用于给高速游动的 ${fastSwimmers.map(m => m.name).join('、')} 减速）` : ''}。`,
        '明确组内分工：确定现场取水员、环境核实记录员与显微镜制片调焦员，回实验室后轮流观察核验。'
      ]
    },
    {
      key: 'step2_sample',
      title: `步骤二 · 前往 ${myClaim.code}「${spotCleanTitle}」现场核实与定点取样`,
      duration: '约 6 分钟',
      bullets: [
        `精准定位与环境三核对：抵达地标「${myClaim.landmark}」，先不搅动水体，肉眼核实现场真实情况是否与本组预期（${state.env.turbidity} ｜ ${state.env.light} ｜ ${state.env.algae}）一致并记录差异。`,
        `本点位取样要领：${myClaim.sampling_tip}`,
        `锁定【${targetStr}】的吸样微生境：用滴管重点贴近 ${microHabitatWhere} 吸取水样。`,
        '保活与防砂提醒：采样瓶上方留出约 1/3 空气防止返程缺氧；切勿猛戳河底吸入粗砂粒（粗砂会垫高盖玻片，导致高倍物镜无法对焦甚至压碎玻片）。'
      ]
    },
    {
      key: 'step3_slide',
      title: '步骤三 · 制作临时装片（防气泡与目标限速）',
      duration: '约 3 分钟',
      bullets: [
        `吸取高命中率水滴：将采样瓶静置约 30 秒，用滴管贴近瓶内${myClaim.zone === 'clear' ? '表层及细微悬浮颗粒处' : '微绿藻丝、植物碎屑或石面刮取物边缘'}吸取 1 滴水样，滴在载玻片中央。`,
        fastSwimmers.length
          ? `快游生物限速操作：在盖上盖玻片前，用镊子夹取 2～3 根极细的脱脂棉纤维轻轻搭在水滴中，将高速穿梭的 ${fastSwimmers.map(m => m.name).join('、')} 拦在视野小格内方便观察细节。`
          : '藻团拨散操作：若水滴中有缠结成团的绿色藻丝或碎屑，先用镊子尖轻轻拨开展平，避免叠成黑块透不过光。',
        '45° 缓放盖玻片：用镊子夹住盖玻片，先让一侧边缘接触水滴，呈 45° 角缓缓放平以排尽空气；若四周溢水过多，用吸水纸从盖玻片侧边轻吸（勿直接按压盖玻片）。'
      ]
    },
    {
      key: 'step4_observe',
      title: `步骤四 · 显微镜分级观察与【${targetStr}】特征核验`,
      duration: '约 15 分钟 · 核心环节',
      bullets: [
        '严格“先低倍、后高倍”：先转至 4× 或 10× 低倍镜，调粗/细准焦螺旋看清焦平面，按“之”字形路线慢移玻片全片搜寻；发现疑似目标后务必先移至【视野正中央】，再转 40× 高倍镜（此时严禁动粗准焦螺旋，仅微调细准焦螺旋与光圈！）。',
        '三秒排除假目标：① 边缘粗黑圆润、中间发亮的是【气泡】；② 原地无规则微微颤抖的小颗粒是【布朗运动碎屑】；③ 全视野微粒朝同一方向齐刷刷漂走是【盖玻片水流】——先看结构特征与自主运动，不急着下结论！'
      ],
      targetCards: matchedMicrobes.map(m => ({
        name: `${m.name}（${m.latin}）`,
        motion: m.motionBadge,
        features: m.features.join('；'),
        pitfall: m.pitfallTip
      }))
    },
    {
      key: 'step5_verify',
      title: '步骤五 · 证据记录、验证猜想与跨点位对比',
      duration: '约 5 分钟',
      bullets: [
        `采集客观证据：对准清晰目标拍摄至少 2 张显微照片（游动生物建议录 5 秒短视频），记录【${targetStr}】的数量等级（大量聚集 / 零星可见 / 连续 2 张装片均未发现），并记下视野里出现的其他生物。`,
        `检验本组出发猜想：对照你们的预测「${predStr}」与原因「${reasonStr}」——实测证据是支持、部分支持还是反驳了猜想？`,
        `跨生境对照与二次排查：与 ${compareDesc} 对比结果；若首张装片什么都没看到，先排查“是否只吸了表层纯清水”或“焦距停在盖玻片上表面”，吸取瓶底碎屑边缘再做第 2 张装片复核！`
      ]
    }
  ];

  return {
    groupIdentity,
    myClaim,
    spotCleanTitle,
    targetStr,
    predStr,
    reasonStr,
    compareDesc,
    steps
  };
}

function renderExperimentProtocol({scrollIntoView = false} = {}) {
  const card = $('p4-protocol-card');
  if (!card) return;
  const plan = buildProtocolData();
  if (!plan) {
    card.hidden = true;
    return;
  }
  card.hidden = false;

  const overview = $('protocol-overview-host');
  overview.replaceChildren();
  const tiles = [
    ['实验小组与成员', plan.groupIdentity, false],
    ['采样点位与具体地标', `${plan.myClaim.code} · ${plan.spotCleanTitle}（${plan.myClaim.landmark}）`, false],
    ['现场环境核对基准', `${state.env.turbidity} ｜ ${state.env.light} ｜ ${state.env.algae}`, false],
    ['推荐跨生境对照点位', plan.compareDesc, false],
    [
      '本组探究问题、预测与科学依据',
      `【重点寻找生物】${plan.targetStr}　｜　【预测现象】${plan.predStr}　｜　【推测原因】${plan.reasonStr}`,
      true
    ]
  ];
  for (const [label, val, wide] of tiles) {
    const box = node('div', wide ? 'protocol-meta-tile protocol-meta-tile--wide' : 'protocol-meta-tile');
    box.append(
      node('span', 'protocol-meta-label', label),
      node('p', 'protocol-meta-value', val)
    );
    overview.append(box);
  }

  const stepsHost = $('protocol-steps-host');
  stepsHost.replaceChildren();
  for (const step of plan.steps) {
    const checked = !!state.protocolChecks?.[step.key];
    const li = node('li', 'protocol-step-item');
    li.dataset.checked = String(checked);

    const top = node('div', 'protocol-step-top');
    const labelEl = node('label', 'protocol-check-label');
    const cb = node('input');
    cb.type = 'checkbox';
    cb.checked = checked;
    cb.addEventListener('change', () => {
      if (!state.protocolChecks) state.protocolChecks = {};
      state.protocolChecks[step.key] = cb.checked;
      li.dataset.checked = String(cb.checked);
      saveLocal();
    });
    labelEl.append(cb, node('span', '', step.title));
    top.append(labelEl, node('span', 'protocol-step-time', step.duration));
    li.append(top);

    const ul = node('ul', 'protocol-step-bullets');
    for (const b of step.bullets) {
      ul.append(node('li', '', b));
    }
    li.append(ul);

    if (step.targetCards?.length) {
      const grid = node('div', 'protocol-target-cards');
      for (const tc of step.targetCards) {
        const mini = node('div', 'protocol-target-mini');
        mini.append(
          node('strong', '', `目标辨认卡 · ${tc.name}（${tc.motion}）`),
          node('p', '', `核对形态：${tc.features}`),
          node('p', '', `防坑提醒：${tc.pitfall}`)
        );
        grid.append(mini);
      }
      li.append(grid);
    }

    stepsHost.append(li);
  }

  if (scrollIntoView) {
    card.scrollIntoView({behavior: 'smooth', block: 'start'});
  }
}

function renderSpotInspectorAndRoster() {
  const spots = latestSnapshot?.spots || [];
  const spot = spots.find(s => s.id === state.focusedSpotId) || spots[0];
  const host = $('spot-action-card');
  host.replaceChildren();

  if (spot) {
    const chip = node('span', 'spot-zone-chip', spot.zone_label);
    chip.dataset.zone = spot.zone;
    host.append(
      chip,
      node('h3', '', `${spot.code} · ${spot.title}`),
      node('p', 'muted-small', `地标：${spot.landmark}`),
      node('p', '', spot.map_prediction)
    );
    const ours = latestSnapshot?.my_claim;
    if (!spot.claimed && ours && !ours.can_manage) {
      host.append(node('p','muted-small',english ? 'Use the original device to change your site.' : '如需换点，请在原认领设备操作。'));
    } else if (!spot.claimed) {
      const btn = node('button', 'btn-primary', ours ? `改选 ${spot.code}（释放原点）` : `认领 ${spot.code}（锁定给本组）`);
      btn.type = 'button';
      btn.addEventListener('click', () => void claimSpot(spot.id));
      host.append(btn);
    } else if (spot.is_mine) {
      host.append(node('p', 'badge-pill', `本组已认领 · ${spot.holder_display}`));
      const rel = node('button', 'btn-ghost', '释放本组点位');
      rel.type = 'button';
      rel.addEventListener('click', () => void releaseSpot(spot.status === 'verified'));
      if (spot.can_manage) host.append(rel);
    } else {
      const warn = node('p', 'feedback-box', `已被【${spot.holder_display}】认领，不可重复选择。`);
      warn.dataset.tone = 'warn';
      host.append(warn);
    }
  }

  $('claimed-counter').textContent = `已认领 ${latestSnapshot?.claimed_count || 0} / ${spots.length || 6}`;
  $('round-label').textContent = `第 ${latestSnapshot?.round_number || 1} 轮课堂采样`;

  const ul = $('class-roster-list');
  ul.replaceChildren();
  for (const s of spots) {
    const li = node('li', 'roster-row');
    li.dataset.state = !s.claimed ? 'free' : s.is_mine ? 'mine' : 'taken';
    li.append(
      node('span', '', `${s.code} ${s.title.replace('（候选）', '')}`),
      node('span', 'roster-owner', !s.claimed ? '空闲可选' : s.is_mine ? `本组 · ${s.holder_display}` : `已锁 · ${s.holder_display}`)
    );
    li.addEventListener('click', () => {
      state.focusedSpotId = s.id;
      swanMap?.setSelectedSpot(s.id);
      renderSpotInspectorAndRoster();
    });
    ul.append(li);
  }

  const myClaim = latestSnapshot?.my_claim || null;
  if (myClaim) {
    $('mission-spot-line').textContent = `本组锁定采样点：${myClaim.code}「${myClaim.title.replace('（候选）', '')}」（${myClaim.holder_display}）`;
    $('p4-lock-stamp').hidden = myClaim.status !== 'verified';
    if (!state.p4History.length) {
      state.p4History = [{
        role: 'assistant',
        content: `已锁定 ${myClaim.code}「${myClaim.title.replace('（候选）', '')}」（${myClaim.zone_label.replace('（候选区）', '')}）！结合这里的微环境，待会儿上显微镜你们最希望重点寻找哪一两种生物？`
      }];
      renderChatLog('p4-chat-log', state.p4History);
    }
  } else {
    $('mission-spot-line').textContent = '采样点位：请先在上方天鹅小河地图点击绿色空闲点位认领';
    $('p4-lock-stamp').hidden = true;
  }

  renderPart4DesignProgress();
}

function applySnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.spots)) return;
  if (snapshot.synced) {
    const nextId = snapshot.my_claim?.id || '';
    const oldId = state.designSite ?? latestSnapshot?.my_claim?.id ?? cachedSite ?? '';
    if (oldId !== nextId) {
      switchDesign(nextId,oldId);
      if(nextId) state.focusedSpotId=nextId;
    }
    state.designSite=nextId;
    if (!snapshot.my_claim || snapshot.my_claim.status !== 'verified') state.protocolGenerated=false;
    if (state.stage===5 && !isStageUnlocked(5)) setStage(4,{scroll:false});
    updateStageTabsUI();
    saveLocal({syncServer:false});
  }
  latestSnapshot = {...(latestSnapshot || {}), ...snapshot};
  renderVoteBoard(snapshot.blind_votes);
  swanMap?.updateSpots(snapshot.spots, {selectedSpotId: state.focusedSpotId});
  renderSpotInspectorAndRoster();
}

async function refreshState() {
  try {
    const snap = await apiRequest('/api/water/state?variant=guided');
    if (snap.me) {
      $('access-banner').hidden = !snap.me.requires_access_code;
      if (snap.me.profile_name && !state.holderName) {
        state.holderName = snap.me.profile_name;
        $('holder-name-input').value = state.holderName;
      }
      if (snap.me.profile_group && !state.groupLabel) {
        state.groupLabel = snap.me.profile_group;
        $('group-label-input').value = state.groupLabel;
      }
    }
    applySnapshot(snap);
    return snap;
  } catch {
    $('sse-status-pill').dataset.sync = 'polling';
    return null;
  }
}

function mayLeaveSite() {
  if (!document.querySelector('.fl-frames img,.fl-log p')) return true;
  return window.confirm(english
    ? 'Save your photos and observation notes first. Switching sites clears this preview and its conversation. Continue?'
    : '换点会清空本次显微画面和识别对话。请先保存照片与问答记录。确认继续吗？');
}

function switchDesign(nextId,oldId) {
  if (oldId === nextId) return;
  state.siteDrafts ||= {};
  if (oldId) state.siteDrafts[oldId] = {history: state.p4History, slots: state.designSlots, env: state.env};
  const draft = state.siteDrafts[nextId];
  const fresh = defaultState();
  state.p4History = draft ? [...draft.history] : [];
  state.designSlots = draft ? {...draft.slots} : fresh.designSlots;
  state.env = draft ? {...draft.env} : fresh.env;
  for (const key of ['turbidity','light','algae']) $('env-'+key+'-select').value = state.env[key];
  state.protocolGenerated = false;
  state.protocolChecks = {};
  if (state.doneStages) delete state.doneStages[5];
  $('p4-chat-input').value = '';
  $('p4-submit-status').textContent = '';
  $('field-lab').dispatchEvent(new Event('lab-clear'));
  renderChatLog('p4-chat-log', state.p4History);
  syncMissionInputsFromSlots();
}

async function claimSpot(spotId) {
  if (latestSnapshot?.my_claim && !mayLeaveSite()) return;
  state.groupLabel = $('group-label-input').value.trim();
  state.holderName = $('holder-name-input').value.trim();
  if (!state.groupLabel) {
    setMapToast(english ? 'Choose your group first.' : '请先在地图上方选择本组组号。', 'warn');
    $('group-label-input').focus();
    return;
  }
  saveLocal();
  try {
    const res = await apiRequest('/api/water/spots/claim', {
      method: 'POST',
      body: {spot_id: spotId, group_label: state.groupLabel, holder_name: state.holderName}
    });
    state.focusedSpotId = spotId;
    const sp = res.my_claim;
    applySnapshot(res);
    setMapToast(`已认领 ${sp?.code || spotId}！下方实验设计对话已开启 ↓`, 'ok');
    $('p4-design-section')?.scrollIntoView({behavior: 'smooth', block: 'center'});
    $('p4-chat-input')?.focus();
  } catch (err) {
    if (err.status === 401) $('access-banner').hidden = false;
    if (err.data?.spots) applySnapshot(err.data);
    setMapToast(err.message, 'warn');
  }
}

async function releaseSpot(reopen = false) {
  if (!mayLeaveSite()) return;
  try {
    const res = await apiRequest('/api/water/spots/release', {method: 'POST', body: {reopen}});
    applySnapshot(res);
    setMapToast(english ? 'Site released. You can now choose another site.' : '已释放点位，可在地图上重新认领其他空闲点位。','info');
  } catch (err) {
    if (err.data?.spots) applySnapshot(err.data);
    setMapToast(err.message, 'warn');
  }
}

function exportGuidedMarkdown() {
  const plan = buildProtocolData();
  const mySpot = latestSnapshot?.my_claim;
  const lines = [
    '# 校园水体微观生态观察 × 显微镜水质检测 · 本组完整实验执行方案',
    '',
    `- **实验小组与成员**：${[state.groupLabel, state.holderName].filter(Boolean).join(' · ') || '未填写'}`,
    `- **认领采样点位**：${mySpot ? `${mySpot.code} · ${mySpot.title}（${mySpot.landmark}）` : '尚未认领'}`,
    `- **现场环境核对基准**：${state.env.turbidity} ｜ ${state.env.light} ｜ ${state.env.algae}`,
    plan ? `- **推荐跨生境对照点位**：${plan.compareDesc}` : '',
    '',
    '## 一、出发前核心研究问题与猜想',
    `1. **重点寻找的指示生物**：${state.designSlots.target_organisms || '待补充'}`,
    `2. **实验前预测现象**：${state.designSlots.prediction || '待补充'}`,
    `3. **科学推理依据（为什么）**：${state.designSlots.reasoning || '待补充'}`
  ].filter(Boolean);

  if (plan) {
    lines.push('', '## 二、分步实验操作指南（按顺序勾选执行）');
    for (const step of plan.steps) {
      const doneMark = state.protocolChecks?.[step.key] ? '[x]' : '[ ]';
      lines.push('', `### ${doneMark} ${step.title}（${step.duration}）`);
      for (const b of step.bullets) {
        lines.push(`- ${b}`);
      }
      if (step.targetCards?.length) {
        for (const tc of step.targetCards) {
          lines.push(`  - **${tc.name}（${tc.motion}）**`);
          lines.push(`    - 核对形态：${tc.features}`);
          lines.push(`    - 防坑提醒：${tc.pitfall}`);
        }
      }
    }
  }

  download(lines.join('\n'), `天鹅小河显微镜完整实验方案_${state.holderName || '本组'}.md`, 'text/markdown;charset=utf-8');
}

async function resetCurrentStudentRecord() {
  if (!studentProfile?.id) return;
  const ok = window.confirm(english
    ? 'Clear the answers and progress on this device? Your group keeps its site. Release it separately on the map.'
    : '清空本机问答和学习进度？本组的采样点将保留。如需释放，请在地图上单独操作。');
  if (!ok) return;
  try {
    const snap = await apiRequest('/api/water/progress', {
      method: 'POST',
      body: {variant: 'guided', reset: true, release_spot: false}
    });
    try { localStorage.removeItem(activeStorageKey); } catch {}
    hydrateStudentState(null);
    state.holderName = studentProfile.name || '';
    state.groupLabel = snap.my_claim ? $('group-label-input').value : '';
    state.designSite = snap.my_claim?.id || '';
    $('group-label-input').value = state.groupLabel;
    $('holder-name-input').value = state.holderName;
    syncMissionInputsFromSlots();
    renderLens();
    renderPart1();
    renderPart2();
    renderConciseMicrobes();
    renderChatLog('p4-chat-log', state.p4History);
    $('field-lab').dispatchEvent(new Event('lab-clear'));
    setStage(1, {scroll: true});
    applySnapshot(snap);
  } catch (err) {
    window.alert(err.message);
  }
}

/* ==================== Bootstrap ==================== */
async function init() {
  mountLab($('field-lab'), apiRequest, () => {
    state.doneStages ||= {};
    state.doneStages[5] = true;
    saveLocal();
    document.querySelector('.stage-tab[data-stage="5"]').dataset.done='true';
    $('tab-sub-5').textContent='已完成首次识别';
  });
  setupTerms();

  // Purge legacy unscoped browser-global key so cross-student leakage can NEVER occur
  try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch {}

  // Enforce strict 1-student-1-record authentication
  const me = await ensureStudent({redirect: true, next: '/water-microscope-guided'});
  if (!me?.profile) return;

  studentProfile = me.profile;
  activeStorageKey = STORAGE_PREFIX + me.profile.id;
  markExperimentVisited('water-microscope-guided', me.profile.id);

  const badge = $('student-badge');
  badge.textContent = '课堂版';
  badge.hidden = false;

  const switchBtn = $('switch-student-btn');
  switchBtn.hidden = false;
  switchBtn.addEventListener('click', async () => {
    switchBtn.disabled = true;
    await logoutStudent({redirect: true, next: '/water-microscope-guided'});
  });

  const resetBtn = $('reset-student-btn');
  resetBtn.hidden = false;
  resetBtn.addEventListener('click', () => void resetCurrentStudentRecord());

  // Load isolated record ONLY for this specific studentProfile.id
  const localSaved = readJSON(activeStorageKey);
  const initialSnap = await apiRequest('/api/water/state?variant=guided').catch(() => null);
  if (localSaved) {
    hydrateStudentState(localSaved);
  } else if (initialSnap?.my_progress) {
    hydrateStudentState(initialSnap.my_progress);
    writeJSON(activeStorageKey, state);
  } else {
    hydrateStudentState(null);
  }

  // Sync blind vote status strictly from this student's own vote record if present
  if (initialSnap?.blind_votes?.my_vote?.choice) {
    const myChoice = initialSnap.blind_votes.my_vote.choice;
    state.hasVoted = true;
    state.voteChoice = myChoice;
    if (!state.p1History.length) {
      state.p1History = [{
        role: 'assistant',
        content: `你刚投了「${VOTE_LABELS[myChoice] || '你的直觉'}」。刚才两杯水的哪个差别让你这么选？`
      }];
    }
  }

  if (!state.holderName) state.holderName = me.profile.name || '';
  if (!state.groupLabel && me.profile.group) state.groupLabel = me.profile.group;

  $('access-form').addEventListener('submit', async e => {
    e.preventDefault();
    const code = $('access-code-input').value.trim();
    if (!code) return;
    try {
      const check = await fetch('/api/access', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code})
      });
      if (!check.ok) throw new Error('邀请码不正确，请重试。');
      accessToken = code;
      try { sessionStorage.setItem('labmate_trial_code', code); localStorage.setItem('labmate_trial_code', code); } catch {}
      $('access-banner').hidden = true;
      await refreshState();
    } catch (err) {
      $('access-status').textContent = err.message;
    }
  });

  for (const tab of document.querySelectorAll('.stage-tab')) {
    tab.addEventListener('click', () => setStage(Number(tab.dataset.stage), {scroll: false}));
  }
  for (const btn of document.querySelectorAll('[data-goto-stage]')) {
    btn.addEventListener('click', () => setStage(Number(btn.dataset.gotoStage), {scroll: true}));
  }

  for (const btn of document.querySelectorAll('.lens-dim-btn[data-lens]')) {
    btn.addEventListener('click', () => {
      state.lens = btn.dataset.lens;
      if (!state.inspectedLenses) state.inspectedLenses = {eye: true, swirl: false, close: false};
      state.inspectedLenses[state.lens] = true;
      saveLocal();
      renderLens();
      if (!state.hasVoted) renderPart1();
    });
  }

  for (const btn of document.querySelectorAll('[data-vote]')) {
    btn.addEventListener('click', async () => {
      const choice = btn.dataset.vote;
      try {
        const snap = await apiRequest('/api/water/vote', {method: 'POST', body: {choice}});
        const firstVote = !state.hasVoted;
        state.hasVoted = true;
        state.voteChoice = choice;
        if (state.p1History.filter(m => m.role === 'user').length === 0) {
          state.p1History = [{
            role: 'assistant',
            content: `你刚投了「${VOTE_LABELS[choice] || '你的直觉'}」。刚才两杯水的哪个差别让你这么选？`
          }];
        }
        saveLocal();
        applySnapshot(snap);
        renderPart1({scrollTarget: firstVote ? 'chat' : ''});
      } catch (err) {
        if (err.status === 401) $('access-banner').hidden = false;
      }
    });
  }

  $('p1-chat-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (!state.hasVoted || state.p1DialogueReady || $('p1-chat-send').disabled) return;
    const input = $('p1-chat-input');
    const pick = e.currentTarget.dataset.practiceChoice;
    const msg = pick || practiceMessage(input.value.trim());
    if(!pick) input.value = '';
    if (!msg) return;
    const sendBtn = $('p1-chat-send');
    if (sendBtn.disabled) return;
    sendBtn.disabled = true;
    $('p1-support').disabled = true;
    const sendLabel = sendBtn.textContent;
    sendBtn.textContent = '正在思考…';
    const started=Date.now();
    const waiting=setInterval(()=>{sendBtn.textContent='思考中 · '+Math.round((Date.now()-started)/1000)+' 秒'},1000);
    input.readOnly = true;
    const conversation = state.p1History;
    const prevHist = [...conversation];
    const prevUncovered = {...state.uncovered};
    state.p1History.push({role: 'user', content: msg});
    renderChatLog('p1-chat-log', state.p1History);

    try {
      const res = await apiRequest('/api/water/dialogue', {
        method: 'POST',
        body: {
          mode: 'part1_dimensions',
          practice: state.p1Practice || null,
          exampleCard: true,
          history: prevHist,
          uncovered: prevUncovered,
          message: msg
        }
      });
      if (conversation !== state.p1History) return;
      const newlyDerived = [];
      if (res.uncovered) {
        if (!prevUncovered.physical && res.uncovered.physical) newlyDerived.push('物理角度');
        if (!prevUncovered.chemical && res.uncovered.chemical) newlyDerived.push('化学角度');
        if (!prevUncovered.biological && res.uncovered.biological) newlyDerived.push('生物角度');
        state.uncovered = {
          physical: !!res.uncovered.physical,
          chemical: !!res.uncovered.chemical,
          biological: !!res.uncovered.biological
        };
      }
      const allThreeNow = state.uncovered.physical && state.uncovered.chemical && state.uncovered.biological;
      const feedback = res.note ? res.reply : checkExampleReply(res.reply, res.practice, state.p1Practice, state.uncovered);
      state.p1Practice = allThreeNow ? null : res.practice || null;
      const justFinishedDialogue = !state.p1DialogueReady && allThreeNow && !!res.ready;
      if (allThreeNow && res.ready) state.p1DialogueReady = true;
      if (res.explanation) state.p1History.push({role:'assistant',content:res.explanation,note:true,dialogue:true});
      if(feedback) state.p1History.push({role:'assistant', content:feedback, note:!!res.note, dialogue:true, provider:'Dr. Pipette'});
      saveLocal();
      renderPart1({
        newlyDerived,
        scrollTarget: ''
      });
      if (justFinishedDialogue || state.p1Practice) {
        input.blur();
        requestAnimationFrame(()=>{
          const target = justFinishedDialogue ? $('p1-chat-done-banner') : $('p1-support');
          target?.scrollIntoView({behavior:'smooth',block:'center'});
        });
      } else if (!pick) input.focus();
      else $('p1-chat-log').lastElementChild?.scrollIntoView({behavior:'smooth',block:'nearest'});
    } catch (err) {
      if (conversation !== state.p1History) return;
      if (err.status === 401) $('access-banner').hidden = false;
      if(!pick) input.value = msg;
      state.p1History = [...prevHist, {role:'assistant',provider:'连接提示',content:err.message}];
      renderChatLog('p1-chat-log', state.p1History);
    } finally {
      sendBtn.disabled = false;
      $('p1-support').disabled = false;
      clearInterval(waiting);
      sendBtn.textContent = sendLabel;
      input.readOnly = false;
    }
  });

  $('p2-intro-form').addEventListener('submit', async e => {
    e.preventDefault();
    const input = $('p2-intro-input');
    const msg = input.value.trim();
    if (!msg) return;
    input.value = '';
    const sendBtn = $('p2-intro-send');
    if (sendBtn.disabled) return;
    sendBtn.disabled = true;
    const sendLabel = sendBtn.textContent;
    sendBtn.textContent = '正在思考…';
    const started=Date.now();
    const waiting=setInterval(()=>{sendBtn.textContent='思考中 · '+Math.round((Date.now()-started)/1000)+' 秒'},1000);
    input.readOnly = true;
    const conversation = state.p2IntroHistory;
    const prevHist = [...conversation];
    state.p2IntroHistory.push({role: 'user', content: msg});
    renderChatLog('p2-intro-log', state.p2IntroHistory);

    try {
      const res = await apiRequest('/api/water/dialogue', {
        method: 'POST',
        body: {mode: 'part2_intro', history: prevHist, message: msg}
      });
      if (conversation !== state.p2IntroHistory) return;
      state.p2NeedsHint = !!res.needsHint;
      const justUnlocked = !state.p2SandboxUnlocked && !!res.ready;
      if (res.ready) state.p2SandboxUnlocked = true;
      const turns = [{role:'assistant',content:res.reply,note:!!res.note,provider:'Dr. Pipette'}];
      if (res.explanation) turns.splice(res.after ? 1 : 0, 0, {role:'assistant',content:res.explanation,note:true});
      state.p2IntroHistory.push(...turns);
      saveLocal();
      renderPart2();
      if (justUnlocked) $('p2-intro-log').lastElementChild?.scrollIntoView({behavior:'smooth',block:'center'});
      if (!state.p2SandboxUnlocked) $('p2-intro-input')?.focus();
    } catch (err) {
      if (conversation !== state.p2IntroHistory) return;
      if (err.status === 401) $('access-banner').hidden = false;
      state.p2IntroHistory = prevHist;
      input.value = msg;
      state.p2IntroHistory.push({role:'assistant', provider:'连接提示', content:err.message});
      renderChatLog('p2-intro-log', state.p2IntroHistory);
    } finally {
      sendBtn.disabled = false;
      clearInterval(waiting);
      sendBtn.textContent = sendLabel;
      input.readOnly = false;
    }
  });

  for (const btn of document.querySelectorAll('[data-regime]')) {
    btn.addEventListener('click', () => {
      const firstExplore = !state.p2SandboxExplored;
      state.regime = btn.dataset.regime;
      state.p2SandboxExplored = true;
      saveLocal();
      renderPart2({scrollTarget: firstExplore ? 'reflect' : ''});
    });
  }

  $('p2-open-reflect-btn').addEventListener('click', () => {
    state.p2SandboxExplored = true;
    saveLocal();
    renderPart2({scrollTarget: 'reflect'});
  });

  $('p2-reflect-form').addEventListener('submit', async e => {
    e.preventDefault();
    const input = $('p2-reflect-input');
    const msg = input.value.trim();
    if (!msg) return;
    input.value = '';
    const sendBtn = $('p2-reflect-send');
    if (sendBtn.disabled) return;
    sendBtn.disabled = true;
    const sendLabel = sendBtn.textContent;
    sendBtn.textContent = '正在思考…';
    const started=Date.now();
    const waiting=setInterval(()=>{sendBtn.textContent='思考中 · '+Math.round((Date.now()-started)/1000)+' 秒'},1000);
    input.readOnly = true;
    const conversation = state.p2ReflectHistory;
    const prevHist = [...conversation];
    state.p2ReflectHistory.push({role: 'user', content: msg});
    renderChatLog('p2-reflect-log', state.p2ReflectHistory);

    try {
      const res = await apiRequest('/api/water/dialogue', {
        method: 'POST',
        body: {
          mode: 'part2_reflection',
          step_index: state.p2ReflectStep,
          history: prevHist,
          message: msg
        }
      });
      if (conversation !== state.p2ReflectHistory) return;
      state.p2NeedsHint = !res.ready && res.step_index === state.p2ReflectStep;
      if (res.step_index) state.p2ReflectStep = res.step_index;
      if (res.ready) state.p2ReflectDone = true;
      state.p2ReflectHistory.push({role:'assistant', content:res.reply, provider:'Dr. Pipette'});
      saveLocal();
      renderPart2();
      if (!state.p2ReflectDone) $('p2-reflect-input')?.focus();
    } catch (err) {
      if (conversation !== state.p2ReflectHistory) return;
      if (err.status === 401) $('access-banner').hidden = false;
      input.value = msg;
      state.p2ReflectHistory = [...prevHist,{role:'assistant',provider:'连接提示',content:err.message}];
      renderChatLog('p2-reflect-log',state.p2ReflectHistory);
    } finally {
      sendBtn.disabled = false;
      clearInterval(waiting);
      sendBtn.textContent = sendLabel;
      input.readOnly = false;
    }
  });

  $('toggle-annotations-btn').addEventListener('click', () => {
    state.showAnnotations = !state.showAnnotations;
    saveLocal();
    renderConciseMicrobes();
  });
  $('btn-toggle-why').addEventListener('click', () => {
    state.openWhy = !state.openWhy;
    saveLocal();
    renderConciseMicrobes();
  });
  $('btn-toggle-pitfall').addEventListener('click', () => {
    state.openPitfall = !state.openPitfall;
    saveLocal();
    renderConciseMicrobes();
  });

  $('group-label-input').value = state.groupLabel;
  $('holder-name-input').value = state.holderName;
  $('holder-name-input').addEventListener('input', e => { state.holderName = e.target.value; saveLocal(); });

  swanMap = createSwanRiverMap($('swan-river-map-host'), {
    onSelectSpot(spotId) {
      state.focusedSpotId = spotId;
      saveLocal();
      swanMap.setSelectedSpot(spotId);
      renderSpotInspectorAndRoster();
    }
  });

  for (const pill of document.querySelectorAll('[data-zone-filter]')) {
    pill.addEventListener('click', () => {
      const z = pill.dataset.zoneFilter || '';
      for (const p of document.querySelectorAll('[data-zone-filter]')) {
        p.setAttribute('aria-pressed', String((p.dataset.zoneFilter || '') === z));
      }
      swanMap.setZoneFilter(z);
    });
  }

  const helperRow = $('p4-organism-helpers');
  helperRow.replaceChildren();
  for (const m of CONCISE_MICROBES) {
    const card = node('button', 'habitat-hint-card');
    card.type = 'button';
    card.dataset.orgName = m.name;

    const top = node('div', 'habitat-card-top');
    const ident = node('div', 'habitat-identity');
    const thumb = node('img', 'habitat-thumb');
    thumb.src = m.photo;
    thumb.alt = '';
    thumb.loading = 'lazy';
    ident.append(thumb, node('strong', 'habitat-name', m.name));
    const cue = node('span', 'habitat-pick-cue', '+ 带入对话');
    top.append(ident, cue);

    const tagRow = node('div', 'habitat-tag-row');
    for (const tag of (m.habitatTags || [])) {
      tagRow.append(node('span', 'habitat-tag', tag));
    }

    const whereLine = node('p', 'habitat-where', m.likelyWhere || '');
    card.append(top, tagRow, whereLine);

    card.addEventListener('click', () => {
      const inp = $('p4-chat-input');
      const cur = inp.value.trim();
      if (!cur) {
        inp.value = `我们希望重点观察${m.name}`;
      } else if (cur.startsWith('我们希望重点观察') && !cur.includes(m.name)) {
        inp.value = `${cur}、${m.name}`;
      } else if (!cur.includes(m.name)) {
        inp.value = `${cur} ${m.name}`;
      }
      inp.focus();
    });
    helperRow.append(card);
  }

  for (const [id, key] of [['env-turbidity-select', 'turbidity'], ['env-light-select', 'light'], ['env-algae-select', 'algae']]) {
    const el = $(id);
    if (state.env[key]) el.value = state.env[key];
    el.addEventListener('change', () => { state.env[key] = el.value; saveLocal(); });
  }

  for (const [id, key] of [
    ['slot-target-input', 'target_organisms'],
    ['slot-prediction-input', 'prediction'],
    ['slot-reasoning-input', 'reasoning']
  ]) {
    $(id).addEventListener('input', e => {
      state.designSlots[key] = e.target.value;
      $('p4-submit-status').textContent = '';
      saveLocal();
      renderPart4DesignProgress();
    });
  }

  $('p4-chat-form').addEventListener('submit', async e => {
    e.preventDefault();
    const input = $('p4-chat-input');
    const msg = input.value.trim();
    if (!msg) return;
    input.value = '';
    $('p4-submit-status').textContent = '';
    const sendBtn = $('p4-chat-send');
    if (sendBtn.disabled) return;
    sendBtn.disabled = true;
    const sendLabel = sendBtn.textContent;
    sendBtn.textContent = '正在思考…';
    const started=Date.now();
    const waiting=setInterval(()=>{sendBtn.textContent='思考中 · '+Math.round((Date.now()-started)/1000)+' 秒'},1000);
    input.readOnly = true;
    const conversation = state.p4History;
    const prevHist = [...conversation];
    state.p4History.push({role: 'user', content: msg});
    renderChatLog('p4-chat-log', state.p4History);

    try {
      const spotId = latestSnapshot?.my_claim?.id || state.focusedSpotId;
      const sent = {...state.designSlots};
      const body = {mode:'part4_design', spot_id:spotId, env:state.env, slots:sent, history:prevHist, message:msg};
      let res = designReply(body, null, english);
      if (!res.ready && !Object.keys(sent).some(k => res.slots[k] !== sent[k])) {
        const remote = await apiRequest('/api/water/dialogue', {method:'POST', body});
        if (conversation !== state.p4History) return;
        const edited = Object.keys(sent).filter(k => state.designSlots[k] !== sent[k]);
        res = designReply({...body, slots:state.designSlots, edited}, remote, english);
      }
      state.designSlots = res.slots;
      syncMissionInputsFromSlots();
      state.p4History.push({role:'assistant', content:res.reply, provider:'Dr. Pipette'});
      saveLocal();
      renderChatLog('p4-chat-log', state.p4History);
      renderPart4DesignProgress();
    } catch (err) {
      if (conversation !== state.p4History) return;
      if (err.status === 401) $('access-banner').hidden = false;
      input.value = msg;
      state.p4History = [...prevHist, {role:'assistant',provider:'连接提示',content:err.message}];
      renderChatLog('p4-chat-log', state.p4History);
    } finally {
      sendBtn.disabled = false;
      clearInterval(waiting);
      sendBtn.textContent = sendLabel;
      input.readOnly = false;
    }
  });

  $('p4-lock-verify-btn').addEventListener('click', async () => {
    const status = $('p4-submit-status');
    status.classList.remove('error');
    const target = $('slot-target-input').value.trim();
    const pred = $('slot-prediction-input').value.trim();
    const reason = $('slot-reasoning-input').value.trim();
    if (!target || !pred || !reason) {
      status.classList.add('error');
      status.textContent = designReply({slots:{target_organisms:target,prediction:pred,reasoning:reason}},null,english).reply;
      return;
    }
    state.designSlots = {target_organisms: target, prediction: pred, reasoning: reason};
    saveLocal();
    try {
      const snap = await apiRequest('/api/water/spots/verify', {
        method: 'POST',
        body: {
          env: state.env,
          hypothesis: {
            question: `在所选采样点观察【${target}】：预测${pred}`,
            predicted_organisms: target,
            reasoning: reason
          }
        }
      });
      state.protocolGenerated = true;
      saveLocal();
      applySnapshot(snap);
      renderExperimentProtocol({scrollIntoView: true});

      status.textContent = '✓ 已锁定问题与猜想，并在下方生成了本组专属《完整实验执行方案》↓';
    } catch (err) {
      if (err.data?.spots) applySnapshot(err.data);
      if (err.status === 401) $('access-banner').hidden = false;
      status.classList.add('error');
      status.textContent = err.message;
    }
  });

  $('teacher-unlock-one-btn').addEventListener('click', async () => {
    try {
      const snap = await apiRequest('/api/water/teacher/reset', {
        method: 'POST',
        teacherToken: $('teacher-code-input').value.trim(),
        body: {action: 'unlock_spot', spot_id: $('teacher-unlock-select').value}
      });
      applySnapshot(snap);
      $('teacher-manage-status').textContent = '已释放该点位。';
    } catch (err) {
      $('teacher-manage-status').textContent = err.message;
    }
  });

  $('teacher-reset-all-btn').addEventListener('click', async () => {
    try {
      const snap = await apiRequest('/api/water/teacher/reset', {
        method: 'POST',
        teacherToken: $('teacher-code-input').value.trim(),
        body: {action: 'reset_classroom'}
      });
      applySnapshot(snap);
      $('teacher-manage-status').textContent = `已开启第 ${snap.round_number} 轮新班级课堂。`;
    } catch (err) {
      $('teacher-manage-status').textContent = err.message;
    }
  });

  $('export-notes-btn').addEventListener('click', exportGuidedMarkdown);
  $('protocol-export-md-btn')?.addEventListener('click', exportGuidedMarkdown);
  $('protocol-print-btn')?.addEventListener('click', () => window.print());

  // Initial render strictly from this student's isolated state
  renderLens();
  syncMissionInputsFromSlots();
  renderPart1();
  renderPart2();
  renderConciseMicrobes();
  renderChatLog('p4-chat-log', state.p4History);

  const validInitialStage = isStageUnlocked(state.stage) ? state.stage : state.stage===5 && isStageUnlocked(4) ? 4 : 1;
  state.stage = validInitialStage;
  setStage(validInitialStage, {scroll: false});

  if (initialSnap) applySnapshot(initialSnap);
  await refreshState();
  void sync.start();
}

void init();
