// 老师页：从收集云函数拉回 Day 4 的各组记录，按点位汇总，放在教室电视上一起讨论。
import { PAGE, COLLECT_URL, POINTS, kindName, beijingDay, mean } from './shared.js';

const $ = id => document.getElementById(id);
const DEMO = new URLSearchParams(location.search).has('demo');
const TOKEN_KEY = 'labmate.vptlo-day4.token';
let records = [];
let timer = null;

function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function exportUrl() {
  const url = new URL(COLLECT_URL);
  url.pathname = url.pathname.replace(/\/?$/, '/export');
  url.searchParams.set('page', PAGE);
  const day = $('day').value;
  if (day) url.searchParams.set('since', day);
  return url.toString();
}

// 同一组可能提交了好几次（也可能换过平板）：每个场次 + 组号只留最新一份
function latestPerGroup(list) {
  const code = $('code').value.trim();
  const day = $('day').value;
  const best = new Map();
  for (const r of list) {
    const f = r.survey || {};
    if (!f.group || !f.point) continue;
    if (code && r.session_code !== code) continue;
    if (day && (r.day || beijingDay(Date.parse(r.started_at))) !== day) continue;
    const key = (r.session_code || '') + '|' + f.group;
    const t = Date.parse(r.received_at || r.finished_at || r.started_at) || 0;
    const old = best.get(key);
    if (!old || t > old.t) best.set(key, { t, r });
  }
  return [...best.values()].map(x => x.r).sort((a, b) => Number(a.survey.group) - Number(b.survey.group));
}
const avgOf = f => mean((f.counts || []).filter(n => n != null));
const phOf = f => (f.ph ? Number(f.ph) : null);

function render() {
  const list = latestPerGroup(records);
  // 点位卡片
  const avgs = {};
  for (const p of Object.keys(POINTS)) avgs[p] = mean(list.filter(r => r.survey.point === p).map(r => avgOf(r.survey)));
  const top = Math.max(1, ...Object.values(avgs).filter(v => v != null));
  $('pts').replaceChildren(...Object.entries(POINTS).map(([p, desc]) => {
    const box = el('section', null, 'pt');
    const h = el('h2', p); h.append(el('small', desc)); box.append(h);
    const groups = list.filter(r => r.survey.point === p);
    if (!groups.length) { box.append(el('p', '还没有组交上来', 'none')); return box; }
    const big = el('div', null, 'big');
    const a = avgs[p], ph = mean(groups.map(r => phOf(r.survey)));
    for (const [value, label] of [[a == null ? '–' : a.toFixed(1), '平均每个视野（个）'], [ph == null ? '–' : ph.toFixed(1), 'pH 平均'], [String(groups.length), '组']]) {
      const d = el('div'); d.append(el('b', value), el('span', label)); big.append(d);
    }
    box.append(big);
    const bar = el('div', null, 'bar'); const fill = el('i'); fill.style.width = (a == null ? 0 : Math.round(a / top * 100)) + '%'; bar.append(fill); box.append(bar);
    const ul = el('ul');
    for (const r of groups) {
      const f = r.survey, v = avgOf(f);
      ul.append(el('li', `第 ${f.group} 组：平均 ${v == null ? '–' : v.toFixed(1)} 个，pH ${f.ph || '–'}${f.ph_unsure ? '（拿不准）' : ''}`));
    }
    box.append(ul);
    return box;
  }));
  // 猜测
  const tally = { P1: 0, P2: 0, P3: 0 };
  for (const r of list) if (tally[r.survey.guess] != null) tally[r.survey.guess]++;
  $('guesses').replaceChildren(...Object.entries(tally).map(([p, n]) => {
    const s = el('span'); s.append(el('b', `${p} `), document.createTextNode(`${POINTS[p]}：${n} 组`)); return s;
  }));
  // 明细
  $('rows').replaceChildren(...list.map(r => {
    const f = r.survey, tr = el('tr'), v = avgOf(f);
    const kinds = f.nothing ? '没看到生物' : (f.kinds_own || []).map(kindName).join('、') || '–';
    const note = [f.ph_unsure && f.ph_note ? 'pH ' + f.ph_note : '', f.note || ''].filter(Boolean).join('；');
    tr.append(
      el('td', f.group, 'num'), el('td', f.point), el('td', f.scope ? f.scope + ' 号' : '–'),
      el('td', (f.ph || '–') + (f.ph_unsure ? '?' : ''), 'num'),
      el('td', (f.counts || []).map(n => (n == null ? '·' : n)).join(' / '), 'num'),
      el('td', v == null ? '–' : v.toFixed(1), 'num'),
      el('td', kinds), el('td', note || '', 'muted')
    );
    return tr;
  }));
  $('csv').disabled = !list.length;
}

