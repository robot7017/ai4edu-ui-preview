import {createSpotSync} from './spot-sync.js?build=map12';
import {askClassroom} from './en-classroom-request.js?build=talk8';
import {buildPondSandboxSvg,buildStorySvg} from './en-visuals.js?build=gzbi1';
import {sampleIds, mountSamples, mountLab} from './en-field.js?build=talk8';
import {$, node, download, readJSON, writeJSON, storedToken} from './en-experiment-ui.js?build=gzbi1';

import {addPhotoFiles, renderPhotoGrid, openPhotoDialog} from './en-observation-photos.js?build=gzbi1';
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
} from './en-water-microbes-data.js?build=gzbi1';
import {createSwanRiverMap} from './en-water-river-map.js?build=map12';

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
    matches_map: "On-site check basically matches map candidate guesses",
    turbidity: "Slightly yellow-green, few suspended fine particles",
    light: "Under bridge weak light/damp",
    flow: "Slow flow bank or inner bend deposition area",
    algae: "Stone/steps have obvious green fuzzy or filamentous algae",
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

const variant='card';
const mapRound=new URLSearchParams(location.search).get('round')||'class';
const classKey='labmate.owner.'+variant+(mapRound==='class'?'':'.'+mapRound);
const record=readJSON(classKey)||{};
const sync = createSpotSync({
  spots: SWAN_RIVER_SPOTS, state, record, classKey,
  onUpdate: snapshot => applyServerSnapshot(snapshot),
  notify: (message, tone) => setMapToast(message, tone)
});
const ensureStudent=async()=>({profile:{id:'personal',name:"Me",group:''}});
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
  $('lens-question').textContent = "Thinking prompt:" + spec.prompt;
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
  $('vote-total-label').textContent = total ? `Vote recorded` : "Waiting for the first machine to vote…";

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
    const toggle = node('button', isOpen ? 'btn-ghost' : 'btn-secondary', isOpen ? "Collapse clue reasoning" : "Flip to view science clues →");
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
    ['physical', "Physical"],
    ['chemical', "Chemical"],
    ['biological', "Biological"]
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
          fb.textContent = `✓ \"${item.text}\" is a ${dimLabel} indicator!`;
        } else {
          fb.dataset.tone = 'warn';
          fb.textContent = `Think again: ${item.hint}`;
        }
        renderDimensionPuzzle();
      });
      group.append(btn);
    }
    row.append(group);
    host.append(row);
  }
  $('puzzle-progress').textContent = `Sorted ${solvedCount} / ${DIMENSION_PUZZLE_ITEMS.length}`;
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
      const fb = node('p', 'feedback-box', solved ? q.explain : (q.hint || "Look at the key feature clues in the question again and try a different angle!"));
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
    if (sampleIds[item.id]) btn.dataset.samples = "Real photo";
    grid.append(btn);
  }

  const mainImg = $('microbe-img');
  mainImg.src = active.photo;
  mainImg.alt = active.photoAlt;
  $('microbe-motion-pill').textContent = active.motionBadge;
  $('microbe-category').textContent = `${active.category} · ${active.latin}`;
  $('microbe-title').textContent = active.name;
  $('microbe-seen-badge').textContent = `Explored ${Object.keys(state.visitedMicrobes).length} / ${MICROBES_GUIDE.length}`;

  // Structural annotation SVG overlay + numbered legend
  const overlay = $('microbe-overlay-svg');
  const legend = $('microbe-annotation-legend');
  overlay.replaceChildren();
  legend.replaceChildren();
  $('toggle-annotations-btn').setAttribute('aria-pressed', String(state.showAnnotations));
  $('toggle-annotations-btn').textContent = state.showAnnotations ? "Hidden feature perspective labels" : "Show feature overlay annotations";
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
  $('lab-site').textContent = site ? site.code + " · Our group water sample" : "Field water sample";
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
    host.append(node('p', 'muted-small', "Loading Swan River—Red Bird Plaza candidate sites…"));
    return;
  }

  const zoneChip = node('span', 'spot-zone-chip', spot.zone_label);
  zoneChip.dataset.zone = spot.zone;
  host.append(
    zoneChip,
    node('h3', '', `${spot.code} · ${spot.title}`),
    node('p', 'muted-small', `Location landmark: ${spot.landmark}`),
    node('p', '', `Map candidate features: ${spot.map_prediction}`),
    node('p', 'muted-note', `Sampling tip: ${spot.sampling_tip}`),
    node('p', 'verify-caution', "Field check reminder: this map is based on public data and terrain guesses, please visit the site to check silt, moss and clear water distribution!")
  );

  const mine = latestServerSnapshot.my_claim;
  if (spot.pending && !spot.claimed) {
    host.append(node('p','muted-small','Availability unknown. Reconnect or use the booking desk on a connected computer.'));
  } else if (!spot.claimed && mine && !mine.can_manage) {
    host.append(node('p', 'muted-note', `Your group has ${mine.code}. Only the device that claimed it can change sites.`));
  } else if (!spot.claimed) {
    const claimBtn = node('button', 'btn-primary', mine
      ? `Switch to ${spot.code}`
      : `Claim ${spot.code} (locked for this group)`);
    if (mine) host.append(node('p', 'muted-note', 'Save your notes before switching. A successful change clears the previous site’s hypothesis and photos.'));
    claimBtn.type = 'button';
    claimBtn.addEventListener('click', () => void claimSpot(spot.id));
    host.append(claimBtn);
  } else if (spot.is_mine) {
    const statusText = spot.status === 'verified'
      ? `✅ This group (${spot.holder_display}) has confirmed field records and locked the hypothesis`
      : `🚩 This group (${spot.holder_display}) has claimed this site`;
    host.append(node('p', 'badge-pill', statusText));
    if (!spot.can_manage) {
      host.append(node('p', 'muted-note', "You can record your experiment here. Only the device that claimed this site can release or change it."));
      return;
    }
    const releaseBtn = node('button', 'btn-ghost', spot.status === 'verified' ? "Unlock and choose a site again" : "Release this site and choose another observation point");
    releaseBtn.type = 'button';
    releaseBtn.addEventListener('click', () => void releaseMySpot(spot.status === 'verified'));
    host.append(releaseBtn);
  } else {
    const lockedMsg = node('p', 'feedback-box', `🔒 This site has been claimed by ${spot.holder_display} first, other machines cannot choose it again. You can choose it as a cross-habitat reference point for your hypothesis below!`);
    lockedMsg.dataset.tone = 'warn';
    host.append(lockedMsg);
  }
}

