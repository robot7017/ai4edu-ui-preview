import {dimensionReply, recoverClues} from './p1-progress.js?build=clues1';
import {scenarioReply, recoverScenario, showShortAnswers} from './p2-progress.js?build=clues1';
import {designReply} from './p4-progress.js?build=clues1';
import {renderPractice,checkExampleReply,practiceMessage} from './p1-practice.js?build=gzbi6';
import {askClassroom} from './en-classroom-request.js?build=gzbi1';
import {buildPondSandboxSvg,buildStorySvg} from './en-visuals.js?build=gzbi1';
import {sampleIds, mountSamples, mountLab} from './en-field.js?build=gzbi1';
import {$, node, download, readJSON, writeJSON, storedToken} from './en-experiment-ui.js?build=gzbi1';

import {WATER_TERMS, SAMPLE_INSPECTIONS, POND_SANDBOX_REGIMES} from './en-water-microbes-data.js?build=gzbi1';
import {DIMENSION_LABELS, STARTER_DRILLS, REMEDIATION_DRILLS, CONCISE_MICROBES} from './en-water-guided-data.js?build=gzbi1';
import {createSwanRiverMap} from './en-water-river-map.js?build=clues1';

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
  sample_a: "Sample A (clearer) is cleaner.",
  sample_b: "Sample B (cloudier) has better ecology.",
  unsure: "Clarity alone cannot tell us."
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
      content: "Wastewater flowed into the river last night. By morning, it had washed away. How might the organisms in the river have changed? What evidence could we look for?"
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
      content: "In pond ③, the sample was crowded with organisms. Does a higher count always mean better water quality? Why?"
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
    turbidity: "Slightly yellow-green with fine debris",
    light: "Shady and slow flow under bridge",
    algae: "Green algae / moss on stone surfaces"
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
    code: "Site 1",
    title: "Upstream of the river channel (candidate)",
    zone: 'sediment',
    zone_label: "More mud/sediment (candidate area)",
    landmark: "Slow-flow bank upstream on the south side of the library",
    map_prediction: "Slow-flow bank or shore near the library side, possibly with sediment deposition.",
    sampling_tip: "Suggest observing the substrate color at the slow-flow bank; you can draw water from the layer just above the surface sediment, being careful not to suck in too much coarse sand and jam the coverslip."
  },
  {
    id: 'spot-2',
    code: "Site 2",
    title: "Slow-flow area under the connecting bridge (candidate)",
    zone: 'algae',
    zone_label: "More attached algae/moss (candidate area)",
    landmark: "Damp stone surfaces and bank under the first connecting bridge",
    map_prediction: "Under the bridge, light is weaker and flow is slower; stones or banks may have more attached algae/moss.",
    sampling_tip: "Suggest checking whether stones or revetment surfaces under the bridge have green fuzzy/slippery attachments; use a dropper close to the attachment surface to collect water samples."
  },
  {
    id: 'spot-3',
    code: "Site 3",
    title: "Mid-channel bend bank (candidate)",
    zone: 'sediment',
    zone_label: "More mud/sediment (candidate area)",
    landmark: "Inner side of the river bend south of the second connecting bridge",
    map_prediction: "At the mid-channel bend, flow slows down; the inner bank or bottom may have more mud/sediment.",
    sampling_tip: "The inner side of the bend often accumulates fallen leaves and fine mud; drawing water from the edge of debris makes it easier to observe benthic or bacteria-eating microorganisms."
  },
  {
    id: 'spot-4',
    code: "Site 4",
    title: "Downstream in front of the administration building (candidate)",
    zone: 'clear',
    zone_label: "Relatively clear water area (candidate area)",
    landmark: "Open downstream river surface north of the administration building",
    map_prediction: "Downstream reach near the administration building, with a broader river surface and better flow, relatively clear water.",
    sampling_tip: "Observe whether the underwater riverbed is clearly visible; open clear-water areas may have lower organism density, so prepare an extra near-shore surface water sample for comparison."
  },
  {
    id: 'spot-5',
    code: "Site 5",
    title: "Red Bird Plaza circular water area (candidate)",
    zone: 'clear',
    zone_label: "Relatively clear water area (candidate area)",
    landmark: "Inner circulating waterscape around the Red Bird sculpture",
    map_prediction: "The circular water area around the Red Bird sculpture has circulating flow and is relatively clear, suitable for observing water quality and aquatic organisms.",
    sampling_tip: "The artificial circulating waterscape has different conditions from the natural Swan River water body, making it very suitable for cross-habitat comparison with upstream river sites!"
  },
  {
    id: 'spot-6',
    code: "Site 6",
    title: "Shallow water area outside Red Bird Plaza (candidate)",
    zone: 'algae',
    zone_label: "More attached algae/moss (candidate area)",
    landmark: "Outer shallow water step zone on the southeast side of Red Bird Plaza",
    map_prediction: "The shallow water zone outside the plaza has shallower depth and sufficient light, possibly with more attached algae/moss (such as on stones and step edges).",
    sampling_tip: "Warm shallow steps beside sunny water heat up quickly. Watch for thread-like or sheet-like algae on cracks and edges."
  }
];

const english = document.documentElement.lang.startsWith('en');
const variant='guided';
const classKey='labmate.owner.'+variant;
const record=readJSON(classKey)||{};
const ensureStudent=async()=>({profile:{id:'personal',name:"Me",group:''}});
function logoutStudent(){}
function markExperimentVisited(){}

