import {publicReply,focusChoice} from './dialogue-tools.js?build=mentor3';
import {showPlanHelp,showRiverHelp} from './mentor.js?build=mentor3';
import {fieldSteps,renderSteps,completed} from './field-steps.js?build=lab6';
import {localSites} from './local-sites.js?build=paper1';
import {dimensionReply, recoverClues} from './p1-progress.js?build=mentor3';
import {scenarioReply, recoverScenario, renderRiverGuide} from './p2-progress.js?build=mentor3b';
import {designReply,designRequest,planScaffold} from './p4-progress.js?build=mentor3';
import {renderPractice} from './p1-practice.js?build=learn9';
import {askClassroom} from './classroom-request.js?build=talk8';
import {buildPondSandboxSvg,buildStorySvg} from './visuals.js?build=gzbi1';
import {mountSamples, mountLab} from './field.js?build=mentor3';
import {$, node, download, readJSON, writeJSON, storedToken} from './experiment-ui.js?build=gzbi1';

import {WATER_TERMS, SAMPLE_INSPECTIONS, POND_SANDBOX_REGIMES} from './water-microbes-data.js?build=gzbi1';
import {DIMENSION_LABELS, STARTER_DRILLS, REMEDIATION_DRILLS, CONCISE_MICROBES} from './water-guided-data.js?build=gzbi1';
import {createSwanRiverMap,SWAN_RIVER_SPOTS,renderPicker} from './field-map.js?build=paper1';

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
      content: '池塘③的一滴水里，生物密密麻麻。只凭数量多，能断定水质好吗？'
    }
  ],
  openedSamples: false,
  groupLabel: '',
  holderName: '',
  focusedSpotId: '',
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
  designGroup: '',
  designClaim: '',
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
  merged.openedSamples=!!(src.openedSamples || src.stage>=3 || Object.keys(src.visitedMicrobes||{}).length>=3);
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


