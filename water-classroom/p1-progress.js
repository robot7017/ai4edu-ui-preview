import {evidence, cueFor, scaffold, finishTurn, studentIdea, needsHelp, asking, helpCount, guidedRequest, usableText, tutorAnswer} from './dialogue-tools.js?build=mentor3';
// Each clue is an observation idea. Equipment details and counting protocols
// belong to later activities. Never award a clue for the tutor's words alone.
const keys = ['physical', 'chemical', 'biological'];
const physical = /[AB甲乙]杯?(?:看起来|比较|较|更|更为|很)?(?:透|浑|清|混|黄)|泥土|碎屑|眼睛看|冷热|流速|水流|透亮|可见度|透不透|能见度|\b(?:debris|flow rate|visibility)\b|物理|外观|颜色|水色|清[澈亮晰浊]|[混浑]浊|浊度|透明|透光|看得清|泥沙|沙子|杂质|悬浮|漂浮物|沉淀|沉积|颗粒|气味|味道|臭|闻(?!名|新闻)|水温|温度|深浅|肉眼|清水|浑水|清不清|浊不浊|水很脏|[AB]杯?清|混不混|发[黄绿黑]|[很更较太比]清|^[清浑黄绿黑脏]$|\b(?:physical|appearance|clear(?:er|est)?|clarity|murky|mudd(?:y|ier)|dirt|sand|silt|sediment|turbid(?:ity)?|cloud(?:y|ier|iness)|colou?rs?|transparen\w*|smell\w*|odou?r|particles?|temperature|visible|suspended solids?)\b/i;
const chemical = /杀菌剂|化肥|肥料|农药|杀虫剂|消毒|漂白|毒物|下毒|离子|硬度|\b(?:pesticides?|fertili[sz]ers?|insecticides?|hardness)\b|化学|成分|酸|碱|试纸|试剂|溶解|溶质|盐|氯|消毒剂|氨氮|氮|磷|含氧|溶氧|缺氧|氧气|重金属|有害物|污染物|有毒|毒素|电导|矿物质|\bp\s*h(?![a-z])|\b(?:chemical\w*|acidity|acidic|alkalin\w*|test strips?|litmus|dissolv\w*|solutes?|oxygen|chlorine|ammonia|nitrat\w*|nitrogen|phosph\w*|pollutants?|toxins?|minerals?|salt|salinity|conductivity|tds)\b/i;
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

// The concept matters more than knowing the name of an instrument.
const stripWord=/试纸|试剂纸|试条|test strips?|litmus|indicator paper/i;
const chemistryTerm=/试纸|试剂纸|试条|酸碱|\bp\s*h(?![a-z])|test strips?|litmus|indicator paper|acidity/i;
const unsureTerm=s=>chemistryTerm.test(s) && /没(?:有)?(?:学过|用过|听过|听说过|见过|学|懂|试纸)|不会|不(?:认识|太懂|会用|懂|清楚|明白|知道|理解|熟悉)|看不懂|啥|什么用|是啥|干嘛|干吗|咋用|咋看|怎么|如何|\b(?:never|unfamiliar|no idea|don.?t know|don.?t understand|haven.?t|not familiar|not sure|confus\w*)\b/i.test(s);
const mixture=/盐|糖|溶[化解入进了]|醋|\b(?:salt|sugar|vinegar|dissolv\w*)\b/i;
function misconception(s) {
  return /(?:糖|盐|salt|sugar).{0,9}(?:消失|不在了|变没|没了|蒸发了|不见了|gone|vanish|disappear)/i.test(s) &&
    !/(?:没(?:有)?消失|不会消失|没不见|没消失|还在|溶|融|化了|still|dissolv|didn.t|not gone)/i.test(s);
}
function wrongSaltAnswer(value) {
  return /^(?:我觉得|我想|我选|选|是|可能是|应该是|I think )?(?:B杯?|两杯都|都|A杯没有|没了|消失了|不在了|neither|both|cup b)\s*(?:有盐|还有盐|里有盐|没盐|没有盐|有|没有|盐|has salt|contains salt|have salt|吧|啊)?$/i.test(clean(value));
}
function everyday(s,context) {
  if (/糖|醋|咸淡|咸的|甜的|咸不咸|甜不甜|溶[于入进化]|(?:测|查|看|比较).{0,8}(?:溶了什么|加了什么)|融(?:在|进|入)|(?:水|里面).{0,3}(?:含有|溶了|加了什么)|(?:有|含有|检查|测|比较).{0,4}看不见的(?:东西|物质|成分)|(?:测|检测|查).{0,8}(?:水里|里面)(?:有|含)什么|\b(?:sugar|vinegar|salty|sweet|what.s dissolved|invisible substances)\b/i.test(s)) return true;
  if (!mixture.test(context)) return false;
  if (/^(?:(?:它|应该|可能|肯定|我觉得|我想|应该是|水里|还是|里面|杯里|都|其实|就|又|还)*)(?:还?在(?:[水杯]里|里面|水中|杯子里)?|还有|没(?:有)?消失|化了|融化了|化开了|化在水里|有东西|有的|有|晒干|蒸发|晒一晒|把水晒干|把水蒸发掉|evaporation|evaporate the water|有一杯加了东西|含量不同|里面的东西不同|成[分份]不同|still there|it(?:.s| is) still (?:in there|there|in the water)|it remains|it dissolved|it(?:.s| is) dissolved)(?:的|啊|吧|呢|了)?$/i.test(s)) return true;
  return /(?:看|分辨|分得出|区分|tell|distinguish)/i.test(context) && /^(?:看不出(?:来)?|看不到|分不清|分辨不出(?:来)?|分不出(?:来)?|不能光看|can.t tell|they look the same)$/i.test(s);
}

