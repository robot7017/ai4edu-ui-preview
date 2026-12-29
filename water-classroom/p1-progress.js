// Each clue is an observation idea. Equipment details and counting protocols
// belong to later activities. Never award a clue for the tutor's words alone.
const keys = ['physical', 'chemical', 'biological'];
const physical = /泥土|碎屑|眼睛看|冷热|流速|水流|透亮|可见度|透不透|能见度|\b(?:debris|flow rate|visibility)\b|物理|外观|颜色|水色|清[澈亮晰浊]|[混浑]浊|浊度|透明|透光|看得清|泥沙|沙子|杂质|悬浮|漂浮物|沉淀|沉积|颗粒|气味|味道|臭|闻(?!名|新闻)|水温|温度|深浅|肉眼|清水|浑水|清不清|浊不浊|水很脏|[AB]杯?清|混不混|发[黄绿黑]|[很更较太比]清|^[清浑黄绿黑脏]$|\b(?:physical|appearance|clear(?:er|est)?|clarity|murky|mudd(?:y|ier)|dirt|sand|silt|sediment|turbid(?:ity)?|cloud(?:y|ier|iness)|colou?rs?|transparen\w*|smell\w*|odou?r|particles?|temperature|visible|suspended solids?)\b/i;
const chemical = /杀菌剂|化肥|肥料|农药|杀虫剂|消毒|漂白|毒物|下毒|离子|硬度|\b(?:pesticides?|fertili[sz]ers?|insecticides?|hardness)\b|化学|成分|酸|碱|试纸|试剂|溶解|溶质|盐|氯|消毒剂|氨氮|氮|磷|含氧|氧气|重金属|有害物|污染物|有毒|毒素|电导|矿物质|\bp\s*h(?![a-z])|\b(?:chemical\w*|acidity|acidic|alkalin\w*|test strips?|litmus|dissolv\w*|solutes?|oxygen|chlorine|ammonia|nitrat\w*|nitrogen|phosph\w*|pollutants?|toxins?|minerals?|salt|salinity|conductivity|tds)\b/i;
const life = /真菌|水绵|浮萍|植物|动物|群落|生态|虾|螺|鱼|\b(?:shrimp|snails?|aquatic plants?|fungi)\b|生物|生命|活[物的体]|细菌|病菌|微[小型]动[物虫]|虫|藻|水草|浮游|物种|菌群|水蚤|小[鱼虾]|鱼类|鱼虾|^鱼$|微小动物|蝌蚪|细胞|小(?:家伙|居民|生灵|动物|生命)|[能会在]动|游[动泳来]|蠕动|\b(?:biolog\w*|living|life|alive|organisms?|micro-?organisms?|microbes?|microbial|bacteria\w*|germs?|alga[el]?|plankton|species|fish|tadpoles?|rotifers?|parameci\w*|diatoms?|scenedesmus|pediastrum|worms?|bugs?|insects?|cells?|creatures?|swim\w*|moving|residents?)\b/i;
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
  if (!text || filler.test(text) || clarification(message)) return found;
  const context = String(prompt).split(/[。!！?？]/).filter(s=>s.trim()).slice(-2).join(' ');
  for (const raw of text.split(/[,，。;；!?]|但是|而是|\bbut\b/i)) {
    // A question about visibility or a failed attempt to read is an observation.
    const line = raw.trim().replace(/能不能/g,'能').replace(/不能(看|读)清/g,'$1不清');
    if (!line || clarification(line) || reject.test(line) || filler.test(line)) continue;
    const strip = reagent.test(line);
    const visible = strip ? line.replace(/(?:颜色|变色|发黄|发绿|发黑|colou?rs?)/gi, '') : line;
    if (physical.test(visible) || visibility.test(visible)) found.physical = true;
    if (strip || /\bDO\b/.test(line) || chemical.test(line) || contents.test(line)) found.chemical = true;
    if (life.test(line.replace(/杀虫剂|消毒杀菌剂|杀菌剂/g,'')) || movement.test(line)) found.biological = true;
    if (scope.test(line) && !inert.test(text) && !chemical.test(line) &&
        (life.test(context) || (previous.physical && previous.chemical) ||
         /^(?:我想|我会|可以|再|然后|想)?(?:用|拿|通过)?显微镜(?:看|观察|找|检查|对比|比较|$)|\b(?:use|under|with|through) (?:a |the )?microscope\b|^(?:a )?microscope$/i.test(line))) {
      found.biological = true;
    }
    if ((life.test(context) || (previous.physical && previous.chemical && scope.test(context))) && /^(?:我会|可以|看|比较|数|比|看它们的)*(?:数量|种类|多少|几种|有哪些|有没有|大小|多样性|数一数|多|少|不一样|不同|会不会动|count them|how many|different kinds|their numbers|more|fewer)$/i.test(line)) found.biological = true;
    if (chemical.test(context) && /^(?:测一下|测试纸|读数|浓度|数值|含量|偏高|偏低|数值不同|compare readings|concentration|the readings)$/i.test(line)) found.chemical = true;
    if (physical.test(context) && /^(?:看起来|看着|更|比较|有点|很)*(?:清|浑|黄|绿|暗|亮|深|浅|脏|干净|深一些|浅一些|darker|lighter|yellow|green)$/i.test(line)) found.physical = true;
  }
  return found;
}

