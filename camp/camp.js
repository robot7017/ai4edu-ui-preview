/* LabMate 暑期营 · 学员平台（原型）
   数据层目前存在本浏览器（localStorage），接口已集中在 Store，之后换成云端数据库只需改这一处。 */
(function () {
  "use strict";

  /* ---------------- 题库（示例题，待 BSBE 审核替换） ---------------- */
  const TOPICS = {
    tool: { name: "仪器操作", tip: "移液器档位、量程设置与枪头更换", link: "../product/demo/", linkText: "进入移液器七关练习" },
    principle: { name: "DNA 与 PCR 原理", tip: "PCR 做什么、引物决定扩增哪一段、电泳怎么看", link: "#learn-principle", linkText: "阅读原理卡片" },
    evidence: { name: "对照与证据", tip: "参考样本、空白对照，以及证据不足时怎么下结论", link: "#learn-evidence", linkText: "阅读对照与证据卡片" },
    safety: { name: "实验安全", tip: "防护用品、试剂处理与实验室规范", link: "#learn-safety", linkText: "阅读安全卡片" },
  };
  const QUESTIONS = [
    { t: "tool", q: "用移液器吸取 20 μL 液体时，拇指应先按到哪里再放入液体？", o: ["第一档", "第二档（按到底）", "不用按，直接放入液体", "按到一半即可"], a: 0 },
    { t: "tool", q: "把吸到的液体完全排出时，拇指应按到哪里？", o: ["第一档", "第二档（按到底）", "不用按，液体会自己流出", "反复快速按第一档"], a: 1 },
    { t: "tool", q: "从一个样本换到另一个样本时，应该怎么处理枪头？", o: ["用纸擦干净继续用", "在水里涮一下继续用", "更换新的枪头", "只要液体颜色一样就不用换"], a: 2 },
    { t: "principle", q: "PCR 的主要作用是什么？", o: ["把 DNA 切成小段", "在体外大量复制某一段特定的 DNA", "把 DNA 染成可见的颜色", "从叶片中提取 DNA"], a: 1 },
    { t: "principle", q: "在 PCR 中，“引物”主要决定了什么？", o: ["反应的温度", "扩增哪一段 DNA", "反应的时间", "DNA 的颜色"], a: 1 },
    { t: "principle", q: "电泳时，DNA 会朝哪个方向移动？", o: ["正极", "负极", "原地不动", "随机移动"], a: 0 },
    { t: "evidence", q: "空白对照（不加 DNA 模板）中也出现了条带，最合理的判断是？", o: ["实验非常成功", "试剂或操作可能被污染，本次结果不可靠", "说明空白对照里也有植物", "可以忽略，只看自己的样本"], a: 1 },
    { t: "evidence", q: "实验中加入已知植物的“参考样本”，主要作用是？", o: ["让实验看起来更完整", "作为比较标准，用来判断未知样本的结果", "替代未知样本", "增加 DNA 的量"], a: 1 },
    { t: "evidence", q: "检测结果与自己最初的猜测不一致时，应该怎么做？", o: ["按最初的猜测填写结论", "如实记录，检查对照是否有效后再下结论", "重新挑一片叶子直到结果一致", "参考同组同学的结论"], a: 1 },
    { t: "safety", q: "下面哪种做法符合实验室安全要求？", o: ["戴手套操作后，用同一双手套接触手机", "在实验台旁喝水", "按要求佩戴手套与护目镜，试剂按规定处理", "实验结束后把剩余试剂倒进水槽"], a: 2 },
  ];
  const EXP = { pipette: { "从未接触": 0, "看过演示": 1, "动手用过": 2 }, pcr: { "没做过": 0, "做过": 1 } };

  /* ---------------- 数据层 ---------------- */
  const KEY = "labmate-camp-v1";
  const Store = {
    all() { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { return []; } },
    save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} },
    get(id) { return this.all().find((s) => s.id === id); },
    put(stu) { const l = this.all(); const i = l.findIndex((s) => s.id === stu.id); if (i >= 0) l[i] = stu; else l.push(stu); this.save(l); },
    me() { try { return sessionStorage.getItem(KEY + "-me"); } catch (e) { return null; } },
    setMe(id) { try { id ? sessionStorage.setItem(KEY + "-me", id) : sessionStorage.removeItem(KEY + "-me"); } catch (e) {} },
  };
  async function hash(s) {
    if (window.crypto && crypto.subtle) {
      const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
      return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
    }
    return "p" + s;
  }

  /* ---------------- 能力评分与分组 ---------------- */
  // 综合能力分（0–100）= 测验正确率 × 70 + 经验 × 30
  function ability(s) {
    const quiz = s.quiz ? s.quiz.correct / s.quiz.total : 0;
    const exp = ((EXP.pipette[s.pipette] || 0) / 2 + (EXP.pcr[s.pcr] || 0)) / 2;
    return Math.round((quiz * 70 + exp * 30) * 10) / 10;
  }
  function topicScores(s) {
    const r = {};
    Object.keys(TOPICS).forEach((t) => (r[t] = { c: 0, n: 0 }));
    if (s.quiz) s.quiz.answers.forEach((ans, i) => { const q = QUESTIONS[i]; r[q.t].n++; if (ans === q.a) r[q.t].c++; });
    return r;
  }
  /* 分组：
     1. 按能力分从高到低“蛇形”发牌（1→G，再 G→1），先保证每组都有强有弱；
     2. 反复尝试交换两组各一人，只要能让「各组平均分差距 + 同校扎堆」更小就交换，直到无法再改进。 */
  function makeGroups(students, size) {
    const n = students.length;
    const G = Math.max(1, Math.round(n / size));
    const sorted = students.slice().sort((a, b) => b._a - a._a);
    const groups = Array.from({ length: G }, () => []);
    sorted.forEach((s, i) => { const r = Math.floor(i / G), k = i % G; groups[r % 2 === 0 ? k : G - 1 - k].push(s); });
    const mean = (g) => g.reduce((x, s) => x + s._a, 0) / (g.length || 1);
    const cost = () => {
      const ms = groups.map(mean); const avg = ms.reduce((a, b) => a + b, 0) / ms.length;
      let c = ms.reduce((a, m) => a + (m - avg) ** 2, 0);
      groups.forEach((g) => { const seen = {}; g.forEach((s) => { if (s.school) { seen[s.school] = (seen[s.school] || 0) + 1; } }); Object.values(seen).forEach((k) => { if (k > 1) c += (k - 1) * 4; }); });
      return c;
    };
    let best = cost(), improved = true, guard = 0;
    while (improved && guard++ < 200) {
      improved = false;
      for (let a = 0; a < G; a++) for (let b = a + 1; b < G; b++)
        for (let i = 0; i < groups[a].length; i++) for (let j = 0; j < groups[b].length; j++) {
          const t = groups[a][i]; groups[a][i] = groups[b][j]; groups[b][j] = t;
          const c = cost();
          if (c < best - 1e-9) { best = c; improved = true; } else { groups[b][j] = groups[a][i]; groups[a][i] = t; }
        }
    }
    return groups.map((g) => ({ members: g, mean: Math.round(mean(g) * 10) / 10 }));
  }

  /* ---------------- 工具 ---------------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function csv(rows) { return "﻿" + rows.map((r) => r.map((v) => { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(",")).join("\n"); }
  function download(name, text) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
  function parseCSV(text) {
    const rows = []; let row = [], cur = "", q = false;
    text = text.replace(/^﻿/, "");
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true; else if (c === ",") { row.push(cur); cur = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; } else cur += c;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim()));
  }

  window.Camp = { TOPICS, QUESTIONS, EXP, Store, hash, ability, topicScores, makeGroups, $, esc, csv, download, parseCSV };
})();
