// 「作答收集」云函数：活动网页做完（或中途关掉）时把匿名作答记录发到这里，这里把每条记录存成一个文件，放进腾讯云对象存储 COS。
// 组织者在主设备上用导出口令，可以一次把所有记录拉回网页的「组织者」面板，再下载表格。
// 适用：腾讯云 SCF「Web 函数」，Node.js 18 及以上，监听 9000 端口。不需要安装任何依赖。
// 密钥只放在云平台的环境变量里，不写在这个文件，也不进网页。

const http = require('node:http');
const https = require('node:https');
const crypto = require('node:crypto');

const env = process.env;
const PORT = Number(env.PORT || env.FC_SERVER_PORT || 9000);
const BUCKET = env.COS_BUCKET || '';            // 存储桶名，形如 shark-fin-records-1250000000
const REGION = env.COS_REGION || 'ap-guangzhou';
const PREFIX = (env.COS_PREFIX || 'marine-pcr').replace(/^\/+|\/+$/g, '');
const EXPORT_TOKEN = env.EXPORT_TOKEN || '';    // 组织者导出口令，自己定一串足够长的字母数字
const ALLOWED_ORIGINS = (env.ALLOWED_ORIGINS || 'https://robot7017.github.io').split(',').map(s => s.trim()).filter(Boolean);
// 现场很多平板共用一个出口 IP，所以每个 IP 的上限放得比较宽。
const PER_MINUTE = Number(env.PER_MINUTE || 240);
const PER_DAY = Number(env.PER_DAY || 20000);
const MAX_BODY = 300000;
const COS_ENDPOINT = env.COS_ENDPOINT || '';     // 只在本地测试时使用

/* ---------- 密钥：优先用子账号密钥，其次用函数运行角色给的临时密钥 ---------- */
function credentials() {
  if (env.COS_SECRET_ID && env.COS_SECRET_KEY) return { id: env.COS_SECRET_ID, key: env.COS_SECRET_KEY, token: '' };
  if (env.TENCENTCLOUD_SECRETID && env.TENCENTCLOUD_SECRETKEY) {
    return { id: env.TENCENTCLOUD_SECRETID, key: env.TENCENTCLOUD_SECRETKEY, token: env.TENCENTCLOUD_SESSIONTOKEN || '' };
  }
  return null;
}
const configured = () => Boolean(BUCKET && credentials());

/* ---------- COS 请求签名（与官方 SDK cos-nodejs-sdk-v5 的 getAuth 算法一致） ---------- */
const camEncode = s => encodeURIComponent(s).replace(/!/g, '%21').replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\*/g, '%2A');
function pairs(obj) {
  const keys = Object.keys(obj).map(k => [camEncode(k).toLowerCase(), obj[k]]).sort((a, b) => (a[0] > b[0] ? 1 : a[0] < b[0] ? -1 : 0));
  return { list: keys.map(k => k[0]).join(';'), str: keys.map(([k, v]) => k + '=' + camEncode(v == null ? '' : String(v))).join('&') };
}
function sign({ method, path, query = {}, headers = {}, cred, now = Math.floor(Date.now() / 1000) - 1 }) {
  const keyTime = `${now};${now + 600}`;
  const signKey = crypto.createHmac('sha1', cred.key).update(keyTime).digest('hex');
  const q = pairs(query), h = pairs(headers);
  const httpString = [method.toLowerCase(), path, q.str, h.str, ''].join('\n');
  const stringToSign = ['sha1', keyTime, crypto.createHash('sha1').update(httpString, 'utf8').digest('hex'), ''].join('\n');
  const signature = crypto.createHmac('sha1', signKey).update(stringToSign).digest('hex');
  return [`q-sign-algorithm=sha1`, `q-ak=${cred.id}`, `q-sign-time=${keyTime}`, `q-key-time=${keyTime}`,
    `q-header-list=${h.list}`, `q-url-param-list=${q.list}`, `q-signature=${signature}`].join('&');
}