function renderClassRosterAndCompareOptions() {
  const spots = latestServerSnapshot?.spots || [];
  $('claimed-counter').textContent = !latestServerSnapshot?.synced ? (latestServerSnapshot?.copy ? 'Saved' : 'Not verified') : `Claimed ${latestServerSnapshot?.claimed_count || 0} / ${spots.length || 6}`;
  $('round-label').textContent = `Round ${latestServerSnapshot?.round_number || 1} classroom sampling`;

  const ul = $('class-roster-list');
  ul.replaceChildren();
  for (const spot of spots) {
    const li = node('li', 'roster-row');
    const rowState = spot.pending && !spot.claimed ? 'unknown' : !spot.claimed ? 'free' : spot.is_mine ? 'mine' : 'taken';
    li.dataset.state = rowState;
    const left = node('span', '', `${spot.code} ${spot.title.replace("(candidate)", '')}`);
    const rightText = spot.pending && !spot.claimed ? 'Not verified' : !spot.claimed
      ? "Available"
      : spot.is_mine
        ? `🚩 This group · ${spot.holder_display}${spot.status === 'verified' ? " (hypothesis submitted)" : ''}`
        : `🔒 ${spot.holder_display}${spot.status === 'verified' ? " (hypothesis submitted)" : ''}`;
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
    const peerNote = spot.pending && !spot.claimed ? ' — Not verified' : spot.claimed ? ` — claimed by ${spot.holder_display}, can be compared across groups!` : " — not yet claimed";
    const opt = node('option', '', `${spot.code} ${spot.title.replace("(candidate)", '')} (${spot.zone_label.replace("(Candidate area)", '')})${peerNote}`);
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
    $('hyp-spot-banner').textContent = `Current site locked by this group: ${mySpot.code} \"${mySpot.title}\" (${mySpot.zone_label}) · Claim identity: ${mySpot.holder_display}`;
    $('p4-lock-stamp').hidden = mySpot.status !== 'verified';
    $('handoff-summary-card').hidden = mySpot.status !== 'verified';
    if (mySpot.status === 'verified') {
      $('handoff-title').textContent = `${mySpot.code} \"${mySpot.title.replace("(candidate)", '')}\" sampling plan and hypothesis are ready!`;
      $('handoff-summary-text').textContent = `Research question: ${state.hypothesis.question} | Predicted observation target: ${state.hypothesis.predicted_organisms || "To be added"}`;
    }
  } else {
    $('hyp-spot-banner').textContent = "No site claimed yet: please first click a green free site on the Swan River—Red Bird Plaza dynamic map above!";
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
    setMapToast("Choose your group number above the map first.", 'warn');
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
    setMapToast(`Successfully locked ${claimed?.code || spotId} \"${claimed?.title || ''}\" for this group!`, 'ok');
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
    setMapToast("Original sampling site released, now you can choose a free candidate site again on the map.", 'info');
  } catch (error) {
    if (error.data?.spots) applyServerSnapshot(error.data);
    setMapToast(error.message, 'warn');
  }
}

