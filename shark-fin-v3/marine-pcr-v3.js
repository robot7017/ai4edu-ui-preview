/* 无头鱼翅悬案 · 第 3 版：5 分钟多重 PCR 互动 + 匿名作答记录 + 问小锤 */

const VERSION = 'marine-pcr-v3';
const SCHEMA = 'labmate.marine-pcr/3';
const STORE_KEY = 'labmate.marine-pcr.v3.records';
const PROGRESS_KEY = 'labmate.marine-pcr.v3.progress';
// 页面改版号：3.1 = 按试玩同学的建议改了选项样式、评分放到最后、可接着上次进度
const UI_VERSION = '3.2';
const SHARE_PREFIX = 'LABMATE-MPCR3:';
const MAX_LOCAL = 500;

const TERMS = {
  dna: ['DNA', '生物的“说明书”，用 A、T、G、C 四种字母写成。不同物种有些字句不一样。'],
  pairing: ['碱基配对', 'A 只和 T 配，G 只和 C 配，像拉链齿一样咬合。全部对上，引物才贴得牢。'],
  primer: ['引物', '一小段人工合成的 DNA（真实约 20 个字母）。只贴在字母能配对的位置，一头一尾两枚夹住要复印的一段。'],
  universal: ['通用引物', '贴在各种鲨鱼都一样的位置。任何鲨鱼的 DNA 都会复印出“长段”，用来证明这管复印成功了。'],
  specific: ['专属引物', '只和路氏双髻鲨独有的字母配对。只有它的 DNA 会多复印出一条“短段”。'],
  pcr: ['PCR（聚合酶链式反应）', 'DNA 复印机：只复印两枚引物之间的那一段。每轮翻一倍，35 轮后约 340 亿份，多到能用凝胶看见。'],
  gel: ['凝胶', '一块像果冻的胶。把 DNA 放进去通电，DNA 会往前跑：越短跑得越快、越远。'],
  band: ['条带', '凝胶里的一条亮线，代表一大群一样长的 DNA 片段。'],
  its2: ['ITS2', 'DNA 上两个基因之间的一段“间隔区”。不同鲨鱼在这里差别较多，适合用来区分物种。'],
  sequencing: ['测序', '把 DNA 字母一个个读出来，再和数据库比对，可以认出未知物种。'],
  cites: ['CITES 附录 II', '《濒危野生动植物种国际贸易公约》的名单。列入的物种可以贸易，但必须有许可证明。']
};

const STEPS = ['case', 'pairing', 'bands', 'controls', 'verdict', 'review', 'award'];
const STEP_NAMES = ['案情', '配对', '条带', '验方法', '判鱼翅', '复盘'];

/* 凝胶条带位置（距顶部百分比）：长度尺 1500/1000/500/250 bp，目标短带约 445 bp */
const Y = { m1500: 22, m1000: 35, m500: 53, m250: 75, long: 35, blue: 30, short: 57 };
const ruler = { id: 'M', tag: '尺', name: '长度尺', bands: [['marker', Y.m1500, '1500'], ['marker', Y.m1000, '1000'], ['marker', Y.m500, '500'], ['marker', Y.m250, '250']] };
const water = { id: 'G1', tag: '清水', name: '清水', title: '清水', purpose: '查有没有被污染', expect: '一条都没有', seen: '一条都没有 → 没被污染', template: '无核酸水', result: '0 条带', bands: [] };
const positive = { id: 'G2', tag: '路氏', name: '已知路氏', title: '已知路氏双髻鲨', purpose: '确认找得到目标', expect: '长带 + 短带', seen: '长带 + 短带 → 找得到，记住短带的高度', template: '路氏双髻鲨标准 DNA', result: '长带 + 445 bp 短带', bands: [['long', Y.long], ['short', Y.short]] };
const negative = { id: 'G3', tag: '青鲨', name: '已知青鲨', title: '已知大青鲨', purpose: '确认不会认错', expect: '只有长带', seen: '只有长带 → 不会把别的鲨鱼认成目标', template: '大青鲨标准 DNA', result: '仅通用长带', bands: [['long', Y.blue]] };
const finA = { id: 'G4', tag: '鱼翅A', name: '鱼翅 A', title: '待检鱼翅 A', evidence: true, template: '1 号货柜的一片干鱼翅', result: '长带 + 445 bp 短带', bands: [['long', Y.long], ['short', Y.short]], correct: { q1: 'yes', q2: 'yes' } };
const finB = { id: 'G5', tag: '鱼翅B', name: '鱼翅 B', title: '待检鱼翅 B', evidence: true, template: '2 号货柜强酸漂白过的一片干鱼翅', result: '0 条带（长带也没有）', bands: [], correct: { q1: 'no' } };
const FINS = { A: finA, B: finB };
const controls = [water, positive, negative];
const matrixNotes = {
  G1: '应无条带，排查污染。',
  G2: '应有长带和 445 bp 短带，确认方法能检出目标。',
  G3: '应只有长带，确认不会把大青鲨认成目标。',
  G4: '有长带，且短带与 G2 一样高 → 检出路氏双髻鲨。',
  G5: '连长带都没有 → 复印失败，结果无效，不能当成“未检出”。需重新取样，或改用更短的片段复检。'
};

/* 选择题：correct = 正确选项；wrong = 各错误选项的提示 */
const QUESTIONS = {
  'pair-1': {
    correct: 'pair',
    right: '对！A 配 T，T 配 A，G 配 C，C 配 G，六个字母全部配上。',
    wrong: { copy: '这一行是照抄的。配对不是“一样配一样”，而是 A 配 T、G 配 C。', near: '差一点！看第 5 个字母：DNA 是 C，C 要配 G，这一行写的是 C。' }
  },
  'pair-2': {
    correct: 'lewini',
    right: '对！路氏双髻鲨 TGC 和引物 ACG 三个字母全配上。大青鲨中间是 A，引物这里是 C，配不上，所以引物贴不牢。',
    wrong: { both: '一个一个对：大青鲨中间是 A，引物中间是 C。A 只和 T 配，配得上吗？', blue: '先看路氏双髻鲨：T–A、G–C、C–G，三个都配上了吗？' }
  },
  bands: {
    correct: 'no',
    right: '对！长带也没有，说明这管根本没复印成功，什么结论都不能下，只能写“无效”。',
    wrong: { yes: '先看长带：任何鲨鱼都会有长带。连它都没有，说明出了什么问题？' }
  },
  ruler: {
    correct: '250',
    right: '对！250 的 DNA 更短，所以跑得更远。',
    wrong: { 1500: '把顶端当起跑线：哪条离起点更远？越短跑得越远。' }
  }
};

const knowledge = [
  {
    id: 'quiz-1',
    prompt: '又来一片鱼翅：有长带，没有短带。能写“合法鲨鱼，直接放行”吗？',
    options: [['release', '能，没检出就放行'], ['scope', '不能，只能写“没检出路氏双髻鲨”']],
    correct: 'scope',
    right: '对！这套引物只找路氏双髻鲨。它可能是别的受保护鲨鱼，比如大青鲨，2023 年起也受国际公约保护，同样要查许可证。',
    hint: '这套方法只认一种鲨鱼。没检出它，能说明这片鱼翅一定可以随便卖吗？'
  },
  {
    id: 'quiz-2',
    prompt: '如果完全不知道鱼翅是哪种鲨鱼，用什么方法读出 DNA 字母？',
    options: [['gel', '只看条带的长短'], ['sequencing', '把 DNA 字母一个个读出来，和已知鲨鱼对比']],
    correct: 'sequencing',
    right: '没错。条带只告诉你 DNA 有多长，把字母读出来（叫测序）才知道是谁。',
    hint: '两段字母不同的 DNA 也可能一样长。哪种方法能逐个读出字母？'
  }
];

