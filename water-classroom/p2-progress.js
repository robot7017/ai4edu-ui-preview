import {guidance, tutorHistory, evidence, cueFor, scaffold, finishTurn, studentIdea, needsHelp, asking, helpCount, guidedRequest, usableText, tutorAnswer} from './dialogue-tools.js?build=mentor3';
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
const outcome = /(?:鱼|虫|数量|数目|生物)(?:明显|可能|变得?|会|很|更)?[少多](?!少)|鱼(?:变得?|会|很|更)?[少多]|(?:看不见|看不到|不见了|没了|不见|没有了)|^(?:很少|很少了|会少|会多|变少了|变化不大|没变|不一定有影响|不一定变少|差不多吧|没差|不变吧|一样|few|same|no difference|a few|about the same)$|变[多少]|减少|增[多加]|降低|下降|死|消失|逃走|游走|离开|存活|缺氧|繁殖|受不了|活不|不变|没.{0,5}(?:影响|变化|差别)|(?:变化|影响|差别).{0,4}(?:小|不大|很少|不明显)|差不多|一样多|(?:更|变得|会|可能|越来越)[多少]|[少多](?:了|一些|一点|很多)|^[少多](?:吧|点)?$|\b(?:die[sd]?|dying|dead|disappear|fewer|less|more|decline|increase|decrease|survive|grow|multiply|leave|swim away|unchanged|no effect|little impact|little effect|(?:no|little) change|the same)\b/i;
const measure = /几种|几条|只数|活动|品种|数量|数目|个数|总数|只数|种类|种数|物种|多样性|密度|比例|多少(?:条|只|个)?|几[只条个种]|活力|活动情况|\b(?:counts?|numbers?|quantity|how many|abundance|density|species|kinds?|types?|diversity|activity)\b/i;
const place = /上游|下游|排污前|排污后|之前的记录|昨天的|前后|没(?:有)?(?:受|被).{0,4}污染|未受影响|\b(?:upstream|downstream|before and after|before the (?:spill|discharge)|control site|unaffected)\b/i;
const check = /^(?:数|数一数|看有几只|看有几条|做记录|数一下|数条数|数个数)$|对照|对比|比较|比一比|采样|数[一了]?数|计数|数一下|数一数|显微镜|观察|记录|检测|测.{0,5}(?:氧|浓度)|(?:数|看|查).{0,6}(?:鱼|虫|种类|数量|多少)|\b(?:compare|count|check|observe|monitor|sample|measure|track|microscope)\b/i;
const stuck = t => needsHelp(t) || unsure.test(t) || /不清楚|不知道|不懂|没听懂|不明白|没想好|不会答|没思路|no idea|don't know/.test(t);
const asksMeasure = /两处|两地|记录什么|数什么|统计什么|比较什么|怎么检验|怎么验证|如何验证|哪个指标|what (?:would|could|will|to)|both sites|how (?:would|could|will) you (?:check|test|compare)/i;