async function pull() {
  if (DEMO) { records = demoRecords(); render(); $('meta').textContent = '这是示例数据，不是真实记录。'; return; }
  const token = $('token').value.trim();
  if (!COLLECT_URL) { $('meta').textContent = '这一页没有填收集地址。'; return; }
  if (!token) { $('meta').textContent = '先输入导出口令。'; return; }
  try { sessionStorage.setItem(TOKEN_KEY, token); } catch { /* 无痕模式 */ }
  $('meta').textContent = '正在拉取…';
  try {
    const res = await fetch(exportUrl(), { headers: { 'X-LabMate-Export': token } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { $('meta').textContent = data.error || `拉取失败（${res.status}）`; return; }
    records = Array.isArray(data.records) ? data.records : [];
    render();
    const n = latestPerGroup(records).length;
    $('meta').textContent = `已有 ${n} 组交上来 · ${new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} 更新 · 每 30 秒自动刷新`;
    clearInterval(timer); timer = setInterval(pull, 30000);
  } catch {
    $('meta').textContent = '连不上收集服务器，检查一下网络，稍后会自动再试。';
    clearInterval(timer); timer = setInterval(pull, 30000);
  }
}

function csv() {
  const head = ['场次', '组', '点位', '显微镜', '猜最多的点位', '猜的理由', '采样时间', '天气', '太阳直射', '采样深度', 'pH', 'pH拿不准', 'pH说明', '视野1', '视野2', '视野3', '视野4', '视野5', '平均', '看到的生物', '没看到生物', 'W和E认出的', '找到气泡', '找到生物', '备注', '提交时间'];
  const q = v => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const lines = latestPerGroup(records).map(r => {
    const f = r.survey, v = avgOf(f);
    return [r.session_code, f.group, f.point, f.scope, f.guess, f.guess_reason, f.sample_time, f.weather, f.sun, f.depth, f.ph, f.ph_unsure ? '是' : '', f.ph_note,
      ...(f.counts || []).concat([null, null, null, null, null]).slice(0, 5), v == null ? '' : v.toFixed(2),
      (f.kinds_own || []).map(kindName).join('、'), f.nothing ? '是' : '', (f.kinds_we || []).map(kindName).join('、'),
      f.found_bubble ? '是' : '', f.found_organism ? '是' : '', f.note, r.received_at || r.finished_at].map(q).join(',');
  });
  const blob = new Blob(['\ufeff' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = `day4-records-${$('day').value || 'all'}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function demoRecords() {
  const mk = (group, point, ph, counts, kinds, guess, note = '') => ({
    session_id: 'demo-' + group, session_code: '', started_at: new Date().toISOString(), received_at: new Date().toISOString(), day: beijingDay(),
    survey: { group: String(group), point, scope: String(group % 2 + 1), guess, guess_reason: '', ph, ph_unsure: false, ph_note: '', counts, kinds_own: kinds, nothing: false, kinds_we: [], note }
  });
  return [
    mk(1, 'P1', '7.5', [6, 4, 9, 3, 5], ['green', 'diatom'], 'P1'),
    mk(2, 'P1', '7.5', [2, 7, 5, 4, 6], ['green', 'diatom', 'ciliate'], 'P3'),
    mk(3, 'P2', '7.0', [1, 0, 2, 1, 0], ['diatom'], 'P1', '视野 2 全是泥沙'),
    mk(4, 'P2', '7.0', [0, 1, 1, 3, 2], ['diatom', 'unknown'], 'P2'),
    mk(5, 'P3', '7.0', [8, 11, 6, 9, 7], ['green', 'diatom', 'vorticella'], 'P3'),
    mk(6, 'P3', '6.5', [5, 9, 12, 4, 8], ['green', 'diatom', 'rotifer'], 'P1')
  ];
}

$('day').value = beijingDay();
try { $('token').value = sessionStorage.getItem(TOKEN_KEY) || ''; } catch { /* 无痕模式 */ }
$('load').addEventListener('click', pull);
$('code').addEventListener('change', render);
$('day').addEventListener('change', () => (DEMO ? render() : pull()));
$('csv').addEventListener('click', csv);
render();
if (DEMO) pull();
