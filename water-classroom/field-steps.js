// Each site has one observation point and a specific place to sample.
const sites = {
 'spot-1': [['图书馆南侧缓流岸边','沉积物上方的水，避开粗砂'],['Slow water south of the library','Water just above the sediment, without coarse sand']],
 'spot-2': [['桥下石块或护岸','寻找绿色绒状附着物，贴近它吸取水样'],['Rocks or embankment under the bridge','Look for fuzzy green growth and sample the water beside it']],
 'spot-3': [['河道转弯内侧','落叶碎屑边缘的水，避开底泥'],['Inside of the river bend','Water beside leaf fragments, avoiding bottom mud']],
 'spot-4': [['行政楼北侧河岸','开阔水面靠岸处的表层水'],['Riverbank north of the administration building','Surface water near the bank facing open water']],
 'spot-5': [['红鸟雕塑内圈水景','循环水流边缘的水'],['Inner pool around the Red Bird','Water at the edge of the circulating flow']],
 'spot-6': [['广场外圈浅水台阶','寻找石缝中的绿色附着物，贴近它吸取水样'],['Shallow steps around the outer pool','Look for green growth in cracks and sample the water beside it']]
};
const steps = ['kit','water','view'];
export const completed = state => steps.every(k => state.protocolChecks?.[k] === true);
export function fieldSteps(site, group, target, en) {
  const t=(cn,eng)=>en?eng:cn;
  const [place,collect]=sites[site.id]?.[+en] || [site.landmark,site.sampling_tip];
  return [
    {key:'kit',title:t('贴签与分工','Labels and roles'),duration:t('约 2 分钟','2 min'),
     bullets:[t('瓶签写上组号和点位。','Label the bottle with your group and site.'),group+' · '+site.code,
              t('分配采样、记录和观察任务。各点位分开使用滴管。','Assign sampling, notes and microscopy. Use a separate dropper for each site.')],bold:[1]},
    {key:'water',title:t('选点取水','Collect water'),duration:t('约 6 分钟','6 min'),
     bullets:[place,collect,t('只在指定安全区域取样。若现场不同，记下实际取水位置。','Stay in the designated safe area. If conditions differ, note the actual sampling spot.')],bold:[0,1]},
    {key:'view',title:t('看形态，排除假目标','Check shape and rule out look-alikes'),duration:t('约 15 分钟','15 min'),
     bullets:[t('观察目标 · ','Look for · ')+target,
              t('从 5× 开始。看轮廓、排列和运动，拍下清晰的照片或短视频。','Start at 5×. Check outlines, arrangement and motion. Take a clear photo or short clip.'),
              t('黑边亮心的圆圈可能是气泡。整片同向漂动可能是水流带着碎屑移动。','A dark ring with a bright centre may be a bubble. If everything drifts together, it may be debris carried by water.'),
              t('可用倍率为 5×、10×、20×、50×、100×。高倍请听老师指导。','Available settings are 5×, 10×, 20×, 50× and 100×. Ask your teacher before using high power.')],bold:[0]}
  ];
}
export function renderSteps(host,plan,state,en,changed) {
  const make=(tag,cls,txt)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(txt)n.textContent=txt;
    return n;
  };
  const set=state.protocolChecks;
  let first=plan.steps.findIndex(s=>!set[s.key]);
  if(first===-1)first=plan.steps.length;
  host.replaceChildren();
  for (const [i,step] of plan.steps.entries()) {
    const li=make('li','protocol-step-item');
    // Keep a full printable checklist even when the screen shows one task.
    if(i>first)li.classList.add('print-step');
    li.dataset.checked=String(i<first);
    const top=make('div','protocol-step-top'),label=make('label','protocol-check-label');
    const cb=make('input');
    cb.type='checkbox';cb.checked=i<first;cb.disabled=i>first;
    label.append(cb,make('span','',(i+1)+' / '+plan.steps.length+'　'+step.title));
    top.append(label,make('span','protocol-step-time',step.duration));
    const list=make('ul','protocol-step-bullets');
    for(const [j,text] of step.bullets.entries()) {
      const b=make('li');
      b.append(make(step.bold.includes(j)?'strong':'span','',text));
      list.append(b);
    }
    if(i<first){
      const details=make('details'),summary=make('summary','',en?'Review':'回看');
      details.append(summary,list.cloneNode(true));list.classList.add('print-step');
      li.append(top,details,list);
    }else li.append(top,list);
    cb.onchange=()=>{
      if(cb.checked && i!==first)return;
      if(cb.checked)set[step.key]=true;
      else for(const later of plan.steps.slice(i))delete set[later.key];
      changed();
      const next=host.querySelector('[data-checked="false"] input:enabled') || document.getElementById('to-lab');
      next?.focus({preventScroll:true});
      (next?.closest('.protocol-step-item')||next)?.scrollIntoView({block:'nearest'});
    };
    host.append(li);
  }
}