// Asking about a term is not the same as proposing a test. In particular,
// students often repeat the tutor's wording without a question mark.
function clarification(value) {
  const text = clean(value).replace(/[“”"'‘’]/g,'');
  if (/^(?:能不能|可不可以|可以|要不要|不如|是不是要|can (?:we|i) |could (?:we|i) |should (?:we|i) |what if (?:we|i) )(?:用|测|看|数|观察|比较|检查|test|count|measure|compare|check|look)/i.test(text)) return false;
  return /^(?:你说的|你说|你是说|这里的|那|请问|什么叫|什么是|啥是|什么|啥|哪来的|谁是|怎么|为什么|为啥|解释|能解释|没懂|不明白|我?不知道|我?不懂|请解释|能说说)|(?:是什么|是啥|指什么|指的是|有啥用|怎么测|怎么用|怎么观察|什么意思|啥意思|怎么理解|怎么回事|指谁|是指谁)|^(?:水里[的有])?(?:小居民|小家伙|居民)(?:啊|呢|吗|呀)?$|^(?:what(?:'s|s)?|who|why|how|which|what are|can you|could you|please explain|tell me|i don.?t (?:get|understand)|(?:tiny )?residents?\b)/i.test(text) ||
    /(?:[?？]|吗|么)\s*$/.test(value) && !/我[会想建议]|我觉得|可以[看测数]|是不是[要能]|要不要[测数]|i would|we could|let.s /i.test(text);
}

function definition(message,last,en) {
  const text = /^(?:什么意思|啥意思|怎么理解|不明白|what do you mean)$/i.test(clean(message)) ? last : message;
  if (/居民|小家伙|小生命|微生物|生物|residents?|inhabitants?|tiny (?:life|creatures)|organisms?|microbes?/i.test(text)) return {
    explains: /轮虫|绿藻|藻类|草履虫|微生物|小虫|水[中里].{0,8}(?:生命|活物)|rotifers?|algae|microbes?|microscopic|living things|tiny (?:animals|plants)|organisms/i,
    reply:en ? 'By “residents” I mean things that live in the water, such as algae and rotifers. If both drops contain eight individuals, what else could you compare?' :
      '“小居民”指生活在水里的小生命，比如绿藻和轮虫。两滴水里都数到 8 个，还能比较它们的什么特点？'
  };
  if (/p\s*h|酸碱|试纸|acidity|test strip/i.test(text)) return {
    explains:/酸|碱|acid|alkalin|basic/i,
    reply:en?'pH describes how acidic or basic the water is. Could two equally clear cups have different readings?':'pH 反映水的酸碱性。两杯看起来一样清的水，试纸读数也一定相同吗？'
  };
  if (/透明度|浊度|turbidity|clarity/i.test(text)) return {
    explains:/看清|透过|透光|光线|模糊|颗粒|see through|light|blurr|particles/i,
    reply:en?'Clarity is how well you can see through the water. In equal depths of water, which cup lets you see the marks behind it more clearly?':'透明度说的是隔着水能看多清楚。水一样深时，隔着哪杯更容易看清后面的刻度？'
  };
}

function nextPrompt(known, en) {
  const prompts = en ? {
    physical:'Look at the marks behind each cup. What difference can you see?',
    chemical:'A drop of vinegar can disappear into clear water. How could you detect a difference without tasting it?',
    biological:'Two drops look equally clear and give the same test reading. Under a microscope, what could you compare about the tiny residents of each drop?'
  } : {
    physical:'隔着两杯水看杯壁上的刻度，你发现了什么差别？',
    chemical:'一杯清水里加了几滴白醋，另一杯没加。光看很难分辨，不用尝，你想测什么？',
    biological:'两杯水看起来一样清，试纸读数也一样。各取一滴放到显微镜下，你想比较水里“小居民”的哪些特点？'
  };
  return prompts[next(known)] || (en
    ? 'Appearance is physical evidence, acidity is chemical evidence, and the kinds of organisms are biological evidence. Try sorting the next examples.'
    : '看清浊是物理角度，测酸碱是化学角度，比较水里有哪些小生命是生物角度。接下来，试着给几个新例子归类。');
}

export async function dimensionReply(body, en, ask) {
  const {message, history, uncovered:previous} = body;
  const last = history.at(-1)?.content || '';
  const question = clarification(message);
  const term = question && definition(message,last,en);
  const practice = body.practice?.id === next(previous) ? body.practice : null;
  const choice = practice && clean(message).match(/^(?:cup )?([AB])杯?$/i);
  const known = cluesFor(message,last,previous);
  if (choice) {
    const correct = choice[1].toUpperCase() === (practice.id === 'biological' ? 'B' : 'A');
    if (!correct) return {uncovered:previous,ready:false,note:true,
      practice:{id:practice.id,level:Math.min(3,practice.level+1)},
      reply:en?'Try the next hint on the card. Which detail might change your choice?':'再看看例题里的提示，哪条信息可能让你改变选择？'};
    known[practice.id] = true;
    const feedback = en
      ? {physical:'The same line is easier to see through A. ',chemical:'A has a pH of 6, below 7. ',biological:'Both have eight individuals. Only B has two kinds. '}
      : {physical:'同一条黑线，透过 A 杯看得更清楚。',chemical:'A 杯的 pH 是 6，低于 7，偏酸。',biological:'两杯各有 8 只，B 杯里有两种。'};
    return {uncovered:known,ready:done(known),note:true,reply:feedback[practice.id]+nextPrompt(known,en)};
  }

  // Keep the transcript intact on screen. The endpoint also scans earlier
  // student text for credit, so exclude clarification turns on later requests.
  const remote = await ask({...body, uncovered:known, practice:question?null:practice,
    history:history.filter(t=>t.role!=='user'||!clarification(t.content)).slice(-8)});
  // Accept model suggestions only for a student observation that names a
  // matching idea. A tutor hint or a high turn count never unlocks a clue.
  if (!question && !filler.test(clean(message)) && !reject.test(message)) {
    const evidence = {physical: /透亮|发白|透不透|能见度|悬着|漂着|cloudiness|visibility/i,
      chemical: /水质检测剂|酸度计|硬度|水垢|含量|盐度|hardness|ion level/i,
      biological: /有东西在爬|水里有什么在动|小蝌蚪|浮萍|wiggl|ciliat/i};
    for (const k of keys) if (remote.uncovered?.[k] === true && evidence[k].test(message)) known[k] = true;
  }
  const ready = done(known);
  const reply = (remote.reply?.trim() || '').replace(/,\s*no (?:new|more) questions[.!]?$/i,'.');
  const recent = history.slice(-4).some(t=>t.role==='assistant' && t.content===reply);
  const premature = !ready && (remote.ready || /小测|全部找|集齐|quiz|all three/i.test(reply));
  const hidden = keys.some((key,i)=>!known[key] && [/物理|\bphysical\b/i,/化学|\bchemical\b/i,/生物|\bbiological\b/i][i].test(reply.replace(/微生物/g,'')));
  const needsDefinition = term && !term.explains.test(reply.split(/[？?]/)[0].split(/[。.!！]/)[0]);
  // A missing definition can be supplied beside a relevant live
  // follow-up. Keep authored notes visibly distinct from the tutor's words.
  const usefulFollowUp = /[?？]/.test(reply) && !/答对|你已经|已找到|you.ve found|you identified/i.test(reply);
  const rush = !ready && /(?:[?？][^?？]*[?？])|(?:答对了|你想到了|你发现了|你已经|correct|you (?:identified|found))/i.test(reply) && (question || /[?？][^?？]*[?？]/.test(reply));
  const blocked = !reply || premature || recent || hidden || rush || (needsDefinition && !usefulFollowUp);
  const explanation = needsDefinition && !blocked ? term.reply.match(/^[^。.]+[。.]/)?.[0] : '';
  const stuck = filler.test(clean(message)) || /想不出|不知道|不确定|没思路|举个例子|give me an example|no idea/i.test(message);
  const id = next(known);
  let card = practice?.id===id ? practice : null;
  if (!ready && !question && remote.practice?.id===id) card=remote.practice;
  if (!ready && stuck && (card || history.some(t=>t.role==='user' && filler.test(clean(t.content)))))
    card={id,level:Math.min(3,1+(practice?.level||0))};
  if (remote.failure && !term && !stuck && !keys.some(k=>known[k] && !previous[k])) throw remote.failure;
  const notice = remote.failure ? (en?'The AI did not respond. ':'AI 暂未回复。') : '';
  const fallback = notice + (term?.reply || nextPrompt(known,en));
  return {uncovered:known,ready,practice:ready?null:card,note:!!blocked,explanation,
    reply:blocked ? fallback : reply};
}

// Repair missed student clues in an existing local session once. Keep all
// the student's messages and avoid using the assistant's terms as answers.
export function recoverClues(state,en) {
  if (!state.hasVoted) return;
  // Repair the old false positive only before a student has started the quiz.
  const last=state.p1History.at(-1), prior=state.p1History.at(-2);
  if (state.p1DialogueReady && state.stage===1 && !state.drillCompleted && !state.drillIndex &&
      !Object.keys(state.drillAttempts||{}).length && prior?.role==='user' && clarification(prior.content) &&
      /小居民|residents?/i.test(prior.content) && last?.role==='assistant' && !last.dialogue &&
      /你想到了水里的生命。三条线索都找到了|You identified life in the water. You found all three/i.test(last.content)) {
    state.p1DialogueReady=false;
    state.uncovered.biological=false;
    state.p1History[state.p1History.length-1]={role:'assistant',note:true,content:definition(prior.content,'',en).reply};
  }
  if(state.p1DialogueReady) return;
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
  state.p1History.push({role:'assistant',note:true,content:nextPrompt(known,en)});
}
