// 「问小锤」云函数：网页把学生的问题发到这里，这里再带着密钥去问 DeepSeek。
// 密钥只放在云平台的环境变量 DEEPSEEK_API_KEY 里，不写在这个文件，也不进网页。
// 适用：腾讯云 SCF「Web 函数」、阿里云函数计算「Web 函数 / 自定义运行时」，Node.js 18 及以上，监听 9000 端口。
// 不需要安装任何依赖。

const http = require('node:http');

const PORT = Number(process.env.PORT || process.env.FC_SERVER_PORT || 9000);
const API_KEY = process.env.DEEPSEEK_API_KEY || '';
const MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-flash';
const API_BASE = process.env.DEEPSEEK_BASE || 'https://api.deepseek.com';
// 只允许这些网页来问（逗号分隔）。默认是第 3 版页面所在的 GitHub Pages。
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'https://robot7017.github.io').split(',').map(s => s.trim()).filter(Boolean);
// 保护额度：同一个 IP 每分钟最多 PER_MINUTE 次；整个函数每天最多 PER_DAY 次（实例重启后重新计数）。
const PER_MINUTE = Number(process.env.PER_MINUTE || 12);
const PER_DAY = Number(process.env.PER_DAY || 1500);

const STEPS = {
  case: '案情：一个问题、五个难关', pairing: '第一关：学字母配对', bands: '第二关：长带和短带',
  controls: '第三关：用已知样品验证方法', verdict: '第四关：判两片鱼翅', review: '复盘和问卷', award: '结案'
};

const SYSTEM = step => `你是“小锤”，一条路氏双髻鲨，在 LabMate 的 5 分钟课堂活动“无头鱼翅悬案”里陪初高中学生。
活动内容：海关扣下两片干鱼翅，学生扮演检验员，用 PCR 检测判断它们是不是受国际公约保护的路氏双髻鲨（买卖要许可证）。
学生学过的内容只有这些：
- 鱼翅晒干后看不出种类，但 DNA 还在；DNA 用 A、T、G、C 四个字母写成，A 配 T，G 配 C。
- 引物像书签，只贴在字母能配对的地方。专属引物只贴得上路氏双髻鲨；通用引物所有鲨鱼都贴得上。
- PCR 像复印机，只把引物夹住的那一段复印很多份。
- 凝胶像果冻，通电后 DNA 往下跑，越短跑得越远，排成亮线叫条带。
- 长带说明复印成功；短带说明是路氏双髻鲨；一条带都没有说明复印失败，只能写“结果无效”。
- 先用答案已知的样品（清水、已知路氏双髻鲨、已知大青鲨）验证方法。
- 鱼翅 A：长带加短带，是路氏双髻鲨；鱼翅 B 被强酸泡过，一条带都没有，结果无效。
学生现在在：${STEPS[step] || '不确定'}。

回答规则：
1. 用初中生听得懂的话，1 到 3 句，不超过 100 个字。少用术语，必须用时顺手解释。
2. 学生正在做的选择题，不直接说出答案，给一个能让他自己想明白的提示。
3. 活动以外的科学问题可以简单回答，再把话题带回活动。
4. 不确定就说不确定，请他问现场老师。不编造数据、引物序列或文献。
5. 不要问、也不要记录名字、电话、学校等个人信息。
6. 如果学生说到受伤、危险或心情很差，温和地请他马上告诉身边的老师。
只输出一个 JSON 对象：{"reply":"给学生看的回答"}`;

const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

function normalize(raw) {
  const question = clean(raw?.question, 200);
  if (!question) return null;
  const step = Object.hasOwn(STEPS, raw?.step) ? raw.step : '';
  const history = (Array.isArray(raw?.history) ? raw.history : []).slice(-6)
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .map(m => ({ role: m.role, content: clean(m.content, 300) }));
  return { question, step, history };
}

function parseReply(content) {
  const text = String(content || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return clean(JSON.parse(text).reply, 400); } catch {}
  const start = text.indexOf('{'), end = text.lastIndexOf('}');
  if (start >= 0 && end > start) { try { return clean(JSON.parse(text.slice(start, end + 1)).reply, 400); } catch {} }
  return '';
}

async function askDeepSeek(input, fetcher = fetch) {
  const messages = [{ role: 'system', content: SYSTEM(input.step) }, ...input.history, { role: 'user', content: input.question }];
  const response = await fetcher(API_BASE + '/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, messages, temperature: 0.5, max_tokens: 400, stream: false, response_format: { type: 'json_object' } }),
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) throw new Error('upstream ' + response.status);
  const body = await response.json();
  const reply = parseReply(body?.choices?.[0]?.message?.content);
  if (!reply) throw new Error('empty reply');
  return reply;
}

const perIp = new Map();
let day = '', dayCount = 0;
function overLimit(ip) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; dayCount = 0; }
  if (dayCount >= PER_DAY) return 'day';
  const now = Date.now();
  if (perIp.size > 5000) for (const [k, v] of perIp) if (v.until < now) perIp.delete(k);
  const entry = perIp.get(ip);
  const current = entry && entry.until > now ? entry : { count: 0, until: now + 60000 };
  current.count++;
  perIp.set(ip, current);
  if (current.count > PER_MINUTE) return 'ip';
  dayCount++;
  return '';
}

function send(res, status, data, origin) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (origin) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type, X-LabMate-Token';
    headers['Access-Control-Max-Age'] = '600';
  }
  res.writeHead(status, headers);
  res.end(data === null ? '' : JSON.stringify(data));
}

function createServer(fetcher = fetch) {
  return http.createServer(async (req, res) => {
    const origin = req.headers.origin || '';
    const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : '';
    if (req.method === 'OPTIONS') return send(res, allowed ? 204 : 403, null, allowed);
    if (req.method === 'GET') return send(res, 200, { ok: true, configured: Boolean(API_KEY) }, allowed);
    if (req.method !== 'POST') return send(res, 405, { error: '只接受提问。' }, allowed);
    if (!allowed) return send(res, 403, { error: '请从活动网页提问。' }, '');
    if (!API_KEY) return send(res, 503, { error: '小锤还没配置好，请先问老师。' }, allowed);
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const limit = overLimit(ip);
    if (limit === 'ip') return send(res, 429, { error: '提问有点多，先看看上一条回答，稍后再问。' }, allowed);
    if (limit === 'day') return send(res, 429, { error: '今天的提问次数用完了，请先问老师。' }, allowed);
    let size = 0; const chunks = [];
    try {
      for await (const chunk of req) { size += chunk.length; if (size > 20000) return send(res, 413, { error: '问题太长了，短一点再问。' }, allowed); chunks.push(chunk); }
    } catch { return send(res, 400, { error: '提问没有收到，请再发一次。' }, allowed); }
    let input;
    try { input = normalize(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { input = null; }
    if (!input) return send(res, 400, { error: '提问格式不正确，请刷新后再试。' }, allowed);
    try { return send(res, 200, { reply: await askDeepSeek(input, fetcher) }, allowed); }
    catch { return send(res, 502, { error: '小锤暂时没回答上来，请稍后再问。' }, allowed); }
  });
}

if (require.main === module) {
  createServer().listen(PORT, () => console.log('问小锤云函数已启动，端口', PORT));
}
module.exports = { createServer, normalize, parseReply };
