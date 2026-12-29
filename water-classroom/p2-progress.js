// Handle clear, short classroom answers here. Let the tutor interpret other free text.
function normalize(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ').trim().replace(/[。.!?~…]+$/u, '').trim();
}

const unsure = /^(?:嗯+|哦+|好的?|知道了|不知道|不清楚|没想好|不懂|不会答|不确定|随便|不知道怎么说|提示|ok(?:ay)?|h+m+|idk|i (?:don't know|am not sure)|not sure|help|hint)$/;
// A question about what happened must be answered before asking for
// evidence. Keep questions in the conversation, out of the progress check.
function inquiry(value) {
  const text=normalize(value);
  if (/^(?:我们可以|我想|我会|可以试试|要不要|能不能|不如|可不可以|could we |can we |what if we )(?:观察|数|比较|对比|采样|测|取|compare|measure|count|sample|observe)/i.test(text)) return false;
  return /[?？]\s*$|[吗么]\s*[呀啊呢。！]*$/.test(value.trim()) ||
    /为什么|是不是|难道|什么意思|啥意思|是什么|是啥|指什么|有啥用|有什么用|是指|怎么数|啥叫|什么叫|为啥|如何|怎么才|怎么判断|怎么确定|会有什[么麼]影响|怎么(做|知道|看|找|测|比较)|^(?:如果.+呢|那.+呢|到底|请问|什么|怎么|为啥)|^(?:what|how|why|who|when|where|can|could|is|are|isn't|aren't|does|doesn't|won't|wouldn't|would|but won't|but wouldn't|but isn't|but doesn't)\b/.test(text);
}

const dilution = /稀释|冲[走掉淡散]|流[走掉]|冲刷|水流很快|被带走|dilut|wash(?:ed|es|ing)? (?:[\w-]+ ){0,4}(?:away|out)|flush|flow(?:ed|s)? (?:away|out)|swept away/i;
const outcome = /变[多少]|减少|增[多加]|降低|下降|死|消失|逃走|游走|离开|存活|缺氧|繁殖|受不了|活不|不变|没.{0,5}(?:影响|变化|差别)|(?:变化|影响|差别).{0,4}(?:小|不大|很少|不明显)|差不多|一样多|(?:更|变得|会|可能|越来越)[多少]|[少多](?:了|一些|一点|很多)|^[少多](?:吧|点)?$|\b(?:die[sd]?|dying|dead|disappear|fewer|less|more|decline|increase|decrease|survive|grow|multiply|leave|swim away|unchanged|no effect|little impact|little effect|(?:no|little) change|the same)\b/i;
const measure = /数量|数目|个数|总数|只数|种类|种数|物种|多样性|密度|比例|多少(?:条|只|个)?|几[只条个种]|活力|活动情况|\b(?:counts?|numbers?|quantity|how many|abundance|density|species|kinds?|types?|diversity|activity)\b/i;
const place = /上游|下游|排污前|排污后|之前的记录|昨天的|前后|没(?:有)?(?:受|被).{0,4}污染|未受影响|\b(?:upstream|downstream|before and after|before the (?:spill|discharge)|control site|unaffected)\b/i;
const check = /对照|对比|比较|比一比|采样|数[一了]?数|计数|数一下|数一数|显微镜|观察|记录|检测|测.{0,5}(?:氧|浓度)|(?:数|看|查).{0,6}(?:鱼|虫|种类|数量|多少)|\b(?:compare|count|check|observe|monitor|sample|measure|track|microscope)\b/i;
const stuck = t => unsure.test(t) || /不清楚|不知道|不懂|没听懂|不明白|没想好|不会答|没思路|no idea|don't know/.test(t);
const asksMeasure = /两处|两地|记录什么|数什么|统计什么|比较什么|怎么检验|怎么验证|如何验证|哪个指标|what (?:would|could|will|to)|both sites|how (?:would|could|will) you (?:check|test|compare)/i;

// Read student turns only. The question gives meaning to an elliptical answer
// ("数量", "counts"), but is never counted as the student's observation.
function ideas(value, previous = {}, prompt = '') {
  const text = normalize(value);
  if (stuck(text) || inquiry(value) || /(?:不|不用|不想|不要|无需|不会|不能|不必|没有|没)(?:去|再)?(?:测|数|比较|观察|采样|记录)|^(?:don't|do not|no need to) (?:count|compare|observe)/.test(text)) return {};
  const prediction = outcome.test(text.replace(/多少/g,''));
  const metric = measure.test(text);
  const brief = metric && !prediction && (previous.prediction || asksMeasure.test(prompt))
    && !/不一定|无关|没用|不重要|不看|不记录|没关系|不算|irrelevant|doesn't matter/.test(text);
  const test = place.test(text) || check.test(text) || !!brief;
  return {prediction, test, metric:metric && test};
}
function riverState(history) {
  const progress = {prediction:'',test:'',metric:false,prompt:''};
  for (const t of history) {
    if (t.role === 'assistant') { progress.prompt = t.content; continue; }
    if (t.role !== 'user') continue;
    const idea = ideas(t.content,progress,progress.prompt);
    if (idea.prediction) progress.prediction = t.content;
    if (idea.test) progress.test = t.content;
    if (idea.metric) progress.metric = true;
  }
  return progress;
}

function fairCount(prediction,en) {
  const t=normalize(prediction);
  const less=/变少|减少|更少|少了|会少|^少|fewer|less|decreas|declin/.test(t);
  const more=/变多|增加|增多|更多|多了|会多|^多|more|increas/.test(t);
  const direction=less&&!more ? (en?'fewer':'更少') : more&&!less ? (en?'more':'更多') : '';
  if(en) return 'Count the same kind of animal in similar stretches upstream and downstream for the same time. ' +
    (direction ? 'Finding '+direction+' downstream would support your prediction, though flow also matters.' : 'Flow can also affect counts.');
  return '在上、下游选相似的河段，用同样长的时间数同一种生物。' +
    (direction ? '如果下游的数量'+direction+'，就符合你的预测。不过，流速也会影响结果。' : '水流快慢也会影响数量。');
}

function countNote(prediction,en) {
  return fairCount(prediction,en) + (en
    ? ' Using organisms as clues about their environment is called bioindication.'
    : '像这样借生物的变化了解环境，就是生物指示。');
}

async function riverReply(body,en,ask) {
  const {history=[],message}=body;
  const pick=(zh,english)=>en?english:zh;
  const previous=history.filter(t=>t.role==='user').map(t=>t.content);
  const prior=riverState(history);
  const current=ideas(message,prior,prior.prompt);
  const prediction=current.prediction ? message : prior.prediction;
  const compared=current.test || !!prior.test;
  const needsHint=stuck(normalize(message));
  const question=inquiry(message);
  const both=!!(prediction && compared && (current.prediction || current.test));
  const asksFlow=dilution.test(message) && (question || !current.prediction && !current.test);
  // Give the tutor the actual lesson context, including the student's earlier
  // contribution if it would fall outside the recent exchange. Never turn
  // examples, UI labels or a tutor's words into student messages.
  const focus = question || needsHint
    ? pick('先解答学生刚才的疑问，围绕尚未解决的那一点给一个小提示。','Address the question first and give one clue about the missing idea.')
    : both
    ? pick('已提出猜想和检验办法。先用学生的原话说明怎样的结果能支持猜想，再简短说明生物指示的局限，避免追问已答内容。','A short answer like “counts” names a measurement. Link the measurement to the prediction, explain bioindication and one limitation, then invite the student to the pond simulation.')
    : prediction
    ? pick('沿用学生的猜想，先提出用上游河段作参照，再问两处分别记录什么。不要换生物、换猜想或换情景。','Stay with this prediction. Ask just ONE question about what to record upstream and downstream to test it. Do not ask for another prediction or a species name.')
    : pick('请学生预测鱼或小虫的变化，暂不引入术语。','Ask for a prediction about fish or insects without naming the concept yet.');
  const recent=history.filter(t=>!['连接提示','Connection tip'].includes(t.provider));
  // The classroom gateway accepts eight turns, including the lesson focus.
  const context=recent.slice(-5);
  for (const statement of new Set([prior.test,prior.prediction])) {
    if (!statement || context.some(t=>t.role==='user' && t.content===statement)) continue;
    const original=recent.find(t=>t.role==='user' && t.content===statement);
    if (original) context.unshift(original);
  }
  // Label bare English measurements for the API. The transcript keeps
  // exactly what was typed, including the student's punctuation.
  const shortMetric=en && current.metric && prior.prediction &&
    /^(?:counts?|numbers?|quantity|abundance|density|species|types?|diversity|activity)$/i.test(normalize(message));
  const remote=await ask({...body,
    message:shortMetric ? 'Observation to record: “'+message+'”' : message,
    history:[...context,{role:'assistant',content:(en?'Teacher guidance for this turn. ':'本轮教学目标。')+focus}]
  });
  const answer=remote.reply?.trim() || '';
  const repeated=history.slice(-4).some(t=>t.role==='assistant' && normalize(t.content)===normalize(answer));
  const notice=remote.failure ? pick('AI 暂未回复。','The AI did not respond. ') : '';
  const advancing=/沙盘|模拟器|simulation|sandbox|下一步|next step/i.test(answer);
  // The model can recognise valid explanations outside the simple vocabulary.
  // Do not let a question, a hint or a lone prediction complete the exercise.
  const different=/有的.+有的|有些.+有些|有的.+另|敏感.*耐|耐.*敏感|some .+others|tolerant.+sensitive|sensitive.+tolerant/i.test(message);
  const interpreted=remote.ready && !needsHint && !question && !asksFlow &&
    (different || (prior.prediction && !current.prediction &&
     /另.{0,3}(?:段|处|河)|昨天|以前|每隔|隔天|几天|一周|定[时点]|跟踪|录像|拍照|\b(?:other site|yesterday|earlier|repeat|photograph|film|daily)\b/i.test(message)));
  const ready=!!(both || interpreted);
  const note=reply=>({reply:notice+reply,note:true,ready,needsHint});
  const usable=answer && !repeated && (ready || !(advancing||remote.ready)) &&
    !/补几个字|我猜小鱼会|finish (?:the|this) sentence/i.test(answer);

  // A quick dilution is a valid counter-hypothesis, including on a follow-up.
  if (asksFlow) {
    const again=previous.some(t=>dilution.test(t));
    // A time scale cannot be inferred from the story alone.
    const fixedRate=/稀释(?:是|总是|一定|肯定|必然|只会|只可能|都会|需要)?(?:慢慢|很慢|很快|很久|瞬间|立刻)|(?:一定|肯定|必然|都会)(?:很快|马上|立刻)被?稀释|dilution (?:always |must |is always |is )(?:slow|fast|instant|immediate|takes)|must (?:quickly|slowly) dilute/i;
    const safeFlow=usable && !fixedRate.test(answer) && !/必然导致|必然会|肯定会|一定会|certain to harm|will definitely|must be harmed/i.test(answer);
    const explains=/(?:浓度|变稀|稀释.{0,6}(?:降低|减少|流速|水量)|冲淡前|水量|流速|接触|停留|暴露|耗氧|消耗.{0,6}氧|恢复|concentration|expos|duration|recover|lower|reduces?|consum\w* oxygen)/i.test(answer);
    const qualifies=/可能|不一定|未必|取决于|要看|如果|也许|不代表|不能保证|不等于|不意味着|may|might|could|depends|not necessarily|can |doesn.t/i.test(answer);
    if (safeFlow && explains && qualifies && (!again || !/先减少|哪类.{0,4}先|which.{0,20}first/i.test(answer))) {
      return {reply:answer,ready:false,needsHint:false};
    }
    if (safeFlow && /[?？]/.test(answer) && /冲淡|稀释|流走|接触|dilut|wash|expos/i.test(answer) &&
        !/肯定|必定|一定会|会先受影响|will definitely|must be|一定有|always/i.test(answer)) {
      const explanation=again
        ? pick('稀释得快，影响可能很小。还要看冲淡前接触了多久。','Rapid dilution may mean little impact. Exposure time before dilution also matters.')
        : pick('水流可以降低浓度。影响有多大，还要看鱼先前接触了多久。','Flow can reduce the concentration. The effect also depends on how long the fish were exposed.');
      return {ready:false,explanation,reply:answer};
    }
    if (again) return note(pick(
      '有可能。水流和混合情况会影响稀释速度，稀释得快，影响可能很小。如果鱼先前已经游走，水一变清，它们就会立刻回来吗？',
      'Yes. Dilution depends on flow and mixing. With rapid dilution the effect could be small. Would fish that moved away necessarily return as soon as the water cleared?'));
    return note(pick(
      '水流能把污水冲淡。鱼在这之前可能已经接触过污水，影响大小要看浓度和接触时间。你会去哪两处看看鱼有没有变少？',
      'Flow can dilute the wastewater. Fish may already have been exposed. The effect depends on concentration and time. Where could you compare fish counts?'));
  }
  if (ready) {
    const byCount = (current.metric || prior.metric) &&
      /数量|数目|总数|个数|只数|几只|几条|多少|counts?|numbers?|quantity|how many|abundance/i.test(current.metric ? message : prior.test);
    if (usable && remote.ready && !/[?？]/.test(answer)) {
      const result={reply:answer,ready:true};
      if (byCount && !/相同|同样|等长|等时|same|equal|identical/i.test(answer)) {
        result.explanation=fairCount(prediction,en);
        result.after=true;
      }
      return result;
    }
    if (byCount) return note(countNote(prediction,en));
    return note(pick('从生物的变化寻找环境线索，这就是生物指示。单凭一次观察还不能确定原因。试试下方沙盘，看看不同环境下有哪些生物。','Changes in living things can tell us about their environment. This is bioindication. One observation cannot tell us the cause. Try the pond simulation below.'));
  }
  if (usable && (question || needsHint || !current.prediction || /[?？]/.test(answer))) {
    return {reply:answer,ready:false,needsHint};
  }
  if (question && !needsHint) {
    if (remote.failure) throw remote.failure;
    if (/对照|参照|比较|上下游|control|reference|compare|upstream/i.test(message)) return note(pick(
      '上游还没流过这个排放口，可以当作参照。两处尽量选水深、流速相近的河段。你想比较哪种生物的什么特征？',
      'Water upstream has not passed this outlet. Choose stretches with similar depth and flow. What would you compare about the animals?'));
    if (/为什么.{0,8}(?:少|死)|缺氧|why.*(?:fewer|die)|oxygen/i.test(message)) return note(pick(
      '分解有机物会消耗水中的氧，怕缺氧的小虫可能离开。即使水又清了，它们也未必马上回来。你想用什么记录检验这个猜想？',
      'As organic matter breaks down, oxygen can fall. Sensitive animals may move away and take time to return. How could you check?'));
    return note(pick('水变清时，鱼和小虫可能已经离开，也可能没受什么影响。你想比较哪些观察记录？','The water may look clear after animals have moved away, or they may be unaffected. What observations could you compare?'));
  }
  if (prediction && !compared) {
    if (asksMeasure.test(prior.prompt)) return note(pick(
      '例如，两处各看一分钟，记下看到几只小虫。除了数量，你也可以选自己想比较的特征。你准备记哪一项？',
      'For example, watch each site for a minute and count the insects. What would you record about them?'));
    return note(pick('找一段没流入污水的河道作参照。要检验你的猜想，你会在两处记录什么？','Take an upstream stretch as a reference. What would you record at both sites to test your prediction?'));
  }
  if (compared) return note(pick('有了比较的办法。你预计两处的鱼和小虫会有什么差别？','You have a way to compare sites. How might the fish or insects differ?'));
  if (remote.failure && !needsHint) throw remote.failure;
  return note(pick('先挑鱼或小虫中的一种。和昨晚相比，你觉得今天在原地还能看到差不多的数量吗？','Choose fish or insects. Would you expect to see as many there today as last night?'));
}

export function renderRiverGuide(state,en) {
  const form=document.getElementById('p2-intro-form');
  const {prediction,test}=riverState(state.p2IntroHistory);
  const checking=!!prediction && !test;
  const pick=(zh,english)=>en?english:zh;
  form.dataset.focus=checking?'test':'prediction';
  form.querySelector('label').textContent=checking ? pick('你会怎样验证？','How would you check?') : pick('你的问题或推测','Your question or prediction');
  form.querySelector('input').placeholder=checking ? pick('可以只写想记录的内容，或和哪里比…','What would you record or compare?') : pick('说说你的想法，也可以直接提问…','Share a prediction or ask a question…');
  document.getElementById('p2-guide-text').textContent=checking
    ? pick('已经有了猜想。再想想，观察什么能帮你判断它对不对？','You have a prediction. What observation would help you test it?')
    : test ? pick('已经有了检验办法。你预计会看到什么变化？','You have a test. What change do you expect?')
    : pick('先猜一猜鱼或小虫会怎样，再想想怎么找证据。可以分几句话说。','Predict what might happen to the fish or insects, then suggest a way to check. Short answers are fine.');
}

// Both yes and no are genuine attempts. Respond to a misconception with a
// counterexample, then advance. A bare acknowledgement is not a judgement.
function judgement(text) {
  const first = text.replace(/^(?:我认为|我觉得|我想|i think |probably )/, '')
    .split(/[,。.!?]|因为|可能是|\b(?:because|but|since)\b/)[0].trim();
  return /^(?:也|并|当然|应该|其实)?(?:是的?|能|会|可以|对|肯定|一定|当然|不|否|不对|不一定|未必|不见得|不是|不行|不能|不可能|不会|不可以|不能确定|不能说明|说不准|看情况)(?:啊|吧|的|呀)?$/.test(first)
    || /^(?:也|并)?(?:未必|不一定|不能(?:说明|证明|确定|断定)|不代表)(?:是|水质|水|更|很|就|一定)*(?:好水|好|干净|清洁|健康)$/.test(first)
    || /^(?:yes|yeah|yep|no|nope|always|never|not really|not necessarily|not always|it depends|depends|i don't think so|it (?:does|doesn't|does not|can|can't))$/.test(first);
}

const general = /(?:还要|得|需要|要|结合|取决于).{0,6}(?:种类|物种|比例|多样性|溶解氧|环境)|(?:不能|不可|不该|不能够).{0,5}(?:数量|多少|总数)|(?:数量|总数|多少).{0,6}(?:不够|不能|不代表|不足|没法)|\b(?:counts?|numbers?) alone\b|\b(?:look at|depends on|check|consider) (?:the )?(?:species|types|diversity|kinds|oxygen)\b/;
const crowded = /富营养|氮磷|营养过剩|藻华|水华|藻.{0,3}(?:疯长|爆发|暴增)|耐污|单一物种|(?:一种|同一|只有|全是).{0,5}(?:生物|藻|种)|(?:种类|多样性).{0,3}[少低]|缺氧|\b(?:blooms?|eutrophication|low diversity|one (?:kind|species)|too many nutrients|low oxygen|pollution.tolerant)\b/;
const sparse = /毒物|有毒|太毒|中毒|消毒|死[亡掉光了]|活不了|无法生存|污染严重|污染太重|缺氧|(?:取样|采样|视野|调焦).{0,6}(?:误差|不够|不对|太少|问题|偏差)|\b(?:toxic|toxins?|poison(?:ed)?|dead|died|killed|disinfectant|sampling error|missed them|too polluted)\b/;

function explicitComparison(text, fewer) {
  const level = fewer ? /(?:少|低|没看到|没有生物|空空|\b(?:few(?:er)?|less|low|no organisms)\b)/ : /(?:多|高|密密麻麻|\b(?:more|many|high|higher|crowded)\b)/;
  return text.split(/[,。.!?]|但|而|\b(?:but|and)\b/).some(part => level.test(part.replace(/种类[很太更]?[少多]|多样性[很太更]?[高低]/g,'')) &&
    /(?:未必|不一定|不代表|不等于|说明|就是|一定|越|代表|不见得).{0,7}(?:水质|好|干净|清洁|健康|差|脏)|\b(?:means?|prove[s]?|always|necessarily|guarantee[s]?)\b.{0,20}\b(?:clean(?:er)?|healthy|better|good|safe|bad|dirty)\b/.test(part));
}

export function part2Reply(body, en = false, decision = 'local') {
  if (body?.mode !== 'part2_reflection') return null;
  const text = normalize(body.message);
  const history = Array.isArray(body.history) ? body.history : [];
  const last = role => normalize([...history].reverse().find(turn => turn?.role === role)?.content);
  const pick = (zh, english) => en ? english : zh;
  const second = Number(body.step_index) === 2;
  if (!text || unsure.test(text) || decision === 'hint') {
    const hint = second
        ? pick('想想池塘①。只看到很少的生物，能确定水干净吗？', 'Think of pond ①. Do very few organisms prove the water is clean?')
        : pick('看看池塘③。生物数量多，就能确定水质好吗？', 'Look at pond ③. Does a high count prove the water is healthy?');
    const repeat = last('assistant') === normalize(hint);
    return {ready:false, step_index:second ? 2 : 1, reply:repeat ? pick('先说说你觉得能不能。', 'Start with a yes or no.') : hint};
  }
  const answered = explicitComparison(text, second);
  const both = !second && answered && explicitComparison(text, true);
  if (decision !== 'advance' && !answered && !judgement(text) && !general.test(text) && !(second ? sparse : crowded).test(text)) return null;
  if (!second && !both) return {
    ready:false, step_index:2,
    reply:pick('池塘③里少数几种生物就能挤满视野。那池塘①里的生物很少，能断定水很干净吗？', 'A few species can crowd the view in pond ③. In pond ① we saw very few organisms. Does that prove the water is clean?')
  };
  return {
    ready:true, step_index:2,
    reply:pick('池塘①里，毒物也会让生物减少。判断水质还要看有哪些生物、各有多少。接着看看课堂样本吧。', 'In pond ①, toxins can reduce the count. Check which organisms are present as well as how many. Explore the classroom samples next.')
  };
}

// A failed or vague model follow-up must not turn the two reflections into a
// separate discussion of sampling gear. Offer a small, explicit choice instead.
export async function scenarioReply(body, en, ask) {
  if (body.mode === 'part2_intro') return riverReply(body,en,ask);
  const local = part2Reply(body,en);
  if (local) return local;
  const remote = await ask();
  const advance = remote.ready || (body.step_index === 1 && remote.step_index === 2);
  return part2Reply(body,en,advance ? 'advance' : 'hint');
}

// Offer short editable answers only after a stalled turn. Do not submit for
// the student, or replace a draft they have already started typing.
export function showShortAnswers(form, visible, en) {
  form.querySelector('[data-short-answers]')?.remove();
  if (!visible || form.hidden) return;
  const intro = form.id === 'p2-intro-form';
  const choices = intro && form.dataset.focus==='test'
    ? (en ? ['Count the animals', 'Compare species', 'Compare with upstream'] : ['记录数量', '比较种类', '和上游比'])
    : intro
    ? (en ? ['There may be fewer', 'There may be more', 'There may be little change'] : ['可能变少', '可能变多', '可能没什么变化'])
    : (en ? ['Yes', 'Not necessarily'] : ['能', '不一定']);
  const box = document.createElement('div');
  box.className = 'action-bar';
  box.dataset.shortAnswers = '';
  const field = form.querySelector('input');
  for (const text of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn-ghost';
    button.textContent = text;
    button.addEventListener('click', () => {
      if (field.readOnly) return;
      if (!field.value.trim()) {
        field.value = text;
        field.dispatchEvent(new Event('input', {bubbles:true}));
      }
      field.focus();
    });
    box.append(button);
  }
  form.prepend(box);
}

export function recoverScenario(state,en) {
  // Only repair a stranded exchange that ends in the obsolete canned hint.
  // Keep student answers intact and never resend saved chats on page load.
  const intro=state.p2IntroHistory || [];
  const tail=intro[intro.length-1];
  if (!state.p2SandboxUnlocked && tail?.role==='assistant' && tail.note &&
      /^(?:设想一只小虫在水变清前就离开了|Imagine an insect leaving before the water clears)/.test(tail.content)) {
    const {prediction,test,metric}=riverState(intro);
    if (prediction && test && metric && /数量|个数|数目|多少|几只|counts?|numbers?|quantity|abundance/i.test(test)) {
      intro[intro.length-1]={role:'assistant',note:true,content:countNote(prediction,en)};
      state.p2SandboxUnlocked=true;
      state.p2NeedsHint=false;
    }
  }
  const replay = (history, mode) => {
    let step = 1;
    for (const [index, turn] of history.entries()) {
      if (turn.role !== 'user') continue;
      const answer = part2Reply({mode, history:history.slice(0,index), step_index:step, message:turn.content}, en);
      if (answer?.ready) {
        history.push({role:'assistant', provider:'Dr. Pipette', content:answer.reply});
        return true;
      }
      if (answer?.step_index === 2) step=2;
    }
    return false;
  };
  if (state.p2SandboxExplored && !state.p2ReflectDone && replay(state.p2ReflectHistory,'part2_reflection')) {
    state.p2ReflectDone = true;
    state.p2ReflectStep = 2;
  }
}