/* ==================== Export Markdown Report ==================== */
function exportMarkdownSummary() {
  const mySpot = latestServerSnapshot?.my_claim;
  const lines = [
    "# Campus water micro-ecology observation and microscope water quality testing · first four steps inquiry record",
    '',
    `- Group / Name: ${[state.groupLabel, state.holderName].filter(Boolean).join(' · ') || "Not filled"}`,
    `- Export time: ${new Date().toLocaleString('en-GB')}`,
    '',
    "## 1. Ask questions and initial guesses",
    `- First intuition blind vote: ${latestServerSnapshot?.blind_votes?.my_vote?.choice || "Not recorded"}`,
    `- Initial guess: ${state.conjecture || "Not filled"}`,
    state.p1CoachReply ? `- Dr. Pipette guiding question: ${state.p1CoachReply}` : '',
    '',
    "## 2. Common pond organism field guide explored",
    `- Field guide viewed (${Object.keys(state.visitedMicrobes).length}/${MICROBES_GUIDE.length}): ${Object.keys(state.visitedMicrobes).map(id => MICROBES_GUIDE.find(m => m.id === id)?.name || id).join('、')}`,
    '',
    "## 3. HKUST-GZ Red Bird Plaza—Swan River sampling sites and field environment check",
    `- Locked observation site: ${mySpot ? `${mySpot.code} ${mySpot.title} (${mySpot.zone_label})` : "Not yet locked"}`,
    `- Compare with map guess: ${state.env.matches_map}`,
    `- Water color and silt: ${state.env.turbidity} | Light: ${state.env.light} | Water flow: ${state.env.flow} | Attached algae/moss: ${state.env.algae}`,
    state.env.field_note ? `- Additional field notes: ${state.env.field_note}` : '',
    '',
    "## 4. This group research question and hypothesis",
    `- Cross-habitat reference point: ${state.hypothesis.compare_spot_id}`,
    `- Research question: ${state.hypothesis.question || "Not filled"}`,
    `- Predicted observed biological features: ${state.hypothesis.predicted_organisms || "Not filled"}`,
    `- Ecological and mechanism basis (why): ${state.hypothesis.reasoning || "Not filled"}`,
    state.p4CoachReply ? `- Dr. Pipette hypothesis comment: ${state.p4CoachReply}` : ''
  ].filter(Boolean);

  download(lines.join('\n'), "Swan River microscope water quality inquiry_first four steps record.md", 'text/markdown;charset=utf-8');
}

