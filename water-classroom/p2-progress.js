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
    /为什么|是不是|难道|什么意思|啥意思|会有什[么麼]影响|怎么(做|知道|看|找|测|比较)|^(?:如果.+呢|那.+呢|到底|请问|什么|怎么|为啥)|^(?:what|how|why|who|when|where|can|could|is|are|isn't|aren't|does|doesn't|won't|wouldn't|would|but won't|but wouldn't|but isn't|but doesn't)\b/.test(text);
}

const dilution = /稀释|冲[走掉淡散]|流[走掉]|冲刷|水流很快|被带走|dilut|wash(?:ed|es|ing)? (?:[\w-]+ ){0,4}(?:away|out)|flush|flow(?:ed|s)? (?:away|out)|swept away/i;
const outcome = /变[多少]|减少|增[多加]|降低|下降|死|消失|逃走|游走|离开|存活|缺氧|繁殖|受不了|少了|多了|少一些|多一些|活不|不变|没.{0,5}(?:影响|变化|差别)|(?:变化|影响|差别).{0,4}(?:小|不大|很少|不明显)|差不多|一样多|\b(?:die[sd]?|dying|dead|disappear|fewer|less|more|decline|increase|decrease|survive|grow|multiply|leave|swim away|unchanged|no effect|little impact|little effect|(?:no|little) change|the same)\b/i;
const evidence = /上游|下游|排污前|排污后|前后|对照|对比|比较|比一比|采样|数数|数一数|计数|数一下|显微镜|观察|记录|检测|测.{0,5}(?:氧|浓度)|(?:数|看|查).{0,6}(?:鱼|虫|种类|数量|多少)|\b(?:compare|count|check|observe|monitor|sample|measure|track|microscope|upstream|downstream|before and after|control site)\b/i;
function ideas(value) {
  const text=normalize(value);
  if (unsure.test(text) || inquiry(value) || /不清楚|不知道|不懂|没想好|no idea|don't know/.test(text)) return {};
  return {prediction:outcome.test(text),test:evidence.test(text)};
}

async function riverReply(body,en,ask) {
  const {history,message}=body;
  const pick=(zh,english)=>en?english:zh;
  const previous=history.filter(t=>t.role==='user').map(t=>t.content);
  const current=ideas(message);
  const past=previous.map(ideas);
  const predicted=current.prediction || past.some(t=>t.prediction);
  const compared=current.test || past.some(t=>t.test);
  const ready=!!((current.prediction || current.test) && predicted && compared);
  const needsHint=unsure.test(normalize(message));
  const remote=await ask({...body,history:history.slice(-8)});
  const answer=remote.reply?.trim() || '';
  const repeated=history.slice(-4).some(t=>t.role==='assistant' && t.content===answer);
  const notice=remote.failure ? pick('AI 暂未回复。','The AI did not respond. ') : '';
  const note=reply=>({reply:notice+reply,note:true,ready,needsHint});
  const advancing=/沙盘|模拟器|simulation|sandbox|下一步|next step/i.test(answer);
  const usable=answer && !repeated && !(!ready && (advancing||remote.ready));

  // Do not imply that a pulse must leave a detectable effect. A quick
  // dilution is a valid counter-hypothesis, even on a follow-up turn.
  const asksFlow=dilution.test(message) && (inquiry(message)||!current.prediction && !current.test);
  if (asksFlow) {
    const again=previous.some(t=>dilution.test(t));
    // A time scale cannot be inferred from the story alone.
    const fixedRate=/稀释(?:是|总是|一定|肯定|必然|只会|只可能|都会|需要)?(?:慢慢|很慢|很快|很久|瞬间|立刻)|(?:一定|肯定|必然|都会)(?:很快|马上|立刻)被?稀释|dilution (?:always |must |is always |is )(?:slow|fast|instant|immediate|takes)|must (?:quickly|slowly) dilute/i;
    const safeFlow=usable && !/补几个字|我猜小鱼会|finish (?:the|this) sentence/i.test(answer) && !fixedRate.test(answer) && !/必然导致|必然会|肯定会|一定会|certain to harm|will definitely|must be harmed/i.test(answer);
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
    if (usable && remote.ready && !/[?？]/.test(answer)) return {reply:answer,ready};
    return note(pick('你有了猜想，也提出了检验办法。用水里生物的变化了解环境，叫生物指示。接下来去沙盘看看，这种判断有哪些局限。','You have a prediction and a way to check it. Using changes in living things to assess the environment is called bioindication. Explore its limits in the pond simulation.'));
  }
  if (current.prediction && !compared && (!usable || !evidence.test(answer))) {
    const lead=usable && answer.match(/^[^。.!?？]+[。.!]/)?.[0];
    if (lead && /可能|未必|可以|might|could|may|plausible|possible/i.test(lead)) {
      return {ready:false,reply:lead,explanation:pick('找一段没流入污水的河道作参照。你会在两处记录什么？','Use an upstream stretch as a reference. What would you record at both sites?'),after:true};
    }
    return note(pick(
    '要检验这个猜想，可以找一段没流入污水的河道作参照。你会在两处记录什么？',
    'Use a stretch of the river above the discharge as a reference. What would you record at both sites to check your prediction?'));
  }
  if (usable) return {reply:answer,ready:false,needsHint};
  if (current.test && !predicted) return note(pick('有了比较的办法。你预计两处的鱼和小虫会有什么差别？','You have a way to compare sites. How might the fish or insects differ?'));
  if (remote.failure && !needsHint) throw remote.failure;
  return note(pick(
    '设想一只小虫在水变清前就离开了。第二天回到同一处，你觉得会看到什么？',
    'Imagine an insect leaving before the water clears. What might you find at the same spot the next morning?'));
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
  const choices = intro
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
