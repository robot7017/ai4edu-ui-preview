// Optional practice inside the first dialogue. These are invented comparisons,
// separate from the vote and from students' real field observations.
const examples = {
  physical: {
    zh: ['隔着同样深的水看黑线，哪杯更透明？','黑线边缘清楚','黑线边缘模糊',
      '把两条一样的黑线放在杯后，只比较看得清不清。','想象要隔着杯子读一个字。你会选哪杯？','线的边缘越容易看清，水就越透明。找一找哪边的线更清楚。'],
    en: ['Which cup is more transparent?','Sharp black line','Blurry black line',
      'Look through equal depths of water at identical black lines.','Imagine trying to read a word behind each cup. Which would be easier?','The easier it is to see the edges of the line, the more transparent the water.']
  },
  chemical: {
    zh: ['两杯水看起来一样清，哪杯偏酸？','pH 6','pH 8',
      '外表看不出这个差别。看试纸的读数，pH 越低，酸性越强。','室温下，可用 pH 7 作参照。找出读数小于 7 的那杯。','6 在 7 的左边，8 在右边。偏酸的那杯在 7 的左边。'],
    en: ['Both cups look clear. Which one is acidic?','pH 6','pH 8',
      'Look at the test strips. A lower pH means more acidic water.','At room temperature, use pH 7 as your reference. Look for a lower reading.','6 is below 7 and 8 is above it. Look for the cup below 7.']
  },
  biological: {
    zh: ['取同样多的水，哪杯里看到的种类更多？','8 只轮虫','4 只轮虫 ＋ 4 只草履虫',
      '两杯都数到 8 只。数种类时，同一个名字只算一次。','先遮住数字，只读名字。A 有轮虫，B 有轮虫和草履虫。','A 有 1 种，B 有 2 种。现在只比种类数，哪边更多？'],
    en: ['In equal amounts of water, which cup shows more kinds of organisms?','8 rotifers','4 rotifers + 4 paramecia',
      'There are 8 in each cup. When counting kinds, count each name only once.','Ignore the numbers. A has rotifers. B has rotifers and paramecia.','A has 1 kind. B has 2 kinds. Which number is larger?']
  }
};

export function renderPractice(state,save) {
  const root=document.getElementById('p1-support');
  root.replaceChildren();
  const next=Object.keys(examples).find(k=>!state.uncovered[k]);
  if(!state.hasVoted||state.p1DialogueReady||!next)return;
  const en=document.documentElement.lang.startsWith('en');
  const input=document.getElementById('p1-chat-input');
  const open=state.p1Practice?.id===next;
  input.placeholder=open
    ? (en?'Choose a cup or describe the difference':'选一杯，或说说你发现的差别')
    : (en?'Type an idea or say “I’m not sure”':'写下你的想法，或说「不知道」');
  const put=(parent,tag,cls,content)=>{
    const el=document.createElement(tag); el.className=cls;
    if(content)el.textContent=content;
    parent.append(el); return el;
  };
  const btn=(parent,cls,txt,act)=>{
    const b=put(parent,'button',cls,txt); b.type='button'; b.onclick=act; return b;
  };
  const show=level=>{
    state.p1Practice=level?{id:next,level}:{closed:true};
    save({syncServer:false});renderPractice(state,save);
    const focus=root.querySelector(level?'.example-question':'button');
    focus?.focus({preventScroll:true});
    root.scrollIntoView({behavior:'smooth',block:'nearest'});
  };
  const ex=state.p1Practice;
  if(!ex||ex.id!==next){
    btn(root,'example-open',en?'Try an example':'看个例子',()=>show(1));return;
  }
  const level=Math.min(3,Math.max(1,Number(ex.level)||1));
  const text=examples[next][en?'en':'zh'];
  const card=put(root,'div','example-card');
  const head=put(card,'div','example-head');
  put(head,'span','example-note',en?'Practice · Invented data':'对比例题 · 假设数据');
  btn(head,'example-toggle',en?'Close':'收起',()=>show(0));
  const title=put(card,'strong','example-question',text[0]);title.tabIndex=-1;
  const pair=put(card,'div','example-pair');
  for(const [i,id] of ['A','B'].entries()){
    const cell=put(pair,'div','example-cell');
    put(cell,'strong','example-id',en?'Cup '+id:id+' 杯');
    if(next==='physical')put(cell,'span','example-line line-'+id).setAttribute('aria-hidden','true');
    put(cell,'span','example-record',text[i+1]);
  }
  const note=put(card,'div','example-clue',text[2+level]);
  note.setAttribute('role','status');
  if(level<3)btn(note,'example-toggle',en?'Another hint':'再给点提示',()=>show(level+1));
  const action=put(card,'p','example-action example-note',en
    ? 'Choose A or B below, or explain your observation.'
    : '请点「选 A」或「选 B」作答，也可以用自己的话回答。');
  action.tabIndex=-1;
  action.setAttribute('role','status');
  const choices=put(card,'div','example-pair');
  for(const id of ['A','B']){
    const b=btn(choices,'example-pick',en?'Choose '+id:'选 '+id,()=>{
      if(input.readOnly||root.disabled)return;
      const form=input.form;
      form.dataset.practiceChoice=en?'Cup '+id:id+'杯';
      if(form.requestSubmit)form.requestSubmit();
      else form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
      delete form.dataset.practiceChoice;
    });
    b.dataset.choice=id;
  }
}