// Only a student action or comparison can complete the preceding question.
// "Look under a microscope" in the life discussion counts. Looking at sand
// under a microscope still concerns the physical evidence.
export function cluesFor(message, prompt = '', previous = {}) {
  const found = {...previous};
  const text = clean(evidence(message,next(previous)));
  if (!text || needsHelp(text) || filler.test(text)) return found;
  // Keep an independent idea after “I don't know the tool, but ...”.
  if (clarification(studentIdea(message))) {
    const rest=text.split(/(?:但(?:是)?|不过|可是|[,，。]\s*(?=我想|我觉得|我会)|\bbut\b)/i).slice(1);
    return rest.length ? cluesFor(rest.join('，'),prompt,previous) : found;
  }
  if (previous.physical && previous.chemical && !previous.biological &&
      /^(?:(?:我|我们)?(?:想|会|要|可以)?(?:看|比较|比|数|对比|观察|检查|数一数)?(?:它们的)?(?:数量|种类|种数|种类数|多样性|几种|有哪些|各有多少|多少只|会不会动)|(?:compare |their |count )?(?:types?|counts?|numbers?|how many|species|kinds?|diversity))$/i.test(text)) found.biological=true;
  const context = String(prompt).split(/[。!！?？]/).filter(s=>s.trim()).slice(-2).join(' ');
  for (const raw of text.split(/[,，。;；!?]|但是|而是|\bbut\b/i)) {
    // A question about visibility or a failed attempt to read is an observation.
    const line = raw.trim().replace(/能不能/g,'能').replace(/不能(看|读)清/g,'$1不清');
    if (!line || clarification(line) || reject.test(line) || filler.test(line) || misconception(line)) continue;
    const strip = reagent.test(line);
    const visible = strip ? line.replace(/(?:颜色|变色|发黄|发绿|发黑|colou?rs?)/gi, '') : line;
    if (physical.test(visible) || visibility.test(visible)) found.physical = true;
    if (strip || /\bDO\b/.test(line) || chemical.test(line) || contents.test(line) || everyday(line,context)) found.chemical = true;
    if (life.test(line.replace(/杀虫剂|消毒杀菌剂|杀菌剂/g,'')) || movement.test(line)) found.biological = true;
    if (scope.test(line) && !inert.test(text) && !chemical.test(line) &&
        (life.test(context) || (previous.physical && previous.chemical) ||
         /^(?:我想|我会|可以|再|然后|想)?(?:用|拿|通过)?显微镜(?:看|观察|找|检查|对比|比较|$)|\b(?:use|under|with|through) (?:a |the )?microscope\b|^(?:a )?microscope$/i.test(line))) {
      found.biological = true;
    }
    if ((life.test(context) || (previous.physical && previous.chemical && scope.test(context))) && /^(?:我会|可以|看|比较|数|比|看它们的)*(?:数量|种类|多少|几种|有哪些|有没有|大小|多样性|数一数|多|少|不一样|不同|会不会动|count them|counts?|how many|types?|kinds?|numbers?|different kinds|their numbers|more|fewer)$/i.test(line)) found.biological = true;
    if (chemical.test(context) && /^(?:测一下|测试纸|读数|浓度|数值|含量|偏高|偏低|数值不同|compare readings|concentration|the readings)$/i.test(line)) found.chemical = true;
    if (physical.test(context) && /^(?:看起来|看着|更|比较|有点|很)*(?:清|浑|黄|绿|暗|亮|深|浅|脏|干净|深一些|浅一些|darker|lighter|yellow|green)$/i.test(line)) found.physical = true;
  }
  return found;
}

