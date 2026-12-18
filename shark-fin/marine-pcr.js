/* 无头鱼翅悬案 · 5 分钟多重 PCR 交互 */

const TERMS = {
  dna: ['DNA', '生物的“说明书”，用 A、T、G、C 四种字母写成。不同物种有些字句不一样。'],
  pairing: ['碱基配对', 'A 只和 T 配，G 只和 C 配，像拉链齿一样咬合。全部对上，引物才贴得牢。'],
  pcr: ['PCR（聚合酶链式反应）', 'DNA 复印机：只复印两枚引物之间的那一段。每轮翻一倍，35 轮后约 340 亿份，多到能用凝胶看见。'],
  primer: ['引物', '一小段人工合成的 DNA（真实约 20 个字母）。像书签，只贴在字母配对的位置，告诉 PCR 从哪里开始复印。'],
  universal: ['通用引物', '贴在各种鲨鱼都一样的位置。任何鲨鱼 DNA 都会复印出“长段”，用来证明这管复印成功了。'],
  specific: ['目标引物（特异引物）', '只和路氏双髻鲨独有的字母配对。只有它的 DNA 会多复印出一条“短段”。'],
  multiplex: ['多重 PCR', '一管里同时放多枚引物，一次复印好几段。本案一管就能同时得到长段和短段。'],
  gel: ['凝胶电泳', '把 DNA 放进果冻一样的凝胶里通电，DNA 会往前跑：越短跑得越快、越远。'],
  lane: ['泳道', '凝胶上的一竖列。一管样品占一列，顶端是加样孔。'],
  band: ['条带', '凝胶里的一条亮线，代表一大群同样长的 DNA 片段。'],
  bp: ['bp（碱基对）', 'DNA 长度单位。445 bp 就是 445 对字母那么长。'],
  marker: ['长度尺（Marker）', '一组已知长度的 DNA，像尺子上的刻度，用来估算旁边条带有多长。'],
  control: ['对照', '答案已知的样品，和待检样品一起做。对照都符合预期，待检结果才可信。'],
  blank: ['空白对照（清水）', '不放 DNA。应该一条带都没有；出现亮线就说明试剂被污染了。'],
  positive: ['阳性对照', '放已知的路氏双髻鲨 DNA。应出现目标短带，证明方法能检出目标。'],
  negative: ['阴性对照', '放已知的大青鲨 DNA。不应出现目标短带，证明方法不会认错。'],
  its2: ['ITS2', 'DNA 上两个基因之间的一段“间隔区”。不同鲨鱼在这里差别较多，适合用来区分物种。'],
  sequencing: ['测序', '把 DNA 字母一个个读出来，再和数据库比对，可以认出未知物种。'],
  cites: ['CITES 附录 II', '《濒危野生动植物种国际贸易公约》的名单。列入的物种可以贸易，但必须有许可证明。']
};

/* 凝胶条带位置（距顶部百分比）：长度尺 1500/1000/500/250 bp，目标短带约 445 bp */
const Y = { m1500: 22, m1000: 35, m500: 53, m250: 75, long: 35, blue: 30, short: 57 };

