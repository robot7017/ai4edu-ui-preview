// Handle clear, short classroom answers here. Let the tutor interpret other free text.
function normalize(value) {
  return String(value ?? '').normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ').trim().replace(/[。.!?~…]+$/u, '').trim();
}

const unsure = /^(?:嗯+|哦+|好的?|知道了|不知道|不清楚|没想好|不懂|不会答|不确定|随便|不知道怎么说|提示|ok(?:ay)?|h+m+|idk|i (?:don't know|am not sure)|not sure|help|hint)$/;
const life = /生物|物种|种类|种群|多样性|群落|鱼|藻|虫|细菌|浮游|小虾|\b(?:organisms?|species|fish|algae|bacteria|microbes?|diversity|plankton|animals?|plants?)\b/;
const change = /变[多少]|增加|减少|降低|下降|死|消失|逃走|游走|离开|活下来|存活|缺氧|繁殖|受影响|变化|改变|\b(?:die[sd]?|dying|dead|disappear|fewer|less|more|decline|increase|decrease|survive|change|grow|multiply|leave|swim away)\b/;
const compare = /比较|对比|对照|比一比|观察|数一数|检测|记录|显微镜|上下游|排污前后|\b(?:compare|count|check|observe|track|microscope|upstream|downstream|before and after)\b/;

function introAnswer(text, previous) {
  // A short prediction can refer directly to the organisms in the opening question.
  if (/^(?:我猜|我觉得|它们|他们|有些|数量|种类|可能|会|都|有的|一些|就)*(?:死(?:亡|掉|了|光)?|中毒|被毒死|逃走|游走|消失|缺氧|活不下去|[变更]?[多少]|增加|减少|下降|繁殖)(?:一[点些]|了|吧|的)?$/.test(text)) return true;
  if (/^(?:(?:some|they|many|there) )*(?:(?:may|might|could|will|would|be) )*(?:die|die off|swim away|disappear|leave|increase|decrease|fewer|more|less|survive)$/.test(text)) return true;
  if (life.test(text) && (change.test(text) || compare.test(text) || /耐污|敏感种|pollution.tolerant/.test(text))) return true;
  if (compare.test(text) && /水样|前后|上游|下游|数量|采样|显微镜观察|sample|before and after|upstream|downstream/.test(text)) return true;
  return life.test(previous) && /^(?:会变化|会改变|会受影响|数量|种类|用显微镜|和上游比|change|their numbers|upstream|under a microscope)$/.test(text);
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
  if (body?.mode !== 'part2_intro' && body?.mode !== 'part2_reflection') return null;
  const text = normalize(body.message);
  const history = Array.isArray(body.history) ? body.history : [];
  const last = role => normalize([...history].reverse().find(turn => turn?.role === role)?.content);
  const pick = (zh, english) => en ? english : zh;
  const intro = body.mode === 'part2_intro';
  const second = Number(body.step_index) === 2;
  if (!text || unsure.test(text) || decision === 'hint') {
    const hint = intro
      ? pick('想想河里的鱼或小虫。它们可能有什么变化？', 'What might happen to the fish or tiny animals in the river?')
      : second
        ? pick('想想池塘①。只看到很少的生物，能确定水干净吗？', 'Think of pond ①. Do very few organisms prove the water is clean?')
        : pick('看看池塘③。生物数量多，就能确定水质好吗？', 'Look at pond ③. Does a high count prove the water is healthy?');
    const repeat = last('assistant') === normalize(hint);
    if (intro) return {ready:false, reply:repeat ? pick('补几个字就好。“我猜小鱼会……”', 'Try finishing “I think the fish might…”') : hint};
    return {ready:false, step_index:second ? 2 : 1, reply:repeat ? pick('先说说你觉得能不能。', 'Start with a yes or no.') : hint};
  }
  if (intro) {
    if (decision !== 'advance' && !introAnswer(text, last('user'))) return null;
    return {ready:true, reply:pick('水里的生物发生变化，能为我们提供水质线索。这叫生物指示。去沙盘看看吧。', 'Changes in river life can give clues about water quality. These organisms are bioindicators. Compare the ponds in the simulation.')};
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
    reply:pick('池塘①里，毒物也会让生物减少。判断水质还要看有哪些生物、各有多少。接着看看图鉴吧。', 'In pond ①, toxins can reduce the count. Check which organisms are present as well as how many. Open the field guide next.')
  };
}

// A failed or vague model follow-up must not turn the two reflections into a
// separate discussion of sampling gear. Offer a small, explicit choice instead.
export async function scenarioReply(body, en, ask) {
  const local = part2Reply(body,en);
  if (local) return local;
  const remote = await ask();
  const intro = body.mode === 'part2_intro';
  const advance = remote.ready || (!intro && body.step_index === 1 && remote.step_index === 2);
  return part2Reply(body,en,advance ? 'advance' : 'hint');
}

// Offer short editable answers only after a stalled turn. Do not submit for
// the student, or replace a draft they have already started typing.
export function showShortAnswers(form, visible, en) {
  form.querySelector('[data-short-answers]')?.remove();
  if (!visible || form.hidden) return;
  const intro = form.id === 'p2-intro-form';
  const choices = intro
    ? (en ? ['There may be fewer', 'There may be more'] : ['可能变少', '可能变多'])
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
  if (!state.p2SandboxUnlocked) state.p2SandboxUnlocked=replay(state.p2IntroHistory,'part2_intro');
  if (state.p2SandboxExplored && !state.p2ReflectDone && replay(state.p2ReflectHistory,'part2_reflection')) {
    state.p2ReflectDone = true;
    state.p2ReflectStep = 2;
  }
}
