/* 黑天鹅池塘普查 · 学生页
   进度只存在这台平板的浏览器里（localStorage），不收集姓名，不上传。 */
(function () {
  "use strict";
  const KEY = "labmate.day4pond.v1";
  const SHEET = "../vptlo-day4/";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- 状态 ---------- */
  const blank = () => ({ group: null, point: null, bet: null, betDraft: { point: null, reasons: [], text: "" }, steps: {}, quiz: 0, counts: [null, null, null, null, null], game: {}, gameCount: null, found: {}, winner: null, seen: {}, chapter: "home" });
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { S = blank(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 隐私模式下存不了，不影响使用 */ } };

  /* ---------- 内容 ---------- */
  const POINTS = {
    P1: { name: "向阳的浅水岸边", short: "向阳浅岸", text: "阳光照得到，水浅，离岸近。" },
    P2: { name: "背阴或较深的地方", short: "背阴较深", text: "光线弱一些，水深一些。机器人最深采到约 1 米。" },
    P3: { name: "水草或进水口附近", short: "水草进水口", text: "有水草可以让东西附着，或者有新的水流进来。" }
  };
  const REASONS = ["阳光多", "有水草", "水更深", "有新水流进来"];

  const CHAPTERS = [
    { id: "home", n: "序", title: "任务", group: "开始" },
    { id: "bet", n: "1", title: "押注", group: "第一节 · highbay" },
    { id: "ph", n: "2", title: "测 pH", group: "第一节 · highbay" },
    { id: "scope", n: "3", title: "认显微镜", group: "第一节 · highbay" },
    { id: "count", n: "4", title: "上镜普查", group: "第二节 · 实验室 / highbay" },
    { id: "guide", n: "5", title: "居民图鉴", group: "第二节 · 实验室 / highbay" },
    { id: "reveal", n: "6", title: "揭晓", group: "第二节 · 实验室 / highbay" },
    { id: "badge", n: "结", title: "结案", group: "结束" }
  ];

  const STEPS = {
    ph: [
      ["核对瓶身编号，和记录表上的点位编号一致。", ""],
      ["拿一根新滴管，从瓶里吸一滴水。", "吸之前不要摇。"],
      ["把这滴水滴在 pH 试纸上。", ""],
      ["按试纸说明等规定的时间，再看颜色。", "等多久，看试纸盒上的说明。"],
      ["对比色卡读数，拍下试纸，填进记录表。", "填在记录表 01 部分的“pH 读数”。"],
      ["把用过的试纸和滴管扔进废物盒。", ""]
    ],
    know: [
      ["认部位：开关、亮度旋钮、粗准焦螺旋、细准焦螺旋、移动载物台的旋钮。", "粗准焦是大旋钮，细准焦是和它同轴的小旋钮。"],
      ["打开开关，转到最低倍物镜，把亮度调到电脑画面明亮。", "转物镜转换器，听到“咔”一声就是转到位了。"]
    ],
    drop: [
      ["在载玻片一端写组号。", "写在一端，别写在中间。第一节可以先写好。"],
      ["把载玻片平放到载物台上，用压片夹夹好，中间对准透光的圆孔。", ""],
      ["用新滴管伸到瓶底，吸一滴水。", "瓶子不摇，滴管伸到瓶底再吸：藻类和小虫会沉到底。"],
      ["在载玻片正中滴一小滴，不要大过一粒黄豆。", "今天不用盖玻片，水滴大了会碰到物镜。"]
    ],
    focus: [
      ["从侧面看着，拧粗准焦螺旋，让物镜慢慢靠近载玻片，不要碰到水滴。", ""],
      ["看着电脑画面，反向慢慢拧粗准焦，看到东西后改拧细准焦，调清楚。", ""],
      ["拧移动旋钮，把要看的东西移到画面中央。", ""],
      ["需要看清时转到 10× 物镜，只拧细准焦调清楚。", "40× 不用。需要时请助教帮忙换。"],
      ["在电脑软件里截图，文件名写组号和视野号，再对照图鉴填记录表。", ""]
    ]
  };

  const PARTS = {
    switch: ["开关", "在底座上，打开就亮灯。"],
    bright: ["亮度旋钮", "拧它把画面调亮或调暗。画面太暗、太亮都看不清。"],
    lamp: ["光源", "灯在下面，光从下往上穿过水滴进到镜头里。我们看到的是透过来的光。"],
    stage: ["载物台和压片夹", "放载玻片的平台。压片夹把玻片夹住，中间透光的圆孔要对准水滴。"],
    xy: ["移动旋钮", "拧它让载物台前后左右移动，把要看的东西移到画面中间。"],
    coarse: ["粗准焦螺旋", "大旋钮。转一点，载物台就升降很多，用来先找到东西。"],
    fine: ["细准焦螺旋", "和粗准焦同轴的小旋钮。转一点只动一点点，用来把画面调清楚。"],
    objective: ["物镜", "靠近玻片的镜头，有好几个倍数。今天你们最多用到 10×。"],
    nosepiece: ["物镜转换器", "转它换物镜。转到位会听到“咔”的一声。"],
    eyepiece: ["目镜", "用眼睛看的地方。今天主要看电脑上的画面。"],
    camera: ["相机", "把显微镜里的画面传到旁边的电脑上，截图在电脑软件里做。"]
  };
  const QUIZ = [
    ["coarse", "找到东西之前，先拧哪一个？点一点模型上的它。", "对，粗准焦是大旋钮，先用它找到东西。"],
    ["fine", "看到东西以后，只拧哪一个把它调清楚？", "对，细准焦和粗准焦同轴，是里面那个小的。"],
    ["xy", "想把东西移到画面中间，要拧哪一个？", "对，移动旋钮让载物台前后左右走。"]
  ];

  const ORGS = [
    { tier: 1, key: "diatom", name: "硅藻", where: ["W", "原样"], art: "diatom",
      feats: ["多是黄褐色，有的偏绿褐", "外面有一层硬壳，常见船形、棒形或长方形，壳上有细纹", "有的会沿着一条线慢慢滑"],
      mix: "和碎屑容易混：硅藻形状规整、左右对称，碎屑没有固定形状。" },
    { tier: 1, key: "green", name: "绿藻", where: ["W", "原样"], art: "green",
      feats: ["鲜绿色", "有单个的小球，也有连成串的丝，或者聚成一团", "丝里面常能看到绿色的带子或颗粒"],
      mix: "和裸藻都是绿的：绿藻自己不变形，裸藻会伸缩，还带个红点。" },
    { tier: 1, key: "none", name: "不是生物", where: ["每张片"], art: "nonliving",
      feats: ["气泡：正圆，边上一圈很黑很粗，中间亮；拧细准焦时样子变化很明显", "纤维：细长，粗细一样，里面没有结构", "泥沙碎屑：形状不规则，灰黑色或透明，不会自己动"],
      mix: "这些都不算生物，计数时不数。" },
    { tier: 2, key: "ciliate", name: "其他纤毛虫", sub: "草履虫一类", where: ["E"], art: "ciliate",
      feats: ["大多透明，身体外面有一圈很短的毛", "游得快，会打转、会倒退", "常见的形状像一只鞋底"],
      mix: "钟虫也是纤毛虫，但它有柄，记录表上单独勾。" },
    { tier: 2, key: "vorticella", name: "钟虫", where: ["W", "E"], art: "vorticella",
      feats: ["像倒挂的小钟，口上一圈毛在摆", "下面有一根细柄，连在碎屑或水草上", "受惊时，柄会突然缩成弹簧"],
      mix: "钟虫一缩就看不出“钟”了，盯住等它慢慢伸开。" },
    { tier: 2, key: "rotifer", name: "轮虫", where: ["W"], art: "rotifer",
      feats: ["比上面几种大，是由很多细胞组成的小动物", "头上有一圈毛，摆起来像在转的轮子", "身体能伸缩，尾端有分叉的“脚”"],
      mix: "它不是原生动物，记录表上单独一类。" },
    { tier: 3, key: "cyano", name: "蓝藻", where: ["原样", "W"], art: "cyano",
      feats: ["颜色比绿藻暗，常是蓝绿色或黄绿色", "常连成一串珠子一样的丝，或聚成一团", "多在夏天水暖时出现，冬天不一定有"],
      mix: "看到了就是运气好。" },
    { tier: 3, key: "euglena", name: "裸藻", where: ["原样"], art: "euglena",
      feats: ["绿色，纺锤形，一头尖", "前端常有一个小红点", "会游，身体会伸缩、变形"],
      mix: "绿色又会动，多半是它。" },
    { tier: 3, key: "amoeba", name: "变形虫", where: ["E"], art: "amoeba",
      feats: ["透明，没有固定形状", "伸出一块，身体慢慢“流”过去", "动得很慢，很容易当成碎屑"],
      mix: "盯住看一会儿，形状变了，才是变形虫。" }
  ];
  const TIERS = { 1: ["一定能看到", "每组都应该找到。"], 2: ["大概率能看到", "在 W 或 E 里多半能找到。"], 3: ["看到算彩蛋", "冬天不一定有，不作要求。"] };

  /* 练眼力：六个小视野（真实照片），live = 是不是生物 */
  const GAME = [
    { id: "g1", live: true, why: "船形，左右对称，壳上有一排排细纹，里面有颜色：是硅藻。" },
    { id: "g2", live: false, why: "正圆，边上一圈深色，中间一个亮点：是气泡。" },
    { id: "g3", live: false, why: "黑乎乎的一团，形状不规则，里面没有结构：是泥沙碎屑。" },
    { id: "g4", live: true, why: "透明的椭圆，边上一圈短毛，里面有很多小颗粒：是纤毛虫。" },
    { id: "g5", live: false, why: "一堆大小不一的正圆，都是黑边亮心：还是气泡。" },
    { id: "g6", live: true, why: "绿色，纺锤形，一头尖：是裸藻。" }
  ];
  const GAME_LIVE = GAME.filter((g) => g.live).length;

  /* ---------- 小工具 ---------- */
  let toastT;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2400);
  }
  const groupName = () => (S.group ? S.group + " 组" : "你们组");
  const pointTag = (p) => `<span class="tag ${p.toLowerCase()}">${p}</span>`;
  const sheetBtn = (label) => `<a class="btn ghost sm" href="${SHEET}" target="_blank" rel="noopener">${label || "打开记录表"} <span class="arr">↗</span></a>`;
  function slide(k, where, title, lede) {
    return `<header class="slide"><div class="slide-label"><span class="k">${k}</span><span class="where">${where}</span></div>
      <div class="slide-body"><h1>${title}</h1>${lede ? `<p>${lede}</p>` : ""}</div></header>`;
  }
  function nextRow(prev, next, nextLabel) {
    const p = prev ? `<button class="btn ghost" data-go="${prev}"><span class="arr">←</span> 上一章</button>` : "<span></span>";
    const n = next ? `<button class="btn" data-go="${next}">${nextLabel} <span class="arr">→</span></button>` : "";
    return `<div class="next-row">${p}${n}</div>`;
  }
  function stepList(key, title, sub, extra) {
    const done = S.steps[key] || [];
    const items = STEPS[key].map(([t, n], i) => {
      const d = done.includes(i);
      return `<li class="step${d ? " done" : ""}" data-step="${key}:${i}"><span class="num">${d ? "✓" : i + 1}</span>
        <div><p>${esc(t)}</p>${n ? `<small>${esc(n)}</small>` : ""}</div>
        <button class="tick" data-tick="${key}:${i}" aria-pressed="${d}">${d ? "做完了" : "做完点这里"}</button></li>`;
    }).join("");
    return `<section class="step-group"><h3>${title} <span class="progress-mini">${done.length}/${STEPS[key].length}</span></h3>${sub ? `<p>${sub}</p>` : ""}<ol class="steps">${items}</ol>${extra || ""}</section>`;
  }

  /* ---------- 各章 ---------- */
  const R = {};

  R.home = () => `
    <section class="chapter">
      <div class="hero">
        <div>
          <p class="eyebrow">VPTLO 水下机器人营 · DAY 04 · 下午</p>
          <h1>黑天鹅池塘里<br><em>看不见的居民</em></h1>
          <p class="lede">上午，你们的水下机器人在黑天鹅池塘的三个地方各取了一瓶水。拿回来一看，三瓶都差不多清。</p>
          <p class="lede">可是放到显微镜下，一滴池水里常常有藻类在漂、小虫在游。今天下午，你们是池塘普查员：查清楚三个地方哪里的“居民”最多，再想一想可能是为什么。</p>
        </div>
        <figure class="field"><div class="eyepiece"><img src="assets/photos/hero-drop.jpg" alt="显微镜下的一滴池塘水：中间一只半透明的轮虫，周围是黄色细长的硅藻和黑色碎屑。" width="880" height="880"></div>
          <figcaption>一滴池塘水，放大后的样子。中间是一只轮虫，黄色细长的是硅藻。<span class="credit">照片：${Photos.creditLine(["rotiferDiatoms"])}</span></figcaption></figure>
      </div>
      <div class="setup" role="group" aria-label="领取任务">
        <div><label id="lg">你们是第几组</label><div class="seg" role="group" aria-labelledby="lg">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => `<button data-group="${g}" aria-pressed="${S.group === g}">${g}</button>`).join("")}</div></div>
        <div><label id="lp">你们组的水样</label><div class="seg" role="group" aria-labelledby="lp">${["P1", "P2", "P3"].map((p) => `<button data-point="${p}" aria-pressed="${S.point === p}">${p}</button>`).join("")}</div></div>
        <span></span>
        <button class="btn go" data-start>${S.bet ? "接着普查" : "开始普查"} <span class="arr">→</span></button>
        <p class="fine">水样上的瓶签写着点位编号。进度只存在这台平板上，不填姓名。两节课用同一台平板接着做。</p>
      </div>
      <section class="day">
        <h2>今天下午怎么走</h2>
        <ol class="timeline">
          <li><div><p class="t">14:00</p><p class="w">highbay</p></div><h3>押注和分工</h3><p>先猜三处里哪里居民最多，组里分好谁做什么。</p></li>
          <li><div><p class="t">14:40</p><p class="w">highbay</p></div><h3>测 pH</h3><p>量一量本组的水偏酸还是偏碱。</p></li>
          <li><div><p class="t">15:00</p><p class="w">highbay</p></div><h3>认识显微镜</h3><p>在平板上先认部位，记住上镜的四件事。</p></li>
          <li><div><p class="t">15:50</p><p class="w">实验室 / highbay</p></div><h3>上镜普查</h3><p>分 3 轮去实验室数居民；没轮到的组看电视上的样本。</p></li>
          <li><div><p class="t">16:50</p><p class="w">highbay</p></div><h3>揭晓</h3><p>全班的数放在一起，看哪一处最多、谁押对了。</p></li>
        </ol>
      </section>
    </section>`;

  R.bet = () => {
    const d = S.betDraft;
    const mine = S.point;
    const pts = ["P1", "P2", "P3"].map((p) => `<button class="point" data-show="${p}"><span>${pointTag(p)}${mine === p ? `<span class="mine">你们组的水样</span>` : ""}</span><h4>${POINTS[p].name}</h4><p>${POINTS[p].text}</p></button>`).join("");
    let betBox;
    if (S.bet) {
      const b = S.bet;
      betBox = `<div class="sealed"><div class="seal">已封存</div><div><p><b>${groupName()}押的是 ${b.point}</b>（${POINTS[b.point].name}）</p>
        <p class="muted small">理由：${esc([...b.reasons, b.text].filter(Boolean).join("；") || "没写")}</p>
        <p class="muted small">第二节最后揭晓。</p></div></div>
        <div class="row" style="margin-top:10px"><button class="btn ghost sm" data-unseal>改主意了</button></div>`;
    } else {
      betBox = `<p class="muted">你们觉得哪一处的微生物最多？</p>
        <div class="bet-pick">${["P1", "P2", "P3"].map((p) => `<button class="pick" data-bet="${p}" aria-pressed="${d.point === p}"><b>${p}</b><span>${POINTS[p].short}</span></button>`).join("")}</div>
        <p class="muted">为什么？可以多选，也可以自己写。</p>
        <div class="reasons">${REASONS.map((r) => `<button class="reason" data-reason="${r}" aria-pressed="${d.reasons.includes(r)}">${r}</button>`).join("")}</div>
        <label class="small muted" for="why">用一句话写下理由（选填）</label>
        <textarea id="why" maxlength="120" placeholder="例如：浅水岸边阳光多，藻类可能长得多">${esc(d.text)}</textarea>
        <div class="row" style="margin-top:12px"><button class="btn" data-seal ${d.point && (d.reasons.length || d.text.trim()) ? "" : "disabled"}>封存押注</button><span class="small muted" id="seal-hint">${!d.point ? "先选一个点位。" : (d.reasons.length || d.text.trim()) ? "" : "再选一个理由，或者写一句。"}</span></div>`;
    }
    return `<section class="chapter">
      ${slide("01", "第一节 · highbay<br>14:10", "先押一处：哪里住得最多？", "三个点位的条件不一样。点图上的圆圈，看看每一处是什么样，再押一个你们觉得微生物最多的地方。")}
      <figure class="pond-wrap">${Art.pond()}<figcaption class="pond-cap">示意图：只画出三个点位的条件，不是池塘真实的形状和位置。</figcaption></figure>
      <div class="points">${pts}</div>
      <div class="grid2" style="margin-top:22px">
        <div class="panel"><p class="kicker">押注</p><h3>你们押哪一处？</h3>${betBox}</div>
        <div>
          <div class="panel"><p class="kicker">分工</p><h3>组里谁做什么</h3>
            <div class="roles" style="grid-template-columns:1fr">
              <div class="role"><h4>操作员</h4><p>在实验室动手放水样、对焦、截图。眼镜只有一副，上镜时给正在操作的同学戴。</p></div>
              <div class="role"><h4>记录员</h4><p>填记录表：pH、5 个视野的计数、看到了哪几类。</p></div>
              <div class="role"><h4>其他同学</h4><p>盯着电脑画面帮忙认、帮忙数，提醒一句“这个是不是气泡”。</p></div>
            </div>
          </div>
          <div class="panel"><p class="kicker">方案卡和记录表</p>
            <p>押注和理由也写进 AI 导师的方案卡里。</p>
            <p>再打开记录表，先填最上面一行：组号、点位编号（照瓶签抄）、采样时间、采样地点、天气。</p>
            <p class="small muted">记录表只存在这台平板上，填的时候别关掉那一页。</p>
            <div class="row" style="margin-top:10px">${sheetBtn()}</div>
          </div>
        </div>
      </div>
      ${nextRow("home", "ph", "下一章：测 pH")}
    </section>`;
  };

  R.ph = () => {
    const colors = ["#e7843a", "#ec9f3c", "#e9b841", "#d9c64a", "#9cc054", "#5fa865", "#3f9a86", "#3a7fa2", "#3d5f9c"];
    const ticks = ["5", "5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9"];
    return `<section class="chapter">
      ${slide("02", "第一节 · highbay<br>14:40 · 约 20 分钟", "先量一量水：pH", "pH 说的是水偏酸还是偏碱。7 是中性，比 7 小偏酸，比 7 大偏碱。试纸沾上水会变色，和色卡比一比，就能读出数。")}
      <div class="grid2">
        <div>${stepList("ph", "pH 测定 · 6 步", "每做完一步点一下。看不懂时可以看步骤视频，演示的是同一个动作。")}</div>
        <div>
          <div class="panel"><p class="kicker">读数</p><h3>颜色怎么读</h3>
            <div class="ph-scale" aria-hidden="true"><div class="ph-bar">${colors.map((c) => `<span style="background:${c}"></span>`).join("")}</div><div class="ph-ticks">${ticks.map((t) => `<span>${t}</span>`).join("")}</div>
            <div class="ph-legend"><span>← 偏酸</span><span>中性 7</span><span>偏碱 →</span></div></div>
            <p class="small muted">上面的颜色只是示意。读数以你们试纸盒上的色卡为准。</p>
            <hr class="soft">
            <h4>拿不准的时候</h4>
            <p class="small">颜色在两格之间：写更接近的那一格，或者写成范围，比如 7.0–7.5，再勾上记录表里的“比色拿不准”。</p>
            <p class="small">同一个点位有两组测，可以互相对一下读数。差得多也没关系，正好说明一次测量不一定准。</p>
          </div>
          <div class="panel"><p class="kicker">安全</p>
            <p class="small">碰池水时戴一次性手套。滴管不用嘴吸，水样不入口，做完洗手。</p>
          </div>
          <div class="panel"><p class="small">读完把数填进记录表 01 部分，也可以把试纸拍照加进去。</p><div class="row" style="margin-top:8px">${sheetBtn("填记录表 01")}</div></div>
        </div>
      </div>
      ${nextRow("bet", "scope", "下一章：认显微镜")}
    </section>`;
  };

  R.scope = () => {
    return `<section class="chapter">
      ${slide("03", "第一节 · highbay<br>15:00 · 约 25 分钟", "认识你的“放大镜”", "实验室有两台显微镜，画面接到旁边的电脑上，你们在电脑上看、在电脑上截图。上镜的时间不长，先在这里把部位认熟。")}
      <div class="panel scope-box has3d">
        <figure class="s3">
          <div class="s3-canvas"><img class="s3-still" src="assets/img/scope-still.webp" alt="学生显微镜的样子" width="900" height="900"></div>
          <div class="s3-tag" hidden><span></span></div>
          <p class="s3-hint"><span class="on3d">按住拖动可以转着看，滚轮或两指可以放大。点一个部位看它叫什么。</span><span class="off3d">这台设备显示不了 3D，用右边的按钮认部位。</span></p>
          <div class="s3-views" role="group" aria-label="换个角度看">${[["three", "斜着看"], ["front", "正面"], ["side", "侧面"], ["back", "背面"], ["top", "从上往下"], ["under", "从下往上"]].map(([k, l]) => `<button data-s3view="${k}" aria-pressed="${k === "three"}">${l}</button>`).join("")}</div>
        </figure>
        <div>
          <p class="kicker">点一个部位，或者直接点模型</p>
          <div class="parts">${Object.keys(PARTS).map((k) => `<button class="part-btn" data-part="${k}" aria-pressed="false">${PARTS[k][0]}</button>`).join("")}</div>
          <div class="part-info" id="part-info" aria-live="polite"><p class="muted small">先点“粗准焦螺旋”和“细准焦螺旋”看看：今天用得最多的就是这两个。</p></div>
          <div class="quiz" id="quiz">${quizHtml()}</div>
        </div>
      </div>
      <h2 class="serif" style="font-size:22px;margin:30px 0 12px">上镜前记住四件事</h2>
      <div class="rules">
        <div class="rule"><span class="rn">01</span><h4>水滴要小</h4><p>不要大过一粒黄豆。今天没有盖玻片，水滴大了会碰到物镜，镜头沾水画面就糊了。</p></div>
        <div class="rule"><span class="rn">02</span><h4>从侧面看着下降</h4><p>拧粗准焦让物镜靠近玻片时，眼睛从侧面看着，留一点空隙，别碰到水滴。</p></div>
        <div class="rule"><span class="rn">03</span><h4>先粗后细</h4><p>看着电脑画面反向慢慢拧粗准焦，看到东西以后，只拧细准焦。</p></div>
        <div class="rule"><span class="rn">04</span><h4>最多用 10×</h4><p>40× 物镜离玻片太近，容易蘸到水。需要看得更清楚时，请助教帮忙。</p></div>
      </div>
      <div class="panel" style="margin-top:18px"><p class="kicker">15:25 · 去实验室之前</p>
        <ul class="small" style="display:grid;gap:4px">
          <li>· 在载玻片一端用记号笔写好组号，别写在中间。</li>
          <li>· 分好操作员和记录员。</li>
          <li>· 等助教叫到你们组再去实验室。工坊里有别的同学在做实验，进去要安静。</li>
        </ul>
      </div>
      ${nextRow("ph", "count", "下一章：上镜普查")}
    </section>`;
  };

  R.count = () => {
    const c = S.counts;
    const filled = c.filter((v) => v !== null && v !== "");
    const sum = filled.reduce((a, b) => a + Number(b), 0);
    const avg = filled.length ? (sum / filled.length) : null;
    const fname = (S.group || "3") + "组-视野2";
    const fields = c.map((v, i) => `<div class="cf"><span class="mono small muted">视野 ${i + 1}</span>
      <div class="cf-row"><button class="btn ghost sm" data-cnt="${i}:-1" aria-label="视野 ${i + 1} 减一">−</button><output class="cf-v${v === null ? " empty" : ""}" id="cf${i}">${v === null ? "未数" : v}</output><button class="btn sm" data-cnt="${i}:1" aria-label="视野 ${i + 1} 加一">+</button></div>
      <button class="cf-zero" data-zero="${i}">一个也没有，记 0</button></div>`).join("");
    return `<section class="chapter">
      ${slide("04", "第二节 · 实验室<br>15:50 起 · 每组约 20 分钟", "上镜，数居民", "两台显微镜，每轮两组，一组用一台。轮到你们时，带上水样、平板和写好组号的载玻片。还没轮到的时候，去第 5 章认居民。")}
      <div class="grid2 count-grid">
        <div>
          ${stepList("know", "认识显微镜 · 2 步", "")}
          ${stepList("drop", "放水样 · 4 步", "今天不用盖玻片，直接看载玻片上的水滴。")}
          ${stepList("focus", "对焦和截图 · 5 步", "", `<p class="note calm small" style="margin-top:10px">游得很快的小生物追不上时，可以请助教在水滴里放几丝棉花。</p>`)}
        </div>
        <div class="count-side">
          <div class="panel"><p class="kicker">计数规则</p><h3>怎么数才算数</h3>
            <ul class="small" style="display:grid;gap:6px">
              <li>· 只在 <b>10× 物镜</b> 下数。</li>
              <li>· 随便移到 <b>5 个地方</b>（5 个视野），不专挑有东西的地方。</li>
              <li>· 每个视野数有几个生物。一个也没看到，就记 0。</li>
              <li>· 气泡、纤维、泥沙碎屑不算生物。</li>
              <li>· 能确定是生物、但认不出是哪一类，照常算一个，记录表上勾“类别待定”。</li>
              <li>· 每个视野截一张图，文件名写组号和视野号，比如“${esc(fname)}”。</li>
            </ul>
          </div>
          <div class="panel counter"><p class="kicker">边看边点</p><h3>5 个视野计数器</h3>
            <p class="small muted">看到一个生物就点一下“+”。数完一个视野，移到下一个地方。</p>
            <div class="cfs">${fields}</div>
            <div class="cf-sum"><span>合计 <b class="mono">${filled.length ? sum : "–"}</b></span><span>平均 <b class="mono">${avg === null ? "–" : (Math.round(avg * 10) / 10)}</b> 个/视野</span><span class="small muted">已数 ${filled.length}/5</span></div>
            <p class="small muted" style="margin-top:8px">这里只是帮你们数。数完把 5 个数抄进记录表 02 部分，看到的类别在 03 部分勾上。</p>
            <div class="row" style="margin-top:10px">${sheetBtn("填记录表 02、03")}<button class="btn ghost sm" data-cnt-reset>清零重数</button></div>
          </div>
          <div class="panel"><p class="kicker">做完离开前</p>
            <p class="small">用过的载玻片放进回收盒，滴管扔进废物盒。把显微镜转回最低倍物镜，留给下一组。</p>
          </div>
        </div>
      </div>
      ${nextRow("scope", "guide", "下一章：居民图鉴")}
    </section>`;
  };

  R.guide = () => {
    const tierHtml = [1, 2, 3].map((t) => `<section class="tier"><div class="tier-head"><h3>${TIERS[t][0]}</h3><p>${TIERS[t][1]}</p></div>
      <div class="cards">${ORGS.filter((o) => o.tier === t).map(cardHtml).join("")}</div></section>`).join("");
    return `<section class="chapter">
      ${slide("05", "第二节 · highbay 等候时<br>上镜时也可以翻回来对照", "池塘居民图鉴", "电视上会放两份辅助样本的显微镜画面。对照下面的图认一认都是谁，认出来的在卡片下面点一下。")}
      <div class="sample-key">
        <div class="sk"><b>P1–P3 原样</b><p>你们上午采的水。只有它用来比较三个点位。</p></div>
        <div class="sk"><b>W · 附着物</b><p>从池壁、石头或水草上刮下来的一层绿色或褐色的东西，藻类、钟虫、轮虫常在这里。</p></div>
        <div class="sk"><b>E · 养出来的样本</b><p>用同一池水养了几天。会游的小虫比原样里多。</p></div>
      </div>
      <p class="note small" style="margin-bottom:22px">W 和 E 只用来认识居民，不参与三个点位的比较。今天的小任务：在 W 和 E 里各认出至少一类。</p>
      ${tierHtml}
      <p class="small muted" style="margin-top:14px">照片放大的倍数各不一样，大小不能互相比。认不出来不算错：截图，在记录表上勾“类别待定”，讨论时大家一起看。</p>
      <section class="panel" style="margin-top:28px" id="game"><p class="kicker">练眼力</p><h3>这六个小视野里，哪些是生物？</h3>
        <p class="small muted" style="margin-bottom:12px">都是真实的显微照片。一个一个点开，说说它是不是生物。全部判断完，再数一数一共该记几个。</p>
        <div class="game">${gameSvg()}<div class="chooser" id="chooser">${chooserHtml()}</div></div>
      </section>
      ${nextRow("count", "reveal", "下一章：揭晓")}
    </section>`;
  };

  function cardHtml(o) {
    const f = S.found[o.key] || [];
    const btn = (k, label) => `<button data-found="${o.key}:${k}" aria-pressed="${f.includes(k)}">${label}</button>`;
    const found = o.key === "none" ? "" : `<div class="found" role="group" aria-label="在哪里认出了${o.name}">${btn("W", "W 里见到")}${btn("E", "E 里见到")}${btn("O", "我们的水样里")}</div>`;
    const ph = Photos.CARD[o.art];
    return `<article class="ocard"><figure class="pic"><img src="${ph.src}" alt="${esc(ph.alt)}" loading="lazy" width="960" height="600"><span class="where">${o.where.map((w) => `<span class="tag">${w}</span>`).join("")}</span>
        <figcaption>${esc(ph.note)}<span class="credit">照片：${Photos.creditLine(ph.from)}</span></figcaption></figure>
      <div class="body"><h4>${o.name}${o.sub ? `<small>${o.sub}</small>` : ""}</h4><ul>${o.feats.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <p class="mix">${esc(o.mix)}</p>${found}</div></article>`;
  }

  function gameSvg() {
    const items = GAME.map((g, n) => {
      const st = S.game[g.id];
      const cls = st ? (st === "ok-live" ? "live" : st === "ok-dead" ? "dead" : "wrong") : "";
      const mark = st && st.startsWith("ok") ? `<span class="gbadge">${st === "ok-live" ? "生物" : "不是"}</span>` : "";
      return `<button class="gitem ${cls}${gameSel === g.id ? " sel" : ""}" data-g="${g.id}" aria-label="第 ${n + 1} 个小视野"><img src="${Photos.GAME[g.id].src}" alt="" width="360" height="360"><span class="gno">${n + 1}</span>${mark}</button>`;
    }).join("");
    return `<div class="game-grid" role="group" aria-label="六个小视野">${items}</div>`;
  }

  let gameSel = null;
  function chooserHtml() {
    const doneN = GAME.filter((g) => (S.game[g.id] || "").startsWith("ok")).length;
    if (doneN === GAME.length) {
      const ans = S.gameCount;
      const fb = ans === null ? "" : Number(ans) === GAME_LIVE
        ? `<p class="quiz-fb ok">对，记 ${GAME_LIVE} 个。气泡和碎屑都不算。</p>`
        : `<p class="quiz-fb no">再数一次：只数刚才判断为“生物”的那几个。</p>`;
      return `<p class="score">${GAME.length}/${GAME.length} 判断完了</p><p class="q">六个小视野加起来，一共该记几个生物？</p>
        <div class="count-row"><input type="number" inputmode="numeric" min="0" max="20" id="gcount" value="${ans === null ? "" : esc(ans)}" aria-label="生物个数"><button class="btn sm" data-gcount>确定</button></div>${fb}
        <button class="btn ghost sm" data-greset style="margin-top:10px">重新练一次</button>`;
    }
    if (!gameSel) return `<p class="score">已判断 ${doneN}/${GAME.length}</p><p class="q">点一个小视野。</p><p class="small muted" style="margin-top:6px">每个小视野里只有一种东西。判断对了，圈会变成实线。</p>`;
    const g = GAME.find((x) => x.id === gameSel);
    const st = S.game[g.id];
    let fb = "";
    if (st === "wrong") fb = `<p class="quiz-fb no">不太对。${g.live ? "仔细看：它有固定的形状，里面有结构。" : "仔细看边缘和里面：有没有生物该有的结构？"}再选一次。</p>`;
    if (st && st.startsWith("ok")) fb = `<p class="quiz-fb ok">${esc(g.why)}</p>`;
    return `<p class="score">已判断 ${doneN}/${GAME.length}</p><p class="q">这个是生物吗？</p>
      <div class="row" style="margin-top:10px"><button class="btn sm" data-gpick="live">是生物</button><button class="btn ghost sm" data-gpick="dead">不是生物</button></div>${fb}`;
  }

  R.reveal = () => {
    const b = S.bet;
    const filled = S.counts.filter((v) => v !== null && v !== "");
    const avg = filled.length ? Math.round(filled.reduce((a, x) => a + Number(x), 0) / filled.length * 10) / 10 : null;
    let verdict = "";
    if (S.winner) {
      if (S.winner === "same") verdict = "三处差不多，也是一种结果。可能冬天三处的差别本来就小，也可能只采一次还看不出来。";
      else if (!b) verdict = `电视上最多的是 ${S.winner}。你们还没有封存押注，可以回第 1 章看看大家都押了哪里。`;
      else if (b.point === S.winner) verdict = `押中了，最多的是 ${S.winner}。再想一想：真的是你们写的理由让它最多吗？还缺什么证据？`;
      else verdict = `最多的是 ${S.winner}，你们押的是 ${b.point}。没押中很正常，先猜、再让数据说话，本来就是这样做实验的。想一想：数据和你们的理由，哪里对不上？`;
    }
    return `<section class="chapter">
      ${slide("06", "第二节 · highbay<br>16:50", "揭晓：哪一处住得最多？", "各组把 pH 和平均计数报给老师，电视上会按点位排在一起。")}
      <div class="grid2">
        <div class="panel"><p class="kicker">${groupName()}报给老师的</p>
          <dl class="kv">
            <dt>点位</dt><dd>${S.point ? `${pointTag(S.point)} ${POINTS[S.point].name}` : "回首页选一下"}</dd>
            <dt>平均计数</dt><dd>${avg === null ? "看记录表 02 部分的“平均”" : `<b class="mono">${avg}</b> 个/视野（计数器算的，以记录表为准）`}</dd>
            <dt>pH</dt><dd>看记录表 01 部分</dd>
            <dt>押注</dt><dd>${b ? `${pointTag(b.point)} 理由：${esc([...b.reasons, b.text].filter(Boolean).join("；") || "没写")}` : "还没有封存"}</dd>
          </dl>
          <hr class="soft">
          <p class="q serif" style="font-weight:700">电视上，平均计数最多的是哪一处？</p>
          <div class="reveal-pick">${["P1", "P2", "P3"].map((p) => `<button class="pick" style="min-height:48px;padding:8px 18px" data-win="${p}" aria-pressed="${S.winner === p}"><b>${p}</b></button>`).join("")}<button class="pick" style="min-height:48px;padding:8px 18px" data-win="same" aria-pressed="${S.winner === "same"}"><b style="font-family:inherit;font-size:15px">看不出差别</b></button></div>
          <p class="verdict" aria-live="polite">${verdict}</p>
        </div>
        <div class="panel"><p class="kicker">一起讨论</p><h3>四个问题</h3>
          <ol class="prompts">
            <li>哪一处的平均计数最多？和你们押的一样吗？</li>
            <li>同一个点位的两组，数出来差多少？为什么会不一样？</li>
            <li>pH 高一点的地方，计数也多吗？还是看不出关系？</li>
            <li>阳光、水草、水深，哪一个最可能是原因？还缺什么证据？</li>
          </ol>
        </div>
      </div>
      <div class="panel" style="margin-top:16px"><p class="kicker">结论能说到哪一步</p>
        <p>今天只有三个点位，只采了一次水。能说“看到一个可能的规律”，还不能说“就是因为阳光（或水草、水深）”。要更确定，可以换几天再采几次，或者每个点位多采几瓶。</p>
        <p class="small muted">冬天各点位的 pH 可能差不到 0.5。看不出差别，也是一种结果。</p>
      </div>
      ${nextRow("guide", "badge", "结案")}
    </section>`;
  };

  R.badge = () => {
    const b = S.bet;
    const filled = S.counts.filter((v) => v !== null && v !== "");
    const avg = filled.length ? Math.round(filled.reduce((a, x) => a + Number(x), 0) / filled.length * 10) / 10 : null;
    const names = ORGS.filter((o) => o.key !== "none" && (S.found[o.key] || []).length).map((o) => o.name);
    return `<section class="chapter">
      ${slide("结", "17:20 · 整理", "结案", "普查做完了。交记录之前，再对一遍下面几件事。")}
      <div class="badge">
        <div class="badge-top"><b>黑天鹅池塘普查员</b><span class="mono">DAY 04</span></div>
        <div class="badge-body">
          <dl>
            <dt>组别</dt><dd>${S.group ? S.group + " 组" : "–"}</dd>
            <dt>负责点位</dt><dd>${S.point ? `${S.point} · ${POINTS[S.point].name}` : "–"}</dd>
            <dt>押注</dt><dd>${b ? `${b.point}${S.winner && S.winner !== "same" ? (b.point === S.winner ? "（押中）" : "（没押中）") : ""}` : "–"}</dd>
            <dt>平均计数</dt><dd>${avg === null ? '<span class="muted" style="font-weight:400">见记录表</span>' : avg + " 个/视野"}</dd>
            <dt>认出的居民</dt><dd>${names.length ? names.join("、") : '<span class="muted" style="font-weight:400">还没标记，回第 5 章点一点</span>'}</dd>
          </dl>
          <div class="badge-stamp">普查<br>完成</div>
        </div>
        <div class="badge-foot">记录表点了“保存含标注的网页版”，文件交给助教，才算交了。</div>
      </div>
      <div class="panel" style="max-width:560px;margin:16px auto 0"><p class="kicker">离开前</p>
        <ul class="small" style="display:grid;gap:5px">
          <li>· 记录表：点“保存含标注的网页版”，交给助教。</li>
          <li>· 废液倒进废液缸，玻片放进回收盒。</li>
          <li>· 摘手套、洗手。</li>
          <li>· 水样交回。</li>
        </ul>
        <div class="row" style="margin-top:10px">${sheetBtn("打开记录表保存")}</div>
      </div>
      ${nextRow("reveal", null)}
    </section>`;
  };

  /* ---------- 导航 ---------- */
  function renderNav() {
    const groups = [];
    CHAPTERS.forEach((c) => { let g = groups.find((x) => x.name === c.group); if (!g) groups.push(g = { name: c.group, items: [] }); g.items.push(c); });
    $("#nav").innerHTML = groups.map((g) => `<div class="ch-group"><span class="ch-label">${g.name}</span><div class="ch-items">${g.items.map((c) =>
      `<button class="ch${S.seen[c.id] && c.id !== S.chapter ? " done" : ""}" data-go="${c.id}" ${c.id === S.chapter ? 'aria-current="step"' : ""}><span class="n">${c.n}</span>${c.title}</button>`).join("")}</div></div>`).join("");
    const cur = $(".ch[aria-current]");
    if (cur) cur.scrollIntoView({ block: "nearest", inline: "center" });
    const who = $("#who");
    if (S.group || S.point) { who.hidden = false; who.innerHTML = `<b>${S.group || "?"}</b> 组 · <b>${S.point || "P?"}</b>`; } else who.hidden = true;
  }

  function render(focus) {
    const id = R[S.chapter] ? S.chapter : "home";
    S.seen[id] = true; save();
    $("#main").innerHTML = R[id]();
    const ch = $("#main .chapter"); if (ch && focus) ch.classList.add("enter");
    renderNav();
    afterRender(id);
    if (focus) { window.scrollTo(0, 0); $("#main").focus({ preventScroll: true }); }
  }

  function go(id) {
    if (!R[id]) return;
    S.chapter = id;
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    render(true);
  }

  function afterRender(id) {
    if (id === "bet") markPond();
    if (id === "scope") { mount3d(); }
  }

  function markPond(show) {
    $$(".pmark").forEach((m) => {
      m.classList.toggle("mine", m.dataset.point === S.point);
      m.classList.toggle("on", m.dataset.point === show);
    });
    $$(".point").forEach((p) => p.classList.toggle("on", p.dataset.show === show));
  }

  /* 显微镜部位 */
  function showPart(k, tone) {
    $$(".scope-svg .part").forEach((p) => p.classList.toggle("hot", p.dataset.part === k));
    $$(".part-btn").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.part === k)));
    const info = $("#part-info");
    if (info && PARTS[k]) info.innerHTML = `<h4>${PARTS[k][0]}</h4><p>${PARTS[k][1]}</p>`;
    const tag = $(".s3-tag span"); if (tag && PARTS[k]) tag.textContent = PARTS[k][0];
    if (window.Scope3D) window.Scope3D.highlight(k, tone || "hot");
  }
  function quizHtml() {
    if (S.quiz >= QUIZ.length) return `<p class="quiz-q">三道题都答对了。</p><p class="quiz-fb ok">上镜时最常用的三个旋钮，你已经能找到了。</p><button class="btn ghost sm" data-quiz-again>再练一遍</button>`;
    const q = QUIZ[S.quiz];
    return `<p class="score">小测 ${S.quiz + 1}/${QUIZ.length}</p><p class="quiz-q">${q[1]}</p><p class="quiz-fb" id="quiz-fb"></p>`;
  }
  function renderQuiz() { const z = $("#quiz"); if (z) z.innerHTML = quizHtml(); }
  function mount3d() {
    const el = $(".s3"); if (!el) return;
    const go3d = () => { if (window.Scope3D && el.isConnected) window.Scope3D.mount(el); };
    if (window.Scope3D) go3d(); else document.addEventListener("scope3d:ready", go3d, { once: true });
  }
  document.addEventListener("scope:pick", (e) => { const k = e.detail; if (!PARTS[k]) return; if (answerQuiz(k) !== "ok") showPart(k); });
  function answerQuiz(k) {
    if (S.quiz >= QUIZ.length) return false;
    const q = QUIZ[S.quiz];
    const fb = $("#quiz-fb");
    if (!fb) return false;
    if (k === q[0]) {
      fb.className = "quiz-fb ok"; fb.textContent = q[2];
      $$(".scope-svg .part").forEach((p) => p.classList.toggle("right", p.dataset.part === k));
      S.quiz += 1; save();
      showPart(k, "ok");
      setTimeout(() => { if (S.chapter === "scope") { renderQuiz(); } }, 1400);
      return "ok";
    } else {
      fb.className = "quiz-fb no"; fb.textContent = `这是${PARTS[k][0]}。${q[0] === "fine" ? "提示：它和粗准焦螺旋长在一起。" : "再找找。"}`;
    }
    return "no";
  }

  /* ---------- 事件 ---------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button, a, .pmark, .part, .gitem");
    if (!t) return;
    const d = t.dataset;

    if (d.go) { e.preventDefault(); go(d.go); return; }
    if (d.group) { S.group = Number(d.group); save(); render(false); return; }
    if (d.point && t.tagName === "BUTTON") { S.point = d.point; save(); render(false); return; }
    if (d.start !== undefined) {
      if (!S.group || !S.point) { toast(!S.group ? "先选你们是第几组。" : "再选你们组的水样是哪个点位。"); return; }
      go(S.bet ? nextUnfinished() : "bet"); return;
    }

    /* 第 1 章 */
    if (t.classList.contains("pmark") || d.show) { const p = d.point || d.show; markPond(p); const card = $(`.point[data-show="${p}"]`); if (card && t.classList.contains("pmark")) card.scrollIntoView({ block: "nearest", behavior: "smooth" }); return; }
    if (d.bet) { S.betDraft.point = d.bet; keepText(); save(); render(false); return; }
    if (d.reason) { keepText(); const r = S.betDraft.reasons; const i = r.indexOf(d.reason); if (i >= 0) r.splice(i, 1); else r.push(d.reason); save(); render(false); return; }
    if (d.seal !== undefined) { keepText(); if (!S.betDraft.point || !(S.betDraft.reasons.length || S.betDraft.text.trim())) return; S.bet = { point: S.betDraft.point, reasons: S.betDraft.reasons.slice(), text: S.betDraft.text.trim(), at: Date.now() }; save(); render(false); toast("押注已封存，第二节最后揭晓。"); return; }
    if (d.unseal !== undefined) { S.betDraft = { point: S.bet.point, reasons: S.bet.reasons.slice(), text: S.bet.text }; S.bet = null; save(); render(false); return; }

    /* 步骤打勾 */
    if (d.tick) {
      const [k, i] = d.tick.split(":"); const arr = S.steps[k] || (S.steps[k] = []); const n = Number(i);
      const at = arr.indexOf(n); if (at >= 0) arr.splice(at, 1); else arr.push(n);
      save(); const y = window.scrollY; render(false); window.scrollTo(0, y); return;
    }

    /* 第 3 章 */
    if (t.classList.contains("part")) { const k = d.part; if (answerQuiz(k) !== "ok") showPart(k); return; }
    if (d.part && t.classList.contains("part-btn")) { showPart(d.part); if (window.Scope3D) window.Scope3D.partView(d.part); return; }
    if (d.quizAgain !== undefined) { S.quiz = 0; save(); renderQuiz(); return; }

    /* 第 4 章计数器 */
    if (d.cnt) {
      const [i, dv] = d.cnt.split(":").map(Number); const cur = S.counts[i] === null ? 0 : Number(S.counts[i]);
      S.counts[i] = Math.max(0, Math.min(999, cur + dv)); save(); keepScroll(); return;
    }
    if (d.zero) { S.counts[Number(d.zero)] = 0; save(); keepScroll(); return; }
    if (d.cntReset !== undefined) { S.counts = [null, null, null, null, null]; save(); keepScroll(); return; }

    /* 第 5 章 */
    if (d.found) {
      const [k, w] = d.found.split(":"); const arr = S.found[k] || (S.found[k] = []); const i = arr.indexOf(w);
      if (i >= 0) arr.splice(i, 1); else arr.push(w); save();
      t.setAttribute("aria-pressed", String(i < 0)); return;
    }
    if (t.classList.contains("gitem")) { gameSel = d.g; refreshGame(); return; }
    if (d.gpick) {
      const g = GAME.find((x) => x.id === gameSel); if (!g) return;
      const right = (d.gpick === "live") === g.live;
      S.game[g.id] = right ? (g.live ? "ok-live" : "ok-dead") : "wrong"; save();
      if (right) { const nx = GAME.find((x) => !(S.game[x.id] || "").startsWith("ok")); refreshGame(); if (nx) setTimeout(() => { if (gameSel === g.id) { gameSel = null; refreshGame(); } }, 2200); }
      else refreshGame();
      return;
    }
    if (d.gcount !== undefined) { const v = $("#gcount").value; S.gameCount = v === "" ? null : Number(v); save(); refreshGame(); return; }
    if (d.greset !== undefined) { S.game = {}; S.gameCount = null; gameSel = null; save(); refreshGame(); return; }

    /* 第 6 章 */
    if (d.win) { S.winner = d.win; save(); render(false); return; }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches(".pmark, .gitem")) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id !== "why") return;
    S.betDraft.text = e.target.value; save();
    const ok = S.betDraft.point && (S.betDraft.reasons.length || S.betDraft.text.trim());
    const b = $("[data-seal]"); if (b) b.disabled = !ok;
    const h = $("#seal-hint"); if (h) h.textContent = !S.betDraft.point ? "先选一个点位。" : ok ? "" : "再选一个理由，或者写一句。";
  });

  function keepText() { const w = $("#why"); if (w) S.betDraft.text = w.value; }
  function keepScroll() { const y = window.scrollY; render(false); window.scrollTo(0, y); }
  function refreshGame() {
    const box = $(".game"); if (!box) return;
    box.querySelector(".game-grid").outerHTML = gameSvg();
    $("#chooser").innerHTML = chooserHtml();
    $$(".gitem").forEach((g) => g.classList.toggle("sel", g.dataset.g === gameSel));
  }
  function nextUnfinished() {
    if (!S.bet) return "bet";
    const order = ["ph", "scope", "count", "guide", "reveal", "badge"];
    return order.find((c) => !S.seen[c]) || "reveal";
  }

  $("#wipe").addEventListener("click", () => {
    if (!window.confirm("清空这台平板上的普查进度？押注、打勾和计数都会清掉。记录表是另一页，不受影响。")) return;
    S = blank(); save(); go("home"); toast("已清空，可以交给下一组。");
  });

  window.addEventListener("popstate", () => { const h = location.hash.slice(1); if (R[h]) { S.chapter = h; render(true); } });

  /* ---------- 启动 ---------- */
  const h = location.hash.slice(1);
  if (R[h]) S.chapter = h;
  history.replaceState(null, "", "#" + S.chapter);
  render(false);
  const first = $("#main .chapter"); if (first) first.classList.add("enter");
})();