// Read student turns only. The question gives meaning to an elliptical answer
// ("数量", "counts"), but is never counted as the student's observation.
function ideas(value, previous = {}, prompt = '') {
  const idea=evidence(value,previous.prediction?'test':'prediction');
  if(!idea)return {};
  const text = normalize(idea);
  if (stuck(text) || inquiry(idea) || /(?:不|不用|不想|不要|无需|不会|不能|不必|没有|没)(?:去|再)?(?:测|数|比较|观察|采样|记录)|^(?:don't|do not|no need to) (?:count|compare|observe)/.test(text)) return {};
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
  const needsHint=stuck(normalize(studentIdea(message)));
  const question=inquiry(studentIdea(message));
  const both=!!(prediction && compared && (current.prediction || current.test));
  const asksFlow=dilution.test(message) && (question || !current.prediction && !current.test);
  // Give the tutor the actual lesson context, including the student's earlier
  // contribution if it would fall outside the recent exchange. Never turn
  // examples, UI labels or a tutor's words into student messages.
  const repeatHelp=needsHint && helpCount(history)>0;
  const focus = repeatHelp
    ? pick('这次换用一个具体例子，给两个容易做的选择。已经说过的猜想不要再问。','Give a concrete comparison with two choices. Keep the student’s earlier prediction.')
    : question || needsHint
    ? pick('先解答学生刚才的疑问，围绕尚未解决的那一点给一个小提示。','Address the question first and give one clue about the missing idea.')
    : both
    ? pick('已提出猜想和检验办法。先用学生的原话说明怎样的结果能支持猜想，再简短说明生物指示的局限，避免追问已答内容。','A short answer like “counts” names a measurement. Link the measurement to the prediction, explain bioindication and one limitation, then invite the student to the pond simulation.')
    : prediction
    ? pick('沿用学生的猜想，先提出用上游河段作参照，再问两处分别记录什么。不要换生物、换猜想或换情景。','Stay with this prediction. Ask just ONE question about what to record upstream and downstream to test it. Do not ask for another prediction or a species name.')
    : pick('请学生预测鱼或小虫的变化，暂不引入术语。','Ask for a prediction about fish or insects without naming the concept yet.');
  const firstCue=needsHelp(message) ? cueFor(prediction?'test':'prediction',en)+
    (prediction?pick(' 沿用之前提过的动物，不另举例。',' Keep the animal from the previous example.'):
      pick(' 只用昨天的五条鱼作例子，不换生物。',' Use the five fish from yesterday. Do not switch animals.')) : '';
  const recent=tutorHistory(history);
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
    history:[...context.map(({role,content})=>({role,content})),guidance((firstCue||focus)+
      (prediction && !compared ? pick(' 已有预测，不追问品种或原因。只引导选择比较记录，例如数量或种类。',' Prediction recorded. Ask just what to compare, e.g. counts or species.'):'')+
      (both?pick(' 不再提问。',' End with a statement, not a question.'):''))]
  });
  const notice=remote.failure ? pick('AI 暂未回复。','The AI did not respond. ') : '';
  // The model can recognise valid explanations outside the simple vocabulary.
  // Do not let a question, a hint or a lone prediction complete the exercise.
  const different=/有的.+有的|有些.+有些|有的.+另|敏感.*耐|耐.*敏感|some .+others|tolerant.+sensitive|sensitive.+tolerant/i.test(message);
  const interpreted=remote.ready && !needsHint && !question && !asksFlow &&
    (different || (prior.prediction && !current.prediction &&
     /另.{0,3}(?:段|处|河)|昨天|以前|每隔|隔天|几天|一周|定[时点]|跟踪|录像|拍照|\b(?:other site|yesterday|earlier|repeat|photograph|film|daily)\b/i.test(message)));
  const ready=!!(both || (interpreted && prediction && (compared || !different)));
  const note=reply=>({reply:notice+reply,note:true,ready,needsHint});
  const answer=usableText(remote.reply,history,line=>
    /补几个字|我猜小鱼会|finish (?:the|this) sentence/i.test(line) ||
    (!ready && /沙盘|模拟器|simulation|sandbox|下一步|next step|想法完整|ideas are complete/i.test(line)) ||
    (ready && /[?？]/.test(line) && /再说说|会在两处记录什么|what would you record|how would you check/i.test(line)));
  const usable=!!answer;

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
    if (usable) {
      const result={reply:answer,ready:true};
      if (byCount && !/同样长|相同时间|等长|等时|(?:same|equal|identical) (?:amount of )?(?:time|duration|interval)/i.test(answer)) {
        result.explanation=/上游|下游|两处|upstream|downstream|both sites/i.test(answer)
          ? pick('两处观察时长也要相同。','Use the same observation time at both sites.')
          : pick('上游和下游各看一分钟，数同一种生物。','Count the same kind of animal for one minute at each site.');
        result.after=true;
      }
      if(byCount && !/支持|证实|符合|一致|吻合|supports?|consistent/i.test(answer) && /少|减少|fewer|less/i.test(prediction)) {
        result.explanation=(result.explanation||'')+pick('如果下游数量更少，就支持你的猜想，但还不能确定原因。',' A lower downstream count supports your prediction without proving the cause.');
        result.after=true;
      }
      if (!/生物指示|bioindicat|biological indicator/i.test(answer)) {
        result.explanation=(result.explanation||'')+pick('用生物的变化了解环境，叫生物指示。',' Using changes in living things to learn about the environment is bioindication.');
        result.after=true;
      }
      return result;
    }
    if (byCount) return note(countNote(prediction,en));
    return note(pick('从生物的变化寻找环境线索，这就是生物指示。单凭一次观察还不能确定原因。试试下方沙盘，看看不同环境下有哪些生物。','Changes in living things can tell us about their environment. This is bioindication. One observation cannot tell us the cause. Try the pond simulation below.'));
  }
  if (usable) {
    const result={reply:answer,ready:false,needsHint};
    if (prediction && !compared && !question && !/[?？]/.test(answer)) {
      result.explanation=pick('要检验这个猜想，你想在两处分别记录什么？','What would you record at both sites to test your prediction?');
      result.after=true;
    }
    return result;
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
  if (repeatHelp && !compared) {
    if (prediction) return note(pick('试着给记录表加一列。你想记“小虫有几只”，还是“小虫有几种”？','Add a column to your notes. Would you record how many insects, or how many kinds?'));
    return note(pick('昨天同一处能看到 5 条鱼。今天如果有鱼游走了，再去数，你觉得会比 5 条少，还是一样多？','Yesterday five fish were visible. If some swam away, would you expect fewer than five today, or the same number?'));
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
  const text = normalize(evidence(body.message,'reflection'));
  const history = Array.isArray(body.history) ? body.history : [];
  const last = role => normalize([...history].reverse().find(turn => turn?.role === role)?.content);
  const pick = (zh, english) => en ? english : zh;
  const second = Number(body.step_index) === 2;
  if (!text || stuck(text) || asking(studentIdea(body.message)) || decision === 'hint') {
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

function textHasEvidence(text) {
  return /只|仅|还要|除非|太少|未见|不够|无法|可能|因为|污染|水质|环境|指标|不同|依据|不能|原因|代表|干净|判断|because|might|evidence|enough|quality|clean|pollut|depend|only|need|means?/i.test(text);
}
// The two questions decide navigation. They are not a substitute for feedback.
async function scenarioTurn(body, en, ask) {
  if (body.mode === 'part2_intro') return riverReply(body,en,ask);
  const {message,history=[]}=body;
  const second=body.step_index===2;
  const help=stuck(normalize(studentIdea(message)));
  const question=asking(message);
  const intent=part2Reply(body,en);
  const pick=(zh,english)=>en?english:zh;
  const topic=second ? pick('池塘①的生物少，能断定干净吗？','Do low counts in pond ① imply clean water?')
    : pick('池塘③的生物多，能断定水质好吗？','Do high counts in pond ③ imply good water quality?');
  const affirmative=!question && !help && /^(?:(?:我觉得|我认为|应该|当然|肯定|一定|i think )*(?:能|可以|是|是的|对|没错|能确定|会|能说明|yes|sure|definitely|yeah|it does|it can))(?:[的吧啊呀]?)(?:$|[,，。 ]|因为|说明|断定|证明)/.test(normalize(message));
  const correction=second
    ? pick('池塘①只看一滴可能漏掉生物，污染也可能让它们减少。','In pond ① one drop may miss organisms. Pollution could also reduce their numbers.')
    : pick('池塘③的总数可能几乎全来自一种藻，其他种类却很少。','In pond ③ one alga can account for almost the entire count, even if other kinds are scarce.');
  const goal=topic+pick('只谈池塘的观察记录，不讨论品尝或饮用。',' Discuss pond observations only. No tasting or drinking scenarios.')+(affirmative
    ? pick('单凭数量不能确定。用反例说明这点，不要附和或复述原答案。不追加问题。','The count alone is inconclusive. Explain the counterexample without agreeing with or echoing the answer. No questions.')+correction
    : help || question
    ? pick('只谈当前这一问。',' Stay with this question.')
    : intent?.ready
    ? pick('回应学生，简短收束，不另加任务。',' Respond briefly and wrap up without further tasks.')
    : intent?.step_index===2 ? pick('接受简短判断。用反例点评后问池塘①。',' Accept a short judgement. Discuss a counterexample, then ask about pond ①.')
    : pick('回应学生的想法，最多问一个小问题。',' Respond to the idea with at most one question.'));
  const focus=second?'sparse':'crowded';
  const action=help ? (en?' Use this comparison. End with the same yes/no judgement. ':' 请只用这个例子，问题必须能用“能”或“不一定”回答。')+cueFor(focus,en):'';
  // Keep the earlier pond out of the response to a short judgement.
  // The displayed conversation and substantive follow-ups retain all turns.
  const boundary=second ? history.findLastIndex(t=>t.guide?.key==='sparse' && !t.guide.count) : -1;
  const request=boundary>=0 && !question ? {...body,history:history.slice(boundary+1)} : body;
  const remote=await ask(guidedRequest(request,en,goal+action,true));
  const modelAdvance=!help && !question && textHasEvidence(message) && (remote.ready || (!second && remote.step_index===2));
  const decision=intent || part2Reply(body,en,modelAdvance?'advance':'hint');
  const move=!second && decision.step_index===2;
  const nextPond=/池塘[①1一]|(?:生物|数量|看到).{0,5}(?:很少|极少|没看到)|(?:没|未|没有)看到|什么都没|pond [①1]|very few|low count|nothing (?:is )?(?:alive|visible|moving)|(?:see|saw) nothing|no organisms/i;
  const counter=second ? /漏|没碰|恰好|取样|采样|消毒|毒|污染|缺氧|不适合|miss|happen|sampl|pollut|oxygen|toxi|disinfect/i
    : /藻|单一|一种|几种|少数|种类|耐污|alga|species|one kind|few kinds/i;
  const text=usableText(remote.reply,history,line=>{
    if(!question && second && /池塘[③3三]|总数多|数量多|同一种藻|藻华|(?:99|100) 个|pond [③3]|one alga|high count/i.test(line) && !counter.test(line))return true;
    if(affirmative && (/[?？]/.test(line) ||
      /^\s*[“"「*]*(?:能|可以|确实能|是的|正确|答对|完全正确|没错|说得对|对[，,。！!]|你的判断是对的|yes\b|sure\b|correct\b|exactly\b|right\b|it (?:can|does)\b)/i.test(line) ||
      /(?:[多少]|就|当然|一定|肯定)(?:能|可以|足以)(?:证明|判断|确定|断定|说明)|足以说明|(?:this|that|it) proves/i.test(line)))return true;
    if(/单凭数量不能确定。用反例|用反例说明这点|不追加问题|不要附和|explain the counterexample|echoing the answer/i.test(line))return true;
    if (/would you (?:rather )?(?:drink|taste)|try (?:drinking|tasting)|更愿意喝|你(?:会|敢|想)喝|尝一尝/i.test(line)) return true;
    if (!decision.ready && /(?:点击|进入|前往|接着看|去看|解锁).{0,9}(?:下一|第.?3|图鉴|课堂样本)|field guide|move on to|open the samples/i.test(line)) return true;
    if (move && !decision.ready && /[?？]/.test(line) && !nextPond.test(line)) return true;
    if (!second && !move && nextPond.test(line) && /[?？]/.test(line)) return true;
    return false;
  });
  const example=second
    ? pick('同样只看到一只小虫，可能是水里本来就少，也可能是别的原因。凭这个数字能确定水干净吗？','Only one insect is visible. Several conditions could explain that. Does that count prove the water is clean?')
    : pick('一滴水里有 100 个生物，假如 99 个都是同一种藻，光看总数能判断水质吗？','Imagine 99 of 100 organisms are one kind of alga. Is the total enough to judge water quality?');
  const followup=second
    ? pick('只看一个视野，也许恰好漏掉了小虫。能凭这个视野断定整池水都干净吗？','One field of view could miss the insects. Does it tell us the whole pond is clean?')
    : pick('假如池塘③只有一种藻大量增加，其他生物却越来越少，总数还能代表水质吗？','If one alga multiplies while other species decline in pond ③, can the total alone tell you about water quality?');
  const clue=question && !help
    ? (second ? pick('看见的少，可能是环境不适合它们，也可能是取样时漏掉了。单看数量够吗？','You might miss some organisms, or the water might not support them. Is the count enough?')
              : pick('同样是 100 个，有可能全是一种，也可能有很多种。只看总数能分辨这两种情况吗？','The same 100 individuals might belong to one species or to many. Can the total tell you which?'))
    : helpCount(history)>0 ? followup : example;
  if(affirmative && (move || decision.ready)){
    const next=second || decision.ready
      ? pick('把数量和种类一起看。接着去看看课堂样本。','Compare both counts and kinds, then explore the specimens.')
      : pick('再看池塘①。一滴里只找到一只小虫，能确定整池水都干净吗？','Now consider pond ①. Does one insect in a drop prove that the pond is clean?');
    const reason=second
      ? pick('还不能确定。一滴水可能刚好漏掉小虫，污染也可能让生物减少。','Not necessarily. One drop can miss the insects, and pollution can also reduce their numbers.')
      : pick('还不能确定。100 个生物中可能有 99 个都是同一种藻，总数看不出其他种类是否减少。','Not necessarily. If 99 out of 100 are the same alga, the total hides declines in other kinds.');
    const useful=text && counter.test(text) && /不能|不一定|未必|不够|不足|不代表|不等于|可能|也许|不说明|不表示|并非|不证明|无法|not|can.t|cannot|may|might|could|inconclusive/i.test(text);
    const feedback=tutorAnswer(remote,useful?text:'',reason,en);
    return {...decision,...feedback,needsHint:false,explanation:next,after:true};
  }
  const fallback=(!move && !decision.ready && (question || help)) ? clue : decision.reply;
  const out={...decision,...tutorAnswer(remote,text,fallback,en),needsHint:!decision.ready && !move};
  if (move && !decision.ready && text && !nextPond.test(text)) {
    out.explanation=pick('再看池塘①。只看到很少的生物，能断定水干净吗？','Now consider pond ①. Do very few organisms prove that the water is clean?');
    out.after=true;
  }
  return out;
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
        history.push({role:'assistant', note:true, content:answer.reply});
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

export async function scenarioReply(body,en,ask){
  const intro=body.mode==='part2_intro';
  const focus=intro ? (riverState(body.history||[]).prediction?'test':'prediction') : body.step_index===2?'sparse':'crowded';
  const local=scaffold(body,focus,en);
  if(local) return intro ? local : {...local,step_index:body.step_index||1};
  const out=await scenarioTurn(body,en,ask);
  const t=(zh,eng)=>en?eng:zh;
  if(body.mode==='part2_intro'){
    const history=body.history||[];
    const before=riverState(history);
    const after=riverState([...history,{role:'user',content:body.message}]);
    const key=after.prediction?'test':'prediction';
    const advanced=!!((!before.prediction && after.prediction)||(!before.test && after.test));
    const hint=key==='test'
      ? t('预测有了。上游和下游各看一分钟，你会记录数量还是种类？','You have a prediction. Watch each site for a minute. Would you record counts or species?')
      : t('昨天这里能看到 5 条鱼，今天你预计更多、更少，还是差不多？','Yesterday there were five fish. Would you expect more, fewer, or about the same today?');
    const closing=after.metric && /数量|数目|几只|几条|count|number/i.test(after.test)
      ? countNote(after.prediction,en)
      : t('你已经给出了预测和检验办法。用生物的变化了解环境，叫生物指示。单次观察不能确定原因。','You have a prediction and a way to test it. Using organisms as environmental clues is called bioindication. A single observation cannot establish the cause.');
    // If the entire response is another question, give the worked link
    // between this student's prediction and their test, not a generic footer.
    if(out.ready && !out.note && !usableText(out.reply,[],line=>/[?？]/.test(line))) {
      delete out.explanation;
    }
    finishTurn(out,body,en,{key,advanced,hint,closing,wrongFocus:line=>needsHelp(body.message)
      ? key==='test' ? !/记录|数量|种类|数一数|record|count|species/i.test(line) : !/多|少|变化|会变|几条|more|few|same|change|how many/i.test(line)
      : key==='test'
      ? /(?:fewer|more) what|少的是哪|多的是哪/i.test(line) || (/哪.{0,3}(类|种)|(?:少|多)的是什么|会(?:变|更)?[多少]|what (?:species|kind)|which (?:fish|insect|kind|species)|more or fewer/i.test(line) && !/记录|比较|统计|数一数|compare|record|count/i.test(line))
      : !!after.test && /如何验证|怎么检验|怎么验证|如何检验|怎么比较|记录什么|how (?:would|could) you (?:test|check)/i.test(line)});
    if(!out.ready && advanced && !/[?？]/.test(out.reply+(out.explanation||''))){
      out.explanation=hint;out.after=true;
    }
    return out;
  }
  const move=body.step_index!==2 && out.step_index===2;
  const key=out.step_index===2?'sparse':'crowded';
  const hint=key==='sparse'
    ? t('一滴里只找到一只小虫，能确定整池水都干净吗？','If a drop contains one insect, does that prove the whole pond is clean?')
    : t('100 个生物里，99 个都是同一种藻。总数多就能确定水质好吗？','Imagine 99 of 100 organisms are one kind of alga. Does that total prove good water quality?');
  const closing=t('生物少也可能是取样时漏掉了。把数量和种类放在一起看，再去认识课堂样本。','A low count can reflect what the sample missed. Compare both counts and kinds, then explore the specimens.');
  finishTurn(out,body,en,{key,advanced:move,hint,closing,wrongFocus:line=>
    (key==='sparse' && /池塘[③3三]|pond [③3]|总数多|高密度|high count/i.test(line)) ||
    !/水质|干净|清洁|水好|水.*健康|清澈|好水|clean|quality|health|safe|good water/i.test(line) ||
    /还是|哪种|哪一|几种|what (?:kind|type)|which |how many/i.test(line)});
  if(!out.ready && !out.note && !/[?？]/.test(out.reply+(out.explanation||'')) && !out.needsHint){
    out.explanation=hint;out.after=true;
  }
  return out;
}
