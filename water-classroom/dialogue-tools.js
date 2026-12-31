// Only the student's own answer can earn progress. A clarification is still
// a real turn, and the student should see the tutor's response to it.
const flat = s => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/[‘’]/g,"'").replace(/[\s，,。.!?~…]+$/gu,'').trim();
export function needsHelp(value) {
  if (/^(?:(?:我|也|还|是|真|的|完全|有点|实在|依然|仍然|根本|这[题个])*(?:没(?:有)?(?:想法|想好|思路|懂|明白|看明白|听明白|理解)|想不(?:出来?|到)|看不懂|听不懂|不(?:知道|会|明白|清楚|理解|确定|懂)(?:啊|呀|呢|哎|咋办|该?怎么(?:回答|说|做|选|办|写))?|卡住了?|能给个提示吗|换个(?:例子|说法)|不会做)|(?:i )?(?:still |really )*(?:don'?t (?:know|understand|get it)|have no (?:idea|clue)|not sure|no clue|no idea|idk|confused|i'm stuck)(?: what to (?:say|do|choose))?|help me|another hint|give me a hint|can you give me a hint)$/.test(flat(value))) return true;
  return /^(?:啊+|嗯+|哦+|随便|随便选的?|想不出来?|不知道咋说|不(?:晓得|知道|清楚|明白|会|懂|确定)|没(?:有)?(?:想好|思路|头绪|看懂|听懂)|不会答|提示|猜的|(?:能不能)?给(?:我)?(?:个|点)?(?:例子|提示)|no idea|no clue|dunno|idk|i[ '’]?m not sure|not sure|i (?:don'?t|do not) (?:know|understand|get it)|help|hint|i give up)(?:啊|呀|呢|吧|了|诶|哦|啊啊|怎么[说回答做写选]+)?$/i
    .test(flat(value).replace(/^(?:我也?|还是|真的?|也|完全|就|仍然|实在|也还|一点也|still |i still |i really )+/,'').replace(/^(?:still |really )?(don'?t |do not )/,'i $1'));
}
export function asking(value) {
  const s=flat(value);
  if (/^(?:我们|我)?(?:能不能|可不可以|可以|要不要|不如)(?:用|测|数|比较|试|观察|找|看)|^(?:can|could|should) (?:we|i) (?:test|measure|count|compare|look for|observe)/.test(s)) return false;
  return /[?？]\s*$/.test(value) || /(?:什么|啥意思|是啥|怎么|为何|为啥|如何|哪种|哪个|哪类|请问|解释一下|(?:吗|呢|么)[呀啊]?$)|^(?:why|how|what|when|which|where|can|could|is|are|does|do|would|please explain|tell me)\b/.test(s);
}
export function helpCount(history){
  let n=0;
  for (const t of history || []) if (t.role==='user') n=needsHelp(t.content)?n+1:0;
  return n;
}

// Send teaching guidance as context, never as a student's words. The gateway
// keeps eight messages. Leave the student's spelling and chat record intact.
export function guidedRequest(body,en,goal,wrapUp=false) {
  const h=(body.history||[]).filter(t=>!['连接提示','Connection tip'].includes(t.provider));
  const help=needsHelp(body.message);
  const cue=help ? (helpCount(h)
    ? (en?'Give a different, concrete comparison with two choices. Do not repeat the question.':'换一个具体的对比例子，给两个可选方向，别重复上一问。')
    : (en?'Offer one small hint from the scene, without crediting it to the student.':'从眼前的情景给一个能动手想的小提示，不替学生作答。'))
    : asking(body.message) ? (en?'Answer the question first. A question earns no credit.':'先正面回答学生的问题，提问本身不算作答。') : '';
  const rule=en?'Never suggest tasting samples. Answer a direct question first. Use at most two short sentences. ':'不建议品尝水样。学生有疑问先解释，用一两句短话。';
  const repeatedAsk=!help && asking(body.message) &&
    flat(h.filter(t=>t.role==='user').at(-1)?.content)===flat(body.message);
  const retry=repeatedAsk?(en?' Try a different example and use simpler words.':'换个例子，用更简单的话解释。'):'';
  const context={role:'assistant',content:(en?'Teaching goal. ':'本轮教学目标。')+rule+goal+' '+cue+retry};
  // While students are still exploring, keep the last actual question
  // beside their short reply. A closing turn instead needs the wrap-up cue.
  const recent=h.slice(-7).map(({role,content})=>({role,content}));
  return {...body,history:wrapUp ? [...recent,context] : [context,...recent]};
}

// A wrong transition in one sentence must not erase a useful explanation.
// Preserve original punctuation and wording. Never attribute a local hint to AI.
export function usableText(reply,history=[],conflict=()=>false){
  if (typeof reply!=='string') return '';
  const text=reply.trim();
  const parts=text.match(/[^。！？!?\n]+(?:[。！？!?]+|\n+|$)|[。！？!?\n]+/gu)||[];
  const sentences=parts.flatMap(s=>s.replace(/\.\s+(?=[A-Z])/g,'.\n').split('\n'));
  const kept=sentences.filter(s=>!unsafe(s) && !conflict(s));
  const result=kept.length===sentences.length ? text : kept.join(' ').replace(/([。？！]) +/g,'$1').trim();
  const last=history.slice(-4).some(t=>t.role==='assistant' && flat(t.content)===flat(result));
  return last?'':result;
}
export function tutorAnswer(remote,text,fallback,en){
  if (text) return {reply:text,note:false};
  const notice=remote?.failure?(en?'The AI did not respond. ':'AI 暂未回复。'):'';
  return {reply:notice+fallback,note:true};
}

// Keep a small amount of instructional state on the local transcript, scoped
// to the current task. Neither hints nor repetitions complete any task.
export function lastGuide(history=[]) {
  for(let i=history.length-1;i>=0;i--){
    const turn=history[i];
    if(turn.role==='user') break;
    if(turn.guide) return turn.guide;
  }
  return {};
}
export function studentIdea(raw) {
  const text=String(raw||'').trim();
  const parts=text.split(/(?:[,，。；;]?\s*(?:但是|不过|但|可是|\bbut\b)\s*|[,，。；;]\s*)/i);
  if(parts.length<2 || !needsHelp(parts[0]))return text;
  const rest=parts.slice(1).join('，').trim();
  return rest||text;
}
function unsafe(line) {
  return /尝(?!试)|用舌|喝(?:起来|一|点|水|下|哪|吗)|(?:哪[个种些]|其他|别的|什么)感官.{0,18}(?:盐|咸)|咸淡|\b(?:tast(?:e|ing|es)|sip|drink(?:ing)?)\b/i.test(line)
    && !/不要|不用|无需|不能|不必|不可|严禁|别|不[能可]以|避免|never|avoid|without|do not|don.t|shouldn.t|must not|unsafe/i.test(line);
}
export function repeatedQuestion(line,history=[]) {
  const norm=s=>flat(s).replace(/[^a-z0-9\u3400-\u9fff]/g,'');
  const grams=s=>new Set(Array.from(s.slice(1),(_,i)=>s.slice(i,i+2)));
  const a=norm(line);
  if(!a)return false;
  const x=grams(a);
  return history.filter(t=>t.role==='assistant').slice(-4).some(t=>
    (t.content.match(/[^。！？!?\n]+[?？]/g)||[]).some(prev=>{
      const b=norm(prev);
      if(a===b)return true;
      if(Math.min(a.length,b.length)<6)return false;
      const y=grams(b);
      const shared=[...x].filter(pair=>y.has(pair)).length;
      return 2*shared/(x.size+y.size)>=0.68;
    }));
}
// Keep explanations and the student's question in the conversation. Remove
// only stale prompts, extra questions, and requests after the form closes.
export function finishTurn(out,body,en,{key,advanced=false,hint,closing,wrongFocus=()=>false}) {
  const history=body.history||[],last=lastGuide(history);
  const help=needsHelp(body.message);
  const query=asking(body.message)&&!help;
  const repeated=history.filter(t=>t.role==='user').at(-1);
  const same=!!repeated && (flat(repeated.content)===flat(body.message) || (help && needsHelp(repeated.content)));
  const count=out.ready||advanced||query ? 0 : Math.min(3,Math.max(same?2:1,1+(last.key===key?last.count||0:0)));
  out.guide={key,count};
  const atEnd=out.ready && (body.mode!=='part4_design' || !query);
  const blocked=count>=2 && !query;
  let seen=false, removed=false;
  const revise=line=>{
    if(!/[?？]/.test(line)) return false;
    const givesChoice=count===2 && /还是|或者|或者说| or /i.test(line);
    if(atEnd || (!query && ((blocked&&!givesChoice)||wrongFocus(line)||repeatedQuestion(line,history))) || seen) {
      removed=true;return true;
    }
    seen=true;return false;
  };
  const reply=usableText(out.reply,[],revise);
  const explanation=out.explanation && usableText(out.explanation,[],revise);
  if(explanation)out.explanation=explanation;
  else delete out.explanation;
  const bridge=en?'Use the choices below to try a different approach. You can edit your answer.':'换个办法，看看下面的选项。选一句最接近你想法的，再改成自己的话。';
  const extra=atEnd?closing:blocked && body.mode!=='part1_dimensions'?bridge:hint;
  if(!reply){
    out.reply=explanation||extra;
    out.note=true;
    delete out.explanation;
  } else {
    out.reply=reply;
    if(removed && !seen && !explanation && extra && !out.note && !blocked){
      out.explanation=extra;
      out.after=true;
    }
  }
  if (!out.ready && !advanced && !query) out.needsHint=true;
  if (atEnd && !out.note && /^(嗯+|好|对|是的|没错|很好|棒|好吧|ok|good|yes|right|exactly|correct|well done)$/i.test(flat(out.reply))) {
    out.reply=out.explanation||closing;delete out.explanation;out.note=true;
  }
  if (blocked && body.mode!=='part1_dimensions' && out.note && !/AI 暂未回复|AI did not respond/.test(out.reply)) {
    if(!seen || count>=3) out.reply=count===2?bridge:(en?'Use one option below, then send it to continue.':'点选下方的一项，然后发送，就可以继续。');
  }
  return out;
}

// Keep short replies in context. A clear change of subject is a cue to
// reorient, even if it contains words like "more", "count" or "colour".
export function aside(value) {
  const text=studentIdea(value);
  if (/水样|水质|河[里水中道]|池塘|上游|下游|显微|画面|镜下|生物|溶解|水[里中]|[AB甲乙]杯|藻|轮虫|草履虫|小虫|鱼|\b(water|pond|river|organisms?|fish|algae|rotifers?|microscope|sample|slide|image|video(?! games?)|frames?|insects?)\b/i.test(text)) return false;
  return /打球|看球|球赛|篮球|足球|球场|球员|比分|进球|球迷|运动员|看比赛|打游戏|玩游戏|王者荣耀|作业答案|讲个笑话|披萨|奶茶|汉堡|吃什么|午饭|晚饭|早饭|午餐|晚餐|电影|追星|追剧|上网课|放学|几点下课|\b(?:basketball|soccer|football|players?|spectators?|fans at|video games?|pizza|burger|lunch|dinner|breakfast|movie|milk tea|tell me a joke)\b/i.test(text);
}

const prompts={
  physical:[
    ['只看两条黑线，先找出边缘更清楚的那条。','Compare just the edges of the two black lines. Find the sharper one.'],
    ['试着用手遮住一边，再换另一边。点线条更清楚的那杯。','Cover one cup, then the other. Choose the one with the sharper line.'],
    ['例题中 A 的线能看清，B 的线有些模糊。认同这个判断就点「选 A」，也可以写自己的发现。','A has the sharp line and B has the blurry one. Choose A if you agree, or describe what you noticed.']
  ],
  chemical:[
    ['先看哪杯加过盐。搅拌时，有人把盐拿走吗？','Find the cup that started with salt. Was anything taken out?'],
    ['想象两杯水都晒干了。选杯底可能留下盐的那杯。','Imagine both cups drying out. Choose the one that could leave salt behind.'],
    ['A 里加过盐，搅拌只是让它溶解了。看懂后点「选 A」，或用一句话说盐去了哪里。','The salt in A dissolved. Choose A when ready, or say where the salt went.']
  ],
  biological:[
    ['先不看数字，找一找哪杯多了一种名字。','Ignore the numbers. Find the cup with an extra name.'],
    ['两杯各有 8 只。只找“草履虫”这三个字，再选种类更多的那杯。','Each cup has eight organisms. Find the paramecia, then pick the cup with more kinds.'],
    ['A 只有轮虫，B 还有草履虫。认同 B 种类更多就点「选 B」。','A has only rotifers. B also has paramecia. Choose B if you agree it has more kinds.']
  ],
  prediction:[
    ['昨天这里有 5 条鱼。今天在原地再看，你猜会多、少，还是差不多？','There were five fish yesterday. Today, would you expect more, fewer or about the same?'],
    ['可以先猜，不用猜准。点下面最像你想法的一句，改好再发送。','A prediction can be wrong. Pick the closest option, edit it and send it.'],
    ['如果两条鱼游走，5 条会变成 3 条。这是一个例子。你预计河里的鱼会怎样？选一句发出来。','If two of five fish left, three would remain. That is one possibility. Pick and send your prediction.']
  ],
  test:[
    ['保留刚才的预测。上、下游各看一分钟，你会在表格里记什么？','Keep your prediction. Watch each site for a minute. What would you record?'],
    ['想比较几只，就选数量。想比较有哪几种，就选种类。选一项再发送。','Choose counts for “how many” or species for “which kinds”. Send one choice.'],
    ['试着给观察表的第一列起个名字，比如“小鱼条数”。也可以选下方的记录方法。','Name a column in your table, for example “fish count”, or choose a method below.']
  ],
  crowded:[
    ['如果有 100 个生物，99 个是同一种藻，只靠总数能确定水质好吗？','If 99 out of 100 organisms are the same alga, does a high count prove good water quality?'],
    ['同样是 100 个，可能全是一种，也可能有十种。只凭总数能下结论吗？选一个判断。','One kind or ten kinds can give the same total. Can that total settle it? Pick a judgement.'],
    ['总数看不出种类是否单一。如果你觉得还要看种类，选「不一定」再发送。','The total hides the mix of species. If you need that information, choose “Not necessarily” and send it.']
  ],
  sparse:[
    ['只看一滴，可能刚好错过小虫。没看见就能说明水干净吗？','A drop might miss the insects. Does seeing none prove the water is clean?'],
    ['一滴里没看到，不代表下一滴也没有。选一项说明你能不能确定水很干净。','The next drop might be different. Choose whether the first drop proves the water is clean.'],
    ['如果换一滴就可能得到不同结果，就还不能确定。认同的话可选「不一定」再发送。','If a second drop could change your judgement, you are not sure yet. Choose “Not necessarily” if you agree.']
  ],
  target_organisms:[
    ['只选一个想找的目标。会伸缩的轮虫和像小船的羽纹硅藻，你更好奇哪一个？','Pick one target. A stretching rotifer or a boat-shaped diatom?'],
    ['不用先判断哪里多。点一个感兴趣的生物名称，发送后再做猜想。','Choose a name below and send it. You can make a prediction afterwards.'],
    ['可以先借用课堂样本练习。选一个名字再发送，或直接在任务卡第一栏写下目标。','Start with a class specimen. Send a name or enter your choice in the first field.']
  ],
  prediction_plan:[
    ['想象只看一个视野。你猜会看到一群、几只，还是暂时看不到？','Picture one field of view. Would you expect a group, a few, or none?'],
    ['先不解释原因。选一个最接近你猜想的数量或现象，再发送。','Choose and send your best guess about numbers or movement. The reason can wait.'],
    ['“可能看不到”也是可检验的猜想。选一句，或在任务卡第二栏写自己的预测。','“None” is a testable prediction too. Choose a phrase or edit the second field.']
  ],
  reasoning:[
    ['回到选好的位置，找一条和你的猜想有关的线索，比如光照或水流。','Find one clue at your site that could explain your guess, such as light or flow.'],
    ['只需用几个字描述这个点位。下方有两条备选线索，挑符合的再发。','Describe this site in a few words. Choose a clue below only if it fits.'],
    ['把“因为这里……”补完。也可以在任务卡第三栏填一条到现场要核对的线索。','Finish “because here…” or add a clue to check on site in the third field.']
  ]
};
export function cueFor(key,en,level=1) {
  return prompts[key]?.[Math.min(level,3)-1][Number(en)] || '';
}

// The first request for help goes to the teacher. On subsequent misses,
// change the task, not the wording of the same question. No credit is earned.
export function scaffold(body,key,en) {
  if (!key || !body.message || body.fromPracticeButton) return;
  const h=body.history||[], prior=lastGuide(h);
  const count=prior.key===key ? prior.count||0 : 0;
  const unrelated=aside(body.message);
  const help=needsHelp(body.message);
  const repeated=count>0 && !asking(body.message) && flat(h.filter(t=>t.role==='user').at(-1)?.content)===flat(body.message);
  if (!unrelated && !(help && count) && !repeated) return;
  const level=Math.min(count+1,3);
  const id=body.mode==='part4_design' && key==='prediction'?'prediction_plan':key;
  const lead=unrelated && level===1 ? (en?'Back to the water sample. ':'先回到水样。') : '';
  return {ready:false,needsHint:true,note:true,guide:{key,count:level,action:true},reply:lead+cueFor(id,en,level)};
}

// Once the worked example is visible, another identical request should
// bring the student to the actual choices, not append the same chat bubble.
export function focusChoice(form,history,msg,key) {
  // A completed plan needs review, not another round of blanks.
  if (!key && form.id==='p4-chat-form' && (needsHelp(msg)||aside(msg))) {
    const next=document.querySelector('#protocol-steps-host input:enabled:not(:checked)') ||
      (document.getElementById('p4-guide-bar')?.dataset.complete==='true'
        ? document.getElementById('to-lab') : document.getElementById('p4-lock-verify-btn'));
    if (!next || next.disabled || next.closest('[hidden]')) return false;
    form.querySelector('input').value='';
    next.focus({preventScroll:true});
    next.scrollIntoView({block:'center',behavior:'smooth'});
    return true;
  }
  const prev=lastGuide(history);
  if(!prev.action || prev.count<3 || !key || key!==prev.key)return false;
  const same=!asking(msg) && flat(history.filter(t=>t.role==='user').at(-1)?.content)===flat(msg);
  if(!same && !needsHelp(msg) && !aside(msg))return false;
  const options=form.querySelector('details.mentor-options');
  if (options) options.open=true;
  const choice=form.querySelector('.example-pick, .mentor-options button');
  if (!choice || choice.disabled) return false;
  form.querySelector('input').value='';
  choice.focus({preventScroll:true});
  choice.scrollIntoView({block:'center',behavior:'smooth'});
  const notice=form.querySelector('.example-action, .mentor-options [role="status"]');
  if(notice)notice.textContent=document.documentElement.lang.startsWith('en')
    ?'Try a choice here. You can still ask a specific question.'
    :'试试这里的选项。有具体疑问也可以直接问。';
  return true;
}