function cos(method, key, { query = {}, body = null, contentType = '' } = {}) {
  const cred = credentials();
  const host = `${BUCKET}.cos.${REGION}.myqcloud.com`;
  const path = '/' + key;
  const data = body == null ? null : Buffer.from(body, 'utf8');
  const signed = { host };
  if (data) { signed['content-length'] = String(data.length); signed['content-type'] = contentType; }
  if (cred.token) signed['x-cos-security-token'] = cred.token;
  const headers = { ...signed, authorization: sign({ method, path, query, headers: signed, cred }) };
  const search = Object.keys(query).length ? '?' + Object.entries(query).map(([k, v]) => camEncode(k) + '=' + camEncode(String(v))).join('&') : '';
  const target = new URL((COS_ENDPOINT || `https://${host}`) + path.split('/').map(camEncode).join('/') + search);
  const lib = target.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const req = lib.request(target, { method, headers, timeout: 15000 }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function putJson(key, value) {
  const res = await cos('PUT', key, { body: JSON.stringify(value), contentType: 'application/json; charset=utf-8' });
  if (res.status !== 200) throw new Error('cos put ' + res.status + ' ' + res.text.slice(0, 200));
}
async function listKeys(prefix) {
  const keys = [];
  let marker = '';
  for (let page = 0; page < 50; page++) {
    const query = { prefix, 'max-keys': 1000 };
    if (marker) query.marker = marker;
    const res = await cos('GET', '', { query });
    if (res.status !== 200) throw new Error('cos list ' + res.status + ' ' + res.text.slice(0, 200));
    const found = [...res.text.matchAll(/<Key>([^<]*)<\/Key>/g)].map(m => m[1].replace(/&amp;/g, '&'));
    keys.push(...found);
    if (!/<IsTruncated>true<\/IsTruncated>/.test(res.text) || !found.length) break;
    marker = found[found.length - 1];
  }
  return keys;
}
async function getJson(key) {
  const res = await cos('GET', key);
  if (res.status !== 200) throw new Error('cos get ' + res.status);
  return JSON.parse(res.text);
}

/* ---------- 记录检查与脱敏 ---------- */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = /^[a-z0-9-]{1,40}$/;
// 自由文字里可能被学生写进手机号或邮箱：存之前换掉。
const scrub = s => (typeof s === 'string' ? s.replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[手机号]').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[邮箱]') : s);

function checkRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.schema !== 'string' || !raw.schema.startsWith('labmate.marine-pcr/')) return null;
  if (typeof raw.session_id !== 'string' || !UUID.test(raw.session_id)) return null;
  if (typeof raw.page !== 'string' || !PAGE.test(raw.page)) return null;
  const record = { ...raw };
  if (Array.isArray(record.questions)) record.questions = record.questions.map(q => (q && typeof q === 'object' ? { ...q, text: scrub(q.text), reply: q.reply } : q));
  if (record.survey && typeof record.survey === 'object') {
    record.survey = { ...record.survey };
    for (const k of Object.keys(record.survey)) record.survey[k] = scrub(record.survey[k]);
  }
  record.received_at = new Date().toISOString();
  return record;
}
// 按北京时间的日期分文件夹，方便按场次日期找。
function dayOf(iso) {
  const t = Date.parse(iso);
  const d = new Date((Number.isFinite(t) ? t : Date.now()) + 8 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}
const recordKey = r => `${PREFIX}/${r.page}/${dayOf(r.started_at)}/${r.session_id}${r.completed ? '' : '.partial'}.json`;

/* ---------- 限流 ---------- */
const perIp = new Map();
let day = '', dayCount = 0;
function overLimit(ip) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; dayCount = 0; }
  if (dayCount >= PER_DAY) return true;
  const now = Date.now();
  if (perIp.size > 5000) for (const [k, v] of perIp) if (v.until < now) perIp.delete(k);
  const entry = perIp.get(ip);
  const current = entry && entry.until > now ? entry : { count: 0, until: now + 60000 };
  current.count++;
  perIp.set(ip, current);
  if (current.count > PER_MINUTE) return true;
  dayCount++;
  return false;
}