/* ==================== Bootstrap & Event Wiring ==================== */
async function init() {
  mountLab($('field-lab'), apiRequest, () => {
    state.doneStages ||= {};
    state.doneStages[5] = true;
    saveLocal();
    document.querySelector('.stage-tab[data-stage="5"]').dataset.done='true';
    $('tab-sub-5').textContent="First identification completed";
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
    badge.textContent = "Classroom version";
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
    $('access-status').textContent = "Checking invitation code…";
    try {
      const check = await fetch('/api/access', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({code})
      });
      if (!check.ok) throw new Error("Invitation code is incorrect, please check with the teacher and try again.");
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
    bubble.replaceChildren(node('strong', '', "Dr. Pipette guiding question"), node('p', '', state.p1CoachReply));
    bubble.hidden = false;
  }
  $('p1-conjecture-input').addEventListener('input', e => {
    state.conjecture = e.target.value;
    saveLocal();
  });
  $('p1-ask-coach-btn').addEventListener('click', async () => {
    const btn = $('p1-ask-coach-btn');
    btn.disabled = true;
    btn.textContent = "Dr. Pipette is thinking…";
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
      bubble.replaceChildren(node('strong', '', "Dr. Pipette prompts thinking (no spoilers)"), node('p', '', res.reply));
      bubble.hidden = false;
    } catch (err) {
      if (err.status === 401) $('access-banner').hidden = false;
      $('p1-coach-reply').hidden = false;
      $('p1-coach-reply').textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = "Ask Dr. Pipette to prompt with questions";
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
    $('tab-sub-5').textContent="After sampling · upload and follow up";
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
    bubble.replaceChildren(node('strong', '', "Dr. Pipette hypothesis coach feedback"), node('p', '', state.p4CoachReply));
    bubble.hidden = false;
  }

  $('p4-ask-coach-btn').addEventListener('click', async () => {
    const btn = $('p4-ask-coach-btn');
    const revision = siteRevision;
    btn.disabled = true;
    btn.textContent = "Dr. Pipette is reviewing the logic…";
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
      bubble.replaceChildren(node('strong', '', "Dr. Pipette hypothesis coach (guides thinking, does not write answers)"), node('p', '', res.reply));
      bubble.hidden = false;
    } catch (err) {
      if (revision !== siteRevision) return;
      if (err.status === 401) $('access-banner').hidden = false;
      $('p4-submit-status').textContent = err.message;
    } finally {
      btn.disabled = false;
      btn.textContent = "Ask Dr. Pipette to comment on hypothesis logic";
    }
  });

  $('p4-lock-verify-btn').addEventListener('click', async () => {
    const status = $('p4-submit-status');
    status.classList.remove('error');
    const site = latestServerSnapshot?.my_claim;
    if (!site?.is_mine || !/^[1-6]$/.test($('group-label-input').value)) {
      status.classList.add('error');
      status.textContent = "Choose a group and make sure your group has a sampling site first.";
      return;
    }
    const revision = siteRevision;
    status.textContent = "Checking your group’s sampling site…";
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
      status.textContent = "✅ This group's hypothesis is locked in.";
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
      btn.textContent = "✓ Saved to this browser";
    } catch {
      btn.textContent = "Please check browser storage permission";
    }
  });

  if(location.pathname==='/observe') state.stage=5;
  setStage(state.stage, {scroll: false});
  if(location.pathname==='/observe') $('workbench').scrollIntoView({block:'start'});
  await refreshWaterState();
  void sync.start();
}

void init();