const SURVEY_KNOW = ['k_pairing', 'k_dna', 'k_bands', 'k_invalid'];
const SURVEY_LIKERT = [...SURVEY_KNOW, 'f_difficulty', 'f_fun', 'f_clarity', 'f_real_lab'];
const SURVEY_REQUIRED = [...SURVEY_LIKERT, 'f_time', 'f_confidence'];
const SURVEY_LEVELS = ['lv_pairing', 'lv_bands', 'lv_controls', 'lv_verdict'];
const SURVEY_OPTIONAL = [...SURVEY_LEVELS, 'f_best', 'f_stuck', 'bio_level', 'comment'];
const RATED = ['pair-1', 'pair-2', 'bands', 'controls', 'fin-A', 'fin-B', 'quiz-1', 'quiz-2'];

const get = id => document.getElementById(id);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];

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
    const active = !!selected && button.dataset[attr] === selected;
    button.setAttribute('aria-pressed', String(active));
    button.dataset.state = active ? (solved ? 'correct' : 'retry') : '';
    button.disabled = solved;
  }
}

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}

/* ---------- 匿名作答记录 ---------- */
const COLLECT_URL = (document.querySelector('meta[name="labmate-collect"]')?.content || '').trim();
// 场次代码：组织者发链接时加 ?s=1223A3 这样的参数，只到组一级，不对应任何个人。
const SESSION_CODE = (() => {
  try { return (new URLSearchParams(location.search).get('s') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20); } catch { return ''; }
})();

function loadAll() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(raw) ? raw.filter(r => r && r.schema === SCHEMA && r.session_id) : [];
  } catch { return []; }
}
function saveAll(list) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(-MAX_LOCAL))); return true; } catch { return false; }
}

const rec = {
  data: null,
  t0: 0,
  stepT0: 0,
  questionT0: new Map(),
  start() {
    this.t0 = Date.now();
    this.stepT0 = this.t0;
    this.questionT0.clear();
    this.data = {
      schema: SCHEMA, page: VERSION, session_id: uid(),
      started_at: new Date(this.t0).toISOString(), finished_at: null, completed: false,
      ui_version: UI_VERSION, source: location.hostname || 'file', session_code: SESSION_CODE, viewport: [innerWidth, innerHeight],
      chain_opened: 0, steps: [], answers: [], ratings: {}, survey: null, questions: [],
      dead_taps: {}, away: [], terms: {}
    };
    this.save();
  },
  ms() { return Date.now() - this.t0; },
  step(name) {
    const last = this.data.steps[this.data.steps.length - 1];
    if (last && last.step === name) return;
    if (last) last.ms = Date.now() - this.stepT0;
    this.stepT0 = Date.now();
    this.data.steps.push({ step: name, at: this.ms() });
    this.save();
  },
  shown(q) { if (!this.questionT0.has(q)) this.questionT0.set(q, Date.now()); },
  answer(q, choice, correct) {
    const attempt = this.data.answers.filter(a => a.q === q).length + 1;
    const since = this.questionT0.has(q) ? Date.now() - this.questionT0.get(q) : null;
    this.data.answers.push({ q, choice, correct, attempt, at: this.ms(), since_shown: since });
    this.save();
  },
  // 点到不能点的地方：说明那里看起来像能点，或者学生不知道该点哪
  dead(step) {
    if (!this.data.dead_taps) this.data.dead_taps = {};
    this.data.dead_taps[step] = (this.data.dead_taps[step] || 0) + 1;
    this.save();
  },
  // 页面切到后台（切去微信、锁屏）又回来：记下在哪一关、离开了多久
  awayStart(step) { this.awayAt = { step, at: this.ms(), t: Date.now() }; },
  awayEnd() {
    if (!this.awayAt) return;
    if (!this.data.away) this.data.away = [];
    this.data.away.push({ step: this.awayAt.step, at: this.awayAt.at, ms: Date.now() - this.awayAt.t });
    this.awayAt = null;
    this.save();
  },
  term(name) {
    if (!this.data.terms) this.data.terms = {};
    this.data.terms[name] = (this.data.terms[name] || 0) + 1;
    this.save();
  },
  rate(q, dim, value) {
    this.data.ratings[q] = { ...this.data.ratings[q], [dim]: value };
    this.save();
  },
  finish(survey) {
    const last = this.data.steps[this.data.steps.length - 1];
    if (last && last.ms == null) last.ms = Date.now() - this.stepT0;
    this.data.survey = survey;
    this.data.completed = true;
    this.data.finished_at = new Date().toISOString();
    this.data.total_ms = this.ms();
    this.save();
    this.send();
  },
  save() {
    const list = loadAll().filter(r => r.session_id !== this.data.session_id);
    list.push(this.data);
    saveAll(list);
  },
  send(beacon = false) {
    if (!COLLECT_URL || !this.data) return;
    const record = this.data;
    const body = JSON.stringify(record);
    try {
      if (beacon && navigator.sendBeacon) navigator.sendBeacon(COLLECT_URL, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
      else upload(record).then(ok => { if (ok && record.completed) markUploaded(record.session_id); });
    } catch { /* 记录发送失败时，本机记录仍保留，下次打开页面会再试 */ }
  }
};

/* 发到收集服务器；服务器确认收到才算成功 */
async function upload(record) {
  try {
    const response = await fetch(COLLECT_URL, { method: 'POST', body: JSON.stringify(record), keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } });
    return response.ok;
  } catch { return false; }
}
function markUploaded(id) {
  const list = loadAll();
  const item = list.find(r => r.session_id === id);
  if (!item) return;
  item.uploaded = true;
  saveAll(list);
  if (rec.data && rec.data.session_id === id) rec.data.uploaded = true;
}
/* 打开页面时，把之前没发成功的完成记录补发一次（比如当时没网） */
async function flushPending() {
  if (!COLLECT_URL) return;
  const pending = loadAll().filter(r => r.completed && !r.uploaded && (!rec.data || r.session_id !== rec.data.session_id)).slice(0, 50);
  for (const record of pending) {
    if (await upload(record)) markUploaded(record.session_id);
    else break;
  }
}
addEventListener('pagehide', () => { if (rec.data && !rec.data.completed && rec.data.answers.length) rec.send(true); });
if (COLLECT_URL) get('collect-note').textContent = '，完成后也会发送一份到活动服务器';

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
  more.addEventListener('click', () => openSheet(get('glossary')));
  pop.replaceChildren(el('b', entry[0]), el('p', entry[1]), more);
  pop.hidden = false;
  rec.term(button.dataset.term);
  const rect = button.getBoundingClientRect();
  const width = pop.offsetWidth;
  const left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), document.documentElement.clientWidth - width - 8);
  pop.style.left = left + scrollX + 'px';
  pop.style.top = rect.bottom + scrollY + 8 + 'px';
  button.setAttribute('aria-expanded', 'true');
  popAnchor = button;
}
for (const button of all('.term')) { button.setAttribute('aria-expanded', 'false'); button.title = '点我看解释'; }
document.addEventListener('click', event => {
  const term = event.target.closest('.term');
  if (term) {
    event.stopPropagation();
    event.preventDefault();
    if (popAnchor === term) hideTerm(); else showTerm(term);
    return;
  }
  if (!event.target.closest('#term-pop')) hideTerm();
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTerm(); });
addEventListener('resize', hideTerm);