/* ---------- HTTP ---------- */
function send(res, status, data, origin) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, X-LabMate-Export';
    headers['Access-Control-Max-Age'] = '600';
  }
  res.writeHead(status, headers);
  res.end(data === null ? '' : JSON.stringify(data));
}
function tokenOk(given) {
  if (!EXPORT_TOKEN || typeof given !== 'string') return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(EXPORT_TOKEN).digest();
  return crypto.timingSafeEqual(a, b);
}
async function readBody(req) {
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > MAX_BODY) return null; chunks.push(chunk); }
  return Buffer.concat(chunks).toString('utf8');
}

async function exportAll(url) {
  const page = PAGE.test(url.searchParams.get('page') || '') ? url.searchParams.get('page') : '';
  const since = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('since') || '') ? url.searchParams.get('since') : '';
  let keys = (await listKeys(PREFIX + '/' + (page ? page + '/' : ''))).filter(k => k.endsWith('.json') && !k.includes('/_health/'));
  if (since) keys = keys.filter(k => (k.split('/').slice(-2)[0] || '') >= since);
  // 同一个 session 既有中途记录又有完成记录时，只要完成的那份。
  const done = new Set(keys.filter(k => !k.endsWith('.partial.json')).map(k => k.slice(k.lastIndexOf('/') + 1, -5)));
  keys = keys.filter(k => !k.endsWith('.partial.json') || !done.has(k.slice(k.lastIndexOf('/') + 1, -13)));
  const records = [];
  for (let i = 0; i < keys.length; i += 16) {
    const batch = await Promise.all(keys.slice(i, i + 16).map(k => getJson(k).catch(() => null)));
    records.push(...batch.filter(r => r && typeof r.session_id === 'string'));
  }
  return records;
}

function createServer() {
  return http.createServer(async (req, res) => {
    const origin = req.headers.origin || '';
    const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : '';
    const url = new URL(req.url || '/', 'http://local');
    try {
      if (req.method === 'OPTIONS') return send(res, allowed ? 204 : 403, null, allowed);

      if (req.method === 'GET' && url.pathname.endsWith('/export')) {
        if (!tokenOk(req.headers['x-labmate-export'] || url.searchParams.get('token'))) return send(res, 401, { error: '导出口令不对。' }, allowed);
        if (!configured()) return send(res, 503, { error: '存储还没配置好。' }, allowed);
        const records = await exportAll(url);
        return send(res, 200, { count: records.length, records }, allowed);
      }

      if (req.method === 'GET') {
        // 健康检查：带 ?check=口令 时，真的往 COS 写一个小文件，确认存储能用。
        const out = { ok: true, configured: configured(), bucket: BUCKET ? true : false, export_token: Boolean(EXPORT_TOKEN) };
        if (url.searchParams.has('check') && tokenOk(url.searchParams.get('check')) && configured()) {
          try { await putJson(`${PREFIX}/_health/check.json`, { at: new Date().toISOString() }); out.storage = 'ok'; }
          catch (e) { out.storage = String(e.message || e).slice(0, 200); }
        }
        return send(res, 200, out, allowed);
      }

      if (req.method !== 'POST') return send(res, 405, { error: '只接受作答记录。' }, allowed);
      if (!allowed) return send(res, 403, { error: '请从活动网页提交。' }, '');
      if (!configured()) return send(res, 503, { error: '存储还没配置好。' }, allowed);
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      if (overLimit(ip)) return send(res, 429, { error: '提交太频繁，稍后会自动再试。' }, allowed);
      const text = await readBody(req);
      if (text == null) return send(res, 413, { error: '记录太大。' }, allowed);
      let record;
      try { record = checkRecord(JSON.parse(text)); } catch { record = null; }
      if (!record) return send(res, 400, { error: '记录格式不对。' }, allowed);
      await putJson(recordKey(record), record);
      return send(res, 200, { ok: true, session_id: record.session_id, completed: Boolean(record.completed) }, allowed);
    } catch (error) {
      console.error('collect error', error && error.message);
      return send(res, 502, { error: '暂时没存上，网页会在下次打开时再试。' }, allowed);
    }
  });
}

module.exports = { createServer, sign, checkRecord, recordKey, scrub };

if (require.main === module) {
  createServer().listen(PORT, () => console.log('作答收集云函数已启动，端口', PORT));
}
