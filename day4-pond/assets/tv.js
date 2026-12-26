/* 黑天鹅池塘普查 · 教室电视页
   数据只存在这台电脑的浏览器里。视频是从这台电脑上选的本地文件，不上传。 */
(function () {
  "use strict";
  const KEY = "labmate.day4pond.tv.v1";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DEMO = /[?&]demo\b/.test(location.search);

  const POINTS = {
    P1: ["向阳的浅水岸边", "阳光照得到，水浅，离岸近。"],
    P2: ["背阴或较深的地方", "光线弱一些，水深一些。机器人最深采到约 1 米。"],
    P3: ["水草或进水口附近", "有水草可以让东西附着，或者有新的水流进来。"]
  };
  const defPoint = (g, n) => (n === 9 ? ["P1", "P2", "P3"][Math.floor((g - 1) / 3)] : ["P1", "P2", "P3"][Math.floor((g - 1) / 2)]) || "";
  const defRounds = (n) => { const r = []; for (let g = 1; g <= n; g += 2) r.push([g, g + 1 <= n ? g + 1 : 0]); return r; };
  const defRows = (n) => Array.from({ length: n }, (_, i) => ({ g: i + 1, point: defPoint(i + 1, n), bet: "", ph: "", avg: "" }));
  const blank = () => ({ tab: "q", n: 6, rounds: defRounds(6), rows: defRows(6), round: 0, endsAt: null, paused: null, reveal: false });

  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(DEMO ? KEY + ".demo" : KEY) || "{}")); } catch (e) { S = blank(); }
  if (DEMO && !S.demoFilled) {
    const demo = [["P1", "P1", "7.5", "6.2"], ["P1", "P3", "7.0", "4.8"], ["P2", "P1", "7.0", "2.4"], ["P2", "P2", "7.0", "3.0"], ["P3", "P3", "7.5", "7.6"], ["P3", "P1", "7.5", "9.0"]];
    S.rows = demo.map((d, i) => ({ g: i + 1, point: d[0], bet: d[1], ph: d[2], avg: d[3] }));
    S.demoFilled = true;
  }
  const save = () => { try { localStorage.setItem(DEMO ? KEY + ".demo" : KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } };
  const mins = () => (S.n === 9 ? 12 : 20);
  const fmtClock = (d) => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  const slotTime = (i) => { const t = new Date(2000, 0, 1, 15, 50 + i * mins()); const e = new Date(2000, 0, 1, 15, 50 + (i + 1) * mins()); return fmtClock(t) + "–" + fmtClock(e); };
  let toastT;
  const toast = (m) => { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600); };
  const videos = { W: null, E: null };

  /* ---------- 各页 ---------- */
  const V = {};
  V.q = () => `
    <h1 class="big">三个地方，哪里的居民最多？</h1>
    <p class="lead">上午，机器人在黑天鹅池塘的三个点位各采了一瓶水。今天下午，每组先押一处，再测 pH、上显微镜数一数。</p>
    <figure class="pond-wrap" style="margin-top:22px">${Art.pond()}<figcaption class="pond-cap">示意图：只画出三个点位的条件，不是池塘真实的形状和位置。</figcaption></figure>
    <div class="points">${Object.keys(POINTS).map((p) => `<div class="point"><span class="tag ${p.toLowerCase()}">${p}</span><h4>${POINTS[p][0]}</h4><p>${POINTS[p][1]}</p></div>`).join("")}</div>`;

  V.rot = () => {
    const opts = (sel) => `<option value="0"${sel ? "" : " selected"}>空</option>` + Array.from({ length: S.n }, (_, i) => `<option value="${i + 1}"${sel === i + 1 ? " selected" : ""}>${i + 1} 组</option>`).join("");
    const rounds = S.rounds.map((r, i) => `<div class="round${i === S.round ? " cur" : ""}${i < S.round ? " past" : ""}">
      <span class="rt">第 ${i + 1} 轮<small>${slotTime(i)}</small></span>
      <div><label>显微镜 A</label><select data-slot="${i}:0" aria-label="第 ${i + 1} 轮显微镜 A">${opts(r[0])}</select></div>
      <div><label>显微镜 B</label><select data-slot="${i}:1" aria-label="第 ${i + 1} 轮显微镜 B">${opts(r[1])}</select></div></div>`).join("");
    return `<h1 class="big">第二节 · 显微镜轮换</h1>
      <p class="lead">两台显微镜，每轮两组去实验室，每组约 ${mins()} 分钟（含走过去）。没轮到的组留在 highbay 看样本。</p>
      <div class="rot">
        <div class="timer${S.endsAt && remaining() <= 0 ? " up" : ""}" id="timer">${timerInner()}</div>
        <div>
          <div class="rot-set"><span class="small muted">今天几组</span><div class="seg" role="group" aria-label="组数"><button data-n="6" aria-pressed="${S.n === 6}">6 组</button><button data-n="9" aria-pressed="${S.n === 9}">9 组</button></div>
            <span class="small muted">${S.n === 9 ? "9 组：5 轮，每组约 12 分钟，计数改成 3 个视野。" : "6 组：3 轮，每组约 20 分钟。"}</span></div>
          <div class="rounds">${rounds}</div>
        </div>
      </div>`;
  };
  function remaining() { if (S.paused != null) return S.paused; if (!S.endsAt) return mins() * 60000; return S.endsAt - Date.now(); }
  function timerInner() {
    const r = S.rounds[S.round] || [];
    const who = r.filter(Boolean).map((g) => g + " 组").join("、") || "（这一轮没有安排）";
    const left = remaining();
    const neg = left <= 0;
    const ms = Math.abs(left), m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
    const nx = S.rounds[S.round + 1];
    const nextTxt = neg ? (nx ? `时间到，请 ${nx.filter(Boolean).join("、")} 组准备过去` : "最后一轮时间到，各组回 highbay 汇总") : (nx ? `下一轮：${nx.filter(Boolean).map((g) => g + " 组").join("、")}` : "这是最后一轮");
    const running = S.endsAt && S.paused == null;
    return `<p class="lab">第 ${S.round + 1} 轮 / 共 ${S.rounds.length} 轮</p>
      <p class="now">现在在实验室：${esc(who)}</p>
      <p class="left" aria-live="off">${neg ? "+" : ""}${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}</p>
      <p class="nextup">${esc(nextTxt)}</p>
      <div class="row">${running ? `<button class="btn" data-t="pause">暂停</button>` : `<button class="btn" data-t="start">${S.paused != null ? "继续" : "开始计时"}</button>`}
        <button class="btn ghost" data-t="reset">重新计时</button>
        <button class="btn ghost" data-t="prev" ${S.round ? "" : "disabled"}>上一轮</button>
        <button class="btn ghost" data-t="next" ${S.round < S.rounds.length - 1 ? "" : "disabled"}>下一轮</button></div>`;
  }

  const SAMPLES = {
    W: { title: "W · 附着物", sub: "池壁、石头或水草上刮下来的一层", orgs: [["diatom", "硅藻", "黄褐色，有硬壳"], ["green", "绿藻", "鲜绿色，球或丝"], ["vorticella", "钟虫", "小钟连着细柄"], ["rotifer", "轮虫", "头上有转动的轮子"], ["cyano", "蓝藻", "颜色暗，像一串珠子"], ["nonliving", "不是生物", "气泡、纤维、碎屑"]] },
    E: { title: "E · 养出来的样本", sub: "用同一池水养了几天", orgs: [["ciliate", "其他纤毛虫", "透明，游得快"], ["vorticella", "钟虫", "受惊时柄缩成弹簧"], ["amoeba", "变形虫", "没有固定形状，很慢"], ["euglena", "裸藻", "绿色纺锤形，有红点"], ["diatom", "硅藻", "黄褐色，有硬壳"], ["nonliving", "不是生物", "气泡、纤维、碎屑"]] }
  };
  V.look = () => `<h1 class="big">看样本：W 和 E 里住着谁？</h1>
    <p class="lead">这两份只用来认识居民，不参与三个点位的比较。每组在 W 和 E 里各认出至少一类。</p>
    <div class="look">${["W", "E"].map((k) => {
      const s = SAMPLES[k], v = videos[k];
      const media = v ? (v.type.startsWith("image") ? `<img src="${v.url}" alt="${s.title} 显微镜截图">` : `<video src="${v.url}" controls loop muted autoplay playsinline></video>`) : `<div class="empty"><b>${s.title}</b>选择这台电脑上录好的视频或截图，在这里播放。<br><label class="btn">选择文件<input type="file" accept="video/*,image/*" data-file="${k}" hidden></label></div>`;
      return `<section><div class="screen-head"><h2>${s.title}</h2><p>${s.sub}${v ? ` · <button class="change" data-clear="${k}">换一个文件</button>` : ""}</p></div>
        <div class="screen">${media}</div>
        <div class="mini-cards">${s.orgs.map(([a, n, d]) => `<div class="mini"><img src="${Photos.CARD[a].src}" alt="" width="960" height="600"><b>${n}</b><p>${d}</p></div>`).join("")}</div></section>`;
    }).join("")}</div>
    <p class="credit-note">显微照片来自 Wikimedia Commons，按原许可使用：${Object.values(Photos.SRC).map((x) => `${x.by}（${x.lic}）`).join("、")}。</p>`;

  V.sum = () => {
    const ptSel = (i, v) => `<select data-row="${i}:point" aria-label="点位">${["", "P1", "P2", "P3"].map((p) => `<option value="${p}"${p === v ? " selected" : ""}>${p || "–"}</option>`).join("")}</select>`;
    const betSel = (i, v) => `<select data-row="${i}:bet" aria-label="押注">${["", "P1", "P2", "P3"].map((p) => `<option value="${p}"${p === v ? " selected" : ""}>${p || "–"}</option>`).join("")}</select>`;
    const rows = S.rows.map((r, i) => `<tr><td>${r.g} 组</td><td>${ptSel(i, r.point)}</td><td>${betSel(i, r.bet)}</td>
      <td><input type="text" inputmode="decimal" data-row="${i}:ph" value="${esc(r.ph)}" placeholder="如 7.5" aria-label="${r.g} 组 pH"></td>
      <td><input type="text" inputmode="decimal" data-row="${i}:avg" value="${esc(r.avg)}" placeholder="如 4.2" aria-label="${r.g} 组平均计数"></td></tr>`).join("");
    return `<h1 class="big">全班汇总${DEMO ? '<span class="demo-flag">示例数据</span>' : ""}</h1>
      <p class="lead">各组报 pH、平均计数（个/视野）和押注，老师填进左边，右边按点位排好。</p>
      <div class="sum">
        <div><table class="entry"><thead><tr><th>组</th><th>点位</th><th>押注</th><th>pH</th><th>平均计数</th></tr></thead><tbody>${rows}</tbody></table>
          <div class="sum-actions"><button class="btn" data-reveal>${S.reveal ? "收起揭晓" : "揭晓最多的一处"}</button><button class="btn ghost" data-csv>下载表格</button><button class="btn ghost" data-clearsum>清空汇总</button></div>
          <p class="small muted" style="margin-top:10px">数据只存在这台电脑的浏览器里。下课前点“下载表格”留一份。</p></div>
        <div class="chart-box" id="chart">${chart()}</div>
      </div>`;
  };

  function num(v) { const x = parseFloat(String(v).replace(/[^\d.]/g, "")); return Number.isFinite(x) ? x : null; }
  function chart() {
    const W = 760, H = 470, top = 56, base = 360, colW = 220, x0 = 110;
    const data = ["P1", "P2", "P3"].map((p) => {
      const rs = S.rows.filter((r) => r.point === p);
      const vals = rs.map((r) => ({ g: r.g, v: num(r.avg) })).filter((o) => o.v !== null);
      const phs = rs.map((r) => String(r.ph || "").trim()).filter(Boolean);
      const mean = vals.length ? vals.reduce((a, o) => a + o.v, 0) / vals.length : null;
      const bets = S.rows.filter((r) => r.bet === p).length;
      return { p, vals, phs, mean, bets };
    });
    const max = Math.max(1, ...data.flatMap((d) => d.vals.map((o) => o.v)));
    const scale = (v) => base - (v / (max * 1.15)) * (base - top);
    const best = Math.max(...data.map((d) => d.mean == null ? -1 : d.mean));
    const anyData = data.some((d) => d.vals.length);
    let s = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="三个点位的平均计数">`;
    const ticks = [0, max * .5, max].map((t) => Math.round(t * 10) / 10);
    ticks.forEach((t) => { s += `<line class="ax" x1="70" x2="${W - 10}" y1="${scale(t)}" y2="${scale(t)}"/><text class="lbl" x="62" y="${scale(t) + 5}" text-anchor="end">${t}</text>`; });
    s += `<text class="lbl" x="70" y="30">平均计数（个/视野）</text>`;
    data.forEach((d, i) => {
      const cx = x0 + i * colW + colW / 2;
      const top1 = Math.max(d.mean == null ? 0 : d.mean, ...d.vals.map((o) => o.v));
      if (d.mean != null) {
        const win = S.reveal && d.mean === best;
        s += `<rect class="bar${win ? " win" : ""}" x="${cx - 62}" y="${scale(d.mean)}" width="124" height="${base - scale(d.mean)}" rx="3"/>`;
        s += `<text class="mean" x="${cx}" y="${scale(top1) - 18}" text-anchor="middle">${Math.round(d.mean * 10) / 10}</text>`;
      }
      d.vals.forEach((o, k) => {
        const dx = cx + (k - (d.vals.length - 1) / 2) * 30;
        s += `<circle class="dot" cx="${dx}" cy="${scale(o.v)}" r="7"/>`;
        const right = k >= (d.vals.length - 1) / 2;
        s += `<text class="gl" x="${right ? dx + 12 : dx - 12}" y="${scale(o.v) + 5}" text-anchor="${right ? "start" : "end"}">${o.g}组</text>`;
      });
      s += `<text class="pt" x="${cx}" y="${base + 34}" text-anchor="middle">${d.p}</text>`;
      s += `<text class="ph" x="${cx}" y="${base + 60}" text-anchor="middle">pH ${d.phs.length ? esc(d.phs.join("、")) : "–"}</text>`;
      s += `<text class="bet" x="${cx}" y="${base + 86}" text-anchor="middle">押这里的：${d.bets} 组</text>`;
    });
    s += `<line x1="70" x2="${W - 10}" y1="${base}" y2="${base}" stroke="#1f2b27" stroke-width="1.5"/>`;
    if (!anyData) s += `<text class="ph" x="${W / 2}" y="${(top + base) / 2}" text-anchor="middle">各组报数后，这里按点位显示</text>`;
    return s + "</svg>";
  }

  V.talk = () => `<h1 class="big">一起想一想</h1>
    <div class="talk">
      <ol class="prompts">
        <li>哪一处的平均计数最多？和你们押的一样吗？</li>
        <li>同一个点位的两组，数出来差多少？为什么会不一样？</li>
        <li>pH 高一点的地方，计数也多吗？还是看不出关系？</li>
        <li>阳光、水草、水深，哪一个最可能是原因？还缺什么证据？</li>
      </ol>
      <div class="panel"><p class="kicker">结论能说到哪一步</p>
        <p>今天只有三个点位，只采了一次水。能说“看到一个可能的规律”，还不能说“就是因为阳光（或水草、水深）”。</p>
        <p>要更确定，可以换几天再采几次，或者每个点位多采几瓶。</p>
        <p class="muted">冬天各点位的 pH 可能差不到 0.5。看不出差别，也是一种结果。</p>
      </div>
    </div>`;

  /* ---------- 渲染和事件 ---------- */
  function render() {
    if (!V[S.tab]) S.tab = "q";
    $$("#tabs button").forEach((b) => { if (b.dataset.tab === S.tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    $("#main").innerHTML = V[S.tab]();
    save();
  }
  function tick() {
    $("#clock").textContent = fmtClock(new Date());
    if (S.tab === "rot") {
      const t = $("#timer");
      if (t && S.endsAt && S.paused == null) { t.innerHTML = timerInner(); t.classList.toggle("up", remaining() <= 0); }
    }
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    const d = t.dataset;
    if (d.tab) { S.tab = d.tab; history.replaceState(null, "", location.search + "#" + d.tab); render(); return; }
    if (d.n) {
      const n = Number(d.n); if (n === S.n) return;
      const hasData = S.rows.some((r) => r.ph || r.avg || r.bet);
      if (hasData && !window.confirm("改组数会重排轮换和汇总表，已经填的汇总会清空。确定吗？")) return;
      S.n = n; S.rounds = defRounds(n); S.rows = defRows(n); S.round = 0; S.endsAt = null; S.paused = null; render(); return;
    }
    if (d.t) {
      const ms = mins() * 60000;
      if (d.t === "start") { S.endsAt = Date.now() + (S.paused != null ? S.paused : ms); S.paused = null; }
      if (d.t === "pause") { S.paused = remaining(); }
      if (d.t === "reset") { S.endsAt = null; S.paused = null; }
      if (d.t === "next" && S.round < S.rounds.length - 1) { S.round += 1; S.endsAt = Date.now() + ms; S.paused = null; }
      if (d.t === "prev" && S.round > 0) { S.round -= 1; S.endsAt = null; S.paused = null; }
      render(); return;
    }
    if (d.clear) { const v = videos[d.clear]; if (v) URL.revokeObjectURL(v.url); videos[d.clear] = null; render(); return; }
    if (d.reveal !== undefined) { S.reveal = !S.reveal; render(); return; }
    if (d.csv !== undefined) { downloadCsv(); return; }
    if (d.clearsum !== undefined) {
      if (!window.confirm("清空汇总表里各组的数？")) return;
      S.rows = defRows(S.n); S.reveal = false; render(); return;
    }
  });
  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.slot) { const [i, j] = el.dataset.slot.split(":").map(Number); S.rounds[i][j] = Number(el.value); save(); if (S.tab === "rot") $("#timer").innerHTML = timerInner(); return; }
    if (el.dataset.file) {
      const f = el.files && el.files[0]; if (!f) return;
      const k = el.dataset.file; if (videos[k]) URL.revokeObjectURL(videos[k].url);
      videos[k] = { url: URL.createObjectURL(f), type: f.type || "video/mp4" }; render(); return;
    }
    if (el.dataset.row && el.tagName === "SELECT") { updateRow(el); }
  });
  document.addEventListener("input", (e) => { if (e.target.dataset.row && e.target.tagName === "INPUT") updateRow(e.target); });
  function updateRow(el) {
    const [i, k] = el.dataset.row.split(":"); S.rows[Number(i)][k] = el.value.trim(); save();
    const c = $("#chart"); if (c) c.innerHTML = chart();
  }
  function downloadCsv() {
    const lines = [["组", "点位", "押注", "pH", "平均计数（个/视野）"]].concat(S.rows.map((r) => [r.g, r.point, r.bet, r.ph, r.avg]));
    const csv = "\ufeff" + lines.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const d = new Date();
    a.download = `day4-全班汇总-${d.getMonth() + 1}月${d.getDate()}日.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    toast("表格已下载。");
  }

  const h = location.hash.slice(1); if (V[h]) S.tab = h;
  render(); tick(); setInterval(tick, 1000);
})();