function openSheet(dialog) {
  hideTerm();
  if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
}
function closeSheet(dialog) { if (dialog.close) dialog.close(); else dialog.removeAttribute('open'); }
for (const dialog of all('dialog.sheet')) {
  dialog.addEventListener('click', event => { if (event.target === dialog || event.target.closest('[data-close]')) closeSheet(dialog); });
}
get('glossary-list').append(...Object.values(TERMS).flatMap(([title, text]) => [el('dt', title), el('dd', text)]));
get('glossary-open').addEventListener('click', () => openSheet(get('glossary')));

/* ---------- 小锤 ---------- */
const mascotTpl = get('mascot-tpl');
const mascot = () => mascotTpl.content.firstElementChild.cloneNode(true);
for (const face of all('.buddy-face, .badge-face')) face.append(mascot());
const swimmer = el('span', '', 'swimmer');
swimmer.append(mascot());
function cheer(panelIndex) {
  const face = panels[panelIndex]?.querySelector('.buddy-face');
  if (!face) return;
  face.classList.remove('happy');
  void face.offsetWidth;
  face.classList.add('happy');
}

/* ---------- 步骤导航 ---------- */
const steps = all('[data-step]');
const panels = all('[data-panel]');
let unlocked = 0;
let current = 0;

function showStep(index, initial = false) {
  hideTerm();
  current = index;
  unlocked = Math.max(unlocked, Math.min(index, 5));
  panels.forEach(panel => { panel.hidden = Number(panel.dataset.panel) !== index; });
  steps.forEach((button, position) => {
    button.disabled = position > unlocked;
    button.dataset.done = String(position < unlocked || index === 6);
    if (position === Math.min(index, 5)) { button.setAttribute('aria-current', 'step'); button.append(swimmer); }
    else button.removeAttribute('aria-current');
  });
  rec.step(STEPS[index]);
  saveProgress();
  if (index === 4) { replayGel(get('case-gel')); rec.shown('fin-A.q1'); }
  if (index === 1) rec.shown('pair-1');
  if (index === 3) rec.shown('ruler');
  if (index === 5) knowledge.forEach(q => rec.shown(q.id));
  if (initial) return;
  panels[index].querySelector('h2').focus({ preventScroll: true });
  const top = get('workbench').getBoundingClientRect().top;
  if (top < -10 || top > innerHeight * 0.45) get('workbench').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
steps.forEach((button, index) => button.addEventListener('click', () => showStep(index)));

/* ---------- 每题下面的小评分 ---------- */
function buildRating(box) {
  const q = box.dataset.rate;
  const groups = [
    ['difficulty', '这题难吗', [['easy', '简单'], ['ok', '刚好'], ['hard', '有点难']]],
    ['fun', '有意思吗', [['1', '一般'], ['2', '还行'], ['3', '有意思']]]
  ];
  const picked = {};
  const thanks = el('span', '', 'thanks');
  const ask = el('p', '打个分再继续（必选）：', 'rate-ask');
  box.append(ask);
  Object.defineProperty(box, 'done', { get: () => Boolean(picked.difficulty && picked.fun) });
  box.dataset.done = 'false';
  for (const [dim, label, options] of groups) {
    const group = el('div', '', 'rate-group');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    group.append(el('span', label));
    const buttons = options.map(([value, text]) => {
      const button = el('button', text);
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        rec.rate(q, dim, value);
        picked[dim] = value;
        box.dataset.done = String(box.done);
        thanks.textContent = box.done ? '谢谢！' : '两项都选一下';
        onRated();
      });
      return button;
    });
    group.append(...buttons);
    box.append(group);
  }
  box.append(thanks);
  box.reset = () => { all('button', box).forEach(b => b.setAttribute('aria-pressed', 'false')); delete picked.difficulty; delete picked.fun; box.dataset.done = 'false'; thanks.textContent = ''; box.hidden = true; };
}
// 第 3.1 版：每题后的评分不再弹出、也不挡路，改到最后问卷里统一问每一关的难度
const rated = () => true;
/* 打分后重新判断各关的「下一关」按钮 */
function onRated() {
  if (typeof gateAll === 'function') gateAll();
}
all('.rate').forEach(buildRating);
const rateBox = q => document.querySelector(`.rate[data-rate="${q}"]`);

/* ---------- 通用选择题 ---------- */
function choiceQuestion(card, id, onSolved) {
  const q = QUESTIONS[id];
  const buttons = all('[data-choice]', card);
  const feedback = card.querySelector('.feedback');
  let selected = '';
  const api = {
    get solved() { return selected === q.correct; },
    reset() { selected = ''; markChoices(buttons, 'choice', '', q.correct); setFeedback(feedback); rateBox(id)?.reset(); }
  };
  buttons.forEach(button => button.addEventListener('click', () => {
    if (api.solved) return;
    selected = button.dataset.choice;
    const ok = selected === q.correct;
    rec.answer(id, selected, ok);
    markChoices(buttons, 'choice', selected, q.correct);
    setFeedback(feedback, ok ? q.right : (q.wrong[selected] || ''), ok ? 'correct' : 'retry');
    if (ok) {
      cheer(current);
      onSolved?.();
    }
  }));
  return api;
}