const ruler = { id: 'M', name: '长度尺', bands: [['marker', Y.m1500, '1500'], ['marker', Y.m1000, '1000'], ['marker', Y.m500, '500'], ['marker', Y.m250, '250']] };
const water = {
  id: 'G1', name: '清水', title: '清水对照', term: 'blank', purpose: '查污染',
  expect: '没有带', seen: '没有带', meaning: '没有污染',
  template: '无核酸水', result: '0 条带', bands: []
};
const positive = {
  id: 'G2', name: '已知路氏', title: '目标阳性对照', term: 'positive', purpose: '确认能检出',
  expect: '长带 + 短带', seen: '长带 + 短带', meaning: '能找到目标，记住短带高度',
  template: '路氏双髻鲨标准 DNA', result: '长带 + 445 bp 短带', bands: [['long', Y.long], ['short', Y.short]]
};
const negative = {
  id: 'G3', name: '已知青鲨', title: '非靶标阴性对照', term: 'negative', purpose: '确认不认错',
  expect: '只有长带', seen: '只有长带', meaning: '不会把别的鲨鱼认成目标',
  template: '大青鲨标准 DNA', result: '仅通用长带', bands: [['long', Y.blue]]
};
/* 两片待检鱼翅：A 走到“检出”，B 停在“无效”。correct = 判读流程两问的正确答案 */
const finA = {
  id: 'G4', name: '鱼翅 A', title: '待检鱼翅 A', evidence: true, template: '1 号货柜的一片干鱼翅',
  result: '长带 + 445 bp 短带', bands: [['long', Y.long], ['short', Y.short]],
  correct: { q1: 'yes', q2: 'yes' }
};
const finB = {
  id: 'G5', name: '鱼翅 B', title: '待检鱼翅 B', evidence: true, template: '2 号货柜强酸漂白过的一片干鱼翅',
  result: '0 条带（长带也没有）', bands: [],
  correct: { q1: 'no' }
};
const FINS = { A: finA, B: finB };
const controls = [water, positive, negative];
const matrixNotes = {
  G1: '应无条带，排查污染。',
  G2: '应有长带和 445 bp 短带，确认方法能检出目标。',
  G3: '应只有长带，确认不会把大青鲨认成目标。',
  G4: '有长带，且短带与 G2 对齐 → 检出路氏双髻鲨。',
  G5: '连长带都没有 → 复印失败，结果无效，不能当成“未检出”。需重新取样，或改用更短的片段复检。'
};

const knowledge = [
  {
    prompt: '又来一片鱼翅：有长带，没有短带。能写“合法鲨鱼，直接放行”吗？',
    options: [['release', '能，没检出就放行'], ['scope', '不能，只能写“未检出路氏双髻鲨”']],
    correct: 'scope',
    explanation: '对！这套引物只找路氏双髻鲨。它可能是别的鲨鱼，比如大青鲨，2023 年起也列入了 CITES 附录 II，同样要查许可证明。',
    hint: '这套方法只认一种鲨鱼。没检出它，能说明这片鱼翅一定可以随便卖吗？'
  },
  {
    prompt: '如果完全不知道鱼翅是哪种鲨鱼，用什么方法读出 DNA 字母？',
    options: [['gel', '只看凝胶条带的长短'], ['sequencing', '做 DNA 测序，和数据库比对']],
    correct: 'sequencing',
    explanation: '没错。凝胶只告诉你片段多长，测序才能读出字母顺序。',
    hint: '两段字母不同的 DNA 也可能一样长。哪种方法能逐个读出字母？'
  }
];

const get = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const steps = all('[data-step]');
const panels = all('[data-panel]');
const reflection = get('reflection');

function el(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function setFeedback(node, message = '', state = '') {
  node.dataset.state = message ? state : '';
  node.textContent = message;
}

function markChoices(buttons, attr, selected, correctValue) {
  const solved = selected === correctValue;
  for (const button of buttons) {
    const active = button.dataset[attr] === selected;
    button.setAttribute('aria-pressed', String(active));
    button.dataset.state = active ? (solved ? 'correct' : 'retry') : '';
    button.disabled = solved;
  }
}

/* ---------- 术语：点一下看解释 ---------- */
const pop = get('term-pop');
let popAnchor = null;

function hideTerm() {
  if (!popAnchor) return;
  popAnchor.setAttribute('aria-expanded', 'false');
  popAnchor = null;
  pop.hidden = true;
}

function showTerm(button) {
  const entry = TERMS[button.dataset.term];
  if (!entry) return;
  hideTerm();
  const more = el('button', '全部术语 →', 'term-more');
  more.type = 'button';
  more.addEventListener('click', openGlossary);
  pop.replaceChildren(el('b', entry[0]), el('p', entry[1]), more);
  pop.hidden = false;
  const rect = button.getBoundingClientRect();
  const width = pop.offsetWidth;
  const left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), document.documentElement.clientWidth - width - 8);
  pop.style.left = left + window.scrollX + 'px';
  pop.style.top = rect.bottom + window.scrollY + 8 + 'px';
  button.setAttribute('aria-expanded', 'true');
  popAnchor = button;
}

for (const button of all('.term')) {
  button.setAttribute('aria-expanded', 'false');
  button.title = '点我看解释';
}
document.addEventListener('click', event => {
  const term = event.target.closest('.term');
  if (term) {
    event.stopPropagation();
    if (popAnchor === term) hideTerm();
    else showTerm(term);
    return;
  }
  if (!event.target.closest('#term-pop')) hideTerm();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTerm(); });