// Asking about a term is not the same as proposing a test. In particular,
// students often repeat the tutor's wording without a question mark.
function clarification(value) {
  const text = clean(value).replace(/[“”"'‘’]/g,'');
  if (unsureTerm(text)) return true;
  if (/^(?:我想|我会|我觉得可以|可以|试试|用.{0,6})?(?:测|检查|查|检测|比较|分析).{0,10}(?:有什么|含什么|溶了什么|加了什么)(?:吗)?$/.test(text)) return false;
  if (/^(?:能不能|可不可以|可以|要不要|不如|是不是要|can (?:we|i) |could (?:we|i) |should (?:we|i) |what if (?:we|i) )(?:用|测|看|数|观察|比较|检查|test|count|measure|compare|check|look)/i.test(text)) return false;
  return /^(?:你说的|你说|你是说|这里的|那什么|请问|什么叫|什么是|啥是|什么|啥|哪来的|谁是|怎么|为什么|为啥|解释|能解释|没懂|不明白|我?不知道|我?不懂|请解释|能说说)|(?:是什么|是啥|指什么|指的是|有啥用|怎么测|怎么用|怎么观察|什么意思|啥意思|怎么理解|怎么回事|指谁|是指谁)|^(?:水里[的有])?(?:小居民|小家伙|居民)(?:啊|呢|吗|呀)?$|^(?:what(?:'s|s)?|who|why|how|which|what are|can you|could you|please explain|tell me|i don.?t (?:get|understand)|(?:tiny )?residents?\b)/i.test(text) ||
    /(?:[?？]|吗|么)\s*$/.test(value) && !/我[会想建议]|我觉得|可以[看测数]|是不是[要能]|要不要[测数]|i would|we could|let.s /i.test(text);
}

function definition(message,last,en) {
  const text = /^(?:什么意思|啥意思|怎么理解|不明白|what do you mean)$/i.test(clean(message)) ? last : message;
  if (/居民|小家伙|小生命|微生物|生物|residents?|inhabitants?|tiny (?:life|creatures)|organisms?|microbes?/i.test(text)) return {
    explains: /轮虫|绿藻|藻类|草履虫|微生物|小虫|水[中里].{0,8}(?:生命|活物)|rotifers?|algae|microbes?|microscopic|living things|tiny (?:animals|plants)|organisms/i,
    reply:en ? 'By “residents” I mean things that live in the water, such as algae and rotifers. If both drops contain eight individuals, what else could you compare?' :
      '“小居民”指生活在水里的小生命，比如绿藻和轮虫。两滴水里都数到 8 个，还能比较它们的什么特点？'
  };
  if (stripWord.test(text)) return {
    explains:/变色|颜色|色卡|colou?r/i,
    reply:en?'A pH strip is a small piece of paper that changes color to show how acidic or basic water is. You can solve this example without one.':'酸碱试纸是一小条碰到水样会变色的纸，对照色卡就能看出水偏酸还是偏碱。这道题不用试纸也能想明白。'
  };
  if (chemistryTerm.test(text)) return {
    explains:/酸|碱|acid|alkalin|basic/i,
    reply:en?'pH tells us how acidic or basic water is. You do not need to know any numbers here.':'pH 表示水有多酸或多碱。这道题不用记数字。'
  };
  if (/透明度|浊度|turbidity|clarity/i.test(text)) return {
    explains:/看清|透过|透光|光线|模糊|颗粒|see through|light|blurr|particles/i,
    reply:en?'Clarity is how well you can see through the water. In equal depths of water, which cup lets you see the marks behind it more clearly?':'透明度说的是隔着水能看多清楚。水一样深时，隔着哪杯更容易看清后面的刻度？'
  };
}

function nextPrompt(known, en) {
  const prompts = en ? {
    physical:'Look at the marks behind each cup. What difference can you see?',
    chemical:'Stir a little salt into a glass of water. The grains are out of sight. Where did the salt go?',
    biological:'Two drops look equally clear. Would you compare the kinds of organisms in each drop or their numbers?'
  } : {
    physical:'隔着两杯水看杯壁上的刻度，你发现了什么差别？',
    chemical:'想象把一勺盐搅进清水里。盐粒看不见了，盐去哪儿了？',
    biological:'两杯水看起来一样清。各看一滴，你会比较生物的种类，还是数量？'
  };
  return prompts[next(known)] || (en
    ? 'Appearance is physical evidence, dissolved substances give chemical evidence, and the kinds of organisms are biological evidence. Try sorting the next examples.'
    : '看清浊是物理角度，看水里溶了什么是化学角度，比较水里有哪些小生命是生物角度。接下来，试着给几个新例子归类。');
}

async function dimensionTurn(body, en, ask) {
  const {fromPracticeButton, ...request}=body;
  const {message, history, uncovered:previous} = request;
  const last = history.at(-1)?.content || '';
  const question = clarification(message) || needsHelp(message);
  const term = question && definition(message,last,en);
  const practice = body.practice?.id === next(previous) ? body.practice : null;
  // A tap checks the printed exercise locally. Typed responses always
  // reach the tutor, even a single “A” or “B”. Only the card determines the mark.
  const choice = practice && clean(message).match(/^(?:(?:我)?选(?:择)?|答案是|I (?:choose|pick)|I think it(?:’s|'s| is))?\s*(?:cup\s*)?([ab])\s*杯?[,，]?$/i);
  let grade;
  const saltCard = practice?.id==='chemical';
  const saltFacts = en?'In this practice only, A had salt added, B is plain water. Both look clear after stirring. Which still contains salt?':'假想练习中，A 杯清水加盐，B 杯只装清水。搅拌后都清澈，哪杯还有盐？';
  const wrongSalt=saltCard && wrongSaltAnswer(message);
  const known = wrongSalt ? {...previous} : cluesFor(message,saltCard?saltFacts:last,previous);
  const visibilityReply = /^(?:看不见(?:了)?|看不到(?:了)?|分不清|看不出来|看不出|没看见|看不清|看不到盐粒|没看到盐粒|can.t see (?:it|them)|no grains)$/i.test(clean(message));
  if (visibilityReply && (saltCard || mixture.test(last))) known.chemical=previous.chemical;
  if (choice) {
    const correct = choice[1].toUpperCase() === (practice.id === 'biological' ? 'B' : 'A');
    if (!correct) grade={uncovered:previous,ready:false,note:true,
      practice:{id:practice.id,level:Math.min(3,practice.level+1)},
      reply:saltCard ? (en?'B started with plain water. Stirring hides the salt grains, but does it take the salt out of A?':'B 杯一开始只有清水。搅拌能让盐粒看不见，可它能把 A 杯里的盐带走吗？') : en?'Try the next hint on the card. Which detail might change your choice?':'再看看例题里的提示，哪条信息可能让你改变选择？'};
    else {
      known[practice.id] = true;
      const feedback = en
        ? {physical:'The same line is easier to see through A. ',chemical:'The salt is still in A. It dissolved, so the grains are out of sight. ',biological:'Both have eight individuals. Only B has two kinds. '}
        : {physical:'同一条黑线，透过 A 杯看得更清楚。',chemical:'A 杯的盐还在，只是溶进水里，看不见盐粒了。',biological:'两杯各有 8 只，B 杯里有两种。'};
      grade={uncovered:known,ready:done(known),note:true,reply:feedback[practice.id]+nextPrompt(known,en)};
    }
    if(fromPracticeButton) return grade;
  }

  const focus=en
    ? 'Follow the last observation. A looks clearer than B. Do not list the three labels or invent measurements. Ask one short question about one missing observation.'
    : '先回应学生刚说的观察。A 较清，B 较浑，没有实测酸碱值。不要列出三种角度，围绕还缺的一点只问一件事。';
  const goal=done(known) ? (en?'Link their evidence to the three ideas and invite the quiz.':'用一句陈述句说明比较这个特征能看出什么，再邀请做小测。无需再提问。') : focus;
  const example = (practice || needsHelp(message)) && {
    physical:en?'Practice only. A has a sharp line and B a blurry one.':'练习数据为 A 的黑线清楚，B 模糊。',
    chemical:saltFacts,
    biological:en?'Practice only. A has 8 rotifers. B has 4 rotifers and 4 paramecia.':'练习数据为 A 有 8 只轮虫，B 有 4 只轮虫和 4 只草履虫。'
  }[practice?.id||next(known)];
  const shortMetric=!previous.biological && known.biological &&
    /^(?:种类|数量|几种|多少|多样性|种数|types?|kinds?|counts?|numbers?|how many|species)$/i.test(clean(message));
  const scopeCue=en?' Use only the displayed samples and direct observations. No growing or tasting samples.':'只比较现有的水样和显微图，不建议培养或品尝。';
  const id = next(known);
  const chemistryHelp=visibilityReply||unsureTerm(message)||!!(term && chemistryTerm.test(message))||misconception(message)||wrongSalt;
  const stuck = needsHelp(message) || filler.test(clean(message)) || /想不出|不知道|不确定|没思路|举个例子|给点提示|没听懂|看不懂|give me an example|no idea/i.test(message);
  const showSalt=id==='chemical' && (stuck || chemistryHelp || saltCard);
  // The original server-side example assumes two pH readings. Keep the
  // updated practice in the page and provide its actual facts as context.
  const teachingSalt=id==='chemical' && (!choice || saltCard);
  const brief=en
    ? 'Students may not know test strips. When asked, explain that a pH strip changes color to show acidity, not salt content. Only ask if the salt is still there. No equipment or numbers.'
    : '学生刚入门。若问试纸就解释酸碱试纸变色看酸碱，不测盐。当前问题是搅拌后盐还在不在。只给生活化线索，别再问用什么工具或怎么测。';
  const guide=teachingSalt ? [showSalt||saltCard?saltFacts:'',id==='chemical'?brief:goal,
    choice&&saltCard?(known.chemical?(en?'Agree, the salt is still in A.':'选对了，A 杯里的盐还在。'):(en?'B had no salt. Help them rethink.':'B 没加盐，帮学生再想想。')):''].join(' ') : (example && id===practice?.id ? example : goal);
  // The gateway scores the entire transcript. Mark a request for help
  // explicitly in its copy, so a quoted tool name cannot end the activity.
  const forTutor=s=>chemistryTerm.test(s) && clarification(s)
    ? (en?'Help with a term: ':'求助，想听解释：')+s : s;
  const tutorHistory=history.map(turn=>turn.role==='user'
    ? {...turn,content:forTutor(turn.content)} : turn);
  const payload={...request,history:tutorHistory,message:forTutor(message),uncovered:known,practice:practice?.id===id?practice:null};
  if (teachingSalt) Object.assign(payload,{practice:null,exampleCard:false});
  const byNumber=/数量|多少|counts?|numbers?|how many/i.test(clean(message));
  const metricHint=en
    ? (byNumber?'Compare counts in equal-sized drops. Two drops can contain the same kinds of organisms in different numbers.':'Equal counts can hide a difference. Eight rotifers are one kind, while four rotifers and four paramecia are two.')
    : (byNumber?'取同样大小的水滴来比较。两滴里都是轮虫，一滴有 2 只、另一滴有 8 只，数量就不同。':'比如两滴水里各有 8 只。一滴全是轮虫，另一滴有轮虫和草履虫。总数一样，种类却不同。');
  const action=shortMetric
    ? (en?'The last answer refers to organisms in two drops. Explain it with a single example. The salt question is finished. ':'最后的短答指两滴水里生物的比较。请举一个简短的例子说明它。不要再讲盐。')+metricHint
    : done(known)?'':nextPrompt(known,en);
  const firstHelp=needsHelp(message) && !!id;
  const currentFocus=id==='biological' && !question
    ? (en?'Finish the previous observation. Now ask just about kinds or counts of organisms, without asking how to detect salt. ':'上一项已经完成。下一问只比较水里生物的种类或数量，不再问怎么证明盐还在。')
    : (en?'Stay on this one idea. ':'只引导下一个观察。');
  const remote=await ask(guidedRequest(payload,en,guide+scopeCue+' '+currentFocus+(firstHelp?cueFor(id,en):action),true));
  // The server also scans older text. Only accept extra clues grounded in this answer.
  if (!question && !filler.test(clean(message)) && !reject.test(message)) {
    const evidence = {physical: /透亮|发白|透不透|能见度|悬着|漂着|cloudiness|visibility/i,
      chemical: /水质检测剂|酸度计|硬度|水垢|含量|盐度|hardness|ion level/i,
      biological: /有东西在爬|水里有什么在动|小蝌蚪|浮萍|wiggl|ciliat/i};
    for (const k of keys) if (remote.uncovered?.[k] === true && evidence[k].test(message)) known[k] = true;
  }
  const ready = done(known);
  const text=usableText(remote.reply,history,line=>{
    if (/养出来|培养(?:它们|微生物|细菌)|尝一下|喝一口|(?:grow|culture) (?:them|microbes|bacteria)|taste (?:it|the water)/i.test(line) &&
        !/不要|无需|不能|不必|别|never|avoid|without|do not|don.t/i.test(line)) return true;
    if (teachingSalt && !term && /(?:试纸|试剂|test strip|litmus|equipment|instrument|哪种工具|什么工具|什么仪器)/i.test(line)) return true;
    if (teachingSalt && /(?:pH\s*(?:是|为|=|of)?\s*[68]|(?:用什么|哪种|什么样的|怎么用|如何用|选哪|哪张|哪一种).{0,6}(?:试纸|检测仪)|(?:what|which).{0,12}(?:strip|instrument|meter))/i.test(line)) return true;
    if (practice?.id==='biological' && /(?:[0-35-79]|[一二三五六七九十]|one|two|three|five|six|seven|nine|ten)\s*(?:只|rotifers?|paramecia|organisms?)/i.test(line)) return true;
    if (choice && !known[practice.id] && /答对|选对|没错|that.s correct|you.re right/i.test(line)) return true;
    if (shortMetric && !life.test(line) && /导电|酸碱|盐|试纸|溶解|溶质|conductiv|pH\b|salt|dissolv/i.test(line)) return true;
    if (ready) return false;
    if (/小测|全部找|集齐|凑齐|(?:三[个条种]?)(?:角度|线索|方法).{0,8}(?:找到|齐了|完成)|quiz|all three/i.test(line)) return true;
    if (/物理.{0,25}化学.{0,25}生物|physical.{0,30}chemical.{0,30}biological/i.test(line)) return true;
    return question && /答对|你已经找到|你发现了|you (?:have )?(?:identified|found)|that.s correct/i.test(line);
  });
  if (grade) {
    const feedback=tutorAnswer(remote,text,grade.reply,en);
    if (text && !grade.ready && !grade.practice && !/[?？]/.test(text)) {
      feedback.explanation=nextPrompt(known,en);
      feedback.after=true;
    }
    return {...grade,...feedback};
  }
  let card = practice?.id===id ? practice : null;
  if (!ready && !question && remote.practice?.id===id) card=remote.practice;
  if ((showSalt && (stuck || chemistryHelp)) || (!ready && stuck && (card || helpCount(history)>0)))
    card={id,level:Math.min(3,1+(practice?.level||0))};
  if (remote.failure && !term && !stuck && !card && !keys.some(k=>known[k] && !previous[k])) throw remote.failure;
  const saltHint=card?.id==='chemical' && (en
    ? 'Imagine the water evaporating. What might be left in the cup that started with salt?'
    : '想想海边晒盐。水晒干了，原来加进去的盐会留在哪儿？');
  const fallback=shortMetric && ready ? metricHint+(en?' Try the quiz below.':'来试试下面的小测吧。') : term?.reply || saltHint || (card
    ? (en?'Try the example below. Choose A or B, or describe one difference.':'可以试试下面的例子。选 A 或 B，或者说出一个差别。')
    : nextPrompt(known,en));
  const feedback=tutorAnswer(remote,text,fallback,en);
  if (shortMetric && ready && text && !life.test(text) && !/种类|数量|总数|个体|kinds|species|numbers|count/i.test(text)) feedback.explanation=metricHint;
  if (term && text && !term.explains.test(text)) feedback.explanation=term.reply.match(/^[^。.]+[。.]/)?.[0];
  if (showSalt && stripWord.test(message) && text && stripWord.test(text) && !/(?:酸|碱|acid|alkalin|not salt)/i.test(text)) {
    feedback.explanation=en?'A pH strip changes color to show acidity. It cannot tell us which cup has salt.':'酸碱试纸变色能提示水的酸碱性，不能用来判断哪杯有盐。';
  }
  if (term && text && !ready && !card && !/[?？]/.test(text)) {
    feedback.explanation=(feedback.explanation||'')+nextPrompt(known,en);
    feedback.after=true;
  }
  return {uncovered:known,ready,practice:ready?null:card,...feedback};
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
    if (turn.role==='user' && !(turn.practiceId==='chemical' && wrongSaltAnswer(turn.content)))
      known=cluesFor(turn.content,question,known);
  }
  if (!keys.some(k=>known[k] && !state.uncovered[k])) return;
  state.uncovered=known;
  state.p1DialogueReady=done(known);
  state.p1Practice=null;
  state.p1History.push({role:'assistant',note:true,content:nextPrompt(known,en)});
}

export async function dimensionReply(body,en,ask){
  const target=next(body.uncovered);
  const local=scaffold(body,target,en);
  if(local) return {...local,uncovered:{...body.uncovered},practice:{id:target,level:Math.max(local.guide.count,body.practice?.level||1)}};
  const out=await dimensionTurn(body,en,ask);
  const key=next(out.uncovered);
  const gained=keys.filter(k=>out.uncovered[k] && !body.uncovered[k]);
  const advanced=gained.length>0;
  const help=needsHelp(body.message);
  const nextStep=nextPrompt(out.uncovered,en);
  const wrongFocus=line=>{
    if (help && key==='physical') return !/黑线|线条|边缘|line|edge/i.test(line);
    if (help && key==='chemical') return !/盐|溶解|salt|dissolv/i.test(line);
    if (help && key==='biological') return !/种类|几种|名字|哪杯|kinds|names|which cup|species/i.test(line);
    if (key==='biological' && advanced && !life.test(line) && !/小居民|种类|数量|有东西在动|living|species|organisms/i.test(line)) return true;
    if(key==='biological' && /证明.*(?:还在|没消失)|盐还在|还会咸|咸不咸|tell.*dissolved|prove.*still there/i.test(line)) return true;
    if(key==='biological')return /盐|咸|搅拌|试纸|酸碱|用.+工具|成分|溶解|溶了|什么工具|salt|stir|pH strip|which tool|what (?:could|would|can) you (?:use|measure)|dissolv/i.test(line) && !/生物|镜下|轮虫|藻|organism|microscope|rotifer/i.test(line);
    if(key==='chemical')return /哪个更清|哪杯更清|哪[个种]感官|哪种工具|能测出|怎么测|测出来|测一下|怎么证明|怎么验证|什么办法|什么方法|怎么判断|用什么测|how (?:would|can|could) you (?:prove|measure|test|check|detect)|what could you (?:measure|use)|which (?:sense|tool|cup is clearer)/i.test(line);
    return false;
  };
  const fallback=out.ready?nextStep:(en?'Try the comparison below. Choose a cup or describe what you notice.':'看下面两杯的对比。可以直接选一杯，也可以写出你发现的差别。');
  finishTurn(out,body,en,{key,advanced,hint:help ? cueFor(key,en) || nextStep : nextStep,closing:nextStep,wrongFocus});
  // When the explanation has already given away the salt example, ask
  // the student to interpret it instead of asking if salt remains.
  if (key==='chemical' && advanced && !out.note && !/[?？]/.test(out.reply) &&
      /盐.{0,24}(?:还在|没有消失|没消失|溶解了)|(?:salt|it).{0,15}(?:is still|still there|dissolved)/i.test(out.reply)) {
    out.explanation=en?'Imagine A started with salt, B with plain water. Both look clear now. Which one contains dissolved salt?':'假如 A 杯加过盐，B 杯没加。搅拌后两杯都清澈，哪杯里有溶解的盐？';
    out.after=true;
    out.practice={id:key,level:1};
  }
  if(!out.ready && advanced && !out.practice && !out.explanation && !/[?？]/.test(out.reply)){
    out.explanation=nextStep;out.after=true;
  }
  if (!out.ready && !advanced && (help || out.guide.count>=2 || out.practice)) {
    out.practice={id:key,level:Math.min(3,Math.max(out.practice?.level||1,out.guide.count,body.practice?.id===key?body.practice.level||1:1))};
    if(!out.guide.action && out.guide.count>=2 && out.note && (help || !asking(body.message)) && !/AI 暂未回复|AI did not respond/.test(out.reply)){
      out.reply=out.guide.count===2?fallback:(en?'The card shows the reasoning. Tap the cup that matches it.':'例题里写了判断依据，点选符合它的那杯就行。');
    }
  }
  return out;
}