/* ---------- 1 · 案情：难关链 ---------- */
const links = all('.link');
let chainShown = 0;
function chainView() {
  links.forEach((link, i) => link.classList.toggle('shown', i < chainShown));
  const done = chainShown >= links.length;
  get('chain-next').hidden = done;
  get('chain-next').firstChild.textContent = chainShown === 0 ? '看第一个难关 ' : '下一个难关 ';
  get('chain-plan').hidden = !done;
  get('begin').disabled = !done;
}
get('chain-next').addEventListener('click', () => {
  chainShown = Math.min(links.length, chainShown + 1);
  rec.data.chain_opened = chainShown;
  rec.save();
  chainView();
  if (chainShown === links.length) get('begin').focus({ preventScroll: true });
  links[chainShown - 1].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
get('begin').addEventListener('click', () => showStep(1));

/* ---------- 2 · 配对 ---------- */
const pair1 = choiceQuestion(get('q-pair-1'), 'pair-1', () => {
  get('q-pair-2').hidden = false;
  rec.shown('pair-2');
});
const pair2 = choiceQuestion(get('q-pair-2'), 'pair-2', () => {
  get('pair-key').hidden = false;
  gateAll();
});
get('to-bands').addEventListener('click', () => showStep(2));

/* ---------- 3 · 条带小课堂 ---------- */
const flips = all('[data-flip]');
const flipped = new Set();
function bandsView() {
  get('flip-count').textContent = flipped.size < 3 ? `已翻开 ${flipped.size}/3 张` : '三张都看过了';
  get('q-bands').hidden = flipped.size < 3;
  if (typeof gates !== 'undefined') gateAll();
}
flips.forEach(card => card.addEventListener('click', () => {
  const open = card.getAttribute('aria-expanded') !== 'true';
  card.setAttribute('aria-expanded', String(open));
  if (open && !flipped.has(card.dataset.flip)) {
    flipped.add(card.dataset.flip);
    rec.data.answers.push({ q: 'bands.flip', choice: card.dataset.flip, correct: null, attempt: flipped.size, at: rec.ms(), since_shown: null });
    rec.save();
    if (flipped.size === 3) rec.shown('bands');
  }
  bandsView();
}));
const bandsQ = choiceQuestion(get('q-bands'), 'bands', () => gateAll());
get('to-controls').addEventListener('click', () => showStep(3));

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
    lane.setAttribute('aria-label', entry.name);
    if (onSelect) {
      lane.type = 'button';
      lane.disabled = true;
      lane.addEventListener('click', () => onSelect(entry));
    }
    if (entry.evidence) lane.classList.add('evidence-lane');
    gel.append(lane);
    const label = el('span', '', entry.evidence ? 'is-evidence' : '');
    label.dataset.lane = entry.id;
    label.append(el('b', entry.tag));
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

/* ---------- 4 · 验方法 ---------- */
let gelRun = false;
const reviewed = new Set();
const rulerQ = choiceQuestion(get('q-ruler'), 'ruler', () => controlView());
const rulerButtons = all('[data-choice]', get('q-ruler'));
const controlLanes = drawGel(get('control-gel'), [ruler, ...controls], selectLane);
const caseLanes = drawGel(get('case-gel'), [ruler, ...controls, finA, finB]);
const controlCards = controls.map(control => {
  const card = el('button', '', 'control-card');
  card.type = 'button';
  card.dataset.control = control.id;
  const head = el('span', '', 'cc-head');
  head.append(el('b', control.title), document.createTextNode(' · ' + control.purpose));
  card.append(head, el('span', '应该看到：' + control.expect, 'cc-expect'), el('span', '✓ 实际：' + control.seen, 'cc-seen'));
  card.addEventListener('click', () => selectLane(control));
  get('control-cards').append(card);
  return card;
});
function selectLane(entry) {
  if (!gelRun || entry === ruler) return;
  if (!reviewed.has(entry.id)) {
    reviewed.add(entry.id);
    rec.data.answers.push({ q: 'controls.open', choice: entry.id, correct: null, attempt: reviewed.size, at: rec.ms(), since_shown: null });
    rec.save();
  }
  controlLanes.forEach(lane => lane.setAttribute('aria-pressed', String(lane.dataset.lane === entry.id)));
  controlView();
}
let controlCheered = false;
function controlView() {
  if (!gelRun) rulerButtons.forEach(button => { button.disabled = true; });
  else if (!rulerQ.solved) rulerButtons.forEach(button => { button.disabled = false; });
  controlLanes.forEach(lane => { lane.disabled = !gelRun; });
  controlCards.forEach((card, index) => {
    card.disabled = !gelRun;
    card.dataset.done = String(reviewed.has(controls[index].id));
  });
  const done = reviewed.size + (rulerQ.solved ? 1 : 0);
  get('control-count').textContent = gelRun ? `已完成 ${done}/4 项检查` : '先点「通电」';
  const finished = done === 4;
  if (finished && !controlCheered) { controlCheered = true; cheer(3); }
  gateAll();
}
get('run').addEventListener('click', () => {
  gelRun = true;
  get('run').hidden = true;
  replayGel(get('control-gel'));
  rec.data.answers.push({ q: 'controls.run', choice: 'run', correct: null, attempt: 1, at: rec.ms(), since_shown: null });
  controlView();
  rulerButtons[0].focus({ preventScroll: true });
});
get('to-verdict').addEventListener('click', () => showStep(4));

/* ---------- 5 · 判鱼翅：A、B 两片 ---------- */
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
  if (key === 'A') {
    if (a.q1 === 'no') return ['再看鱼翅 A 这一列的上半部：和两种已知鲨鱼的长带比一比，那个高度有亮线吗？', 'retry'];
    if (a.q1 === 'yes' && !a.q2) return ['有长带，说明复印成功。继续问题 2。', 'correct'];
    if (a.q2 === 'no') return ['点左下方「画一条线」，看看鱼翅 A 有没有亮线落在线上。', 'retry'];
    if (finSolved('A')) return [finSolved('B') ? '鱼翅 A：是路氏双髻鲨。' : (rated('fin-A') ? '判对了！长带说明复印成功，短带和已知路氏双髻鲨一样高，所以是路氏双髻鲨。点下面的按钮，看鱼翅 B。' : '判对了！长带说明复印成功，短带和已知路氏双髻鲨一样高，所以是路氏双髻鲨。给这题打个分，就能去看鱼翅 B。'), 'correct'];
    return ['', ''];
  }
  if (a.q1 === 'yes') return ['再看鱼翅 B 这一列：和旁边的鱼翅 A 比，长带那个高度有亮线吗？', 'retry'];
  if (finSolved('B')) return ['对！鱼翅 B 连长带都没有，说明这管复印失败了，强酸很可能把 DNA 弄碎了。这不能说明“没有路氏双髻鲨”，只能写“结果无效”。', 'correct'];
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
    if (key === 'B') tab.disabled = !(finSolved('A') && rated('fin-A'));
  });
  all('.fin-lane').forEach(node => { node.textContent = fin.name; });
  get('case-meta').textContent = '正在看：' + fin.name;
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
  get('end-detected').classList.toggle('reached', solved && c.q1 === 'yes');
  const noLong = currentFin === 'B' && a.q1 === 'no';
  get('q2-node').hidden = noLong;
  get('end-detected').hidden = noLong;
  const [message, state] = finMessage(currentFin);
  setFeedback(get('verdict-note'), message, state);
  get('bleach-note').hidden = !finSolved('B');
  gateAll();
  get('verdict-bubble').textContent = finSolved('A') && finSolved('B') ? '两片都判完了，你就是今天的检验员！' : '先看长带，再看短带。顺序不能反！';
}
function chooseFin(key) {
  currentFin = key;
  rec.shown(`fin-${key}.q1`);
  verdictView();
  const first = q1Buttons.find(button => !button.disabled);
  if (first && !finSolved(key)) first.focus({ preventScroll: true });
}
finTabs.forEach(tab => tab.addEventListener('click', () => chooseFin(tab.dataset.fin)));
get('next-fin').addEventListener('click', () => {
  chooseFin('B');
  document.querySelector('.fin-tabs').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
q1Buttons.forEach(button => button.addEventListener('click', () => {
  const key = currentFin;
  answers[key].q1 = button.dataset.q1;
  rec.answer(`fin-${key}.q1`, button.dataset.q1, button.dataset.q1 === FINS[key].correct.q1);
  if (answers[key].q1 === 'yes' && FINS[key].correct.q1 === 'yes') rec.shown(`fin-${key}.q2`);
  verdictView();
  if (finSolved(key)) afterSolve();
  else if (answers[key].q1 === 'yes' && FINS[key].correct.q1 === 'yes') q2Buttons[0].focus({ preventScroll: true });
}));
q2Buttons.forEach(button => button.addEventListener('click', () => {
  const key = currentFin;
  answers[key].q2 = button.dataset.q2;
  rec.answer(`fin-${key}.q2`, button.dataset.q2, button.dataset.q2 === FINS[key].correct.q2);
  verdictView();
  if (finSolved(key)) afterSolve();
}));
function afterSolve() {
  cheer(4);
  if (currentFin === 'A' && !finSolved('B')) get('next-fin').focus({ preventScroll: true });
  else if (finSolved('A') && finSolved('B')) get('to-report').focus({ preventScroll: true });
}
const compareLabel = '画一条线，标出已知路氏双髻鲨短带的高度';
get('compare').addEventListener('click', event => {
  const shown = event.currentTarget.getAttribute('aria-pressed') !== 'true';
  event.currentTarget.setAttribute('aria-pressed', String(shown));
  event.currentTarget.textContent = shown ? '收起这条线' : compareLabel;
  get('case-gel').classList.toggle('compare', shown);
  if (shown) rec.data.answers.push({ q: 'fin.compare_line', choice: currentFin, correct: null, attempt: 1, at: rec.ms(), since_shown: null });
});
get('to-report').addEventListener('click', () => showStep(5));

/* ---------- 6 · 复盘：挑战题 ---------- */
const survey = get('survey');
const quizAnswers = new Map();
const quizCards = knowledge.map(question => {
  const card = el('article', '', 'q-card');
  card.append(el('p', question.prompt, 'q-title'));
  const options = el('div', '', 'answer-row');
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', question.prompt);
  const buttons = question.options.map(([value, label]) => {
    const button = el('button', label, 'opt');
    button.type = 'button';
    button.dataset.choice = value;
    button.addEventListener('click', () => {
      if (quizAnswers.get(question.id) === question.correct) return;
      quizAnswers.set(question.id, value);
      const ok = value === question.correct;
      rec.answer(question.id, value, ok);
      if (ok) cheer(5);
      quizView();
    });
    return button;
  });
  options.append(...buttons);
  const feedback = el('p', '', 'feedback');
  feedback.setAttribute('role', 'status');
  const rate = el('div', '', 'rate');
  rate.dataset.rate = question.id;
  rate.hidden = true;
  buildRating(rate);
  card.append(options, feedback, rate);
  get('knowledge-quiz').append(card);
  return { buttons, feedback, rate };
});

/* ---------- 打分必填：没打完分，下一关按钮不亮 ---------- */
const gates = [
  { button: 'to-bands', ready: () => pair2.solved, need: ['pair-1', 'pair-2'], hint: 'pair-hint', idle: ready => ready ? '可以进下一关了。' : '选错了也没关系，看提示再选一次。' },
  { button: 'to-controls', ready: () => bandsQ.solved, need: ['bands'], hint: 'flip-count', idle: () => flipped.size < 3 ? `已翻开 ${flipped.size}/3 张` : '三张都看过了' },
  { button: 'to-verdict', ready: () => reviewed.size === 3 && rulerQ.solved, need: ['controls'], hint: 'control-count', idle: () => gelRun ? `已完成 ${reviewed.size + (rulerQ.solved ? 1 : 0)}/4 项检查` : '先点「通电」' },
  { button: 'to-report', ready: () => finSolved('A') && finSolved('B'), need: ['fin-A', 'fin-B'], hint: 'verdict-hint', idle: () => '结论只针对这两片鱼翅。判断整批货，还要抽更多样品。' }
];
function gateAll() {
  for (const gate of gates) {
    const button = get(gate.button);
    const ready = gate.ready();
    const missing = gate.need.filter(q => !rated(q));
    const wasDisabled = button.disabled;
    button.disabled = !(ready && missing.length === 0);
    const hint = get(gate.hint);
    const needRate = ready && missing.length > 0;
    hint.classList.toggle('need-rate', needRate);
    hint.textContent = needRate ? '给上面的题打完分，就能进下一关。' : gate.idle(ready);
    if (wasDisabled && !button.disabled) button.focus({ preventScroll: true });
  }
  const tabB = document.querySelector('[data-fin="B"]');
  tabB.disabled = !(finSolved('A') && rated('fin-A'));
  const nextFin = get('next-fin');
  const showNext = currentFin === 'A' && finSolved('A') && rated('fin-A') && !finSolved('B');
  if (showNext && nextFin.hidden) { nextFin.hidden = false; nextFin.focus({ preventScroll: true }); }
  else if (!showNext) nextFin.hidden = true;
  if (currentFin === 'A' && finSolved('A')) {
    const [message, state] = finMessage('A');
    setFeedback(get('verdict-note'), message, state);
  }
  quizView();
}

/* ---------- 问卷 ---------- */
for (const row of all('.likert', survey)) {
  const name = row.dataset.name;
  const dots = el('div', '', 'dots');
  dots.setAttribute('role', 'radiogroup');
  dots.setAttribute('aria-label', row.querySelector('p').textContent);
  for (let v = 1; v <= 5; v++) {
    const label = el('label');
    const input = el('input');
    input.type = 'radio';
    input.name = name;
    input.value = String(v);
    input.setAttribute('aria-label', String(v));
    label.append(input, el('span', String(v)));
    dots.append(label);
  }
  row.append(dots);
  if (row.dataset.low) {
    const ends = el('div', '', 'dot-ends');
    ends.append(el('span', row.dataset.low), el('span', row.dataset.high));
    row.append(ends);
  }
}
for (const row of all('.know', survey)) {
  const name = row.dataset.name;
  const chips = el('div', '', 'chips know-chips');
  chips.setAttribute('role', 'radiogroup');
  chips.setAttribute('aria-label', row.querySelector('p').textContent);
  for (const [value, label] of [['1', '不知道'], ['2', '有点印象'], ['3', '知道，能讲给别人听']]) {
    const wrap = el('label');
    const input = el('input');
    input.type = 'radio';
    input.name = name;
    input.value = value;
    wrap.append(input, el('span', label));
    chips.append(wrap);
  }
  row.append(chips);
}
for (const row of all('.level-row', survey)) {
  const name = row.dataset.name;
  const chips = el('div', '', 'chips level-chips');
  chips.setAttribute('role', 'radiogroup');
  chips.setAttribute('aria-label', row.querySelector('p').textContent + '难不难');
  for (const [value, label] of [['1', '简单'], ['2', '刚好'], ['3', '有点难']]) {
    const wrap = el('label');
    const input = el('input');
    input.type = 'radio';
    input.name = name;
    input.value = value;
    wrap.append(input, el('span', label));
    chips.append(wrap);
  }
  row.append(chips);
}
for (const holder of all('[data-steps]', survey)) {
  const name = holder.dataset.steps === 'best' ? 'f_best' : 'f_stuck';
  const choices = STEP_NAMES.map((label, i) => [STEPS[i], label]);
  if (name === 'f_stuck') choices.push(['none', '没有卡住']);
  for (const [value, label] of choices) {
    const wrap = el('label');
    const input = el('input');
    input.type = 'radio';
    input.name = name;
    input.value = value;
    wrap.append(input, el('span', label));
    holder.append(wrap);
  }
}

function surveyValues() {
  const data = new FormData(survey);
  const out = {};
  for (const key of [...SURVEY_REQUIRED, ...SURVEY_OPTIONAL]) {
    const value = data.get(key);
    if (value == null || value === '') continue;
    out[key] = SURVEY_LIKERT.includes(key) || SURVEY_LEVELS.includes(key) ? Number(value) : String(value).slice(0, 300);
  }
  return out;
}
function surveyMissing() {
  const values = surveyValues();
  return SURVEY_REQUIRED.filter(key => !(key in values));
}
function quizView() {
  let solved = 0;
  knowledge.forEach((question, index) => {
    const { buttons, feedback } = quizCards[index];
    const selected = quizAnswers.get(question.id) || '';
    const correct = selected === question.correct;
    if (correct) solved++;
    markChoices(buttons, 'choice', selected, question.correct);
    setFeedback(feedback, selected ? (correct ? question.right : question.hint) : '', correct ? 'correct' : 'retry');
  });
  const missing = surveyMissing().length;
  const parts = [`挑战 ${solved}/2`];
  if (missing) parts.push(`还有 ${missing} 道感受题没选`);
  get('survey-count').textContent = parts.join(' · ');
  get('claim').disabled = solved < 2 || !rated('quiz-1') || !rated('quiz-2');
  get('survey-count').textContent = parts.join(' · ');
}
survey.addEventListener('change', event => {
  const row = event.target.closest('[data-name]');
  if (row) row.dataset.missing = 'false';
  quizView();
});
survey.addEventListener('submit', event => {
  event.preventDefault();
  const missing = surveyMissing();
  if (missing.length) {
    const rows = missing.map(key => survey.querySelector(`[data-name="${key}"]`)).filter(Boolean);
    rows.forEach(row => { row.dataset.missing = 'true'; });
    rows[0]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  if (get('claim').disabled) return;
  const values = surveyValues();
  rec.finish(values);
  const responses = {
    independent: '下次也按“先看已知样品 → 再看长带 → 最后比短带”说出你的证据。',
    'with-hint': '知道什么时候看提示，也是好习惯。下次试着先自己找长带，再用那条线确认短带。',
    practice: '愿意再练很棒！可以点上方的进度，回到最想练的一关。'
  };
  get('award-message').textContent = '你完成了配对、条带、三管已知样品和两片鱼翅的判读。' + (responses[values.f_confidence] || '');
  showStep(6);
});

/* ---------- 结案：复制记录 ---------- */
function shareText(record) { return SHARE_PREFIX + JSON.stringify(record); }
get('copy-record').addEventListener('click', async () => {
  const text = shareText(rec.data);
  const fallback = get('copy-fallback');
  try {
    await navigator.clipboard.writeText(text);
    setFeedback(get('copy-note'), '已复制。打开微信，粘贴发给带你体验的人就行。', 'correct');
    fallback.hidden = true;
  } catch {
    fallback.hidden = false;
    fallback.value = text;
    fallback.select();
    setFeedback(get('copy-note'), '这台设备不让自动复制。请长按上面的文字，全选后复制。', 'retry');
  }
});

/* ---------- 组织者：查看、导入、导出 ---------- */
const QUESTION_IDS = ['pair-1', 'pair-2', 'bands', 'ruler', 'fin-A.q1', 'fin-A.q2', 'fin-B.q1', 'quiz-1', 'quiz-2'];
function summarize(record) {
  const row = {
    session_id: record.session_id, page: record.page, ui_version: record.ui_version || '3.0', source: record.source || '', session_code: record.session_code || '', resumed: record.resumed || 0,
    started_at: record.started_at, finished_at: record.finished_at || '', completed: record.completed ? 1 : 0,
    total_seconds: record.total_ms ? Math.round(record.total_ms / 1000) : '',
    last_step: record.steps?.length ? record.steps[record.steps.length - 1].step : '',
    chain_opened: record.chain_opened ?? ''
  };
  for (const step of STEPS) {
    const entry = (record.steps || []).find(s => s.step === step);
    row[`sec_${step}`] = entry?.ms != null ? Math.round(entry.ms / 1000) : '';
  }
  for (const q of QUESTION_IDS) {
    const tries = (record.answers || []).filter(a => a.q === q);
    row[`${q}_first_correct`] = tries.length ? (tries[0].correct ? 1 : 0) : '';
    row[`${q}_attempts`] = tries.length || '';
    row[`${q}_wrong`] = tries.filter(a => a.correct === false).map(a => a.choice).join('|');
    // 思考时间：从这道题出现到第一次点选项，单位秒
    row[`${q}_think_seconds`] = tries.length && tries[0].since_shown != null ? Math.round(tries[0].since_shown / 100) / 10 : '';
  }
  for (const q of RATED) {
    row[`${q}_difficulty`] = record.ratings?.[q]?.difficulty || '';
    row[`${q}_fun`] = record.ratings?.[q]?.fun || '';
  }
  for (const key of [...SURVEY_REQUIRED, ...SURVEY_OPTIONAL]) row[`survey_${key}`] = record.survey?.[key] ?? '';
  for (const step of STEPS) row[`dead_taps_${step}`] = record.dead_taps?.[step] || 0;
  row.away_count = record.away?.length || 0;
  row.away_seconds = Math.round((record.away || []).reduce((a, b) => a + (b.ms || 0), 0) / 1000);
  row.away_steps = (record.away || []).map(a => a.step).join('|');
  row.terms_opened = Object.entries(record.terms || {}).map(([k, v]) => `${k}:${v}`).join('|');
  row.ask_count = record.questions?.length || 0;
  row.ask_questions = (record.questions || []).map(item => `[${item.step}${item.via === 'voice' ? '·语音' : ''}] ${item.text}`).join(' | ');
  return row;
}
function toCsv(records) {
  const rows = records.map(summarize);
  const headers = rows.length ? Object.keys(rows[0]) : Object.keys(summarize({ steps: [], answers: [], ratings: {} }));
  const cell = value => {
    const text = String(value ?? '');
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  return '\ufeff' + [headers.join(','), ...rows.map(row => headers.map(h => cell(row[h])).join(','))].join('\n');
}
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function stamp() { return new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'); }
/* 从收集服务器拉回来的记录只放在内存里，不写进这台设备的本机记录，免得挤掉本机的 */
let cloudRecords = [];
function allRecords() {
  const byId = new Map();
  for (const r of [...cloudRecords, ...loadAll()]) {
    const old = byId.get(r.session_id);
    if (!old || (!old.completed && r.completed)) byId.set(r.session_id, r);
  }
  return [...byId.values()];
}
function exportUrl() {
  const url = new URL(COLLECT_URL);
  url.pathname = url.pathname.replace(/\/?$/, '/export');
  return url.toString();
}
function organizerView() {
  const local = loadAll();
  const list = allRecords();
  const done = list.filter(r => r.completed);
  get('org-summary').textContent = (cloudRecords.length
    ? `共 ${list.length} 条记录（这台设备 ${local.length} 条，云端拉取 ${cloudRecords.length} 条，已去重）`
    : `这台设备上共有 ${list.length} 条记录`) + `，其中 ${done.length} 条做完了全部步骤。`;
  get('org-cloud').hidden = !COLLECT_URL;
  const avg = key => {
    const values = done.map(r => r.survey?.[key]).filter(v => typeof v === 'number');
    return values.length ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : '–';
  };
  const mins = done.map(r => r.total_ms).filter(Boolean);
  const stats = [
    ['平均用时', mins.length ? (mins.reduce((a, b) => a + b, 0) / mins.length / 60000).toFixed(1) + ' 分钟' : '–'],
    ['整体难度（1–5）', avg('f_difficulty')],
    ['有趣程度（1–5）', avg('f_fun')],
    ['每步清楚（1–5）', avg('f_clarity')],
    ['配对规则（1–3）', avg('k_pairing')],
    ['长短带含义（1–3）', avg('k_bands')],
    ['问小锤（次）', list.reduce((n, r) => n + (r.questions?.length || 0), 0)]
  ];
  get('org-stats').replaceChildren(...stats.map(([label, value]) => { const box = el('div'); box.append(el('b', value), el('span', label)); return box; }));
}
get('organizer-open').addEventListener('click', () => { organizerView(); setFeedback(get('org-note')); openSheet(get('organizer')); });
get('org-csv').addEventListener('click', () => download(`shark-fin-records-${stamp()}.csv`, toCsv(allRecords()), 'text/csv;charset=utf-8'));
get('org-json').addEventListener('click', () => download(`shark-fin-records-${stamp()}.json`, JSON.stringify(allRecords(), null, 2), 'application/json'));
get('org-pull').addEventListener('click', async () => {
  const token = get('org-token').value.trim();
  if (!token) { setFeedback(get('org-note'), '先输入导出口令。', 'retry'); return; }
  const button = get('org-pull');
  button.disabled = true;
  setFeedback(get('org-note'), '正在从云端拉取…', '');
  try {
    const response = await fetch(exportUrl(), { headers: { 'X-LabMate-Export': token } });
    const body = await response.json().catch(() => ({}));
    if (response.status === 401) throw new Error('导出口令不对。');
    if (!response.ok || !Array.isArray(body.records)) throw new Error(body.error || '云端暂时连不上。');
    cloudRecords = body.records.filter(r => r && r.schema === SCHEMA && typeof r.session_id === 'string');
    organizerView();
    setFeedback(get('org-note'), `从云端拉到 ${cloudRecords.length} 条记录。现在点“下载表格”会把云端和这台设备的记录合在一起。`, 'correct');
  } catch (error) {
    setFeedback(get('org-note'), error.message || '云端暂时连不上。', 'retry');
  }
  button.disabled = false;
});
get('org-import').addEventListener('click', () => {
  const text = get('org-paste').value;
  const chunks = text.split(SHARE_PREFIX).slice(1);
  let added = 0, bad = 0;
  const list = loadAll();
  const known = new Set(list.map(r => r.session_id));
  for (const chunk of chunks) {
    const end = chunk.lastIndexOf('}');
    try {
      const record = JSON.parse(chunk.slice(0, end + 1));
      if (record.schema !== SCHEMA || typeof record.session_id !== 'string') { bad++; continue; }
      if (known.has(record.session_id)) continue;
      known.add(record.session_id);
      list.push(record);
      added++;
    } catch { bad++; }
  }
  saveAll(list);
  get('org-paste').value = '';
  setFeedback(get('org-note'), chunks.length ? `导入了 ${added} 条新记录${bad ? `，${bad} 条格式不对没导入` : ''}。` : '没找到记录。每条记录应该以 LABMATE-MPCR2: 开头。', added ? 'correct' : 'retry');
  organizerView();
});
let clearArmed = false;
get('org-clear').addEventListener('click', () => {
  if (!clearArmed) {
    clearArmed = true;
    get('org-clear').textContent = '再点一次确认清空';
    setFeedback(get('org-note'), '清空后不能恢复。建议先下载一份。', 'retry');
    setTimeout(() => { clearArmed = false; get('org-clear').textContent = '清空本机记录'; }, 5000);
    return;
  }
  clearArmed = false;
  get('org-clear').textContent = '清空本机记录';
  saveAll([]);
  rec.save();
  setFeedback(get('org-note'), '已清空，只留下你现在这一次。', 'correct');
  organizerView();
});


/* ---------- 语音输入（浏览器自带的语音识别） ---------- */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const keyboardTip = '可以点输入框，再点键盘上的话筒按钮说话（平板和手机的输入法都有）。';
const voiceHelp = '这个浏览器不支持网页里直接语音输入。' + keyboardTip;
const voiceErrors = {
  'not-allowed': '浏览器没有允许这个网页用麦克风。点地址栏左边的锁形图标，把麦克风改成允许；或者' + keyboardTip,
  'service-not-allowed': '这台设备没有开语音识别（iPad 要在“设置 > 通用 > 键盘”里打开“启用听写”）。也' + keyboardTip,
  'audio-capture': '没找到能用的麦克风。也' + keyboardTip,
  'network': '这个浏览器的语音服务连不上（国内网络下常见）。' + keyboardTip,
  'no-speech': '没听到声音。靠近一点再按一次话筒；还不行的话，' + keyboardTip,
  'language-not-supported': '这个浏览器不支持中文语音识别。' + keyboardTip
};
function attachMic(button, field, tip, onVoice) {
  let listener = null;
  let base = '';
  let heard = false;
  let failed = false;
  let quiet = 0;
  const label = button.querySelector('span');
  const idle = label.textContent;
  const stop = () => { clearTimeout(quiet); button.setAttribute('aria-pressed', 'false'); label.textContent = idle; };
  button.addEventListener('click', () => {
    if (!Recognition) { tip.textContent = voiceHelp; field.focus(); return; }
    if (listener) { listener.stop(); return; }
    listener = new Recognition();
    listener.lang = 'zh-CN';
    listener.interimResults = true;
    listener.continuous = false;
    heard = false;
    failed = false;
    base = field.value ? field.value.replace(/\s*$/, '') : '';
    listener.onresult = event => {
      heard = true;
      clearTimeout(quiet);
      const said = [...event.results].map(r => r[0].transcript).join('');
      field.value = (base ? base + ' ' : '') + said;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      onVoice?.();
    };
    listener.onerror = event => {
      failed = true;
      tip.textContent = voiceErrors[event.error] || voiceHelp;
    };
    listener.onend = () => {
      listener = null;
      stop();
      if (!heard && !failed) tip.textContent = '没收到声音。' + keyboardTip;
    };
    try {
      listener.start();
      button.setAttribute('aria-pressed', 'true');
      label.textContent = '在听…点一下停';
      tip.textContent = '';
      // 有的平板开始“在听”后一直收不到声音，也不报错：8 秒没结果就停下并提示
      quiet = setTimeout(() => { if (listener && !heard) listener.abort(); }, 8000);
    } catch { listener = null; stop(); tip.textContent = voiceHelp; }
  });
}
attachMic(get('comment-mic'), get('comment'), get('comment-tip'), () => get('comment').dispatchEvent(new Event('change', { bubbles: true })));

/* ---------- 问小锤：活动中随时提问 ---------- */
// 不在网页里放任何密钥。后端地址：页面里 <meta name="labmate-chat" content="..."> 优先；
// 由 LabMate 校园服务器提供页面时，默认用同源的 /api/marine-pcr/chat；GitHub Pages 预览没有后端。
const CHAT_URL = (document.querySelector('meta[name="labmate-chat"]')?.content || '').trim()
  || (location.protocol === 'file:' || /github\.io$/.test(location.hostname) ? '' : '/api/marine-pcr/chat');
const askPanel = get('ask-panel');
const askLog = get('ask-log');
const askInput = get('ask-input');
const askHistory = [];
let askVoice = false;
let askBusy = false;
for (const face of all('.ask-face')) face.append(mascot());
function askSay(role, text) {
  const bubble = el('p', text, 'ask-msg ' + (role === 'user' ? 'from-me' : 'from-buddy'));
  askLog.append(bubble);
  askLog.scrollTop = askLog.scrollHeight;
  return bubble;
}
function resetAsk() {
  askHistory.length = 0;
  askLog.replaceChildren();
  askSay('assistant', '你好，我是小锤！做到哪一步有不明白的，都可以问我。');
}
function openAsk(open) {
  askPanel.hidden = !open;
  get('ask-open').setAttribute('aria-expanded', String(open));
  get('ask-open').hidden = open;
  if (open) askInput.focus({ preventScroll: true });
  else get('ask-open').focus({ preventScroll: true });
}
get('ask-open').addEventListener('click', () => openAsk(true));
get('ask-close').addEventListener('click', () => openAsk(false));
askPanel.addEventListener('keydown', event => { if (event.key === 'Escape') openAsk(false); });
askInput.addEventListener('input', () => { if (!askInput.value) askVoice = false; });
askInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); get('ask-form').requestSubmit(); }
});
attachMic(get('ask-mic'), askInput, get('ask-tip'), () => { askVoice = true; });

async function askServer(question) {
  let token = '';
  try { token = sessionStorage.getItem('labmate_trial_code') || ''; } catch {}
  const response = await fetch(CHAT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-LabMate-Token': token },
    body: JSON.stringify({ question, step: STEPS[current] || '', history: askHistory.slice(-6) }),
    signal: AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined
  });
  let body = {};
  try { body = await response.json(); } catch {}
  if (response.status === 401) { get('ask-code').hidden = false; throw new Error('需要老师先输入一次试用邀请码，输好后再点发送。'); }
  if (!response.ok || !body.reply) throw new Error(body.error || '小锤暂时连不上。');
  return String(body.reply);
}
get('ask-form').addEventListener('submit', async event => {
  event.preventDefault();
  const question = askInput.value.trim().slice(0, 200);
  if (!question || askBusy) return;
  askBusy = true;
  get('ask-send').disabled = true;
  askSay('user', question);
  const item = { at: rec.ms(), step: STEPS[current] || '', text: question, via: askVoice ? 'voice' : 'text', answered: false };
  rec.data.questions.push(item);
  rec.save();
  askInput.value = '';
  askVoice = false;
  if (!CHAT_URL) {
    askSay('assistant', '这个预览版的小锤还没接上 AI。你的问题我先记下来了，可以先举手问老师。');
  } else {
    const thinking = askSay('assistant', '小锤想一想…');
    try {
      const reply = await askServer(question);
      thinking.textContent = reply;
      askHistory.push({ role: 'user', content: question }, { role: 'assistant', content: reply });
      item.answered = true;
      item.reply = reply.slice(0, 300);
      rec.save();
    } catch (error) {
      thinking.textContent = (error.message || '小锤暂时连不上。') + ' 你的问题已经记下了，也可以先问老师。';
    }
  }
  askBusy = false;
  get('ask-send').disabled = false;
});
get('ask-code').addEventListener('submit', event => {
  event.preventDefault();
  const code = get('ask-code-input').value.trim();
  if (!code) return;
  try { sessionStorage.setItem('labmate_trial_code', code); } catch {}
  get('ask-code-input').value = '';
  get('ask-code').hidden = true;
  get('ask-tip').textContent = '好了，再发一次问题吧。';
});