async function apiRequest(path,{body={}}={}){
  if (path === '/api/water/dialogue') {
    const ask = () => askClassroom(path, body);
    if (body.mode === 'part1_dimensions') return dimensionReply(body, english, ask);
    if (body.mode === 'part2_intro' || body.mode === 'part2_reflection') return scenarioReply(body, english, ask);
    return ask();
  }
  if (path === '/api/water/coach' || path === '/api/water/identify') {
    return askClassroom(path,body);
  }
  if(path.endsWith('/progress') && body.reset){record.claim=null;record.vote=null}
  if(path.endsWith('/vote'))record.vote=body.choice;
  if(path.endsWith('/claim'))record.claim={id:body.spot_id,status:'locked',holder_name:body.holder_name,group_label:body.group_label};
  if(path.endsWith('/release'))record.claim=null;
  if(path.endsWith('/verify')&&record.claim)Object.assign(record.claim,{status:'verified',my_env:body.env,my_hypothesis:body.hypothesis});
  writeJSON(classKey,record);
  const spots=SWAN_RIVER_SPOTS.map(s=>s.id===record.claim?.id?{...s,...record.claim,is_mine:true,claimed:true,holder_display:record.claim.group_label||record.claim.holder_name||"Me"}:{...s,claimed:false,status:'free',is_mine:false,holder_display:''});
  const blind_votes={sample_a:0,sample_b:0,unsure:0,total:0,my_vote:null};
  if(record.vote){blind_votes[record.vote]=1;blind_votes.total=1;blind_votes.my_vote={choice:record.vote}}
  return {spots,total_spots:spots.length,claimed_count:+!!record.claim,round_number:1,map_version:1,my_claim:spots.find(s=>s.is_mine)||null,me:{requires_access_code:false,profile_name:"Me"},blind_votes};
}
function renderChatLog(containerId, messages = []) {
  const host = $(containerId);
  host.replaceChildren();
  for (const msg of messages) {
    // Keep prior notes intact but hide premature rubric lists from older versions.
    if (containerId === 'p1-chat-log' && !state.p1DialogueReady && msg.role === 'assistant' &&
        /物理.{0,16}化学|化学.{0,16}生物|physical.{0,24}chemical|chemical.{0,24}biological/i.test(msg.content)) continue;
    const isTutor = msg.role === 'assistant';
    const row = node('div', `chat-turn ${isTutor ? 'chat-turn--tutor' : 'chat-turn--student'}`);
    row.append(
      node('span', 'chat-speaker', isTutor ? (msg.provider === "Connection tip" ? "Connection tip" : 'Dr. Pipette') : (studentProfile?.name || "Me")),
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
    5: "First confirm the experiment plan in step 4. After bringing back water samples, you can upload microscope photos or videos.",
    2: "Vote, suggest three different kinds of evidence, then complete the quiz to unlock Step 2.",
    3: "First finish step 2: complete the sewage scenario Q&A → explore the pond simulation → complete two reflective dialogue lines. Finish to unlock step 3.",
    4: "First in step 3 click to view at least 3 common aquatic organism feature cards. Then use the clues to choose a site at Swan River and design an experiment."
  };
  box.textContent = reasons[targetStage] || "First complete the guided tasks for the current step in order.";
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
  $('lab-hint').textContent=lockMap[5]?"First confirm the experiment plan. After sampling, move on to microscope observation.":"Prepare your group's microscope photo or video.";
  $('tab-sub-5').textContent=lockMap[5]?"Unlock after sampling":state.doneStages?.[5]?"First identification completed":"Upload photo or video";
  const doneMap = {
    1: !!state.drillCompleted,
    2: !!state.p2ReflectDone,
    3: Object.keys(state.visitedMicrobes).length >= 3 && s3,
    5: !!state.doneStages?.[5],
    4: record.claim?.status === 'verified'
  };

  $('tab-sub-1').textContent = doneMap[1] ? "✓ Three aspects and quiz completed" : "In progress · blind vote reasoning";
  $('tab-sub-2').textContent = lockMap[2] ? "Unlocks after step 1" : doneMap[2] ? "✓ Bioindicator completed" : "Unlocked · Scenario reasoning";
  $('tab-sub-3').textContent = lockMap[3] ? "Unlocks after step 2" : doneMap[3] ? `✓ Viewed ${Object.keys(state.visitedMicrobes).length}/8 types` : "Unlocked · Feature quick review";
  $('tab-sub-4').textContent = lockMap[4] ? "Unlocks after step 3" : doneMap[4] ? "✓ Departure plan locked" : "Unlocked · Site claim and guess";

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
  if (state.stage === 5) $('lab-site').textContent = record.claim ? SWAN_RIVER_SPOTS.find(s=>s.id===record.claim.id)?.code+" · Our group water sample" : "Field water sample";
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
  eye: "① Check clarity",
  swirl: "② Gently swirl to see suspended solids",
  close: "③ Read odor notes"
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
    progressBadge.textContent = count >= 3 ? "✓ All 3 / 3 dimensions checked" : `Checked ${count} / 3 dimensions`;
  }

  const missingLabels = ['eye', 'swirl', 'close']
    .filter(k => !state.inspectedLenses[k])
    .map(k => LENS_BUTTON_LABELS[k]);
  const clueEl = $('p1-lens-clue');
  if (clueEl) {
    const nextNudge = missingLabels.length
      ? `(Keep clicking the unchecked items above: ${missingLabels.join('、')})`
      : "(All 3 check dimensions reviewed. Cast your first intuition.)";
    clueEl.textContent = `Current dimension finding: ${spec.prompt} ${nextNudge}`;
  }
}

