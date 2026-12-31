// Only the student's own answer can earn progress. A clarification is still
// a real turn, and the student should see the tutor's response to it.
const flat = s => String(s || '').normalize('NFKC').toLowerCase()
  .replace(/[‘’]/g,"'").replace(/[\s，,。.!?~…]+$/gu,'').trim();
export function needsHelp(value) {
  const simple=flat(value).replace(/^(?:我也?|就是|也|真[的心]?|完全|一点[儿都也]*|还[是]?|仍然|实在|根本|依然|真的|这[题个]|有点|太)+/,'');
  if(/^(?:没(?:有|啥|什么)?(?:想法|头绪|思路|方向|看懂|搞懂|听懂|想出来|看出来)|不(?:太)?(?:知道|晓得|清楚|明白|会|懂|确定)|想不出来?|看不出来?|没办法|答不上来|无从下手|搞不懂|不会答|不知道该选哪个|不会回答|猜不出来|给点提示|能再提示一下吗)(?:怎么(?:回答|答|做|选|写|说|记录)|了|呀|啊|呢|诶|吧|哦|啦|哎|嘛|咋办)*$/.test(simple))return true;
  if(/^(?:(?:i|i'm|am|really|still|just) )*(?:have no (?:idea|clue)|no (?:idea|clue)|not sure|don't know|do not know|don't understand|do not understand|can't tell|can't figure it out|lost|confused|stuck)(?: (?:at all|what to (?:say|answer|do)|how to answer|either))?$/.test(flat(value)))return true;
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

// The classroom gateway accepts only user and assistant roles. Keep
// non-dialogue context delimited, and exclude redirections from AI memory.
export const guidance=text=>({role:'assistant',content:'<guide>'+text+'</guide>'});
export function publicReply(raw){
  if(typeof raw!=='string')return '';
  return raw.replace(/<guide>[^]*?(?:<\/guide>|$)/gi,'')
    .split(/(?:\*\*)?(?:本轮教学目标|本轮教学指令|教学指令[。:：]|系统提示词?[。:：]|学生有疑问先解释|不建议品尝水样。学生|先正面回答学生的问题|从眼前的情景给一个能动手想的小提示|问试纸就解释酸碱|先回应学生刚说的观察|学生刚入门。若问|请回应这个点位和学生|已提出猜想和检验办法|先解答学生刚才的疑问|只围绕这个还没说清|不替学生作答|教学目标[：:]|(?:teacher guidance for this turn|teaching goal|system prompt|instructions for the tutor)[.：:]|never suggest tasting samples|answer a direct question first|use at most two short sentences|follow the last observation|students may not know test strips|respond to this site and the student|<\/?guide>)/i)[0].trim();
}
export function tutorHistory(history=[]){
  return history.filter((t,i)=>!['连接提示','Connection tip'].includes(t.provider)
    && !t.guide?.redirect && !(t.role==='user' && history[i+1]?.guide?.redirect))
    .map(t=>t.role==='assistant'?{...t,content:publicReply(t.content)}:t).filter(t=>t.content);
}

// Send teaching guidance as context, never as a student's words. The gateway
// keeps eight messages. Leave the student's spelling and chat record intact.
export function guidedRequest(body,en,goal,wrapUp=false) {
  const h=tutorHistory(body.history);
  const help=needsHelp(body.message);
  const cue=help ? (helpCount(h)
    ? (en?'Give a different, concrete comparison with two choices. Do not repeat the question.':'换一个具体的对比例子，给两个可选方向，别重复上一问。')
    : (en?'Offer one small hint from the scene, without crediting it to the student.':'从眼前的情景给一个能动手想的小提示，不替学生作答。'))
    : asking(body.message) ? (en?'Answer the question first. A question earns no credit.':'先正面回答学生的问题，提问本身不算作答。') : '';
  const rule=en?'Never suggest tasting samples. Answer a direct question first. Use at most two short sentences. ':'不建议品尝水样。学生有疑问先解释，用一两句短话。';
  const repeatedAsk=!help && asking(body.message) &&
    flat(h.filter(t=>t.role==='user').at(-1)?.content)===flat(body.message);
  const retry=repeatedAsk?(en?' Try a different example and use simpler words.':'换个例子，用更简单的话解释。'):'';
  const context=guidance(rule+goal+' '+cue+retry);
  // While students are still exploring, keep the last actual question
  // beside their short reply. A closing turn instead needs the wrap-up cue.
  const recent=h.slice(-7).map(({role,content})=>({role,content}));
  return {...body,history:wrapUp ? [...recent,context] : [context,...recent]};
}

// A wrong transition in one sentence must not erase a useful explanation.
// Preserve original punctuation and wording. Never attribute a local hint to AI.
export function usableText(reply,history=[],conflict=()=>false){
  if (typeof reply!=='string') return '';
  const text=publicReply(reply);
  if (!text) return '';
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
  // If a response reuses a teaching sentence without making progress,
  // move to the next support level even when the question has changed.
  const prior=history.filter(t=>t.role==='assistant').slice(-4);
  const repeatedLine=blocked && (out.reply||'').split(/[。！？!?\n]|\.\s+/).some(line=>{
    const text=flat(line);
    return text.length>=8 && prior.some(t=>flat(t.content).includes(text));
  });
  if (blocked && key && (count>=3 || repeatedLine || out.note) && !/AI 暂未回复|AI did not respond/.test(out.reply)){
    const id=body.mode==='part4_design' && key==='prediction'?'prediction_plan':key;
    out.guide.action=true;
    out.reply=cueFor(id,en,count);
    out.note=true;
    out.needsHint=true;
    delete out.explanation;
    return out;
  }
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

// Generic words (colour, number, more...) are meaningful on their own in a
// short reply. Inside a longer clause they need a classroom referent.
const subject=/水样|水质|这水|水的|水能|水[是更比含看有清浑浊脏]|肉眼|悬浮|沉淀|水下|水池|水库|水域|清水|浑水|污水|河水|池水|淡水|盐水|水[滴温底中色里面体流草浅深]|水很|水不|小河|河[里段道中岸]|池塘|池子|河流|溪流|两杯|这杯|那杯|哪杯|杯[底壁]|[AB甲乙]\s*杯|黑线|刻度|烧杯|显微|镜下|视野|采样|取样|样本|上下游|上游|下游|排污|污染|稀释|冲淡|消毒|耗氧|缺氧|溶解|试纸|试剂|酸碱|浑浊度|氮磷|富营养|毒物|有毒物质|金属离子|营养过剩|耐污|氧含量|含盐|盐(?:在|还|去|不|没|有|会|消失|怎么|为什么|是|溶|化)|(?:搅拌|看不见|看不到|溶了|有|怎么测|还有)盐|含氧|溶氧|电导|氨氮|石蕊|浊度|悬浮物|盐粒|加盐|浮游|小居民|小家伙|生物|藻|鱼|轮虫|履虫|眼虫|钟虫|小虫|昆虫|水蚤|变形虫|水绵|浮萍|细胞|细菌|蝌蚪|小虾|螺蛳|\b(?:water|ponds?|rivers?|streams?|cups?|saltwater|black lines?|samples?|observations?|sampling|upstream|downstream|wastewater|pollut\w*|dilut\w*|microscop\w*|organisms?|alga[el]?|fish|insects?|microbes?|microorganisms?|plankton|bacteria|aquatic|rotifers?|parameci\w*|diatoms?|scenedesmus|pediastrum|tadpoles?|chlorine|oxygen|disinfectant|litmus|test strips?|eutrophication|low diversity|one kind|nutrients?|sampling error|dissolved solids|turbidity|salinity|dissolv\w*|pH)\b/i;
const habitat=/桥下|岸边|石块|石缝|泥沙|淤泥|附着物|缓流|浅滩|流速|水缓|水急|背阴|向阳|遮阴|水在循环|\b(?:bank|rock[s]?|shallow|bridge|sediment|flow|current|sunlit|sunlight|shade|streambed|nutrients?)\b/i;
const image=/画面|照片|视频|细节|特征|证据|相似物|这张图|图[上中里]|帧|轮廓|边缘|参照物|假目标|气泡|纤毛|鞭毛|足趾|伸缩|碎屑|尖头|壳纹|条纹|\b(?:image|picture|photo|features?|identification|detail|similar|frames?|video(?! games?)|outline|edge|slide|evidence|bubble|cilia|debris|landmark|lookalikes?)\b/i;
// Keep the grammar anchored. A new subject cannot be hidden in a prefix.
function shortAnswer(s){
  if(/^(?:(?:我觉得|我认为|我想|也|并|当然|应该|其实|肯定|可能|i think |probably )?(?:是的?|能|会|可以|对|肯定|一定|不|否|不对|不一定|未必|不见得|不是|不行|不能|不可能|不会|不可以|不能确定|不能说明|说不准|看情况)(?:啊|吧|的|呀)?|(?:也|并)?(?:未必|不一定|不能(?:说明|证明|确定|断定)|不代表)(?:是|水质|水|更|很|就|一定)*(?:好水|好|干净|清洁|健康)|yeah|yep|nope|always|never|not really|not always|it depends|depends|i don't think so|it (?:does|doesn't|does not|can|can't))$/.test(s))return true;
  s=s.replace(/^(?:刚才|之前)?(?:说错了?|改成|改为|换成|更正一下)/,'');
  const zh=s.replace(/\s/g,'').replace(/^(?:我想|我们?|觉得|认为|估计|先|猜|预计|预测|可能|应该|也许|大概|这里|那里|因为|由于|所以|可以|可不可以|能不能|要不要|还要|还得|得|想|选择?|看起来|看一看|看看|能?(?:看到|看见|观察到|找到|见到|发现)|有(?!点|毒|害|没有|东西)|看(?!不|得)|数一数|数一下|数(?!量|目|值|读|种)|用|测量|测|观察|对比|比较|检查|检验|记录|只有|大约|大致|差不多有|到时|它们?|两边|的|会|有点|很|更|较|变得|变|都|[ab甲乙]杯?)+/,'').replace(/(?:的|了|吧|啊|一点|一些|吗|呢|呀|不同|不一样|怎么样|怎么测)+$/,'');
  if (/^(?:我选|答案是|选|i (?:choose|pick) |i think it['’]s )?(?:cup )?[ab甲乙]杯?$|^数$|^读数$|^还在$|^(?:能|不能|不一定|会|不会|行|不行|可以|不可以|对|不对|是|不是|否|未必|不够|不足以|不确定|不一定能|无法判断|不能确定|不好说|数一数|数一下|观察|对比|比较|做记录|没有|有|不一样|不同|一样|看不出来|我不知道怎么记录)$/i.test(s))return true;
  if (/^(?:清|浑|黄|绿|脏|透|亮|暗|深|浅|快|慢|晒|阴|清澈|清晰|浑浊|混浊|清浊|透明度?|清澈度|透光性?|透亮|能见度|可见度|气味|颜色|外观|味道|温度|深浅|大小|泥土|沙子|杂质|颗粒|漂浮物|沉淀|沉积|闻一闻|模糊|清楚|清不清|浊不浊|干净|刺鼻|能看清|看得清|看不清楚?|物理|化学|盐|食盐|糖|氧气|酸|碱|氯|有毒|硬度|浓度|成分|有害物质|重金属|读数|含量|数值|还在(?:里面)?|不在|在|没消失|消失|溶了|沉下去|融化|看不见|没有了|没了|菌|微小动物|动物|植物|虫子?|会动的?|动|游动|在游|会游动的|有东西在动|动来动去|附着在石头上的|数量|个数|数目|总数|只数|条数|多少[只条个]?|几种|哪些|有哪些|种类数?|物种|品种|种数|多样性|活动情况|活动|密度|比例|活力|会不会动|有|无|不动|静止|活跃|一群|成群出现|动的|成片|一大片|零星几只|少量|许多|大量|稀少|密集|很少|很多|[多少]|不太多|不多|偏[多少]|增多|增加|减少|下降|降低|逃走|游走|死掉?|存活|离开|繁殖|没有|没看到|没看见|看不到|找不到|一只[也都]?没(?:有)?|几乎没有|差不多|没差|一样多?|不变|没变|没(?:有|什么)?(?:变化|差别|影响)|变化不大|不一定变少|不一定有影响|光照[强弱多差少]?|阳光|光线|阴影|阴凉|阴暗|光弱|光不强|光照充足|流动慢|流得[快慢]|石头|食物|营养|[0-9几一二两三四五六七八九十]+[个条种只]?)$/.test(zh))return true;
  const en=s.replace(/^(?:(?:i|we|i'd|i'll|would|will|can|could|should|think|predict|expect|to|find|spot|maybe|probably|there|it|they|may|might|be|are|is|have|see|check|compare|look at|record|measure|their|the|because|of|much|very|a bit) )+/,'');
  return /^(?:yes|no|not necessarily|not enough|maybe|count(?: them| the animals)?|check|compare|observe|types?|kinds?|numbers?|counts?|species|diversity|how many|activity|density|quantity|animals?|many|more|fewer|less|little change|more or less|(?:about the |the )?same|unchanged|no difference|no change|no effect|few|a few|a couple|several|a group|not many|none|nothing visible|\d+|moving|still|no movement|swim away|die|swimming organisms|attached organisms|dark|shady|light|slow|fast|food|sunny|dim|deep|warm|physical|chemical|biological|colou?rs?|smell|visibility|appearance|temperature|clear(?:er)?|clarity|cloudy|murky|transparency|particles|sand|smell|odou?r|salt|sugar|acid|acidity|still there|still in it|gone|no grains|concentration|readings|different kinds|different|living things|life|bugs?|worms?|plants?|shrimp|snails?|tiny animals?)$/.test(en);
}
function relevant(raw,key){
  const s=flat(raw);
  if(!s)return false;
  if(subject.test(s) || shortAnswer(s))return true;
  if(/^(?:能不能|可以|我会|我想|想|要不要|我觉得|直接|先|再|我不知道|我们|怎么|请问|能|用|拿|看|比|测|闻|检查|观察|它们?|这两种|有没有|为什么|什么是|比如|可能|还有)*(?:酸性|碱性|含量|pH值?|成分|盐|溶质|透明度|颜色|气味|杂质|能见度|清澈程度|浑浊程度|小动物|活的东西|种类|数量|总数|个数|多样性|物种|密度|活动情况|表格|两处|记录|对照|对比|取一滴|一滴|一下|还能活|生存|有毒|毒性|一两滴)(?:是什么|是啥|能说明什么|说明什么|怎么回事|什么意思|怎么测|怎么数|吗|呢|是不是|不一样|有什么不同|行不行|为什么|多|少|不一定|不够|不代表|不能|好|低|不同|变化|才行|多少|怎么记录|还有什么|还要看|要结合|还得看|有没有区别|比一比|是否一样|的|干净|种类|数量|多样性)*$/i.test(s))return true;
  if(asking(raw) && /^(?:what|how|why|which|does|is|where|can|could|do)\b.*\b(?:salt|clarity|species|diversity|temperature|colour|color|shape|movement|counts?|counting|compare|clean|acidity|cloudy|clear|grains?)\b/.test(s))return true;
  if ((!key || ['target_organisms','prediction_plan','reasoning','plan'].includes(key)) && habitat.test(s))return true;
  if ((!key || key==='media') && image.test(s))return true;
  if(/^(?:为什么|为啥|怎么做|怎么判断|怎么选|怎么看|什么意思|能举个例子吗|怎么知道|你能解释一下吗|还有呢|why|how|what do you mean|how can i tell|can you explain|give me an example)$/.test(s))return true;
  return /^(?:那|这[个种里]|它们?|两者|上面|前面|你说的|为什么会|为什么要|怎么[数看测比较分辨判断验证]|如何[数看测比较分辨判断验证]|what does (?:it|that|this)|why (?:is|are|do|does) (?:this|it|they|that))/.test(s) && asking(raw);
}
export function evidence(value,key){
  const idea=studentIdea(value);
  const clauses=idea.split(/[,，。；;！!\n]|\.\s+|但是|不过|\bbut\b/i).map(s=>s.trim()).filter(Boolean);
  // A prediction can depend on an earlier target, and a short reason
  // can be attached to it ("a few because of shade").
  const kept=clauses.filter(x=>relevant(x,key) ||
    (['target_organisms','prediction_plan','reasoning','plan'].includes(key) &&
      /因为|由于|\bbecause\b/i.test(x) &&
      x.split(/因为|由于|\bbecause\b/i).every(part=>relevant(part,key))));
  // A detached fragment like “many” cannot qualify an unrelated subject
  // from the same message. Allow self-correction and mixed answers.
  if(kept.length<clauses.length && !clauses.some(x=>subject.test(x) || habitat.test(x) || image.test(x)) &&
     clauses.some(x=>!relevant(x,key) && !needsHelp(x) && !/^(?:刚才|之前|更正|不对|我说错|我改|我觉得|我猜|嗯|哦|i was wrong|i meant|actually|maybe)/i.test(x)))return '';
  if(kept.length && !kept.includes(clauses[0]) && key==='plan' && /^(?:(?:刚才|之前|刚刚)?我?(?:说错了?|写错了?|改一下|更正一下)|不对|i (?:was wrong|meant))$/i.test(clauses[0])){
    kept.unshift(clauses[0]);
  }
  return kept.length===clauses.length ? idea : kept.join('，');
}
export function aside(value,key){
  return !!flat(value) && !needsHelp(value) && !evidence(value,key);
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
  const id=body.mode==='part4_design' && key==='prediction'?'prediction_plan':key;
  const unrelated=aside(body.message,id);
  const help=needsHelp(body.message);
  const repeated=count>0 && !asking(body.message) && flat(h.filter(t=>t.role==='user').at(-1)?.content)===flat(body.message);
  if (!unrelated && !(help && count) && !repeated) return;
  const level=Math.min(count+1,3);
  const lead=unrelated && level===1 ? (en?'Back to the investigation. ':'先回到这次观察。') : '';
  return {ready:false,needsHint:true,note:true,guide:{key,count:level,action:true,redirect:unrelated},reply:lead+cueFor(id,en,level)};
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
  const topic=form.id==='p4-chat-form' && key==='prediction'?'prediction_plan':key;
  if(!same && !needsHelp(msg) && !aside(msg,topic))return false;
  const options=form.querySelector('details.mentor-options');
  if (options) options.open=true;
  const picks=form.querySelectorAll('.example-pick, .mentor-options button');
  const choice=picks[(['biological','crowded','sparse'].includes(key)?1:0)]||picks[0];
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