/* ---------- 重置 & 课后实验本 ---------- */
function reset() {
  // 换人或重新开始前，把上一位没做完的记录也发出去（标为未完成），再另起一条新记录
  if (rec.data && !rec.data.completed && rec.data.answers.length) rec.send();
  rec.start();
  unlocked = 0;
  chainShown = 0;
  chainView();
  pair1.reset();
  pair2.reset();
  get('q-pair-2').hidden = true;
  get('pair-key').hidden = true;
  get('to-bands').disabled = true;
  flipped.clear();
  flips.forEach(card => card.setAttribute('aria-expanded', 'false'));
  bandsQ.reset();
  bandsView();
  get('to-controls').disabled = true;
  gelRun = false;
  reviewed.clear();
  rulerQ.reset();
  get('run').hidden = false;
  get('control-gel').classList.remove('revealed');
  controlLanes.forEach(lane => lane.setAttribute('aria-pressed', 'false'));
  rateBox('controls').reset();
  controlCheered = false;
  controlView();
  currentFin = 'A';
  for (const key of Object.keys(answers)) answers[key] = { q1: '', q2: '' };
  rateBox('fin-A').reset();
  rateBox('fin-B').reset();
  get('case-gel').classList.remove('compare');
  get('compare').setAttribute('aria-pressed', 'false');
  get('compare').textContent = compareLabel;
  verdictView();
  quizAnswers.clear();
  quizCards.forEach(card => card.rate.reset());
  survey.reset();
  all('[data-missing]', survey).forEach(row => { row.dataset.missing = 'false'; });
  quizView();
  setFeedback(get('copy-note'));
  get('copy-fallback').hidden = true;
  get('next-fin').hidden = true;
  get('q2-node').hidden = false;
  get('end-detected').hidden = false;
  if (typeof resetAsk === 'function') resetAsk();
}
get('restart').addEventListener('click', () => { reset(); showStep(0); });


