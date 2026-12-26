// 学生记录页：每组一份。填写时自动存在本机；点“提交给老师”时发到收集云函数，可以改了再提交，云端保留最新一份。
import { PAGE, SCHEMA, COLLECT_URL, POINTS, SCOPES, KINDS, beijingDay } from './shared.js';

const $ = id => document.getElementById(id);
const STORE = 'labmate.vptlo-day4.v1';
const SESSION_CODE = (new URLSearchParams(location.search).get('s') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20);

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}
function loadAll() { try { const v = JSON.parse(localStorage.getItem(STORE) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function saveAll(list) { try { localStorage.setItem(STORE, JSON.stringify(list.slice(-40))); } catch { /* 存不下就算了 */ } }

/* ---------- 当前这一份 ---------- */
let rec = null;
function blankForm() {
  return {
    group: '', point: '', scope: '', guess: '', guess_reason: '',
    sample_time: '', weather: '', sun: '', depth: '',
    ph: '', ph_unsure: false, ph_note: '',
    counts: [null, null, null, null, null],
    kinds_own: [], nothing: false, kinds_we: [],
    found_bubble: false, found_organism: false, note: ''
  };
}
function newRecord() {
  return {
    schema: SCHEMA, page: PAGE, session_id: uid(), session_code: SESSION_CODE,
    started_at: new Date().toISOString(), finished_at: null, completed: false,
    submitted_count: 0, uploaded: false,
    // 所有填写内容放在 survey 里：云函数会把里面的文字过一遍，去掉手机号和邮箱
    survey: blankForm()
  };
}
function persist() {
  const list = loadAll().filter(r => r.session_id !== rec.session_id);
  list.push(rec);
  saveAll(list);
  try { localStorage.setItem(STORE + '.current', rec.session_id); } catch { /* 无痕模式 */ }
}
function restore() {
  const id = (() => { try { return localStorage.getItem(STORE + '.current'); } catch { return null; } })();
  const found = loadAll().find(r => r.session_id === id && r.schema === SCHEMA);
  rec = found || newRecord();
  // 同一台平板换了场次链接（?s=），当作新的一份
  if (found && SESSION_CODE && found.session_code !== SESSION_CODE) rec = newRecord();
  rec.survey = { ...blankForm(), ...rec.survey };
}
const F = () => rec.survey;

/* ---------- 画控件 ---------- */
function chips(box, options, key, onPick) {
  box.replaceChildren(...options.map(([value, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.v = value; b.textContent = label;
    b.addEventListener('click', () => {
      F()[key] = F()[key] === value ? '' : value;
      paintChips(box, key); persist(); refreshMissing();
      if (onPick) onPick();
    });
    return b;
  }));
  paintChips(box, key);
}
function paintChips(box, key) {
  for (const b of box.children) b.setAttribute('aria-pressed', String(F()[key] === b.dataset.v));
}
function kindBoxes(box, key, withHint) {
  box.replaceChildren(...KINDS.map(k => {
    const lab = document.createElement('label');
    lab.className = 'kind';
    const input = document.createElement('input');
    input.type = 'checkbox'; input.value = k.id; input.checked = F()[key].includes(k.id);
    input.addEventListener('change', () => {
      const set = new Set(F()[key]);
      input.checked ? set.add(k.id) : set.delete(k.id);
      F()[key] = KINDS.map(x => x.id).filter(id => set.has(id));
      if (key === 'kinds_own' && input.checked) { F().nothing = false; $('nothing').checked = false; }
      persist(); refreshMissing();
    });
    const text = document.createElement('span');
    const name = document.createElement('b'); name.textContent = k.name;
    const en = document.createElement('small'); en.textContent = ' ' + k.en;
    text.append(name, en);
    if (withHint) { const h = document.createElement('em'); h.textContent = k.hint; text.append(h); }
    lab.append(input, text);
    return lab;
  }));
}
function fieldInputs() {
  const box = $('fields');
  box.replaceChildren(...F().counts.map((value, i) => {
    const row = document.createElement('div');
    row.className = 'field';
    const lab = document.createElement('label');
    lab.textContent = `视野 ${i + 1}`;
    const input = document.createElement('input');
    input.type = 'number'; input.min = '0'; input.max = '500'; input.step = '1'; input.inputMode = 'numeric';
    input.id = 'count' + i; lab.htmlFor = input.id;
    input.value = value == null ? '' : String(value);
    input.addEventListener('input', () => {
      const n = input.value === '' ? null : Math.max(0, Math.min(500, Math.round(Number(input.value))));
      F().counts[i] = Number.isFinite(n) ? n : null;
      persist(); paintTotals(); refreshMissing();
    });
    const file = document.createElement('code');
    file.className = 'fname'; file.dataset.i = String(i);
    row.append(lab, input, file);
    return row;
  }));
  paintFileNames();
}
function paintFileNames() {
  const g = F().group || '?';
  for (const el of document.querySelectorAll('.fname')) el.textContent = `截图名：${g}组-视野${Number(el.dataset.i) + 1}`;
}
function paintTotals() {
  const done = F().counts.filter(n => n != null);
  $('sum').textContent = done.length ? String(done.reduce((a, b) => a + b, 0)) : '–';
  $('avg').textContent = done.length ? (done.reduce((a, b) => a + b, 0) / done.length).toFixed(1) : '–';
}

function bindText(id, key) {
  const el = $(id);
  el.value = F()[key] || '';
  el.addEventListener('input', () => { F()[key] = el.value; persist(); });
}
function bindCheck(id, key, after) {
  const el = $(id);
  el.checked = Boolean(F()[key]);
  el.addEventListener('change', () => { F()[key] = el.checked; persist(); if (after) after(); refreshMissing(); });
}

function paintAll() {
  const group = $('group');
  group.replaceChildren(new Option('选择', ''), ...Array.from({ length: 9 }, (_, i) => new Option(`第 ${i + 1} 组`, String(i + 1))));
  group.value = F().group;
  group.onchange = () => { F().group = group.value; persist(); paintFileNames(); paintWho(); refreshMissing(); };

  chips($('point'), Object.keys(POINTS).map(p => [p, p]), 'point', paintPointDesc);
  chips($('scope'), SCOPES.map(s => [s, s + ' 号']), 'scope');
  chips($('guess'), Object.entries(POINTS).map(([p, d]) => [p, `${p} ${d}`]), 'guess');
  chips($('weather'), ['晴', '多云', '阴', '下雨'].map(w => [w, w]), 'weather');
  chips($('sun'), [['yes', '有'], ['no', '没有'], ['unsure', '说不准']], 'sun');
  chips($('depth'), [['surface', '水面附近'], ['half', '半米左右'], ['1m', '1 米左右'], ['unsure', '说不准']], 'depth');

  const ph = $('ph');
  const values = []; for (let v = 4; v <= 10.001; v += 0.5) values.push(v.toFixed(1));
  ph.replaceChildren(new Option('选择', ''), ...values.map(v => new Option(v, v)));
  ph.value = F().ph;
  ph.onchange = () => { F().ph = ph.value; persist(); refreshMissing(); };

  bindText('guess_reason', 'guess_reason');
  bindText('sample_time', 'sample_time');
  bindText('ph_note', 'ph_note');
  bindText('note', 'note');
  bindCheck('ph_unsure', 'ph_unsure', () => { $('ph_note_wrap').hidden = !F().ph_unsure; });
  $('ph_note_wrap').hidden = !F().ph_unsure;
  bindCheck('nothing', 'nothing', () => {
    if (F().nothing) { F().kinds_own = []; kindBoxes($('kinds_own'), 'kinds_own', true); persist(); }
  });
  bindCheck('found_bubble', 'found_bubble');
  bindCheck('found_organism', 'found_organism');

  fieldInputs();
  paintTotals();
  kindBoxes($('kinds_own'), 'kinds_own', true);
  kindBoxes($('kinds_we'), 'kinds_we', false);
  paintPointDesc();
  paintWho();
  refreshMissing();
  paintStatus();
}
function paintPointDesc() {
  $('point-desc').textContent = F().point ? `${F().point}：${POINTS[F().point]}` : '';
}
function paintWho() {
  $('top-who').textContent = F().group ? `第 ${F().group} 组` + (F().point ? ` · ${F().point}` : '') : '';
}

/* ---------- 检查和提交 ---------- */
function missing() {
  const f = F(), out = [];
  if (!f.group) out.push('组号');
  if (!f.point) out.push('点位');
  if (!f.ph && !f.ph_unsure) out.push('pH 读数');
  const blank = f.counts.filter(n => n == null).length;
  if (blank) out.push(`${blank} 个视野的计数`);
  if (!f.nothing && !f.kinds_own.length) out.push('看到了什么');
  return out;
}
function refreshMissing() {
  const m = missing();
  const box = $('missing');
  box.hidden = !m.length;
  box.textContent = m.length ? '还没填：' + m.join('、') + '。组号和点位必须填，其他的可以先空着提交，之后补上再提交一次。' : '';
  $('submit').disabled = !F().group || !F().point;
}
function paintStatus(text) {
  const s = $('status');
  if (text) { s.textContent = text; return; }
  if (rec.uploaded) s.textContent = `已经交给老师（第 ${rec.submitted_count} 次提交）。改了内容可以再点一次，老师那边会换成最新的。`;
  else if (rec.completed) s.textContent = '已保存在这台平板上，但还没传到老师那边。连上网以后再点一次“提交给老师”。';
  else s.textContent = '';
}
async function upload(record) {
  if (!COLLECT_URL) return false;
  try {
    const res = await fetch(COLLECT_URL, { method: 'POST', body: JSON.stringify(record), keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } });
    return res.ok;
  } catch { return false; }
}
async function submit() {
  if (!F().group || !F().point) return;
  rec.completed = true;
  rec.finished_at = new Date().toISOString();
  rec.submitted_count = (rec.submitted_count || 0) + 1;
  rec.day = beijingDay();
  rec.uploaded = false;
  persist();
  $('submit').disabled = true;
  paintStatus('正在提交…');
  const ok = await upload(rec);
  rec.uploaded = ok;
  persist();
  $('submit').disabled = false;
  paintStatus(COLLECT_URL ? undefined : '这一页没有接上老师的服务器，记录只存在这台平板上。');
}
// 打开页面时把之前没传上去的补传一次（比如当时没网）
async function flush() {
  const list = loadAll().filter(r => r.schema === SCHEMA && r.completed && !r.uploaded && r.session_id !== rec.session_id);
  for (const r of list.slice(0, 20)) {
    if (!(await upload(r))) break;
    r.uploaded = true;
    const all = loadAll().map(x => (x.session_id === r.session_id ? r : x));
    saveAll(all);
  }
}

$('submit').addEventListener('click', submit);
$('next-group').addEventListener('click', () => {
  if (!rec.uploaded && rec.survey.group && !confirm('这一组的记录还没有传给老师。确定要换下一组吗？（这一份仍然保存在平板上）')) return;
  rec = newRecord(); persist(); paintAll(); scrollTo(0, 0);
});

restore();
persist();
paintAll();
flush();
