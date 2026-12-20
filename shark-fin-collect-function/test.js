// 本地自测：node test.js
// 起一个假的 COS（只在内存里存文件），检查收集、去重、脱敏、导出和口令保护。不连真的腾讯云。
const http = require('node:http');
const assert = require('node:assert');

const store = new Map();
const fakeCos = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://cos');
  const auth = req.headers.authorization || '';
  if (!/q-sign-algorithm=sha1&q-ak=test-id&.*q-signature=[0-9a-f]{40}$/.test(auth) || !req.headers.host.includes('test-bucket.cos.ap-guangzhou')) {
    res.writeHead(403); return res.end('<Error>bad auth</Error>');
  }
  const key = decodeURIComponent(url.pathname.slice(1));
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    if (req.method === 'PUT') { store.set(key, Buffer.concat(chunks).toString('utf8')); res.writeHead(200); return res.end(); }
    if (req.method === 'GET' && key === '') {
      const prefix = url.searchParams.get('prefix') || '';
      const keys = [...store.keys()].filter(k => k.startsWith(prefix)).sort();
      res.writeHead(200);
      return res.end(`<ListBucketResult>${keys.map(k => `<Contents><Key>${k}</Key></Contents>`).join('')}<IsTruncated>false</IsTruncated></ListBucketResult>`);
    }
    if (req.method === 'GET' && store.has(key)) { res.writeHead(200); return res.end(store.get(key)); }
    res.writeHead(404); res.end();
  });
});

fakeCos.listen(0, async () => {
  const cosPort = fakeCos.address().port;
  // 让 Host 头仍是真实存储桶域名，只把连接指向本地假 COS。
  Object.assign(process.env, {
    COS_BUCKET: 'test-bucket', COS_REGION: 'ap-guangzhou', COS_SECRET_ID: 'test-id', COS_SECRET_KEY: 'test-key',
    EXPORT_TOKEN: 'secret-token-123', COS_ENDPOINT: `http://127.0.0.1:${cosPort}`
  });
  const { createServer } = require('./index.js');
  const server = createServer().listen(0, async () => {
    const base = `http://127.0.0.1:${server.address().port}`;
    const origin = 'https://robot7017.github.io';
    const post = body => fetch(base, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'text/plain;charset=UTF-8' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
    const id = '3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90';
    const record = {
      schema: 'labmate.marine-pcr/3', page: 'marine-pcr-v3', session_id: id, started_at: '2026-12-23T02:10:00.000Z',
      completed: false, steps: [], answers: [], questions: [{ text: '我的电话是13812345678，可以加我吗', step: 'bands' }], survey: null
    };
    try {
      // 1. 中途记录
      let r = await post(record);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('access-control-allow-origin'), origin);
      // 2. 完成记录（同一个 session）
      r = await post({ ...record, completed: true, survey: { comment: '写信给 a.b@example.com' } });
      assert.equal(r.status, 200);
      assert.ok(store.has(`marine-pcr/marine-pcr-v3/2026-12-23/${id}.json`));
      assert.ok(store.has(`marine-pcr/marine-pcr-v3/2026-12-23/${id}.partial.json`));
      const saved = JSON.parse(store.get(`marine-pcr/marine-pcr-v3/2026-12-23/${id}.json`));
      assert.equal(saved.questions[0].text, '我的电话是[手机号]，可以加我吗');
      assert.equal(saved.survey.comment, '写信给 [邮箱]');
      // 3. 别的网站、格式不对、太大
      assert.equal((await fetch(base, { method: 'POST', headers: { Origin: 'https://evil.example' }, body: JSON.stringify(record) })).status, 403);
      assert.equal((await post({ ...record, session_id: 'not-a-uuid' })).status, 400);
      assert.equal((await post('{bad json')).status, 400);
      assert.equal((await post('x'.repeat(400000))).status, 413);
      // 4. 导出：口令不对拒绝；对了只拿到完成的那份
      assert.equal((await fetch(base + '/export', { headers: { Origin: origin, 'X-LabMate-Export': 'wrong' } })).status, 401);
      const ex = await (await fetch(base + '/export', { headers: { Origin: origin, 'X-LabMate-Export': 'secret-token-123' } })).json();
      assert.equal(ex.count, 1);
      assert.equal(ex.records[0].completed, true);
      // 5. 健康检查真的写入存储，且不出现在导出里
      const health = await (await fetch(base + '/?check=secret-token-123')).json();
      assert.equal(health.storage, 'ok');
      const ex2 = await (await fetch(base + '/export?since=2026-12-23', { headers: { 'X-LabMate-Export': 'secret-token-123' } })).json();
      assert.equal(ex2.count, 1);
      const ex3 = await (await fetch(base + '/export?since=2026-12-24', { headers: { 'X-LabMate-Export': 'secret-token-123' } })).json();
      assert.equal(ex3.count, 0);
      // 6. 预检请求
      assert.equal((await fetch(base, { method: 'OPTIONS', headers: { Origin: origin } })).status, 204);
      console.log('全部通过');
    } catch (error) {
      console.error('测试失败：', error);
      process.exitCode = 1;
    } finally {
      server.close(); fakeCos.close();
    }
  });
});
