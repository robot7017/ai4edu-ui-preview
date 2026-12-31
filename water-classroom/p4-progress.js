import {evidence, cueFor, scaffold, finishTurn, studentIdea, needsHelp, asking, helpCount, guidedRequest, usableText, tutorAnswer} from './dialogue-tools.js?build=mentor4';
// Extract from the current site's student turns only. The map defaults, tutor's
// suggestions and example organisms are never evidence for a student's plan.
const organisms = /羽纹硅藻|会游动的(?:小东西|小生物)?|附着在石头上的(?:小生物)?|会动的(?:小生物|小东西)?|\b(?:pennate diatoms?|swimming organisms|attached organisms)\b|盘星藻|栅藻|草履虫|眼虫|硅藻|绿藻|水绵|钟虫|轮虫|蓝藻|变形虫|小虫子?|虫子|小鱼|小虾|浮萍|水蚤|微生物|藻类?|细菌|浮游生物|原生生物|\b(?:parameci(?:um|a)|euglena|scenedesmus|pediastrum|diatoms?|green algae|spirogyra|vorticella|rotifers?|cyanobacteria|amoebas?|algae|bacteria|plankton|microbes?|microorganisms?|worms?|bugs?)\b/gi;
const habitat = /水在循环流动|循环流动|水面开阔|开阔水面|circulating water|sediment|fallen leaves|faster flow|slow flow|比较暗|很暗|有点暗|水不怎么动|光弱|光不强|水很清|流得缓|水缓|水面平静|石面|长满绿藻|有绿色附着物|阴凉|\b(?:shady|brighter|dim|dark|slow|fast|shelter|sunlit|algal growth)\b|^(?:浅|深|暗|亮|阴凉|慢|快|阴|晒)$|水很慢|浅水|深水|水浅|水深|水很浅|水很深|浅滩|水不深|有藻|长着藻|石块|石缝|落叶|阴湿|附着物|岸边|岸旁|缓流|流得慢|流得快|水急|光照|阳光|太阳|阴凉|水流|流速|静水|流动慢|水草|石头|桥下|泥沙|淤泥|食物|营养|氧气|温度|阴暗|向阳|背阴|遮阴|阴影|潮湿|日照|浑水|光线|适[合宜]|喜欢|浑浊|清澈|\b(?:shallow|deep|depth|algae present|with algae|has algae|shaded|sunlight|light|shade|sunny|current|flow|still water|plants?|rocks?|food|nutrients?|mud|oxygen|warm|prefer|thrive)\b/i;
const forecast = /[0-9几一二两三四五六七八九十]+[只条个]|\b(?:several|a couple)\b|没(?:有)?看[见到]|看不(?:太)?[见到]|一群|一大片|一只(?:也|都)?没|几乎没有|成群|只有几个|^(?:不会动|不动|会动|很活跃|活跃|静止|少量|许多|大量|几个|也许有|成片|分散|稀少|密集|看不清楚?轮廓)$|\b(?:a handful|a group|not many|scattered|still|no movement|no visible organisms|can.t see any|nothing visible)\b|零星|几只|一两只|不多|不太多|偏多|偏少|大概\d+|会(?:有|看|比|更|多|少|出|动|游)|[更较很挺也好][多少]|[多少]$|看不到|找不到|没有|变多|变少|增加|减少|多一点|少一点|游动|聚集|密集|稀疏|^[多少]|^(?:有|无|差不多|一样)$|\b(?:see (?:\d+|some)|more|fewer|less|many|few|lots|none|swim|moving|abundant)\b/i;
const cause = /因为|由于|原因是|\b(?:because(?: of)?|since|due to)\b/i;
const filler = /^(?:嗯+|哦+|是的?|好[的吧]?|对的?|我?(?:不知道|不确定|不清楚|不会|没[有]?想好|不懂)|随便|再说|谢谢|yes|no|ok(?:ay)?|i (?:don't|do not) know|not sure|idk)[。！.! ]*$/i;
const keys = ['target_organisms', 'prediction', 'reasoning'];

export function designReply(body, result, en = false) {
  const slots = {target_organisms: '', prediction: '', reasoning: '', ...body.slots};
  const locked = new Set(body.edited || []);
  const local=planScaffold(body,en);
  if(local) return {...local,slots};
  const put = (key, value) => {
    if (value && !locked.has(key) && !slots[key]?.trim()) slots[key] = value;
  };
  // The card already holds earlier answers. Replaying them would undo a
  // student's edits, including a deliberate deletion or change of mind.
  function record(raw) {
    if (!raw || asking(raw) || needsHelp(raw) || /^(?:我还?不确定|我?不知道|不明白|not sure|i don.t know)/i.test(raw)) return;
    const correction=raw.match(/(?:(?:刚才|之前|刚刚)?(?:我)?(?:说错了?|写错了?|改一下|更正一下)[，,。.!！\s]*|i (?:was wrong|meant)[.,!\s]+|改成|改为|换成|换为|改看|改选|其实是?|应该是|不对[，, ]+|\binstead[ ,]+|\bactually[ ,]+|\bchange (?:it |that )?to )(.+)$/i);
    const line = (correction ? correction[1] : raw).trim().replace(/[。.！!]+$/,'');
    if(correction) {
      if (line.match(organisms) && !locked.has('target_organisms') && !cause.test(line)) slots.target_organisms='';
      if (forecast.test(line) && !locked.has('prediction') && (!habitat.test(line) || /预测|我猜|预计|predict|expect/i.test(line))) slots.prediction='';
      if ((habitat.test(line)||cause.test(line)) && !locked.has('reasoning')) slots.reasoning='';
    }
    if (!line || filler.test(line) || /[?？]$|^(?:我不想|不看|不要看|不想看|I don't want)/i.test(line)) return;
    // A student's habitat description may itself name other organisms.
    // Once the target and prediction exist, retain the full observation.
    if (slots.target_organisms && slots.prediction && !slots.reasoning &&
        habitat.test(line) && !/什么|怎么|为什么|不清楚|不知道|不确定|[吗呢]$|^(?:why|how|what|is|are|not sure|i don.t know)\b/i.test(line)
        && !/预测|我猜|我觉得|\b(?:i |we )?(?:predict|expect|think)\b/i.test(line) &&
        ![slots.target_organisms,slots.prediction].includes(line)) {
      put('reasoning',line.replace(/^(?:因为|由于|because\s+)/i,''));
      return;
    }
    if (slots.target_organisms && !slots.prediction && /^(?:\d+|[一二两三四五六七八九十几]+)(?:[个只条种]|个左右)?$/.test(line)) put('prediction',line);
    if (!slots.target_organisms && /^(?:会游动的|会动的|附着在石头上的|swimming organisms|attached organisms)$/i.test(line)) {
      put('target_organisms',line);
      return;
    }
    for (const chunk of line.split(/[,，。.；;!\n！]|所以|因此|\b(?:so|therefore)\b/i)) {
      const [claim, why] = chunk.split(cause, 2).map(x => x.trim());
      if (why && !filler.test(why) && !needsHelp(why)) put('reasoning', why);
      if (!claim || filler.test(claim)) continue;
      const names = claim.match(organisms);
      if (names && !/^(?:有藻|长着藻|有水草)/.test(claim)) put('target_organisms', [...new Set(names)].join(en ? ', ' : '、'));
      // "There is more sunlight" is a reason, not a prediction about organisms.
      if (habitat.test(claim) && !names && !/预测|我猜|\b(?:predict|expect)\b/i.test(claim)) {
        put('reasoning', claim);
      } else if (forecast.test(claim)) {
        put('prediction', claim);
      }
    }
    // Server extraction can cover unfamiliar vocabulary. Only reuse an actual
    // quotation, without making one short answer count for two fields.
    for (const key of keys) {
      const quote = result?.slots?.[key]?.trim?.();
      if (key==='reasoning' && !cause.test(line) && !habitat.test(line) && (forecast.test(line) || line.match(organisms))) continue;
      if (key==='prediction' && habitat.test(line) && !forecast.test(line)) continue;
      if (key==='target_organisms' && !line.match(organisms) && (habitat.test(line)||forecast.test(line))) continue;
      if (key==='reasoning' && !cause.test(line) && !habitat.test(line) && !slots.prediction) continue;
      if (key==='prediction' && /^(?:我猜|应该|可能|maybe|perhaps|有点)$/i.test(line)) continue;
      if (quote && !needsHelp(quote) && line.toLowerCase().includes(quote.toLowerCase()) && !filler.test(quote) &&
          !Object.values(slots).some(s => s?.toLowerCase().includes(quote.toLowerCase()))) put(key, quote);
    }
  }
  record(evidence(body.message,'plan'));
  const prompts = en ? [
    'What would you like to look for? A name or a short description is enough.',
    'What do you expect to see? A few words about numbers or movement are enough.',
    'What about this site makes you think so?',
    'Your plan is ready. Check the three fields below and confirm the hypothesis to generate your plan.'
  ] : [
    '你想找什么生物？说个名字或简单描述一下就行。',
    '你猜会看到什么现象？可以简单说说数量或活动情况。',
    '这个点位有什么特点让你这样猜？',
    '三项都齐了。请核对任务卡，再确认猜想。'
  ];
  const missing = keys.findIndex(key => !slots[key]?.trim());
  let reply=prompts[missing < 0 ? 3 : missing];
  if (body.message && missing<0 && !body.slots?.reasoning && slots.reasoning) {
    reply=en ? 'I recorded “'+slots.reasoning+'” as your reason. Check the plan below before confirming.'
             : '我把“'+slots.reasoning+'”记为你们的推测依据。请核对下方任务卡，再确认猜想。';
  } else if (missing>=0 && body.history?.at(-1)?.content?.endsWith(reply)) {
    reply=(en?[
      'Pick one organism from a card above to start your plan.',
      'At this site, do you expect many, a few, or none of your targets?',
      'Look at the bank. Is it sunny or shaded? What is growing there?'
    ]:[
      '先点上方一张卡片，选一个想找的生物。',
      '在这个点，你预计它们会成群出现、零星可见，还是看不到？',
      '看看岸边，那里向阳还是背阴？水边长着什么？'
    ])[missing];
  }
  const ready=missing<0;
  if (!result) return {slots,ready,reply,note:true};
  const help=needsHelp(body.message);
  if(result.failure && asking(body.message) && !help) {
    return {slots,ready,note:true,reply:en?'The AI could not answer that question. Your plan is safe. Try the question again when ready.':'这次 AI 没能回答你的问题。已保留任务卡，稍后可以重问。'};
  }
  const repeat=help && helpCount(body.history)>0;
  const text=usableText(result.reply,body.history,line=>{
    if(/沉(?:底|降|下来).{0,16}(?:更浑|浑浊度增加)|settle.{0,25}(?:cloudier|more turbid)/i.test(line))return true;
    if (!ready && /三项.*齐|已齐备|都齐了|生成方案|确认猜想|plan is ready|confirm (?:your|the) (?:plan|hypothesis)/i.test(line)) return true;
    if (!/[?？]/.test(line) || asking(body.message)) return false;
    // Omit only a redundant question for a field the student actually filled.
    if (slots.reasoning && /什么特点|这样猜|理由是什么|为什么.*(?:猜|预测|判断)|what.*makes you|why (?:do you|would you) (?:think|expect)/i.test(line)) return true;
    if (slots.prediction && /预计.*多少|偏多还是偏少|会看到什么现象|多还是少|how many|many or (?:a )?few/i.test(line)) return true;
    return slots.target_organisms && /想(?:观察|找|看)(?:什么|哪)|what (?:would you like|do you want) to (?:look for|observe)/i.test(line);
  });
  const options=en ? [
    'Pick a specimen card above. Would you like to look for something that swims or something attached to a surface?',
    'Think of one field of view. Would you expect to see many, a few, or none?',
    'Choose one thing you noticed here. Was the water moving quickly, or was the bank shaded?'
  ]:[
    '看看上方图卡，你想找会游动的，还是附着在石头上的？',
    '只想象一个视野。你猜里面会有一群、零星几只，还是一只都看不到？',
    '先挑一个特点。这里的水流或者光照怎么样？'
  ];
  const secondHint=en ? [
    'Choose a card that looks familiar. You can change your mind later.',
    'This is a prediction. Try just one word like “many”, “few” or “none”.',
    'Look at the site. A short observation like “shade” or “slow flow” is enough if it fits.'
  ]:[
    '先点一张你最熟悉的生物卡。选好后还可以改。',
    '这里只是猜想，不用先数过。试着写“多”“少”或“没看到”。',
    '看看岸边的光照或水流。如果符合现场情况，写“背阴”或“缓流”就可以。'
  ];
  if (help && missing>=0) reply=repeat ? secondHint[missing] : options[missing];
  if(missing===1 && !text && !asking(body.message))reply=options[1];
  const out={slots,ready,...tutorAnswer(result,text,reply,en)};
  const advanced=keys.some(k=>!!slots[k] && slots[k]!==body.slots?.[k]);
  const hint=missing<0 ? prompts[3] : help ? cueFor(missing===1?'prediction_plan':keys[missing],en) : prompts[missing];
  const closing=en?'Check your target, prediction and reason below. Confirm the plan when you are ready.':'观察对象、预测和依据都填好了。核对任务卡后，点「确认猜想，生成采样清单」。';
  finishTurn(out,body,en,{key:keys[missing],advanced,hint,closing,wrongFocus:line=>{
    if(missing===0) return !/想找|找哪|选哪|想看|观察哪|哪种生物|哪种小|哪一个|哪张|哪类|which (?:specimen|organism|one|card)|look for|choose|pick/i.test(line);
    if(missing===2 && !/为什么|为啥|依据|原因|线索|特点|环境|什么让|哪里|光照|水流|why|reason|clue|feature|what makes|site/i.test(line)) return true;
    if (missing===2) return /它们.{0,5}多少|轮虫.{0,6}多还是少|偏多|比.{1,9}[多少].{0,5}还是|(?:会|是|预计|它们)[多少].{0,4}还是|预计.*现象|猜数量|how many|more or fewer|more,? fewer|fewer or more/i.test(line) && !/为啥|为什么|原因|why/i.test(line);
    if(missing===1) return /依据|理由|为什么|为什么会|where|why|what makes/i.test(line) || !/多少|偏多|偏少|多还是|有几|几只|多不多|数量|成群|零星|看不到|看到什么|会不会|活动|游动|运动|动不动|预测|现象|many|few|number|more|less|none|expect to see|movement|swim|move/i.test(line);
    return false;
  }});
  if(advanced && !ready && !/[?？]/.test(out.reply) && !out.explanation && !out.note){
    out.explanation=prompts[missing];out.after=true;
  }
  return out;
}

export function planScaffold(body,en){
  return scaffold(body,keys.find(k=>!body.slots?.[k]?.trim()),en);
}

export function designRequest(body,en) {
  const pending=designReply(body,null,en);
  const gap=keys.find(k=>!pending.slots[k]?.trim());
  const lead=cueFor(gap==='prediction'?'prediction_plan':gap,en);
  const goal=(en?'Respond to this site and the student’s latest idea. Do not fill blanks for them. ':'请回应这个点位和学生刚说的想法。不要替学生编答案。')+
    (pending.ready ? (en?'Summarize their proposed test. Do not repeat a question.':'简短回应这份猜想，不再重复提问。')
      : (en?'Ask only about this gap. ':'只围绕这个还没说清的部分引导。')+(lead||pending.reply));
  const evidence=keys.map((k,i)=>pending.slots[k] && (en?['Target','Prediction','Reason']:['对象','预测','依据'])[i]+' '+pending.slots[k]).filter(Boolean).join(' / ');
  const context=(en?'These are tentative student ideas, not measurements. ':'以下是学生的猜想，不是已知事实。')+evidence;
  if(asking(body.message) && !needsHelp(body.message)){
    return guidedRequest(body,en,context+(en?' Answer their actual question first, using one detail from the site.':'直接解答刚才的疑问，用点位线索说明。'),true);
  }
  // Send the same state the learner can see, including a newly stated
  // short reason. The request still carries the original student turn.
  const updated={...body,slots:{...body.slots}};
  for (const k of keys) {
    const value=pending.slots[k];
    if(value && body.message.includes(value)) updated.slots[k]=value;
  }
  // A complete card already contains the learner's evidence. Do not let
  // a trailing run of help requests masquerade as the current answer.
  if (pending.ready && !needsHelp(body.message) && helpCount(body.history)>0) {
    const {target_organisms:target,prediction,reasoning}=pending.slots;
    // Use the student's three entries once. The history retains the site
    // prompt, without a run of earlier help requests obscuring the answer.
    const recap=en
      ? 'I am looking for '+target+'. My prediction is “'+prediction+'” because '+reasoning+'.'
      : '我想找'+target+'，我的预测是“'+prediction+'”，因为'+reasoning+'。';
    updated.history=body.history?.slice(0,1).filter(t=>t.role==='assistant')||[];
    if (recap.length<=400 && Object.values(pending.slots).some(x=>body.message.includes(x))) updated.message=recap;
  }
  return guidedRequest(updated,en,context+' '+goal,true);
}
