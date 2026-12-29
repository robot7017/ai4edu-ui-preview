import {needsHelp, asking, helpCount, guidedRequest, usableText, tutorAnswer} from './dialogue-tools.js?build=talk8';
// Extract from the current site's student turns only. The map defaults, tutor's
// suggestions and example organisms are never evidence for a student's plan.
const organisms = /盘星藻|栅藻|草履虫|眼虫|硅藻|绿藻|水绵|钟虫|轮虫|蓝藻|变形虫|小虫子?|虫子|小鱼|小虾|浮萍|水蚤|微生物|藻类?|细菌|浮游生物|原生生物|\b(?:parameci(?:um|a)|euglena|scenedesmus|pediastrum|diatoms?|green algae|spirogyra|vorticella|rotifers?|cyanobacteria|amoebas?|algae|bacteria|plankton|microbes?|microorganisms?|worms?|bugs?)\b/gi;
const habitat = /^(?:浅|深|暗|亮|阴凉|慢|快|阴|晒)$|水很慢|浅水|深水|水浅|水深|水很浅|水很深|浅滩|水不深|有藻|长着藻|石块|石缝|落叶|阴湿|附着物|岸边|岸旁|缓流|流得慢|流得快|水急|光照|阳光|太阳|阴凉|水流|流速|静水|流动慢|水草|石头|桥下|泥沙|淤泥|食物|营养|氧气|温度|阴暗|向阳|背阴|遮阴|阴影|潮湿|日照|浑水|光线|适[合宜]|喜欢|浑浊|清澈|\b(?:shallow|deep|depth|algae present|with algae|has algae|shaded|sunlight|light|shade|sunny|current|flow|still water|plants?|rocks?|food|nutrients?|mud|oxygen|warm|prefer|thrive)\b/i;
const forecast = /零星|几只|一两只|不多|不太多|偏多|偏少|大概\d+|会(?:有|看|比|更|多|少|出|动|游)|[更较很挺也好][多少]|[多少]$|看不到|找不到|没有|变多|变少|增加|减少|多一点|少一点|游动|聚集|密集|稀疏|^[多少]|^(?:有|无|差不多|一样)$|\b(?:see (?:\d+|some)|more|fewer|less|many|few|lots|none|swim|moving|abundant)\b/i;
const cause = /因为|由于|原因是|\b(?:because(?: of)?|since|due to)\b/i;
const filler = /^(?:嗯+|哦+|是的?|好[的吧]?|对的?|我?(?:不知道|不确定|不清楚|不会|没[有]?想好|不懂)|随便|再说|谢谢|yes|no|ok(?:ay)?|i (?:don't|do not) know|not sure|idk)[。！.! ]*$/i;
const keys = ['target_organisms', 'prediction', 'reasoning'];

export function designReply(body, result, en = false) {
  const slots = {target_organisms: '', prediction: '', reasoning: '', ...body.slots};
  const locked = new Set(body.edited || []);
  const put = (key, value) => {
    if (value && !locked.has(key) && !slots[key]?.trim()) slots[key] = value;
  };
  // The card already holds earlier answers. Replaying them would undo a
  // student's edits, including a deliberate deletion or change of mind.
  function record(raw) {
    if (!raw || asking(raw) || needsHelp(raw) || /^(?:我还?不确定|我?不知道|不明白|not sure|i don.t know)/i.test(raw)) return;
    const correction=raw.match(/(?:改成|改为|换成|换为|改看|改选|其实是?|应该是|不对[，, ]+|\binstead[ ,]+|\bactually[ ,]+|\bchange (?:it |that )?to )(.+)$/i);
    const line = (correction ? correction[1] : raw).trim().replace(/[。.！!]+$/,'');
    if(correction) {
      if (line.match(organisms) && !locked.has('target_organisms') && !cause.test(line)) slots.target_organisms='';
      if (forecast.test(line) && !locked.has('prediction') && !habitat.test(line)) slots.prediction='';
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
      if (key==='reasoning' && !cause.test(line) && !habitat.test(line) && !slots.prediction) continue;
      if (key==='prediction' && /^(?:我猜|应该|可能|maybe|perhaps|有点)$/i.test(line)) continue;
      if (quote && !needsHelp(quote) && line.toLowerCase().includes(quote.toLowerCase()) && !filler.test(quote) &&
          !Object.values(slots).some(s => s?.toLowerCase().includes(quote.toLowerCase()))) put(key, quote);
    }
  }
  record(body.message);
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
  const repeat=help && helpCount(body.history)>0;
  const text=usableText(result.reply,body.history,line=>{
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
    '先说一个你注意到的特点。这里水流快吗？或者岸边有遮阴吗？'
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
  const out={slots,ready,...tutorAnswer(result,text,reply,en)};
  if (repeat && missing>=0 && text && !/还是|或是|或者|多.{0,4}少| or /i.test(text)) out.explanation=secondHint[missing];
  return out;
}

export function designRequest(body,en) {
  const pending=designReply(body,null,en);
  const goal=(en?'Respond to this site and the student’s latest idea. Do not fill blanks for them. ':'请回应这个点位和学生刚说的想法。不要替学生编答案。')+
    (pending.ready ? (en?'Summarize their proposed test. Do not repeat a question.':'简短回应这份猜想，不再重复提问。')
      : (en?'Ask only about this gap. ':'只围绕这个还没说清的部分引导。')+pending.reply);
  return guidedRequest(body,en,goal);
}
