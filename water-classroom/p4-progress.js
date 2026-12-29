// Extract from the current site's student turns only. The map defaults, tutor's
// suggestions and example organisms are never evidence for a student's plan.
const organisms = /盘星藻|栅藻|草履虫|眼虫|硅藻|绿藻|水绵|钟虫|轮虫|蓝藻|变形虫|小虫子?|虫子|小鱼|小虾|浮萍|水蚤|微生物|藻类?|细菌|浮游生物|原生生物|\b(?:parameci(?:um|a)|euglena|scenedesmus|pediastrum|diatoms?|green algae|spirogyra|vorticella|rotifers?|cyanobacteria|amoebas?|algae|bacteria|plankton|microbes?|microorganisms?|worms?|bugs?)\b/gi;
const habitat = /浅水|深水|水浅|水深|水很浅|水很深|浅滩|水不深|有藻|长着藻|石块|石缝|落叶|阴湿|附着物|岸边|岸旁|缓流|流得慢|流得快|水急|光照|阳光|太阳|阴凉|水流|流速|静水|流动慢|水草|石头|桥下|泥沙|淤泥|食物|营养|氧气|温度|阴暗|向阳|背阴|遮阴|阴影|潮湿|日照|浑水|光线|适[合宜]|喜欢|浑浊|清澈|\b(?:shallow|deep|depth|algae present|with algae|has algae|shaded|sunlight|light|shade|sunny|current|flow|still water|plants?|rocks?|food|nutrients?|mud|oxygen|warm|prefer|thrive)\b/i;
const forecast = /预测|我猜|我觉得|可能|应该|会(?:有|看|比|更|多|少|出|动|游)|[更较很挺也好][多少]|[多少]$|看不到|找不到|没有|变多|变少|增加|减少|多一点|少一点|游动|聚集|密集|稀疏|^[多少]|^(?:有|无|差不多|一样)$|\b(?:predict|expect|think|likely|will|might|more|fewer|less|many|few|lots|none|swim|moving|abundant)\b/i;
const cause = /因为|由于|原因是|\b(?:because(?: of)?|since|due to)\b/i;
const filler = /^(?:嗯+|哦+|是的?|好[的吧]?|对的?|我?(?:不知道|不确定|不清楚|不会|没[有]?想好|不懂)|随便|再说|谢谢|yes|no|ok(?:ay)?|i (?:don't|do not) know|not sure|idk)[。！.! ]*$/i;
const keys = ['target_organisms', 'prediction', 'reasoning'];

export function designReply(body, result, en = false) {
  const slots = {target_organisms: '', prediction: '', reasoning: '', ...body.slots};
  const locked = new Set(body.edited || []);
  const put = (key, value) => {
    if (value && !locked.has(key) && !slots[key]?.trim()) slots[key] = value;
  };
  const turns = (body.history || []).filter(t => t.role === 'user').map(t => t.content);
  for (const raw of [...turns, body.message]) {
    const line = raw?.trim();
    if (!line || filler.test(line) || /[?？]$|^(?:我不想|不看|不要看|不想看|I don't want)/i.test(line)) continue;
    // A student's habitat description may itself name other organisms.
    // Once the target and prediction exist, retain the full observation.
    if (slots.target_organisms && slots.prediction && !slots.reasoning &&
        habitat.test(line) && !/什么|怎么|为什么|不清楚|不知道|不确定|[吗呢]$|^(?:why|how|what|is|are|not sure|i don.t know)\b/i.test(line)
        && !/预测|我猜|我觉得|\b(?:i |we )?(?:predict|expect|think)\b/i.test(line) &&
        ![slots.target_organisms,slots.prediction].includes(line)) {
      put('reasoning',line.replace(/^(?:因为|由于|because\s+)/i,''));
      continue;
    }
    for (const chunk of line.split(/[,，。.；;!\n！]|所以|因此|\b(?:so|therefore)\b/i)) {
      const [claim, why] = chunk.split(cause, 2).map(x => x.trim());
      if (why && !filler.test(why)) put('reasoning', why);
      if (!claim || filler.test(claim)) continue;
      const names = claim.match(organisms);
      if (names) put('target_organisms', [...new Set(names)].join(en ? ', ' : '、'));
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
      if (quote && line.toLowerCase().includes(quote.toLowerCase()) && !filler.test(quote) &&
          !Object.values(slots).some(s => s?.toLowerCase().includes(quote.toLowerCase()))) put(key, quote);
    }
  }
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
  } else if (missing>=0 && body.history?.at(-1)?.content===reply) {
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
  return {slots, ready: missing < 0, reply};
}