const english = document.documentElement.lang.startsWith('en');
const variant='guided';
const lessonRound=new URLSearchParams(location.search).get('round')||'class';
const roundSuffix=lessonRound==='class'?'':'.'+lessonRound;
const classKey='labmate.owner.'+variant+roundSuffix;
const record=readJSON(classKey)||{};
const cachedSite=record.claim?.id;
const sites=localSites(SWAN_RIVER_SPOTS,record,classKey);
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
  return sites.request(path,body);
}
function renderChatLog(containerId, messages = []) {
  const host = $(containerId);
  host.replaceChildren();
  for (const msg of messages) {
    // Keep prior notes intact but hide premature rubric lists from older versions.
    if (containerId === 'p1-chat-log' && !state.p1DialogueReady && msg.role === 'assistant' && !msg.dialogue &&
        /物理.{0,16}化学|化学.{0,16}生物|physical.{0,24}chemical|chemical.{0,24}biological/i.test(msg.content)) continue;
    const isTutor = msg.role === 'assistant';
    const content=isTutor?publicReply(msg.content):msg.content;
    if(!content)continue;
    const row = node('div', `chat-turn ${isTutor ? 'chat-turn--tutor' : 'chat-turn--student'}`);
    row.append(
      node('span', 'chat-speaker', isTutor ? (msg.note ? (english ? 'Field note' : '课堂提示') : msg.provider === '连接提示' ? '连接提示' : 'Dr. Pipette') : (studentProfile?.name || '我')),
      node('p', 'chat-text', content)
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
  if (stageNum === 5) return isStageUnlocked(4) && record.claim?.status==='verified' && completed(state);
  if (stageNum <= 1) return true;
  if (stageNum === 2) return !!state.drillCompleted;
  if (stageNum === 3) return !!state.drillCompleted && !!state.p2ReflectDone;
  if (stageNum === 4) {
    return !!state.drillCompleted && !!state.p2ReflectDone && state.openedSamples;
  }
  return false;
}

function showStageGateNotice(targetStage) {
  const box = $('stage-gate-notice');
  const reasons = {
    5: "请先完成第 4 步的采样清单。",
    2: '请先完成当前「第 1 步」：投出第一直觉 → 在问答中提出三种不同的判断依据 → 完成特征归类小测，完成后立即解锁第 2 步！',
    3: '请先完成「第 2 步」：完成污水情景问答 → 拨动池塘沙盘 → 完成两句思辨对话，完成后立即解锁第 3 步！',
    4: "先进入第 3 步看看课堂样本。"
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
  $('lab-hint').textContent=lockMap[5] && record.claim?.status==='verified' ? "请依次勾选采样清单。" : '';
  $('tab-sub-5').textContent=lockMap[5]?'采样后解锁':state.doneStages?.[5]?'已完成首次识别':'上传照片或视频';
  const doneMap = {
    1: !!state.drillCompleted,
    2: !!state.p2ReflectDone,
    3: state.openedSamples && s3,
    5: !!state.doneStages?.[5],
    4: record.claim?.status === 'verified'
  };

  $('tab-sub-1').textContent = doneMap[1] ? '✓ 三角度与小测已完成' : '进行中 · 盲投推导';
  $('tab-sub-2').textContent = lockMap[2] ? '待完成第 1 步后解锁' : doneMap[2] ? '✓ 生物指示已完成' : '已解锁 · 情景推演';
  $('tab-sub-3').textContent = lockMap[3] ? "第 2 步后解锁" : "2 张照片 · 2 段视频";
  $('tab-sub-4').textContent = lockMap[4] ? '待完成第 3 步后解锁' : doneMap[4] ? '✓ 采样方案已确认' : '已解锁 · 选点与猜想';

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
  if (requested===3) {
    state.openedSamples=true;
    $('p3-next-stage-btn').disabled=false;
  }
  if (requested===5) {
    const c=record.claim;
    $('field-lab').dispatchEvent(new CustomEvent('lab-context',{detail:[c.round,c.group_label,c.id,c.notebook||c.reservation]}));
  }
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
    $('p1-guide-text').textContent = `已找到 ${litCount} 条线索。再换个角度比较两杯水，每次说一个发现就行。`;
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
  showRiverHelp($('p2-reflect-form'),state.p2ReflectHistory,english);

  if (!state.p2SandboxUnlocked) {
    setFocusState(introCard, 'focus');
    introBadge.textContent = '从这里开始';
    introBadge.dataset.done = 'false';
    sandboxCard.hidden = true;
    reflectCard.hidden = true;

    $('p2-guide-bar').dataset.complete = 'false';
    $('p2-guide-kicker').textContent = '从这里开始 · 1/3';
    renderRiverGuide(state, english);
    showRiverHelp($('p2-intro-form'),state.p2IntroHistory,english);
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
      $('p2-guide-text').textContent = `先判断能不能只看数量，再看看有没有别的解释。`;
      $('p2-step-pill-3').dataset.state = 'active';
      $('p2-footer-hint').textContent = `第 3 小步进行中：完成思辨问答（${state.p2ReflectStep}/2）即可进入第 3 步。`;
    } else {
      setFocusState(reflectCard, 'done');
      reflectBadge.textContent = '✓ 思辨完成';
      reflectBadge.dataset.done = 'true';
      $('p2-guide-bar').dataset.complete = 'true';
      $('p2-guide-kicker').textContent = '第 2 步已完成';
      $('p2-guide-text').textContent = '思辨已完成。点击下方进入第 3 步查看课堂样本。';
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

function renderSamples() {
  $('sample-options').querySelector('video')?.pause();
  $('sample-options').replaceChildren();
  mountSamples();
  $('p3-next-stage-btn').disabled=!state.openedSamples;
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

  $('p4-design-section').hidden = !myClaim;
  showPlanHelp($('p4-chat-form'),state,myClaim,english);

  if (!myClaim) {
    setFocusState($('spot-action-card'), 'focus');
    $('p4-guide-bar').dataset.complete = 'false';
    $('p4-guide-kicker').textContent = '从这里开始 · 1/3';
    $('p4-guide-text').textContent = '点地图编号或地名选点，点另一个就能换。';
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
    $('p4-guide-text').textContent = '观察目标、预测与原因都已成型！核对下方「本组实验出发任务卡」，点击「确认猜想，生成采样清单」。';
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
    $('p4-guide-text').textContent = myClaim.code+' · '+"请依次完成下方采样清单。";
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

  const spots = latestSnapshot?.spots || [];
  const compareSpot = spots.find(s => s.id !== myClaim.id && s.zone !== myClaim.zone)
    || spots.find(s => s.id !== myClaim.id)
    || null;

  const groupIdentity = '本组';
  const spotCleanTitle = myClaim.title.replace('（候选）', '');
  const compareDesc = compareSpot ? compareSpot.code+' · '+compareSpot.title : '';
  const steps = fieldSteps(myClaim,groupIdentity,targetStr,english);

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

  const count=plan.steps.filter(s=>state.protocolChecks[s.key]).length;
  $('check-progress').textContent=(english?'Completed ':'已完成 ')+count+' / '+plan.steps.length;
  renderSteps($('protocol-steps-host'),plan,state,english,()=>{
    saveLocal();
    renderExperimentProtocol();
    updateStageTabsUI();
  });

  if (scrollIntoView) {
    card.scrollIntoView({behavior: 'smooth', block: 'start'});
  }
}

function renderSpotInspectorAndRoster() {
  const myClaim=latestSnapshot?.my_claim;
  renderPicker($('class-roster-list'),$('spot-action-card'),SWAN_RIVER_SPOTS,myClaim,chooseSite);
  if(myClaim) {
    $('mission-spot-line').textContent=myClaim.code+' · '+myClaim.title;
    $('p4-lock-stamp').hidden = myClaim.status !== 'verified';
    if (!state.p4History.length) {
      state.p4History = [{
        role: 'assistant',
        content: myClaim.code+' · '+myClaim.title+'。'+myClaim.map_prediction+'你想在显微镜下找哪一两种生物？'
      }];
      renderChatLog('p4-chat-log', state.p4History);
    }
  } else {
    $('mission-spot-line').textContent = '';
    $('p4-lock-stamp').hidden = true;
  }

  renderPart4DesignProgress();
}

function applySnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.spots)) return;
  {
    const nextId = snapshot.my_claim?.id || '';
    state.focusedSpotId=nextId;
    const oldId = state.designSite ?? latestSnapshot?.my_claim?.id ?? cachedSite ?? '';
    if (oldId && nextId===oldId && state.designClaim && state.designClaim!==snapshot.my_claim.reservation) {
      // A different reservation of the same physical site is a new experiment.
      switchDesign('',oldId);
      switchDesign(nextId,'');
    } else if (oldId !== nextId) {
      switchDesign(nextId,oldId);
      if(nextId) state.focusedSpotId=nextId;
    }
    state.designSite=nextId;
    state.designGroup=state.groupLabel;
    state.designClaim=snapshot.my_claim?.reservation||'';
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
  const snap=sites.snapshot();
  applySnapshot(snap);
  return snap;
}

function switchDesign(nextId,oldId) {
  if (oldId === nextId) return;
  state.siteDrafts ||= {};
  if (oldId) state.siteDrafts[oldId] = {history: state.p4History, slots: state.designSlots, env: state.env, checks: state.protocolChecks, generated:state.protocolGenerated, text:$('p4-chat-input').value};
  const draft = state.siteDrafts[nextId] || state.siteDrafts[state.groupLabel+'/'+nextId];
  const fresh = defaultState();
  state.p4History = draft ? [...draft.history] : [];
  state.designSlots = draft ? {...draft.slots} : fresh.designSlots;
  state.env = draft ? {...draft.env} : fresh.env;
  for (const key of ['turbidity','light','algae']) $('env-'+key+'-select').value = state.env[key];
  state.protocolGenerated = !!draft?.generated;
  state.protocolChecks = {...draft?.checks};
  if (state.doneStages) delete state.doneStages[5];
  $('p4-chat-input').value = draft?.text || '';
  $('p4-submit-status').textContent = '';
  $('field-lab').dispatchEvent(new Event('lab-clear'));
  renderChatLog('p4-chat-log', state.p4History);
  syncMissionInputsFromSlots();
}

function chooseSite(id) {
  if(record.claim?.id===id)return;
  applySnapshot(sites.select(id));
}

function exportGuidedMarkdown() {
  const plan = buildProtocolData();
  const mySpot = latestSnapshot?.my_claim;
  const lines = [
    '# 校园水体微观生态观察 × 显微镜水质检测 · 本组完整实验执行方案',
    '',
    `- **实验小组与成员**：${[state.groupLabel, state.holderName].filter(Boolean).join(' · ') || '未填写'}`,
    `- **采样点位**：${mySpot ? `${mySpot.code} · ${mySpot.title}（${mySpot.landmark}）` : '尚未选择'}`,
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
      for (const [i,b] of step.bullets.entries()) {
        lines.push('- '+(step.bold.includes(i)?'**'+b+'**':b));
      }
    }
  }

  download(lines.join('\n'), `天鹅小河显微镜完整实验方案_${state.holderName || '本组'}.md`, 'text/markdown;charset=utf-8');
}

async function resetCurrentStudentRecord() {
  if (!studentProfile?.id) return;
  const ok = window.confirm(english
    ? 'Clear answers, progress and the selected site on this device?'
    : '清空本机问答、选点和学习进度？');
  if (!ok) return;
  try {
    const snap = await apiRequest('/api/water/progress', {
      method: 'POST',
      body: {variant: 'guided', reset: true}
    });
    try { localStorage.removeItem(activeStorageKey); } catch {}
    hydrateStudentState(null);
    state.holderName = studentProfile.name || '';
    state.groupLabel = '';
    state.designSite = snap.my_claim?.id || '';
    syncMissionInputsFromSlots();
    renderLens();
    renderPart1();
    renderPart2();
    renderSamples();
    renderChatLog('p4-chat-log', state.p4History);
    $('field-lab').dispatchEvent(new CustomEvent('lab-reset',{detail:lessonRound}));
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
  activeStorageKey = STORAGE_PREFIX + me.profile.id + roundSuffix;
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
    const msg = pick || input.value.trim();
    if (!pick && focusChoice(input.form,state.p1History,msg,['physical','chemical','biological'].find(k=>!state.uncovered[k]))) return;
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
    state.p1History.push({role: 'user', content: msg, practiceId:state.p1Practice?.id});
    renderChatLog('p1-chat-log', state.p1History);

    try {
      const res = await apiRequest('/api/water/dialogue', {
        method: 'POST',
        body: {
          mode: 'part1_dimensions',
          practice: state.p1Practice || null,
          exampleCard: true,
          fromPracticeButton: !!pick,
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
      const feedback = res.reply;
      state.p1Practice = allThreeNow ? null : res.practice || null;
      const justFinishedDialogue = !state.p1DialogueReady && allThreeNow && !!res.ready;
      if (allThreeNow && res.ready) state.p1DialogueReady = true;
      const turns = feedback ? [{role:'assistant', content:feedback, guide:res.guide,note:!!res.note, dialogue:true, provider:'Dr. Pipette'}] : [];
      if (res.explanation) turns.splice(res.after ? turns.length : 0, 0, {role:'assistant',content:res.explanation,note:true,dialogue:true});
      state.p1History.push(...turns);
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
    if (state.p2SandboxUnlocked || $('p2-intro-send').disabled) return;
    const msg = input.value.trim();
    if (focusChoice(input.form,state.p2IntroHistory,msg,input.form.dataset.focus)) return;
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
      const turns = [{role:'assistant',content:res.reply,guide:res.guide,note:!!res.note,provider:'Dr. Pipette'}];
      if (res.explanation) turns.splice(res.after ? 1 : 0, 0, {role:'assistant',content:res.explanation,note:true});
      state.p2IntroHistory.push(...turns);
      saveLocal();
      renderPart2();
      if (justUnlocked) $('p2-intro-log').lastElementChild?.scrollIntoView({behavior:'smooth',block:'center'});
      if (!state.p2SandboxUnlocked && !res.guide?.action) $('p2-intro-input')?.focus();
      if (res.guide?.action) {
        input.blur();
        input.form.querySelector('.mentor-options')?.scrollIntoView({block:'nearest'});
      }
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
    if (state.p2ReflectDone || $('p2-reflect-send').disabled) return;
    const msg = input.value.trim();
    if (focusChoice(input.form,state.p2ReflectHistory,msg,state.p2ReflectStep===2?'sparse':'crowded')) return;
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
      state.p2NeedsHint = !!res.needsHint;
      if (res.step_index) state.p2ReflectStep = res.step_index;
      if (res.ready) state.p2ReflectDone = true;
      state.p2ReflectHistory.push({role:'assistant', content:res.reply, guide:res.guide,note:!!res.note, provider:'Dr. Pipette'});
      if (res.explanation) state.p2ReflectHistory.push({role:'assistant',note:true,content:res.explanation});
      saveLocal();
      renderPart2();
      if (!state.p2ReflectDone && !res.guide?.action) $('p2-reflect-input')?.focus();
      if (res.guide?.action) {
        input.blur();
        input.form.querySelector('.mentor-options')?.scrollIntoView({block:'nearest'});
      }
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


  swanMap = createSwanRiverMap($('swan-river-map-host'), {
    onSelectSpot: chooseSite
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
    if ($('p4-chat-send').disabled) return;
    const msg = input.value.trim();
    if (focusChoice(input.form,state.p4History,msg,['target_organisms','prediction','reasoning'].find(k=>!state.designSlots[k]?.trim()))) return;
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
      const remote = planScaffold(body,english) ? null : await apiRequest('/api/water/dialogue', {method:'POST', body:designRequest(body,english)});
      if (conversation !== state.p4History) return;
      const edited = Object.keys(sent).filter(k => state.designSlots[k] !== sent[k]);
      const res = designReply({...body,slots:state.designSlots,edited},remote,english);
      state.designSlots = res.slots;
      syncMissionInputsFromSlots();
      state.p4History.push({role:'assistant', content:res.reply, guide:res.guide,note:!!res.note, provider:'Dr. Pipette'});
      if (res.explanation) state.p4History.push({role:'assistant',note:true,content:res.explanation});
      saveLocal();
      renderChatLog('p4-chat-log', state.p4History);
      renderPart4DesignProgress();
      if (res.guide?.action) {
        input.blur();
        input.form.querySelector('.mentor-options')?.scrollIntoView({block:'nearest'});
      }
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
      const snap = sites.confirmPlan();
      state.protocolGenerated = true;
      saveLocal();
      applySnapshot(snap);
      renderExperimentProtocol({scrollIntoView: true});

      status.textContent = "✓ 已生成本组采样清单。";
    } catch (err) {
      if (err.data?.spots) applySnapshot(err.data);
      if (err.status === 401) $('access-banner').hidden = false;
      status.classList.add('error');
      status.textContent = err.message;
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
  renderSamples();
  renderChatLog('p4-chat-log', state.p4History);

  const validInitialStage = isStageUnlocked(state.stage) ? state.stage : state.stage===5 && isStageUnlocked(4) ? 4 : 1;
  state.stage = validInitialStage;
  setStage(validInitialStage, {scroll: false});

  if (initialSnap) applySnapshot(initialSnap);
  await refreshState();

}

void init();