function renderVoteBoard(blindVotes) {
  if (!blindVotes) return;
  const total = Number(blindVotes.total) || 0;
  const a = Number(blindVotes.sample_a) || 0;
  const b = Number(blindVotes.sample_b) || 0;
  const u = Number(blindVotes.unsure) || 0;
  $('vote-total-label').textContent = total ? `Vote recorded` : "Waiting for vote...";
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
  if (state.uncovered.physical) litList.push("✓ Physical");
  if (state.uncovered.chemical) litList.push("✓ Chemical");
  if (state.uncovered.biological) litList.push("✓ Biological");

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
  const labels = allThree ? litList : ['physical','chemical','biological'].flatMap((key,i)=>state.uncovered[key]?['✓ '+['Appearance', 'What is dissolved', 'Life in the water'][i]]:[]);
  for (const label of labels) {
    const chip = node('span', 'slot-chip', label);
    chip.dataset.lit = 'true';
    slotHost.append(chip);
  }
  for (let i = litCount; i < 3; i++) {
    const chip = node('span', 'slot-chip', "○ Still to find");
    chip.dataset.lit = 'false';
    slotHost.append(chip);
  }
  $('p1-discovery-count').textContent = allThree
    ? "All 3 clues found"
    : `Clues found · ${litCount} / 3`;

  const toast = $('p1-unlock-toast');
  toast.hidden = !newlyDerived.length;
  toast.textContent = allThree
    ? "All three kinds of evidence are here. Try the quiz below."
    : `New evidence recorded.`;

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
    voteTag.textContent = "Start here";
    voteTag.dataset.done = 'false';
    chatCard.hidden = true;
    drillCard.hidden = true;

    const checkedDims = inspectedLensCount();
    $('p1-guide-bar').dataset.complete = 'false';
    $('p1-guide-kicker').textContent = "Start here · 1/3";
    $('p1-guide-text').textContent = checkedDims < 3
      ? `Check clarity, swirl each sample and read the odor notes. Then vote.`
      : "Make a prediction and explain which observation led you to it.";
    $('p1-step-pill-1').dataset.state = 'active';
    $('p1-step-pill-2').dataset.state = 'locked';
    $('p1-step-pill-3').dataset.state = 'locked';
    $('p1-footer-hint').textContent = `Observations complete: ${checkedDims}/3. Check all three before voting.`;
  } else if (!state.p1DialogueReady) {
    // Sub-step 2 active: Vote done, Dialogue visible, Downstream Quiz STRICTLY HIDDEN
    setFocusState(voteCard, 'done');
    voteTag.textContent = "✓ Blind vote completed";
    voteTag.dataset.done = 'true';

    chatCard.hidden = false;
    setFocusState(chatCard, 'focus');
    chatTag.textContent = "Current step";
    chatTag.dataset.done = 'false';
    $('p1-chat-form').hidden = false;
    $('p1-chat-done-banner').hidden = true;

    drillCard.hidden = true;
    renderChatLog('p1-chat-log', state.p1History);

    $('p1-guide-bar').dataset.complete = 'false';
    $('p1-guide-kicker').textContent = "Current task · 2/3";
    $('p1-guide-text').textContent = `What would you measure to compare the two samples? Suggest three different kinds of evidence. You have found ${litCount} of 3.`;
    $('p1-step-pill-1').dataset.state = 'done';
    $('p1-step-pill-2').dataset.state = 'active';
    $('p1-step-pill-3').dataset.state = 'locked';
    $('p1-footer-hint').textContent = `Evidence categories left: ${3 - litCount}.`;
  } else {
    // Sub-step 3 active (or all of Stage 1 done): All 3 angles derived -> Quiz NOW unlocks!
    setFocusState(voteCard, 'done');
    voteTag.textContent = "✓ Blind vote completed";
    voteTag.dataset.done = 'true';

    chatCard.hidden = false;
    setFocusState(chatCard, 'done');
    chatTag.textContent = "✓ Three aspects collected";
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
      drillTag.textContent = "Current step";
      drillTag.dataset.done = 'false';
      $('p1-guide-bar').dataset.complete = 'false';
      $('p1-guide-kicker').textContent = "Current task · 3/3";
      $('p1-guide-text').textContent = "You found all three categories. Take the quiz below to unlock Step 2.";
      $('p1-step-pill-3').dataset.state = 'active';
      $('p1-footer-hint').textContent = "Finish the quiz to unlock Step 2.";
    } else {
      setFocusState(drillCard, 'done');
      drillTag.textContent = "✓ Quiz passed";
      drillTag.dataset.done = 'true';
      $('p1-guide-bar').dataset.complete = 'true';
      $('p1-guide-kicker').textContent = "Step 1 completed";
      $('p1-guide-text').textContent = "You classified physical, chemical and biological evidence. Next, see what organisms can tell us.";
      $('p1-step-pill-3').dataset.state = 'done';
      $('p1-footer-hint').textContent = "✓ Step 1 fully completed. You can enter step 2 to learn about bioindicators.";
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
    $('drill-counter').textContent = `All passed (${total} / ${total})`;
    const doneBox = node('div', 'drill-explain-box');
    doneBox.dataset.kind = 'correct';
    doneBox.append(
      node('strong', '', "✓ Three questions complete."),
      node('p', '', "Continue to Step 2 to learn about bioindicators.")
    );
    const replayBtn = node('button', 'btn-ghost', "Practice the sorting questions again");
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
  $('drill-counter').textContent = `Question ${state.drillIndex + 1} / ${total}`;

  if (q.badge) {
    const row = node('div', 'drill-badge-row');
    row.append(node('span', 'rem-pill', `${q.badge} · Reinforcement practice for the confusing point just now`));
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
      exp.append(node('strong', '', "✓ Accurate judgment"), node('p', '', q.correctExplain));
    } else {
      const specificWhy = q.wrongExplain?.[attempt.picked] || "Note whether the measurement is a physical state, a dissolved chemical component, or a living organism.";
      exp.append(
        node('strong', '', `✗ Easily confused here (should belong to: ${DIMENSION_LABELS[q.answer]})`),
        node('p', '', specificWhy),
        node('p', '', `Correct reasoning: ${q.correctExplain}`)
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
    const nextBtn = node('button', 'btn-primary', isLast ? "Complete the mini-quiz to unlock step 2 ✓" : "Next question →");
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
    introBadge.textContent = "Start here";
    introBadge.dataset.done = 'false';
    sandboxCard.hidden = true;
    reflectCard.hidden = true;

    $('p2-guide-bar').dataset.complete = 'false';
    $('p2-guide-kicker').textContent = "Start here · 1/3";
    $('p2-guide-text').textContent = "What traces might wastewater leave behind? Share a prediction and a way to check it.";
    $('p2-step-pill-1').dataset.state = 'active';
    $('p2-step-pill-2').dataset.state = 'locked';
    $('p2-step-pill-3').dataset.state = 'locked';
    $('p2-footer-hint').textContent = "Sub-step 1 in progress: please complete the scenario Q&A above.";
  } else if (!state.p2SandboxExplored) {
    setFocusState(introCard, 'done');
    introBadge.textContent = "✓ Bioindication introduced";
    introBadge.dataset.done = 'true';

    sandboxCard.hidden = false;
    setFocusState(sandboxCard, 'focus');
    sandboxTag.textContent = "Current step";
    sandboxTag.dataset.done = 'false';
    $('p2-sandbox-cta-row').hidden = false;
    reflectCard.hidden = true;

    $('p2-guide-bar').dataset.complete = 'false';
    $('p2-guide-kicker').textContent = "Current task · 2/3";
    $('p2-guide-text').textContent = "Switch between the three ponds. How do the organisms change in each one?";
    $('p2-step-pill-1').dataset.state = 'done';
    $('p2-step-pill-2').dataset.state = 'active';
    $('p2-step-pill-3').dataset.state = 'locked';
    $('p2-footer-hint').textContent = "Sub-step 2 in progress: click to switch sandbox environment buttons to open the critical thinking Q&A.";
  } else {
    setFocusState(introCard, 'done');
    introBadge.textContent = "✓ Bioindication introduced";
    introBadge.dataset.done = 'true';

    sandboxCard.hidden = false;
    setFocusState(sandboxCard, 'done');
    sandboxTag.textContent = "✓ Sandbox explored";
    sandboxTag.dataset.done = 'true';
    $('p2-sandbox-cta-row').hidden = true;

    reflectCard.hidden = false;
    $('p2-step-pill-1').dataset.state = 'done';
    $('p2-step-pill-2').dataset.state = 'done';

    if (!state.p2ReflectDone) {
      setFocusState(reflectCard, 'focus');
      reflectBadge.textContent = `Current step · Critical thinking ${state.p2ReflectStep} / 2`;
      reflectBadge.dataset.done = 'false';
      $('p2-guide-bar').dataset.complete = 'false';
      $('p2-guide-kicker').textContent = "Current task · 3/3";
      $('p2-guide-text').textContent = `Discuss both questions to open the field guide. Question ${state.p2ReflectStep} of 2.`;
      $('p2-step-pill-3').dataset.state = 'active';
      $('p2-footer-hint').textContent = `Sub-step 3 in progress: complete the critical thinking Q&A (${state.p2ReflectStep}/2) to enter step 3.`;
    } else {
      setFocusState(reflectCard, 'done');
      reflectBadge.textContent = "✓ Critical thinking complete";
      reflectBadge.dataset.done = 'true';
      $('p2-guide-bar').dataset.complete = 'true';
      $('p2-guide-kicker').textContent = "Step 2 completed";
      $('p2-guide-text').textContent = "You have considered how sampling and water conditions can affect your observations. Next, explore the field guide.";
      $('p2-step-pill-3').dataset.state = 'done';
      $('p2-footer-hint').textContent = "✓ Step 2 fully completed. Click the button to enter step 3!";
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
    if (sampleIds[item.id]) btn.dataset.samples = "Real photo";
    grid.append(btn);
  }

  const seenCount = Object.keys(state.visitedMicrobes).length;
  const readyForStage4 = seenCount >= 3;

  $('microbe-img').src = active.photo;
  $('microbe-img').alt = active.name + "Optical micrograph";
  $('microbe-motion-pill').textContent = active.motionBadge;
  $('microbe-title').textContent = `${active.name} (${active.latin})`;
  $('microbe-tagline').textContent = active.tagline;
  $('microbe-seen-badge').textContent = `Viewed ${seenCount} / ${CONCISE_MICROBES.length}`;

  if (!readyForStage4) {
    $('p3-guide-bar').dataset.complete = 'false';
    $('p3-guide-kicker').textContent = "Current task";
    $('p3-guide-text').textContent = `Look for a distinctive feature on each card. Open ${3 - seenCount} more to unlock the sampling map.`;
    $('p3-footer-hint').textContent = `Click to browse ${3 - seenCount} more species to unlock step 4.`;
  } else {
    $('p3-guide-bar').dataset.complete = 'true';
    $('p3-guide-kicker').textContent = "Unlock condition reached";
    $('p3-guide-text').textContent = `You have explored ${seenCount} of 8 groups. Keep browsing or choose a sampling site at Swan River.`;
    $('p3-footer-hint').textContent = "✓ You know the common indicator organisms. You can enter step 4 site selection and experiment design!";
  }
  $('p3-next-stage-btn').disabled = !readyForStage4;
  updateStageTabsUI();

  const overlay = $('microbe-overlay-svg');
  const legend = $('microbe-annotation-legend');
  overlay.replaceChildren();
  legend.replaceChildren();
  $('toggle-annotations-btn').setAttribute('aria-pressed', String(state.showAnnotations));
  $('toggle-annotations-btn').textContent = state.showAnnotations ? "Hide structure labels" : "Show structure labels";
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
  $('btn-toggle-why').textContent = state.openWhy ? "Collapse why it can indicate water quality ▲" : "Why can it indicate water quality? ▼";
  $('drawer-why').hidden = !state.openWhy;
  $('microbe-why-text').textContent = active.whyDeep;

  $('btn-toggle-pitfall').setAttribute('aria-expanded', String(state.openPitfall));
  $('btn-toggle-pitfall').textContent = state.openPitfall ? "Collapse microscope pitfall guide ▲" : "Microscope observation pitfall guide ▼";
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
  setChip('p4-chip-target', hasTarget, "✓ Observed organism", "○ Observe organisms");
  setChip('p4-chip-prediction', hasPred, "✓ Predicted phenomenon", "○ Predict phenomena");
  setChip('p4-chip-reasoning', hasReason, "✓ Inferred cause", "○ Infer reasons");

  const targetStr = state.designSlots.target_organisms || '';
  for (const card of document.querySelectorAll('.habitat-hint-card')) {
    const picked = !!card.dataset.orgName && targetStr.includes(card.dataset.orgName);
    card.dataset.selected = String(picked);
    const cue = card.querySelector('.habitat-pick-cue');
    if (cue) cue.textContent = picked ? "✓ Selected as target" : "+ Add to dialogue";
  }

  $('p4-locked-hint').hidden = !!myClaim;
  $('p4-design-section').hidden = !myClaim;

  if (!myClaim) {
    setFocusState($('spot-action-card'), 'focus');
    $('p4-guide-bar').dataset.complete = 'false';
    $('p4-guide-kicker').textContent = "Start here · 1/3";
    $('p4-guide-text').textContent = "Click a green empty site on the Swan River map below, then click the claim button to lock it for your group. After claiming, the experiment design dialogue opens automatically.";
    $('p4-step-pill-1').dataset.state = 'active';
    $('p4-step-pill-2').dataset.state = 'locked';
    $('p4-step-pill-3').dataset.state = 'locked';
  } else if (!allSlotsReady) {
    setFocusState($('spot-action-card'), 'done');
    setFocusState($('p4-dialogue-card'), 'focus');
    setFocusState($('p4-mission-card'), 'idle');
    $('p4-chat-step-tag').textContent = "Current step";
    $('p4-chat-step-tag').dataset.done = 'false';

    $('p4-guide-bar').dataset.complete = 'false';
    $('p4-guide-kicker').textContent = "Current task · 2/3";
    $('p4-guide-text').textContent = myClaim.code + ' · ' + designReply({slots:state.designSlots},null,english).reply;
    $('p4-step-pill-1').dataset.state = 'done';
    $('p4-step-pill-2').dataset.state = 'active';
    $('p4-step-pill-3').dataset.state = 'locked';
  } else if (!isVerified) {
    setFocusState($('spot-action-card'), 'done');
    setFocusState($('p4-dialogue-card'), 'done');
    setFocusState($('p4-mission-card'), 'focus');
    $('p4-chat-step-tag').textContent = "✓ All three elements ready";
    $('p4-chat-step-tag').dataset.done = 'true';

    $('p4-guide-bar').dataset.complete = 'false';
    $('p4-guide-kicker').textContent = "Final step · 3/3";
    $('p4-guide-text').textContent = "Observation target, prediction, and cause are all set! Check the group experiment launch task card below, and click confirm question and hypothesis to generate the complete experiment plan.";
    $('p4-step-pill-1').dataset.state = 'done';
    $('p4-step-pill-2').dataset.state = 'done';
    $('p4-step-pill-3').dataset.state = 'active';
  } else {
    setFocusState($('spot-action-card'), 'done');
    setFocusState($('p4-dialogue-card'), 'done');
    setFocusState($('p4-mission-card'), 'done');
    $('p4-chat-step-tag').textContent = "✓ All three elements ready";
    $('p4-chat-step-tag').dataset.done = 'true';

    $('p4-guide-bar').dataset.complete = 'true';
    $('p4-guide-kicker').textContent = "Experiment plan generated";
    $('p4-guide-text').textContent = `Locked ${myClaim.code} and generated your group's complete experiment execution plan! Follow the 5 steps at the bottom to complete sampling, slide preparation, and microscope verification.`;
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

  const groupIdentity = [state.groupLabel, state.holderName].filter(Boolean).join(' · ') || "Group bench";
  const spotCleanTitle = myClaim.title.replace("(candidate)", '');
  const compareDesc = compareSpot
    ? `${compareSpot.code}「${compareSpot.title.replace("(candidate)", '')}」${compareSpot.claimed ? `(can exchange data with ${compareSpot.holder_display})` : "(cross-habitat control site)"}`
    : "Experimental groups in adjacent flow speed or light zones";

  const microHabitatWhere = matchedMicrobes
    .map(m => `${m.name} (${m.likelyWhere.replace("Most likely to appear at", '')})`)
    .join('；');

  const steps = [
    {
      key: 'step1_prep',
      title: "Step 1 · Equipment check, labeling, and group roles",
      duration: "About 2 minutes",
      bullets: [
        `Label containers to avoid mix-ups: prepare 1 clean sampling bottle, attach a ${myClaim.code} · ${groupIdentity} label, and pair it with 2 dedicated Pasteur pipettes. Never mix pipettes from different sampling sites.`,
        `Set up the microscope station: check the optical microscope (4×, 10×, 40× objectives), 2 clean slides, 2 coverslips, tweezers, and absorbent paper${fastSwimmers.length ? `, and prepare a very small amount of absorbent cotton fibers (used only to slow down the fast-swimming ${fastSwimmers.map(m => m.name).join('、')})` : ''}.`,
        "Clarify group roles: assign the field water collector, the environment verification recorder, and the microscope slide preparation and focus operator. After returning to the lab, take turns observing and verifying."
      ]
    },
    {
      key: 'step2_sample',
      title: `Step 2 · Go to ${myClaim.code}「${spotCleanTitle}」site verification and spot sampling`,
      duration: "About 6 minutes",
      bullets: [
        `Precise location and three environmental checks: arrive at landmark「${myClaim.landmark}」. Do not disturb the water first. Visually verify whether the real site matches your group's expectations (${state.env.turbidity} | ${state.env.light} | ${state.env.algae}) and record any differences.`,
        `Sampling tips for this site: ${myClaim.sampling_tip}`,
        `Target the sampling microhabitat of [${targetStr}] : use the dropper close to ${microHabitatWhere} to collect the water sample.`,
        "Keep organisms alive and avoid sand: leave about 1/3 air space in the sampling bottle to prevent oxygen depletion on the return trip. Never stab the riverbed hard and suck up coarse sand (coarse sand raises the coverslip, making high-power focusing impossible or even crushing the slide)."
      ]
    },
    {
      key: 'step3_slide',
      title: "Step 3 · Make a temporary slide (avoid bubbles and slow down fast movers)",
      duration: "About 3 minutes",
      bullets: [
        `Take a high-hit-rate water drop: let the sampling bottle stand for about 30 seconds. Use the dropper close to ${myClaim.zone === 'clear' ? "Surface layer and fine suspended particles" : "Edges of green algal filaments, plant debris, or stone scrapings"} inside the bottle to take 1 drop of water sample and place it in the center of the slide.`,
        fastSwimmers.length
          ? `Slow down fast swimmers: before placing the coverslip, use tweezers to gently lay 2–3 very fine cotton fibers into the water drop to trap fast-moving ${fastSwimmers.map(m => m.name).join('、')} in a small grid for easier observation of details.`
          : "Spread algal clumps: if the water drop contains tangled green algal filaments or debris, gently tease and flatten them with the tip of the tweezers to avoid dark clumps that block light.",
        "Lower the coverslip at 45°: hold the coverslip with tweezers. Touch one edge to the water drop first, then slowly lower it at a 45° angle to expel air. If too much water overflows, gently absorb it from the side with absorbent paper (do not press the coverslip directly)."
      ]
    },
    {
      key: 'step4_observe',
      title: `Step 4 · Graded microscope observation and [${targetStr}] feature verification`,
      duration: "About 15 minutes · core step",
      bullets: [
        "Strictly low power first, high power later: start with the 4× or 10× low-power objective. Adjust the coarse/fine focus knobs to find the focal plane. Slowly scan the whole slide in a zigzag path. When a suspected target is found, always move it to the center of the field of view first, then switch to the 40× high-power objective (never turn the coarse focus knob at this point! Only fine-tune the fine focus and aperture!).",
        "Rule out false targets in three seconds: ① A round, thick black edge with a bright center is an [air bubble] . ② Small particles jiggling irregularly in place are [Brownian motion debris] . ③ If all particles in the field drift uniformly in the same direction, that is [coverslip water flow] . Look for structural features and self-directed movement first. Do not jump to conclusions!"
      ],
      targetCards: matchedMicrobes.map(m => ({
        name: `${m.name} (${m.latin})`,
        motion: m.motionBadge,
        features: m.features.join('；'),
        pitfall: m.pitfallTip
      }))
    },
    {
      key: 'step5_verify',
      title: "Step 5 · Record evidence, test hypotheses, and compare across sites",
      duration: "About 5 minutes",
      bullets: [
        `Collect objective evidence: take at least 2 micrographs of a clear target (for motile organisms, a 5-second video is recommended). Record the abundance level of [${targetStr}]  (large aggregation / scattered few / not found in 2 consecutive slides) and note other organisms present in the field of view.`,
        `Test your group's starting hypothesis: compare your prediction「${predStr}」and reason「${reasonStr}」. Do the measured evidence support, partially support, or refute the hypothesis?`,
        `Cross-habitat comparison and second check: compare with ${compareDesc}. If nothing is seen on the first slide, first check whether you only took clear surface water or whether the focus is stuck on the top surface of the coverslip. Take a second slide from the debris edge at the bottom of the bottle to recheck!`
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
    ["Lab group and members", plan.groupIdentity, false],
    ["Sampling site and specific landmark", `${plan.myClaim.code} · ${plan.spotCleanTitle} (${plan.myClaim.landmark})`, false],
    ["On-site environmental check baseline", `${state.env.turbidity} ｜ ${state.env.light} ｜ ${state.env.algae}`, false],
    ["Recommended cross-habitat comparison site", plan.compareDesc, false],
    [
      "Group inquiry question, prediction, and scientific rationale",
      ` [Key organism to find] ${plan.targetStr} |  [Predicted phenomenon] ${plan.predStr} |  [Inferred reason] ${plan.reasonStr}`,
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
          node('strong', '', `Target ID card · ${tc.name} (${tc.motion})`),
          node('p', '', `Check morphology: ${tc.features}`),
          node('p', '', `Pitfall warning: ${tc.pitfall}`)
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
      node('p', 'muted-small', `Landmark: ${spot.landmark}`),
      node('p', '', spot.map_prediction)
    );
    if (!spot.claimed) {
      const btn = node('button', 'btn-primary', `Claim ${spot.code} (locked for this group)`);
      btn.type = 'button';
      btn.addEventListener('click', () => void claimSpot(spot.id));
      host.append(btn);
    } else if (spot.is_mine) {
      host.append(node('p', 'badge-pill', `Claimed by this group · ${spot.holder_display}`));
      const rel = node('button', 'btn-ghost', spot.status === 'verified' ? "Unlock and reselect site" : "Switch to another observation point");
      rel.type = 'button';
      rel.addEventListener('click', () => void releaseSpot(spot.status === 'verified'));
      host.append(rel);
    } else {
      const warn = node('p', 'feedback-box', `Already claimed by ${spot.holder_display}, cannot be chosen again.`);
      warn.dataset.tone = 'warn';
      host.append(warn);
    }
  }

  $('claimed-counter').textContent = `Claimed ${latestSnapshot?.claimed_count || 0} / ${spots.length || 6}`;
  $('round-label').textContent = `Round ${latestSnapshot?.round_number || 1} classroom sampling`;

  const ul = $('class-roster-list');
  ul.replaceChildren();
  for (const s of spots) {
    const li = node('li', 'roster-row');
    li.dataset.state = !s.claimed ? 'free' : s.is_mine ? 'mine' : 'taken';
    li.append(
      node('span', '', `${s.code} ${s.title.replace("(candidate)", '')}`),
      node('span', 'roster-owner', !s.claimed ? "Available" : s.is_mine ? `This group · ${s.holder_display}` : `Locked · ${s.holder_display}`)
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
    $('mission-spot-line').textContent = `This group locked sampling site: ${myClaim.code} \"${myClaim.title.replace("(candidate)", '')}\" (${myClaim.holder_display})`;
    $('p4-lock-stamp').hidden = myClaim.status !== 'verified';
    if (!state.p4History.length) {
      state.p4History = [{
        role: 'assistant',
        content: `Locked ${myClaim.code} \"${myClaim.title.replace("(candidate)", '')}\" (${myClaim.zone_label.replace("(Candidate area)", '')})! Considering the microenvironment here, which one or two organisms do you most hope to find under the microscope?`
      }];
      renderChatLog('p4-chat-log', state.p4History);
    }
  } else {
    $('mission-spot-line').textContent = "Sampling site: Please first click a green available site on the Swan River map above to claim";
    $('p4-lock-stamp').hidden = true;
  }

  renderPart4DesignProgress();
}

function applySnapshot(snapshot) {
  if (!snapshot || !Array.isArray(snapshot.spots)) return;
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

function switchDesign(nextId) {
  const oldId = latestSnapshot?.my_claim?.id;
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
  if (!state.groupLabel && !state.holderName) {
    setMapToast("Please first fill in the \"Device group number\" or \"Group code\" above before claiming a site!", 'warn');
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
    switchDesign(spotId);
    const sp = res.spots?.find(s => s.id === spotId);
    if (sp && state.p4History.filter(m => m.role === 'user').length === 0) {
      state.p4History = [{
        role: 'assistant',
        content: `Locked ${sp.code} \"${sp.title.replace("(candidate)", '')}\" (${sp.zone_label.replace("(Candidate area)", '')})! Considering the environment here, which one or two organisms do you most hope to find under the microscope?`
      }];
      saveLocal();
      renderChatLog('p4-chat-log', state.p4History);
    }
    saveLocal();
    applySnapshot(res);
    setMapToast(`Claimed ${sp?.code || spotId}! The experiment design dialogue below is now open ↓`, 'ok');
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
    switchDesign('');
    saveLocal();
    applySnapshot(res);
    setMapToast("Site released, you can claim another available site on the map.", 'info');
  } catch (err) {
    setMapToast(err.message, 'warn');
  }
}

function exportGuidedMarkdown() {
  const plan = buildProtocolData();
  const mySpot = latestSnapshot?.my_claim;
  const lines = [
    "# Campus water microscopic ecology observation × microscope water quality testing · Complete experiment execution plan for this group",
    '',
    `- **Experiment group and members**: ${[state.groupLabel, state.holderName].filter(Boolean).join(' · ') || "Not filled"}`,
    `- **Claimed sampling site**: ${mySpot ? `${mySpot.code} · ${mySpot.title} (${mySpot.landmark})` : "Not yet claimed"}`,
    `- **On-site environment reference**: ${state.env.turbidity} | ${state.env.light} | ${state.env.algae}`,
    plan ? `- **Recommended cross-habitat comparison sites**: ${plan.compareDesc}` : '',
    '',
    "## 1. Core research questions and hypotheses before departure",
    `1. **Key indicator organisms to find**: ${state.designSlots.target_organisms || "To be added"}`,
    `2. **Predicted phenomena before experiment**: ${state.designSlots.prediction || "To be added"}`,
    `3. **Scientific reasoning basis (why)**: ${state.designSlots.reasoning || "To be added"}`
  ].filter(Boolean);

  if (plan) {
    lines.push('', "## 2. Step-by-step experiment operation guide (check in order)");
    for (const step of plan.steps) {
      const doneMark = state.protocolChecks?.[step.key] ? '[x]' : '[ ]';
      lines.push('', `### ${doneMark} ${step.title} (${step.duration})`);
      for (const b of step.bullets) {
        lines.push(`- ${b}`);
      }
      if (step.targetCards?.length) {
        for (const tc of step.targetCards) {
          lines.push(`  - **${tc.name} (${tc.motion})**`);
          lines.push(`    - Verify morphology: ${tc.features}`);
          lines.push(`    - Pitfall reminder: ${tc.pitfall}`);
        }
      }
    }
  }

  download(lines.join('\n'), `Swan River microscope complete experiment plan_${state.holderName || "This group"}.md`, 'text/markdown;charset=utf-8');
}

async function resetCurrentStudentRecord() {
  if (!studentProfile?.id) return;
  const ok = window.confirm(`Are you sure you want to clear the current student (${studentProfile.name})'s Q&A records and progress on this page and start over from scratch?\n`);
  if (!ok) return;
  try {
    const snap = await apiRequest('/api/water/progress', {
      method: 'POST',
      body: {variant: 'guided', reset: true, release_spot: false}
    });
    try { localStorage.removeItem(activeStorageKey); } catch {}
    hydrateStudentState(null);
    state.holderName = studentProfile.name || '';
    state.groupLabel = studentProfile.group || '';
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
    $('tab-sub-5').textContent="First identification completed";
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
  badge.textContent = "Classroom version";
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
        content: `You just voted \"${VOTE_LABELS[myChoice] || "Your intuition"}\". What difference between the two samples led you to that choice?`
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
      if (!check.ok) throw new Error("Invitation code incorrect, please try again.");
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
            content: `You just voted \"${VOTE_LABELS[choice] || "Your intuition"}\" — can you tell me why? What feature of the water sample were you mainly looking at?`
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
    sendBtn.textContent = "Thinking…";
    const started=Date.now();
    const waiting=setInterval(()=>{sendBtn.textContent="Thinking · "+Math.round((Date.now()-started)/1000)+" seconds"},1000);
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
        if (!prevUncovered.physical && res.uncovered.physical) newlyDerived.push("Physical");
        if (!prevUncovered.chemical && res.uncovered.chemical) newlyDerived.push("Chemical");
        if (!prevUncovered.biological && res.uncovered.biological) newlyDerived.push("Biological");
        state.uncovered = {
          physical: !!res.uncovered.physical,
          chemical: !!res.uncovered.chemical,
          biological: !!res.uncovered.biological
        };
      }
      const allThreeNow = state.uncovered.physical && state.uncovered.chemical && state.uncovered.biological;
      const feedback=checkExampleReply(res.reply, res.practice, state.p1Practice, state.uncovered);
      state.p1Practice = allThreeNow ? null : res.practice || null;
      const justFinishedDialogue = !state.p1DialogueReady && allThreeNow && !!res.ready;
      if (allThreeNow && res.ready) state.p1DialogueReady = true;
      if(feedback) state.p1History.push({role:'assistant', content:feedback, provider:'Dr. Pipette'});
      saveLocal();
      renderPart1({
        newlyDerived,
        scrollTarget: ''
      });
      if (justFinishedDialogue || state.p1Practice) {
        input.blur();
        requestAnimationFrame(()=>{
          const target = justFinishedDialogue ? $('p1-drill-section') : $('p1-support');
          target?.scrollIntoView({behavior:'smooth',block:'center'});
        });
      } else if (!pick) input.focus();
      else $('p1-chat-log').lastElementChild?.scrollIntoView({behavior:'smooth',block:'nearest'});
    } catch (err) {
      if (conversation !== state.p1History) return;
      if (err.status === 401) $('access-banner').hidden = false;
      if(!pick) input.value = msg;
      state.p1History = [...prevHist, {role:'assistant',provider:"Connection tip",content:err.message}];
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
    sendBtn.textContent = "Thinking…";
    const started=Date.now();
    const waiting=setInterval(()=>{sendBtn.textContent="Thinking · "+Math.round((Date.now()-started)/1000)+" seconds"},1000);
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
      state.p2NeedsHint = !res.ready;
      const justUnlocked = !state.p2SandboxUnlocked && !!res.ready;
      if (res.ready) state.p2SandboxUnlocked = true;
      state.p2IntroHistory.push({role:'assistant', content:res.reply, provider:'Dr. Pipette'});
      saveLocal();
      renderPart2({scrollTarget: justUnlocked ? 'sandbox' : ''});
      if (!state.p2SandboxUnlocked) $('p2-intro-input')?.focus();
    } catch (err) {
      if (conversation !== state.p2IntroHistory) return;
      if (err.status === 401) $('access-banner').hidden = false;
      state.p2IntroHistory = prevHist;
      input.value = msg;
      state.p2IntroHistory.push({role:'assistant', provider:"Connection tip", content:err.message});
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
    sendBtn.textContent = "Thinking…";
    const started=Date.now();
    const waiting=setInterval(()=>{sendBtn.textContent="Thinking · "+Math.round((Date.now()-started)/1000)+" seconds"},1000);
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
      state.p2ReflectHistory = [...prevHist,{role:'assistant',provider:"Connection tip",content:err.message}];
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
  $('group-label-input').addEventListener('input', e => { state.groupLabel = e.target.value; saveLocal(); });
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
    const cue = node('span', 'habitat-pick-cue', "+ Add to dialogue");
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
        inp.value = `We hope to focus on observing ${m.name}`;
      } else if (cur.startsWith("We hope to focus on observing") && !cur.includes(m.name)) {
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
    sendBtn.textContent = "Thinking…";
    const started=Date.now();
    const waiting=setInterval(()=>{sendBtn.textContent="Thinking · "+Math.round((Date.now()-started)/1000)+" seconds"},1000);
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
      state.p4History = [...prevHist, {role:'assistant',provider:"Connection tip",content:err.message}];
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
            question: `At the selected sampling site, observe  [${target}] : predict ${pred}`,
            predicted_organisms: target,
            reasoning: reason
          }
        }
      });
      state.protocolGenerated = true;
      saveLocal();
      applySnapshot(snap);
      renderExperimentProtocol({scrollIntoView: true});

      status.textContent = "✓ Questions and hypotheses locked, and the group's exclusive \"Complete experiment execution plan\" has been generated below ↓";
    } catch (err) {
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
      $('teacher-manage-status').textContent = "Site released.";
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
      $('teacher-manage-status').textContent = `Round ${snap.round_number} new class classroom started.`;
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

  const validInitialStage = isStageUnlocked(state.stage) ? state.stage : 1;
  state.stage = validInitialStage;
  setStage(validInitialStage, {scroll: false});

  if (initialSnap) applySnapshot(initialSnap);
  await refreshState();
  $('sse-status-pill').textContent="Personal sampling map";
}

void init();
