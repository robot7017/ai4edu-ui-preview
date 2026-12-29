// Only the student's own answer can earn progress. A clarification is still
// a real turn, and the student should see the tutor's response to it.
const flat = s => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/[‘’]/g,"'").replace(/[\s，,。.!?~…]+$/gu,'').trim();
export function needsHelp(value) {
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
  const context={role:'assistant',content:(en?'Teaching goal. ':'本轮教学目标。')+goal+' '+cue};
  // While students are still exploring, keep the last actual question
  // beside their short reply. A closing turn instead needs the wrap-up cue.
  const recent=h.slice(-7);
  return {...body,history:wrapUp ? [...recent,context] : [context,...recent]};
}

// A wrong transition in one sentence must not erase a useful explanation.
// Preserve original punctuation and wording. Never attribute a local hint to AI.
export function usableText(reply,history=[],conflict=()=>false){
  if (typeof reply!=='string') return '';
  const text=reply.trim();
  const parts=text.match(/[^。！？!?\n]+(?:[。！？!?]+|\n+|$)|[。！？!?\n]+/gu)||[];
  const sentences=parts.flatMap(s=>s.replace(/\.\s+(?=[A-Z])/g,'.\n').split('\n'));
  const kept=sentences.filter(s=>!conflict(s));
  const result=kept.length===sentences.length ? text : kept.join(' ').replace(/([。？！]) +/g,'$1').trim();
  const last=history.slice(-4).some(t=>t.role==='assistant' && flat(t.content)===flat(result));
  return last?'':result;
}
export function tutorAnswer(remote,text,fallback,en){
  if (text) return {reply:text,note:false};
  const notice=remote?.failure?(en?'The AI did not respond. ':'AI 暂未回复。'):'';
  return {reply:notice+fallback,note:true};
}