window.addEventListener('resize', hideTerm);

const glossary = get('glossary');
get('glossary-list').append(...Object.values(TERMS).flatMap(([title, text]) => [el('dt', title), el('dd', text)]));
function openGlossary() {
  hideTerm();
  if (glossary.showModal) glossary.showModal();
  else glossary.setAttribute('open', '');
}
get('glossary-open').addEventListener('click', openGlossary);
get('glossary-close').addEventListener('click', () => glossary.close ? glossary.close() : glossary.removeAttribute('open'));
glossary.addEventListener('click', event => { if (event.target === glossary) glossary.close(); });

/* ---------- 步骤导航 ---------- */
let unlocked = 0;

function showStep(index, initial = false) {
  hideTerm();
  unlocked = Math.max(unlocked, Math.min(index, 4));
  panels.forEach(panel => { panel.hidden = Number(panel.dataset.panel) !== index; });
  steps.forEach((button, position) => {
    button.disabled = position > unlocked;
    button.dataset.done = String(position < unlocked || index === 5);
    if (position === index) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
  get('progress-fill').style.width = Math.min(index, 5) / 5 * 100 + '%';
  if (index === 3) replayGel(get('case-gel'));
  if (initial) return;
  const heading = panels.find(panel => Number(panel.dataset.panel) === index).querySelector('h2');
  heading.focus({ preventScroll: true });
  const top = get('workbench').getBoundingClientRect().top;
  if (top < 0 || top > window.innerHeight * 0.4) get('workbench').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

steps.forEach((button, index) => button.addEventListener('click', () => showStep(index)));
get('begin').addEventListener('click', () => showStep(1));
get('to-gel').addEventListener('click', () => showStep(2));
get('to-verdict').addEventListener('click', () => showStep(3));
get('to-report').addEventListener('click', () => showStep(4));

/* ---------- ① 引物：找差异 ---------- */
let primerStage = 0;   // 0 未放引物 · 1 路氏已复印 · 2 大青鲨已验证
let otherGuess = '';
const rows = { target: document.querySelector('[data-row="target"]'), other: document.querySelector('[data-row="other"]') };
const guessButtons = all('[data-guess]');
const tips = [
  '引物像书签：字母全配对才贴得牢。',
  '3 枚都贴上 = 2 对引物，所以复印出长段和短段两种。',
  '只差 1 个字母，目标引物就贴不上——这就是“特异”。'
];

function primerView() {
  rows.target.classList.toggle('docked', primerStage >= 1);
  rows.other.classList.toggle('docked', primerStage >= 2);
  rows.target.classList.toggle('active', primerStage === 0);
  rows.other.classList.toggle('active', primerStage === 1);
  document.querySelector('[data-result="target"]').textContent = primerStage >= 1 ? '3 枚都贴上 → 复印出长段 + 短段' : '';
  document.querySelector('[data-result="other"]').textContent = primerStage >= 2 ? '目标左贴不上 → 只有长段' : '';
  get('stage-target').hidden = primerStage !== 0;
  get('stage-other').hidden = primerStage < 1;
  markChoices(guessButtons, 'guess', otherGuess, 'no');
  get('primer-key').hidden = primerStage < 2;
  get('to-gel').disabled = primerStage < 2;
  get('primer-tip').textContent = tips[primerStage];
}

get('dock-target').addEventListener('click', () => {
  primerStage = 1;
  setFeedback(get('primer-note'), '路氏双髻鲨：3 枚引物全部配对，两对引物各复印出一段。', 'correct');
  primerView();
  guessButtons[0].focus({ preventScroll: true });
});
guessButtons.forEach(button => button.addEventListener('click', () => {
  otherGuess = button.dataset.guess;
  if (otherGuess === 'no') {
    primerStage = 2;
    setFeedback(get('primer-note'), '对！中间 A 对不上引物的 C，目标左滑落，大青鲨只复印出长段。', 'correct');
  } else {
    setFeedback(get('primer-note'), '再看黄色那一格：大青鲨是 A，引物对应的是 C。A 只和 T 配，能贴牢吗？', 'retry');
  }
  primerView();
  if (primerStage === 2) get('to-gel').focus({ preventScroll: true });
}));

/* ---------- 凝胶绘制 ---------- */
function drawGel(gel, entries, onSelect) {
  const scale = el('div', '', 'scale');
  scale.setAttribute('aria-hidden', 'true');
  for (const [, y, label] of ruler.bands) {
    const tick = el('span', label);
    tick.style.top = y + '%';
    scale.append(tick);
  }
  gel.style.setProperty('--lanes', entries.length);
  gel.append(scale);
  const labels = el('div', '', 'gel-labels');
  labels.style.setProperty('--lanes', entries.length);
  labels.append(el('span'));
  const lanes = entries.map(entry => {
    const lane = el(onSelect ? 'button' : 'div', '', 'lane');
    lane.dataset.lane = entry.id;
    for (const [kind, y] of entry.bands) {
      const band = el('span', '', 'band ' + kind);
      band.style.setProperty('--y', y + '%');
      lane.append(band);
    }
    const name = entry.id + ' ' + entry.name;
    if (onSelect) {
      lane.type = 'button';
      lane.disabled = true;
      lane.setAttribute('aria-label', name);
      lane.addEventListener('click', () => onSelect(entry));
    } else {
      lane.setAttribute('aria-label', name);
    }
    if (entry.evidence) lane.classList.add('evidence-lane');
    gel.append(lane);
    const label = el('span', '', entry.evidence ? 'is-evidence' : '');
    label.dataset.lane = entry.id;
    label.append(el('b', entry.id), el('small', entry.name));
    labels.append(label);
    return lane;
  });
  gel.after(labels);
  return lanes;
}

function replayGel(gel) {
  gel.classList.remove('revealed');
  void gel.offsetWidth;
  requestAnimationFrame(() => gel.classList.add('revealed'));
}

/* ---------- ② 验方法 ---------- */
let gelRun = false;
let rulerAnswer = '';
const reviewed = new Set();
const rulerButtons = all('[data-ruler]');
const controlLanes = drawGel(get('control-gel'), [ruler, ...controls], selectLane);
const caseLanes = drawGel(get('case-gel'), [ruler, ...controls, finA, finB]);

const controlCards = controls.map(control => {
  const card = el('button', '', 'control-card');
  card.type = 'button';
  card.dataset.control = control.id;
  const head = el('span', '', 'cc-head');
  head.append(el('b', control.id), document.createTextNode(' ' + control.name + ' · ' + control.purpose));
  const expect = el('span', '应该看到：' + control.expect, 'cc-expect');
  const seen = el('span', '✓ 实际：' + control.seen + ' → ' + control.meaning, 'cc-seen');
  card.append(head, expect, seen);
  card.addEventListener('click', () => selectLane(control));
  get('control-cards').append(card);
  return card;
});

function selectLane(entry) {
  if (!gelRun) return;
  if (entry === ruler) { rulerButtons[0].focus(); return; }
  reviewed.add(entry.id);
  controlLanes.forEach(lane => lane.setAttribute('aria-pressed', String(lane.dataset.lane === entry.id)));
  controlView();
}

function controlView() {
  rulerButtons.forEach(button => { if (!gelRun) button.disabled = true; });
  if (gelRun) markChoices(rulerButtons, 'ruler', rulerAnswer, '250');
  const rulerDone = rulerAnswer === '250';
  setFeedback(get('ruler-note'),
    !rulerAnswer ? '' : rulerDone ? '对！250 bp 更短，所以跑得更远。' : '把顶端加样孔当起跑线：哪条离起跑线更远？',
    rulerDone ? 'correct' : 'retry');
  controlLanes.forEach(lane => { lane.disabled = !gelRun; });
  controlCards.forEach((card, index) => {
    card.disabled = !gelRun;
    card.dataset.done = String(reviewed.has(controls[index].id));
  });
  const done = reviewed.size + (rulerDone ? 1 : 0);
  get('control-count').textContent = gelRun ? '已完成 ' + done + '/4 项检查' : '先点「通电跑胶」';
  get('to-verdict').disabled = done !== 4;
}

get('run').addEventListener('click', () => {
  gelRun = true;
  get('run').hidden = true;
  replayGel(get('control-gel'));
  controlView();
  rulerButtons[0].focus({ preventScroll: true });
});
rulerButtons.forEach(button => button.addEventListener('click', () => {
  rulerAnswer = button.dataset.ruler;
  controlView();
}));

/* ---------- ③ 判鱼翅：A、B 两片 ---------- */
let currentFin = 'A';
const answers = { A: { q1: '', q2: '' }, B: { q1: '', q2: '' } };
const q1Buttons = all('[data-q1]');
const q2Buttons = all('[data-q2]');
const finTabs = all('[data-fin]');

function finSolved(key) {
  const a = answers[key];
  const c = FINS[key].correct;
  return a.q1 === c.q1 && (c.q1 === 'no' || a.q2 === c.q2);
}

function finMessage(key) {
  const a = answers[key];
  const lane = FINS[key].id;
  if (key === 'A') {
    if (a.q1 === 'no') return ['再看 G4 上半部：和 G2、G3（两种已知鲨鱼）的长带比一比，有亮线吗？', 'retry'];
    if (a.q1 === 'yes' && !a.q2) return ['有长带，说明复印成功。继续问题 2。', 'correct'];
    if (a.q2 === 'no') return ['点左下方「画出 G2（已知路氏双髻鲨）短带的高度线」，看看 G4 有没有亮线落在线上。', 'retry'];
    if (finSolved('A')) return [finSolved('B') ? '鱼翅 A：检出路氏双髻鲨 DNA。' : '判准了！长带说明复印成功，短带与 G2 对齐，说明有路氏双髻鲨 DNA。点上方「鱼翅 B」继续。', 'correct'];
    return ['', ''];
  }
  if (a.q1 === 'yes') return ['再看 ' + lane + ' 整列：和旁边的 G4 比，长带那个高度有亮线吗？', 'retry'];
  if (finSolved('B')) return ['对！' + lane + ' 连长带都没有，说明这管复印失败了，强酸漂白很可能把 DNA 打碎了。这不能说明“没有路氏双髻鲨”，只能写“结果无效”。', 'correct'];
  return ['', ''];
}

function verdictView() {
  const fin = FINS[currentFin];
  const a = answers[currentFin];
  const c = fin.correct;
  finTabs.forEach(tab => {
    const key = tab.dataset.fin;
    tab.setAttribute('aria-pressed', String(key === currentFin));
    tab.dataset.done = String(finSolved(key));
    if (key === 'B') tab.disabled = !finSolved('A');
  });
  all('.fin-lane').forEach(node => { node.textContent = fin.id; });
  get('case-meta').textContent = fin.id + ' = ' + fin.name;
  caseLanes.forEach(lane => lane.classList.toggle('is-active', lane.dataset.lane === fin.id));
  all('#case-gel + .gel-labels [data-lane]').forEach(label => label.classList.toggle('is-active', label.dataset.lane === fin.id));

  markChoices(q1Buttons, 'q1', a.q1, c.q1);
  const q1Done = a.q1 === c.q1;
  const askQ2 = q1Done && c.q1 === 'yes';
  get('q1-node').dataset.state = q1Done ? 'passed' : '';
  get('q2-node').classList.toggle('locked', !askQ2);
  if (askQ2) markChoices(q2Buttons, 'q2', a.q2, c.q2);
  else q2Buttons.forEach(button => { button.disabled = true; button.dataset.state = ''; button.setAttribute('aria-pressed', 'false'); });
  const solved = finSolved(currentFin);
  get('q2-node').dataset.state = solved && askQ2 ? 'passed' : '';
  get('end-invalid').classList.toggle('reached', solved && c.q1 === 'no');
  get('end-negative').classList.toggle('reached', false);
  get('end-detected').classList.toggle('reached', solved && c.q1 === 'yes');

  const [message, state] = finMessage(currentFin);
  setFeedback(get('verdict-note'), message, state);
  const both = finSolved('A') && finSolved('B');
  get('bleach-note').hidden = !finSolved('B');
  get('scope-note').hidden = !both;
  get('to-report').disabled = !both;
}

function chooseFin(key) {
  currentFin = key;
  verdictView();
  const first = q1Buttons.find(button => !button.disabled);
  if (first && !finSolved(key)) first.focus({ preventScroll: true });
}

finTabs.forEach(tab => tab.addEventListener('click', () => chooseFin(tab.dataset.fin)));
q1Buttons.forEach(button => button.addEventListener('click', () => {
  answers[currentFin].q1 = button.dataset.q1;
  verdictView();
  if (finSolved(currentFin)) afterSolve();
  else if (answers[currentFin].q1 === 'yes' && FINS[currentFin].correct.q1 === 'yes') q2Buttons[0].focus({ preventScroll: true });
}));
q2Buttons.forEach(button => button.addEventListener('click', () => {
  answers[currentFin].q2 = button.dataset.q2;
  verdictView();
  if (finSolved(currentFin)) afterSolve();
}));

function afterSolve() {
  if (currentFin === 'A' && !finSolved('B')) finTabs[1].focus({ preventScroll: true });
  else if (finSolved('A') && finSolved('B')) get('to-report').focus({ preventScroll: true });
}
get('compare').addEventListener('click', event => {
  const shown = event.currentTarget.getAttribute('aria-pressed') !== 'true';
  event.currentTarget.setAttribute('aria-pressed', String(shown));
  event.currentTarget.textContent = shown ? '收起高度线' : '画出 G2（已知路氏双髻鲨）短带的高度线';
  get('case-gel').classList.toggle('compare', shown);
});

/* ---------- ④ 复盘 ---------- */
const quizAnswers = new Map();
const quizCards = knowledge.map((question, index) => {
  const card = el('article', '', 'quiz-card');
  const heading = el('h3', question.prompt);
  const options = el('div', '', 'answer-row');
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', question.prompt);
  const buttons = question.options.map(([value, label]) => {
    const button = el('button', label);
    button.type = 'button';
    button.dataset.choice = value;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => { quizAnswers.set(index, value); quizView(); });
    return button;
  });
  options.append(...buttons);
  const feedback = el('p', '', 'feedback');
  feedback.setAttribute('role', 'status');
  card.append(heading, options, feedback);
  get('knowledge-quiz').append(card);
  return { buttons, feedback };
});

function quizView() {
  let solved = 0;
  knowledge.forEach((question, index) => {
    const { buttons, feedback } = quizCards[index];
    const selected = quizAnswers.get(index);
    const correct = selected === question.correct;
    if (correct) solved++;
    markChoices(buttons, 'choice', selected, question.correct);
    setFeedback(feedback, selected ? (correct ? question.explanation : question.hint) : '', correct ? 'correct' : 'retry');
  });
  const ready = solved === knowledge.length;
  get('challenge-count').textContent = '挑战 ' + solved + '/' + knowledge.length + (ready && !reflection.checkValidity() ? ' · 选一个自评就能领奖' : '');
  get('claim').disabled = !ready || !reflection.checkValidity();
}
reflection.addEventListener('change', quizView);
reflection.addEventListener('submit', event => {
  event.preventDefault();
  if (get('claim').disabled) return;
  const responses = {
    independent: '下次也按“先看对照 → 再看长带 → 最后比短带”说出你的证据。',
    'with-hint': '知道何时用提示是好习惯。下次试着先独立找长带，再用高度线确认短带。',
    practice: '愿意再练很棒！可以点上方步骤条，回到最想练的一步。'
  };
  get('award-message').textContent = '你完成了引物预测、3 管对照和两片鱼翅的判读。' + responses[new FormData(reflection).get('confidence')];
  showStep(5);
});

/* ---------- 重置 & 课后实验本 ---------- */
function reset() {
  unlocked = 0;
  primerStage = 0;
  otherGuess = '';
  gelRun = false;
  rulerAnswer = '';
  reviewed.clear();
  currentFin = 'A';
  for (const key of Object.keys(answers)) answers[key] = { q1: '', q2: '' };
  quizAnswers.clear();
  reflection.reset();
  setFeedback(get('primer-note'));
  get('run').hidden = false;
  get('control-gel').classList.remove('revealed');
  controlLanes.forEach(lane => lane.setAttribute('aria-pressed', 'false'));
  get('case-gel').classList.remove('compare');
  get('compare').setAttribute('aria-pressed', 'false');
  get('compare').textContent = '画出 G2（已知路氏双髻鲨）短带的高度线';
  primerView();
  controlView();
  verdictView();
  quizView();
}
get('restart').addEventListener('click', () => { reset(); showStep(0); });

for (const group of [water, positive, negative, finA, finB]) {
  const row = document.createElement('tr');
  const title = el('th', group.id + ' ' + group.title);
  title.scope = 'row';
  row.append(title, el('td', group.template), el('td', group.result), el('td', matrixNotes[group.id]));
  get('matrix-body').append(row);
}
reset();
showStep(0, true);