for (const group of [water, positive, negative, finA, finB]) {
  const row = document.createElement('tr');
  const title = el('th', group.id + ' ' + group.title);
  title.scope = 'row';
  row.append(title, el('td', group.template), el('td', group.result), el('td', matrixNotes[group.id]));
  get('matrix-body').append(row);
}
/* ---------- 退出再回来：接着上次的进度 ---------- */
// 只记"做到第几关"和这次作答的编号。回来时直接跳到那一关的开头，这一关重新做，前面做过的关不用再做。
function saveProgress() {
  if (!rec.data) return;
  try {
    if (rec.data.completed || current >= 6) localStorage.removeItem(PROGRESS_KEY);
    else localStorage.setItem(PROGRESS_KEY, JSON.stringify({ session_id: rec.data.session_id, unlocked, current, at: Date.now() }));
  } catch {}
}
function tryResume() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) || 'null'); } catch {}
  if (!saved || !(saved.unlocked >= 1) || Date.now() - saved.at > 3 * 3600 * 1000) return false;
  const old = loadAll().find(r => r.session_id === saved.session_id && !r.completed);
  if (!old) return false;
  // 一台设备可能轮流给好几个同学用，所以不自动接上一位的进度：默认从头开始、另起新记录，
  // 只在提示条里问一句"是我，接着做"，本人点了才接上。
  get('resume-step').textContent = STEP_NAMES[Math.min(5, Math.max(1, saved.current || saved.unlocked))] || '';
  get('resume-bar').hidden = false;
  get('resume-go').onclick = () => { get('resume-bar').hidden = true; applyResume(old, saved); };
  return false;
}
function applyResume(old, saved) {
  if (rec.data && rec.data.answers.length) return; // 新同学已经开始答题了，就不再接旧进度
  const blank = rec.data && rec.data.session_id;
  saveAll(loadAll().filter(r => r.session_id !== blank));
  rec.data = old;
  rec.data.resumed = (rec.data.resumed || 0) + 1;
  rec.t0 = Date.parse(old.started_at) || Date.now();
  rec.stepT0 = Date.now();
  rec.save();
  unlocked = Math.min(5, saved.unlocked);
  chainShown = links.length;
  chainView();
  showStep(Math.min(5, Math.max(1, saved.current || unlocked)));
}
get('new-student').addEventListener('click', () => {
  get('resume-bar').hidden = true;
  reset();
  showStep(0);
  scrollTo({ top: 0, behavior: 'smooth' });
});
get('resume-close').addEventListener('click', () => { get('resume-bar').hidden = true; });
addEventListener('pageshow', event => { if (event.persisted) saveProgress(); });
document.addEventListener('visibilitychange', () => {
  if (!rec.data || rec.data.completed) return;
  if (document.visibilityState === 'hidden') rec.awayStart(STEPS[current]);
  else rec.awayEnd();
});
get('workbench').addEventListener('click', event => {
  if (!rec.data || rec.data.completed) return;
  if (event.target.closest('button, a, input, label, textarea, select, summary, [role="button"], [tabindex]:not([tabindex="-1"])')) return;
  rec.dead(STEPS[current]);
});

reset();
if (!tryResume()) showStep(0, true);
flushPending();
window.__labmateReady = true;
