// Each clue is an observation idea. Equipment details and counting protocols
// belong to later activities. Never award a clue for the tutor's words alone.
const keys = ['physical', 'chemical', 'biological'];
const physical = /物理|外观|颜色|水色|清[澈亮晰浊]|[混浑]浊|浊度|透明|透光|看得清|泥沙|沙子|杂质|悬浮|漂浮物|沉淀|沉积|颗粒|气味|味道|臭|闻(?!名|新闻)|水温|温度|深浅|肉眼|清水|浑水|清不清|浊不浊|水很脏|[AB]杯?清|混不混|发[黄绿黑]|[很更较太比]清|^[清浑黄绿黑脏]$|\b(?:physical|appearance|clear(?:er|est)?|clarity|murky|mudd(?:y|ier)|dirt|sand|silt|sediment|turbid(?:ity)?|cloud(?:y|ier|iness)|colou?rs?|transparen\w*|smell\w*|odou?r|particles?|temperature|visible|suspended solids?)\b/i;
const chemical = /化学|成分|酸|碱|试纸|试剂|溶解|溶质|盐|氯|消毒剂|氨氮|氮|磷|含氧|氧气|重金属|有害物|污染物|有毒|毒素|电导|矿物质|\bp\s*h(?![a-z])|\b(?:chemical\w*|acidity|acidic|alkalin\w*|test strips?|litmus|dissolv\w*|solutes?|oxygen|chlorine|ammonia|nitrat\w*|nitrogen|phosph\w*|pollutants?|toxins?|minerals?|salt|salinity|conductivity|tds)\b/i;
const life = /生物|生命|活[物的体]|细菌|病菌|微[小型]动[物虫]|虫|藻|水草|浮游|物种|菌群|水蚤|小[鱼虾]|鱼类|鱼虾|^鱼$|微小动物|蝌蚪|细胞|小(?:家伙|居民|生灵|动物|生命)|[能会在]动|游[动泳来]|蠕动|\b(?:biolog\w*|living|life|alive|organisms?|micro-?organisms?|microbes?|microbial|bacteria\w*|germs?|alga[el]?|plankton|species|fish|tadpoles?|rotifers?|parameci\w*|diatoms?|worms?|bugs?|insects?|cells?|creatures?|swim\w*|moving|residents?)\b/i;
const scope = /显微镜|镜下|显微观察|放大镜|\b(?:microscop\w*|magnifying glass)\b/i;
const inert = /泥沙|沙子|杂质|石[头子]|颗粒|沉淀|晶体|纤维|塑料|灰尘|\b(?:sand|silt|dirt|sediment|crystals?|dust|plastic|particles?)\b/i;
const reject = /(?:不想|不需要|不喜欢|没打算|不选|不检测|不考虑|不用|不打算|不要|不必|不能|不去|不靠|不看|不测|不管|忽略|排除|不比较|不观察|不懂|不知道什么|什么是|解释一下|什么意思|是什么东西)|\b(?:ignore|skip|avoid|exclude|never|not using|do not|don['’]t|won['’]t|what is|what are)\b/i;
const filler = /^(?:嗯+|哦+|好[的吧]?|知道了|明白了|是的|好的|对|谢谢|啥啊?|不清楚|不知道|不明白|没想好|不会|不懂|给[我点]*提示|随便|yes|ok(?:ay)?|got it|no idea|i don['’]t know|hint|not sure|idk)$/i;
const clean = s => String(s || '').normalize('NFKC').trim().replace(/[。!?.~\s]+$/g,'').trim();
const done = known => keys.every(k=>known[k]);
const next = known => keys.find(k=>!known[k]);

// Allow an everyday description of an observation without requiring its
// technical name. The colour of a test strip is evidence about composition.
const visibility = /(?:读|看|辨认|分辨|透过|隔着).{0,18}(?:杯底|水底|黑线|字迹|文字|字|图案|图画|刻度)|(?:杯底|水底|黑线|字迹|文字|图案).{0,10}(?:看清|看不|模糊|清楚|容易读)|看不清|能看清|模糊|刺鼻|鼻子|鼻闻|气泡|漂着|飘着|有沙|沉下去|\b(?:read|see|make out|look at)\b.{0,42}\b(?:through|letters?|paper|words?|lines?|bottom|print)\b|\b(?:blurred|blurry|hazy|opaque|stinks?|sniff)\b/i;
const reagent = /试纸|石蕊|指示剂|试剂|(?:小?纸条|纸片).{0,10}(?:变色|蘸|浸)|\b(?:test strips?|litmus|indicator paper|reagents?)\b/i;
const contents = /溶在|溶了|溶进去|水里含|含有什么|有害的?东西|消毒水|漂白剂|金属离子|氧含量|导电|\b(?:acids?|bases?|contaminants?|bleach|metals?|ions?|minerals?)\b/i;
const movement = /游来游去|在游|有东西动|动来动去|长出.{0,5}(?:绿|毛)|小黑点.{0,5}动|\b(?:wiggl\w*|squirm\w*|wriggl\w*|tiny animals?)\b/i;

// Only a student action or comparison can complete the preceding question.
// "Look under a microscope" in the life discussion counts. Looking at sand
// under a microscope still concerns the physical evidence.
export function cluesFor(message, prompt = '', previous = {}) {
  const found = {...previous};
  const text = clean(message);
  if (!text || filler.test(text)) return found;
  const context = String(prompt).split(/[。!！?？]/).filter(s=>s.trim()).slice(-2).join(' ');
  for (const raw of text.split(/[,，。;；!?]|但是|而是|\bbut\b/i)) {
    // A question about visibility or a failed attempt to read is an observation.
    const line = raw.trim().replace(/能不能/g,'能').replace(/不能(看|读)清/g,'$1不清');
    if (!line || reject.test(line) || filler.test(line)) continue;
    const strip = reagent.test(line);
    const visible = strip ? line.replace(/(?:颜色|变色|发黄|发绿|发黑|colou?rs?)/gi, '') : line;
    if (physical.test(visible) || visibility.test(visible)) found.physical = true;
    if (strip || chemical.test(line) || contents.test(line)) found.chemical = true;
    if (life.test(line) || movement.test(line)) found.biological = true;
    if (scope.test(line) && !inert.test(text) && !chemical.test(line) &&
        (life.test(context) || (previous.physical && previous.chemical) ||
         /^(?:我想|我会|可以|再|然后|想)?(?:用|拿|通过)?显微镜(?:看|观察|找|检查|对比|比较|$)|\b(?:use|under|with|through) (?:a |the )?microscope\b|^(?:a )?microscope$/i.test(line))) {
      found.biological = true;
    }
    if (life.test(context) && /^(?:我会|可以|看|比较|数|比|看它们的)*(?:数量|种类|多少|几种|有哪些|有没有|大小|多样性|数一数|多|少|不一样|不同|会不会动|count them|how many|different kinds|their numbers|more|fewer)$/i.test(line)) found.biological = true;
    if (chemical.test(context) && /^(?:测一下|测试纸|读数|浓度|数值|含量|偏高|偏低|数值不同|compare readings|concentration|the readings)$/i.test(line)) found.chemical = true;
    if (physical.test(context) && /^(?:看起来|看着|更|比较|有点|很)*(?:清|浑|黄|绿|暗|亮|深|浅|脏|干净|深一些|浅一些|darker|lighter|yellow|green)$/i.test(line)) found.physical = true;
  }
  return found;
}

function nextPrompt(known, en) {
  const questions = en ? {
    physical:'What difference can you see in the two cups?',
    chemical:'Two samples look alike. What could a test strip tell you?',
    biological:'Think about the tiny living things in the water. How could you compare them?'
  } : {
    physical:'两杯水看起来有什么不同？',
    chemical:'两杯水看起来一样时，用试纸能测出什么差别？',
    biological:'水里的“小居民”呢？你会怎么观察它们？'
  };
  return questions[next(known)] || (en
    ? 'You found all three clues. Try the three questions below.'
    : '三条线索都找到了，来试试下面的三道小测吧。');
}

const exampleChoices = {physical:'A', chemical:'A', biological:'B'};
function exampleChoice(body) {
  const id = body.practice?.id;
  if (id !== next(body.uncovered)) return null;
  const pick = clean(body.message).match(/^(?:Cup )?([AB])杯?$/i);
  return pick && {id, correct:pick[1].toUpperCase() === exampleChoices[id]};
}

function result(known, en, start = '') {
  return {uncovered:known,ready:done(known),reply:start+nextPrompt(known,en)};
}

export async function dimensionReply(body, en, ask) {
  const {message, history, uncovered:previous} = body;
  const last = history.at(-1)?.content || '';
  const choice = exampleChoice(body);
  if (choice) {
    if (choice.correct) {
      const feedback = en
        ? {physical:'The line is clearer in A. ',chemical:'A has the lower pH. ',biological:'Both cups have eight organisms. B has two kinds. '}
        : {physical:'透过 A 杯看黑线更清楚。',chemical:'A 杯的 pH 更低，偏酸。',biological:'两杯各有 8 只，B 杯有两种。'};
      return result({...previous,[choice.id]:true},en,feedback[choice.id]);
    }
    return {uncovered:previous,ready:false,practice:{id:choice.id,level:Math.min(3,(body.practice.level||1)+1)},
      reply:en?'Check the comparison below and try the other cup.':'再看下方提示，试试另一杯。'};
  }
  const known = cluesFor(message, last, previous);
  const gained = keys.filter(k=>known[k] && !previous[k]);
  if (gained.length) {
    const labels = en ? {physical:'appearance',chemical:'composition',biological:'life in the water'}
                      : {physical:'外观与状态',chemical:'水中成分',biological:'水里的生命'};
    const named = gained.map(k=>labels[k]).join(en?' and ':'、');
    return result(known,en,en?'You identified '+named+'. ':'你想到了'+named+'。');
  }
  // The model can recognise paraphrases outside the local vocabulary. Preserve
  // every previously found angle and keep follow-ups on the next missing clue.
  const simple = clean(message);
  const needsHelp = /^(?:啥|玻璃|布片|滤网|过滤网|滤纸|材料|帮帮我|怎么答|glass|cloth|filter|help)$/i.test(simple);
  if (!needsHelp && !filler.test(simple) && !reject.test(simple)) {
    const remote = await ask();
    for (const k of keys) if (remote.uncovered?.[k] === true) known[k] = true;
    if (keys.some(k=>known[k] && !previous[k])) return result(known,en);
    const follow = remote.reply?.trim();
    if (follow && follow !== last && follow.length < (en?130:65) &&
        !/滤|布片|材料|玻璃|细孔|网孔|步骤|操作|调焦|计数|倍数|器材|视野|样本量|显微镜下怎么|filter|mesh|material|glass|protocol|magnification|focus|procedure|field of view/i.test(follow)
        && !history.slice(-3).some(t=>t.role==='assistant' && t.content===follow)
        && !body.practice?.id && !remote.practice?.id && !last.includes(nextPrompt(known,en))) {
      return {uncovered:known,ready:false,reply:follow};
    }
  }
  const id = next(known);
  return {uncovered:known,ready:false,practice:{id,level:body.practice?.id===id?Math.min(3,body.practice.level+1):1},
    reply:en?'Try the example below. Choose one cup or share an observation.':'试试下面的例子，选一杯或说说你发现的差别。'};
}

// Repair missed student clues in an existing local session once. Keep all
// the student's messages and avoid using the assistant's terms as answers.
export function recoverClues(state,en) {
  if (!state.hasVoted || state.p1DialogueReady) return;
  let known = state.uncovered;
  let question = '';
  for (const turn of state.p1History) {
    if (turn.role==='assistant') question=turn.content;
    if (turn.role==='user') known=cluesFor(turn.content,question,known);
  }
  if (!keys.some(k=>known[k] && !state.uncovered[k])) return;
  state.uncovered=known;
  state.p1DialogueReady=done(known);
  state.p1Practice=null;
  state.p1History.push({role:'assistant',provider:'Dr. Pipette',content:nextPrompt(known,en)});
}
