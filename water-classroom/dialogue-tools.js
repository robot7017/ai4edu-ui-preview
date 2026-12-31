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
  const context={role:'assistant',content:(en?'Teaching goal. ':'本轮教学目标。')+rule+goal+' '+cue};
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
  const count=out.ready||advanced ? 0 : Math.min(3,Math.max(same?2:1,1+(last.key===key?last.count||0:0)));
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
