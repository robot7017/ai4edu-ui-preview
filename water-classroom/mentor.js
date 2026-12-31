import {lastGuide,needsHelp} from './dialogue-tools.js?build=mentor2';

// The choices are editable drafts. They never submit work or grant credit.
function choices(form,input,{title,hint,items,open,en,edit}) {
  form.querySelector('.mentor-options')?.remove();
  if(!title || form.hidden)return;
  const box=document.createElement('details');
  box.className='mentor-options';box.open=!!open;
  const add=(tag,text)=>{
    const el=document.createElement(tag);el.textContent=text;box.append(el);return el;
  };
  add('summary',title);
  add('p',hint);
  const buttons=add('div','');
  const status=add('small','');
  status.setAttribute('role','status');
  const draft=(label,fn)=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.onclick=fn;buttons.append(b);
  };
  let inserted=null;
  for(const [label,answer] of items) {
    draft(label,()=>{
      if(input.readOnly||input.disabled)return;
      if(input.value.trim() && input.value!==inserted) {
        status.textContent=en?'Your draft is still here. Edit it or clear it first.':'保留了你写的内容，可以继续修改，清空后再选。';
      } else {
        input.value=answer;inserted=answer;
        input.dispatchEvent(new Event('input',{bubbles:true}));
        status.textContent=en?'Edit the draft, then send it.':'可以修改，想好后再发送。';
      }
      input.focus();
    });
  }
  if(edit)draft(en?'Edit the plan':'直接填任务卡',()=>edit.focus());
  form.prepend(box);
}
const siteClues={
 'spot-1':[['泥沙沉积','近岸水流慢'],['Sediment on the bank','Slow flow near the bank']],
 'spot-2':[['桥下背阴','桥下水流慢'],['Shade under the bridge','Slow flow under the bridge']],
 'spot-3':[['弯道水流慢','岸边有落叶'],['Slow flow on the bend','Fallen leaves on the bank']],
 'spot-4':[['水面开阔，光照多','水流较快'],['More sunlight','Faster flow']],
 'spot-5':[['水在循环流动','水面光照多'],['Circulating water','More sunlight']],
 'spot-6':[['水浅，光照多','石缝有藻类'],['Shallow sunlit water','Algae on rocks']]
};
export function showPlanHelp(form,state,site,en) {
  const t=(a,b)=>en?b:a;
  const fields=['target_organisms','prediction','reasoning'];
  const {target_organisms:target,prediction:pred}=state.designSlots;
  const i=fields.findIndex(key=>!state.designSlots[key]?.trim());
  const label=form.querySelector('label'),input=form.querySelector('input');
  const guide=lastGuide(state.p4History);
  const stalled=guide.key===fields[i]?guide.count:0;
  label.textContent=[
    t('你最想找哪种生物？','Which organism will you look for?'),
    t('你预计会看到什么？','What do you expect to see?'),
    t('哪条环境线索支持你的猜想？','Which site feature supports your prediction?'),
    t('三项已齐，可以去确认任务卡，或在这里继续提问。','Your plan is ready. Check it below or ask another question here.')
  ][i<0?3:i];
  input.placeholder=[
    t('可以只写一个名字','An organism name is enough'),
    t('说说数量或活动情况','Describe numbers or movement'),
    t('例如光照、水流或岸边的特点','Consider light, flow or the bank'),
    t('还有想问的吗？','Any further questions?')
  ][i<0?3:i];
  if(!site || i<0) {form.querySelector('.mentor-options')?.remove();return}
  const options=[t(['轮虫','羽纹硅藻','栅藻','盘星藻'],['Rotifers','Pennate diatoms','Scenedesmus','Pediastrum']),
    t(['成群出现','零星几只','可能看不到'],['Many','A few','None']),
    siteClues[site.id][Number(en)]][i];
  const brief=(s='')=>s.length>36?s.slice(0,35)+'…':s;
  const hint=[
    t('想找会伸缩的小动物，可以看看轮虫。对形状更感兴趣，可以从藻类开始。','For a stretching animal, try rotifers. For interesting shapes, consider algae.'),
    t('你选了「'+brief(target)+'」。先想象一个视野，不用猜精确数字。','Your target is '+brief(target)+'. Picture one field of view. An exact number is optional.'),
    t('你预测「'+brief(pred)+'」。从地图中挑一条能解释它的线索，到现场再核对。','You predicted “'+brief(pred)+'”. Choose a clue that could explain it. Check it on site.')
  ][i];
  const id=['slot-target-input','slot-prediction-input','slot-reasoning-input'][i];
  choices(form,input,{en,open:stalled>0,
    title:stalled>1?t('换个办法，选一项或直接填卡','Try a choice or edit the plan'):t('需要一点提示？','Need a hint?'),
    hint,items:options.map(x=>[x,x]),edit:document.getElementById(id)});
}
export function showRiverHelp(form,history,en) {
  const t=(a,b)=>en?b:a;
  const {count=0,key}=lastGuide(history);
  const intro=form.id==='p2-intro-form';
  const focus=intro?form.dataset.focus:key||'crowded';
  const label=form.querySelector('label');
  if(!intro && label) label.textContent=focus==='sparse'
    ? t('只看到很少的生物，能断定水干净吗？','Do low counts prove the water is clean?')
    : t('生物总数多，能断定水质好吗？','Does a high count prove good water quality?');
  const info={
    test:[t('怎样检验刚才的猜想？','How can I check my prediction?'),
      t('在上游和下游各看一分钟。想象你要做一张表，第一列记什么？','Watch each site for a minute. What would you put in your first column?'),
      t(['记录数量','比较种类','比较活动情况'],['Count the animals','Compare species','Compare activity'])],
    prediction:[t('怎么开始猜？','Where can I start?'),
      t('昨天看到了 5 条鱼。想象今天在同一个地方再看一次。','Imagine seeing five fish here yesterday. What might you see today?'),
      t(['可能变少','可能变多','可能没什么变化'],['There may be fewer','There may be more','There may be little change'])],
    crowded:[t('怎么理解“数量多”？','What does a high count mean?'),
      t('池塘③里如果 100 个生物中有 99 个都是同一种藻，单凭总数能断定水质好吗？','In pond ③, 99 of 100 organisms could be the same alga. Does a high total prove good water quality?')],
    sparse:[t('怎么理解“数量少”？','What does a low count mean?'),
      t('池塘①里只看到一只小虫，也可能是取样时没碰到别的。这样就能断定水很干净吗？','You saw one insect in pond ①. The sample might have missed others. Does this prove the water is clean?')]
  };
  const [heading,hint,labels]=info[focus]||info.crowded;
  const items=(labels||t(['能','不一定'],['Yes','Not necessarily'])).map(x=>[x,x]);
  choices(form,form.querySelector('input'),{en,open:count>0,
    title:count>=2?t('试着选一句，再按自己的想法改','Choose a starting point and edit it'):heading,hint,items});
}
export function showSampleHelp(form,input,turns,video,en) {
  const t=(a,b)=>en?b:a;
  if(!turns.length){form.querySelector('.mentor-options')?.remove();return}
  const recent=turns.at(-1),last=turns.at(-2);
  const norm=s=>s?.toLowerCase().replace(/[\s。！？，、.?!,]/g,'');
  const repeat=last && (norm(last.reply)===norm(recent.reply) || (!!recent.question && norm(last.question)===norm(recent.question)));
  const items=[
    [t('看证据','Evidence'),t('请指出画面中支持判断的一个具体特征和它的位置。','Point to one visible feature that supports the identification. Where is it?')],
    [t('排除相似物','Look-alikes'),t('什么东西看起来最像它？画面里能看出区别吗？','What looks most similar, and can we see the difference here?')],
    video?[t('对比画面','Compare frames'),t('比较选中的画面，目标和周围碎屑的相对位置有变化吗？','Does the object move relative to nearby debris across the selected frames?')]:
      [t('补拍建议','Another photo'),t('还有哪处细节看不清？下一张图重点拍哪里？','Which detail is unclear? What should I focus on in another photo?')]
  ].filter(([,q])=>!turns.some(x=>norm(x.question)===norm(q)));
  const hint=recent.level>=3?t('准备收尾就点“保存问答记录”。还有疑问可从下面选一个。','Save your notes when ready, or choose a question below.'):
    repeat?t('换个角度，选一个你想核对的问题。','Choose a different question to check.'):
    t('挑一个问题，可以改写后再发送。','Choose a question and edit it before sending.');
  choices(form,input,{en,open:!!recent.level||repeat||needsHelp(recent.question),title:t('下一步看什么？','What should I check next?'),
    hint:items.length?hint:t('把一个能看清的特征和一处不确定的地方记下来，再对照课堂样本。','Record one visible feature and one uncertainty. Compare with the reference images.'),items});
}
