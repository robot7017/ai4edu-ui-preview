import {publicReply,needsHelp,aside} from './dialogue-tools.js?build=mentor3';
import {showSampleHelp} from './mentor.js?build=mentor3';
// Keep each specimen separate. Only the chosen frames and the last two AI turns
// on those frames go to the identification API. No media in browser storage.
const names = [
 ['rotifer',/轮虫|rotifer/i], ['diatom',/硅藻|diatom/i],
 ['row',/栅藻|scenedesmus/i], ['disc',/盘星藻|pediastrum/i]
];
function pictureRequest(text,current){
  // "Can you see a rotifer in my photo?" asks about evidence, not the gallery.
  const s=text.trim();
  const media=/图片|照片|对照图|参考图|对比图|图像|配图|图例|示例图|\b(?:photos?|pictures?|images?|references?|micrographs?)\b/i;
  if (!media.test(s)) return;
  if (/^(?:这|我|刚|上[面传]|帮我看|看看这)|(?:图片?|照片|画面)(?:中|里|上)|有没有.*(?:虫|藻)[?？]?$|(?:图|照片).{0,6}(?:能看|看不|看得|有没有|几只)|\b(?:in|on) (?:my|the|this|that) (?:photo|picture|image)|\b(?:is this|can you see|i see|my photo|my image|this image|uploaded)\b/i.test(s) &&
      !/给我|给一|提供|发我|参考图|对照图|对比图|show me|reference (?:image|photo)/i.test(s)) return;
  if (!/^(?:轮虫|羽纹硅藻|硅藻|盘星藻|栅藻)(?:的)?(?:照片|图片)[？?。!！]?$|^(?:rotifers?|diatoms?|pediastrum|scenedesmus) (?:photos?|images?|pictures?)[?.! ]*$|照片对比|照片对照|图片对照|给我|能给|给一|可以给|发我|想看|来[一几张点些]|提供|展示|对照图|对比图|参考图|图例|示例图|有没有.{0,8}(?:照片|图片)|\b(?:show|give|share|reference|provide|send|have you got|any photos?)\b/i.test(s)) return;
  const id=names.find(([,re])=>re.test(s))?.[0];
  if(!id && /虫|藻|菌|草履|parameci|euglena|bacter|alga/i.test(s))return;
  return id || current || 'menu';
}

// Guidance is scoped to one specimen and the student's selected frames.
// A field note is never attributed to the model or sent as visual evidence.
export function samplePrompt(question,view,video,en) {
  const t=(zh,english)=>en?english:zh;
  const help=q=>needsHelp(q)||/^(?:我(?:也|还|还是)?)?(?:看不清楚?|看不出来|分不清|没看出来|没看懂|i (?:still )?can.t (?:tell|see)(?: it)?)[。.!！?？]*$/i.test(q);
  const recent=view.at(-1);
  const unspecific=help(question)||aside(question,'media');
  const same=question && recent?.question?.trim().toLowerCase()===question.trim().toLowerCase();
  const count=recent?.level || (recent?.question && (help(recent.question)||aside(recent.question,'media'))?1:0);
  if (!unspecific) return {query:same ? question+t(' 请用另一个更容易看懂的细节来解释，不重复上一句。',' Please explain with a different, simpler detail from this view.') : question};
  const level=count+1;
  if (level>3) return {focus:true};
  if (level===3) return {level,note:true,reply:t(
    '细节看不清就先记作“待确认”。可以保留这次判断，或换一张更清楚的画面再比较。',
    'It is fine to mark this as uncertain. Save the observation or compare a clearer view.')};
  if(level===1 && aside(question,'media'))return {level,note:true,reply:video
    ? t('回到视频。先在第一帧找一个清楚的目标，再到最后一帧找同一个目标。','Find one clear object in the first frame and locate it again in the last frame.')
    : t('回到照片。先找一个边缘清楚、没有被其他东西挡住的目标。','Start with one unobstructed object with a clear outline in the photo.')};
  if (level===2) return {level,note:true,reply:video
    ? t('先不判断它会不会游。只看第一张和最后一张，身体轮廓是伸长了、缩短了，还是看不清？','Set movement aside for now. Compare the first and last frames. Does the outline look longer, shorter, or hard to tell?')
    : t('挑一个轮廓最清楚的目标。用手指沿着它的边缘走一圈，看看两端更像圆头还是尖头。','Choose one clear outline. Trace its edge with your finger. Are the ends rounded or pointed?')};
  const action=video
    ? t('只用已选的画面。指出目标旁一个参照物的位置，告诉我怎么比较间距，不要让我重新拍摄或定时观察。','Use only the selected frames. Locate a nearby landmark and tell me how to compare the gap. No new footage or timed observations.')
    : t('请只指出一个我能在这张图上找到的细节，告诉我它在哪里、怎么看。','Point out just one feature I can find in this picture. Tell me where to look.');
  return {level,query:question+' '+action+t('一句话就好，不要估算数量、重报名称或追加问题。',' Use one sentence. No counts, repeated identification or follow-up questions.')};
}

export function bindNotebook({host,request,onIdentify,en,samples,framesOf,mountReferences}){
 const t=(cn,eng)=>en?eng:cn;
 const q=s=>host.querySelector(s);
 const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
 const btn=(label,fn)=>{const b=el('button','',label);b.type='button';b.onclick=fn;return b};
 const input=q('input[type=file]'),zone=q('.upload-zone'),info=q('.fl-info'),status=q('.lab-request');
 const log=q('.fl-log'),note=q('.fl-note input'),cloud=q('.fl-ai'),save=q('.fl-save'),clear=q('.fl-clear');
 const strip=el('nav','lab-sessions');
 strip.setAttribute('aria-label',t('各样本的问答','Sample discussions'));
 host.prepend(strip);
 const refs=el('details','lab-refs'),palette=el('div','ref-buttons'),gallery=el('section','field-refs');
 refs.append(el('summary','',t('查看课堂对照图','View reference images')),palette,gallery);
 status.after(refs);
 const saved=el('small','fl-storage');
 q('.fl-actions').after(saved);
 const records=new Map();
 const lookup=id=>samples.find(m=>m.id===id);
 const title=s=>s ? lookup(s.id)?.name || t('实拍 ','Upload ')+s.num : '';
 const selected=s=>s?.frames.filter(f=>!f.omit)||[];
 const mask=s=>s.frames.map((f,i)=>f.omit?'':i+1).join('');
 const valid=s=>s && records.get(s.id)===s;
 let active=null, key='', latest=0, serial=0, failed=false;
 const storage=()=>window.localStorage;
 const prefix='labmate.sample.chats.1.';
 const startInfo=t('选择照片或短视频，或用下方课堂样本练习。','Choose a photo or clip, or try a classroom sample below.');
 function hint(){
   saved.textContent=!key ? t('切换样本可保留本页对话。','You can switch samples on this page.') : failed ? t('本机无法自动保存，请导出问答。','Storage unavailable. Export your answers before leaving.') :
     t('问答文字仅保存在本浏览器。刷新后，实拍需重选原文件。','Text stays in this browser. After refreshing, reselect the original file for uploaded images or clips.');
 }
 function persist(){
   if(!key)return;
   try{
     const items=Array.from(records.values(),({id,num,turns,draft,ref,frameMask,video})=>({id,num,turns,draft,ref,frameMask,video}));
     if(items.length)storage().setItem(key,JSON.stringify({id:active?.id,items,serial}));
     else storage().removeItem(key);
     failed=false;
   }catch{failed=true}
   hint();
 }
 function makeRecord(id,num,video){
   const item={id,num,video,frames:[],frameMask:'',turns:[],draft:'',ref:'',busy:false,loading:false,error:''};
   records.set(id,item);
   return item;
 }
 function reset(erase,round){
   latest++;
   if(erase){
     try{for(const k of Object.keys(storage()))if(k.startsWith(prefix+'['+JSON.stringify(round)+','))storage().removeItem(k)}catch{}
   }
   key='';records.clear();serial=0;active=null;input.value='';failed=false;
   render();
 }
 host.addEventListener('lab-clear',()=>reset(false));
 host.addEventListener('lab-reset',e=>reset(true,e.detail));
 host.addEventListener('lab-context',e=>{
   const next=prefix+JSON.stringify(e.detail);
   if(key===next)return;
   reset(false);key=next;
   let last;
   try{
     const pack=JSON.parse(storage().getItem(key)||'null');
     if(!pack)return;
     serial=Number(pack.serial)||0;
     for(const data of pack.items){
       if(!lookup(data.id) && !/^upload-[0-9a-f-]+$/.test(data.id))continue;
       const s=makeRecord(data.id,data.num,data.video);
       s.turns=Array.isArray(data.turns)?data.turns.map(t=>t.ref?t:{...t,reply:publicReply(t.reply)}).filter(t=>t.ref||t.reply):[];s.draft=data.draft||'';
       s.ref=data.ref||'';s.frameMask=data.frameMask||'';
     }
     last=records.get(pack.id)||records.values().next().value;
   }catch{failed=true;hint()}
   if(last)choose(last);
 });
 function drawTabs(){
   strip.replaceChildren();strip.hidden=!records.size;
   for(const s of records.values()){
     const b=btn(title(s)+(s.busy||s.loading?' …':s.turns.length?' · '+s.turns.length:''),()=>choose(s));
     b.setAttribute('aria-pressed',String(s===active));strip.append(b);
   }
   for(const b of host.querySelectorAll('.practice button'))b.setAttribute('aria-pressed',String(active?.id===b.dataset.id));
 }
 function controls(){
   drawTabs();
   const s=active, working=!!(s?.busy||s?.loading), answered=!!s?.turns.some(x=>!x.ref&&!x.note&&x.mask===mask(s));
   note.readOnly=working;
   cloud.disabled=working||!selected(s).length;
   cloud.textContent=working?t('处理中…','Working…'):answered?t('继续追问','Follow up'):t('开始识别','Identify');
   note.placeholder=answered?t('哪些特征还需要补拍？','What should I capture next?'):t('你看到什么？也可以请我展示轮虫对照图。','What do you notice? Or ask for rotifer photos.');
   save.hidden=!s?.turns.length;
   clear.hidden=!s;clear.textContent=t('移除此样本','Remove sample');
   q('.lab-welcome').hidden=!!s?.turns.length;
   zone.classList.toggle('compact',!!s?.frames.length);
   status.textContent=s?.error || (s?.busy?t('生物识别小助手正在观察…','Examining this sample…'):'');
   const sameView=s?.turns.filter(x=>!x.ref && x.mask===mask(s)) || [];
   showSampleHelp(q('form'),note,working||cloud.disabled?[]:sameView,!!s?.video && selected(s).length>1,en);
   hint();
 }
 function drawGallery(id){
   gallery.replaceChildren();delete gallery.dataset.id;
   const m=lookup(id);
   if(m)mountReferences(m,gallery);
   for(const b of palette.children)b.setAttribute('aria-pressed',String(b.dataset.id===id));
 }
 function showReference(id){
   if(active){active.ref=id;persist()}
   drawGallery(id);refs.open=true;
   refs.scrollIntoView({block:'start'});
 }
 function say(label,txt){
   const p=el('p');p.append(el('b','',label),document.createTextNode(txt));log.append(p);
   return p;
 }
 function transcript(s){
   log.replaceChildren();
   for(const entry of s?.turns||[]){
     if(entry.question)say(t('我','Me'),entry.question);
     if(entry.ref){
       const label=lookup(entry.ref)?.name||t('课堂样本','Classroom samples');
       const row=say(t('课堂对照图','Reference images'),'');
       row.append(btn(t('查看','View ')+label,()=>showReference(entry.ref)));
     }else{
       const frames=s.video && entry.mask ? ' · '+t('帧 ','Frames ')+entry.mask.split('').join(', '):'';
       say((entry.note?t('课堂提示','Field note'):t('生物识别小助手','Organism ID assistant'))+frames,entry.reply);
     }
   }
   log.scrollTop=log.scrollHeight;
 }
 function drawFrames(s){
   const view=q('.fl-frames');view.replaceChildren();
   if(!s){info.textContent=startInfo;return}
   if(s.loading){info.textContent=t('正在准备画面…','Preparing frames…');return}
   if(!s.frames.length){
     info.textContent=s.error || t('问答已保留。重新选择同一份文件即可继续。','Your notes are here. Select the same file to continue.');
     return;
   }
   for(const [i,f] of s.frames.entries()){
     const pic=new Image(),toggle=btn('',()=>{
       if(s!==active||s.busy||!s.video)return;
       f.omit=!f.omit;s.frameMask=mask(s);
       drawFrames(s);controls();persist();
     });
     pic.src=f.url;pic.alt=title(s)+' '+(i+1);
     toggle.setAttribute('aria-pressed',String(!f.omit));
     toggle.append(pic,el('span','',(f.omit?t('未选择 ','Excluded '):t('✓ 已选择 ','✓ Selected '))+(i+1)));view.append(toggle);
   }
   info.textContent=title(s)+' · '+(s.video ? selected(s).length?t('点选画面可排除或恢复。','Tap frames to exclude or restore them.'):t('请至少选择一帧。','Select at least one frame.') : t('单张照片只能判断静态特征。','A still image shows shape, not movement.'));
 }
 function render(){
   note.value=active?.draft||'';
   transcript(active);drawFrames(active);controls();
   gallery.replaceChildren();delete gallery.dataset.id;
   drawGallery(active?.ref||'');
   refs.open=!!active?.ref;
 }
 function rememberDraft(){
   if(active && !active.busy)active.draft=note.value;
   persist();
 }
 note.addEventListener('input',rememberDraft);
 async function choose(s,src){
   latest++;
   if(s!==active){
     host.dispatchEvent(new window.Event('reset'));
     rememberDraft();active=s;
   }
   const item=lookup(s.id);
   const source=src||item?.video||item?.photo;
   const prepare=source && !s.frames.length && !s.loading;
   if(prepare){s.loading=true;s.error=''}
   render();persist();
   if(!prepare)return;
   try{
     const frames=await framesOf(source,s.video);
     if(!valid(s))return;
     s.frames=frames;
     if(s.frameMask)frames.forEach((f,i)=>f.omit=!s.frameMask.includes(String(i+1)));
     s.frameMask=mask(s);
   }catch{
     s.error=t('无法读取画面，请改用清晰截图或 MP4。','Cannot read the file. Try a screenshot or MP4.');
   }finally{
     s.loading=false;
     if(valid(s)){if(active===s){drawFrames(s);controls()}else drawTabs();persist()}
   }
 }
 async function loadFile(f){
   if(!f)return;
   input.value='';
   const type=(!f.type||f.type==='application/octet-stream')?({heic:'image/heic',heif:'image/heif',mov:'video/quicktime',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',webm:'video/webm'})[f.name.split('.').pop().toLowerCase()]:f.type;
   if(!f.size||f.size>32*1024*1024||! /^(image\/(png|jpeg|webp|heic|heif)|video\/(mp4|webm|quicktime))$/.test(type)){
     info.textContent=f.size>32*1024*1024?t('文件超过 32 MB，请剪短或截取画面。','File exceeds 32 MB. Trim the clip or take a screenshot.'):t('文件为空或格式不支持。','Empty or unsupported file.');return;
   }
   const ticket=++latest;
   info.textContent=t('正在打开文件…','Opening file…');
   let id;
   try{
     const hash=await crypto.subtle.digest('SHA-256',await f.arrayBuffer());
     id='upload-'+Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
   }catch{
     id='upload-'+crypto.randomUUID();
   }
   if(ticket!==latest)return;
   const s=records.get(id)||makeRecord(id,++serial,type.startsWith('video/'));
   const url=URL.createObjectURL(f);
   try{await choose(s,url)}finally{URL.revokeObjectURL(url)}
 }
 input.onchange=()=>loadFile(input.files[0]);
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};
 zone.ondragleave=()=>zone.classList.remove('over');
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');loadFile(e.dataTransfer.files[0])};
 clear.onclick=()=>{
   if(!active || !window.confirm(t('移除此样本和它的问答记录？其他样本会保留。','Remove only this sample and its notes?')))return;
   latest++;records.delete(active.id);active=null;
   const next=records.values().next().value;
   if(next)choose(next);else{render();persist()}
 };
 for(const m of samples){
   const b=btn(m.name+(m.video?t(' · 视频',' · Video'):t(' · 照片',' · Photo')),()=>choose(records.get(m.id)||makeRecord(m.id,0,!!m.video)));
   b.dataset.id=m.id;q('.practice div').append(b);
   const a=btn(m.name,()=>showReference(m.id));a.dataset.id=m.id;palette.append(a);
 }
 q('form').onsubmit=async e=>{
   e.preventDefault();
   const s=active;
   if(!s||cloud.disabled)return;
   const question=note.value.trim();
   const frameMask=mask(s);
   const view=s.turns.filter(x=>!x.ref && x.mask===frameMask);
   if(!question && view.some(x=>!x.note)){
     status.textContent=t('请输入你想追问的问题。','Enter a follow-up question.');note.focus();return;
   }
   const ref=pictureRequest(question,lookup(s.id)?.id);
   s.draft=question;s.error='';note.blur();
   const mixed=ref && /为什|怎么|如何|哪些|哪里|区别|帮我|分析|辨认|识别|是不是|有什么|解释|验证|判断|特征|这[张幅]|\b(?:why|how|which|difference|explain|identify|tell|features?|my|this)\b/i.test(question);
   if(ref && !mixed){
     s.turns.push({question,ref});s.draft='';note.value='';
     transcript(s);controls();showReference(ref);return;
   }
   const move=samplePrompt(question,view,!!s.video && selected(s).length>1,en);
   if(move.focus){
     s.draft='';note.value='';controls();persist();
     status.textContent=t('可以点下方的追问方向，或保存这次记录。','Choose a different question or save your notes.');
     const target=q('.mentor-options button') || save;
     target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
     return;
   }
   if(move.note){
     s.turns.push({question,note:true,reply:move.reply,level:move.level,mask:frameMask});
     s.draft='';note.value='';
     transcript(s);controls();persist();
     log.scrollIntoView({block:'nearest'});
     return;
   }
   s.busy=true;controls();persist();
   try{
     const frames=selected(s).map(f=>f.url.split(',')[1]);
     const turns=view.filter(x=>!x.note).slice(-2).map(({question,reply})=>({question,reply}));
     const result=await request('/api/water/identify',{method:'POST',body:{frames,question:move.query,turns}});
     if(!valid(s))return;
     const reply=publicReply(result.reply).replace(/\*\*/g,'');
     if(!reply)throw Error(t('没有收到答复，请重试。','No reply. Please try again.'));
     s.turns.push({question,level:move.level,reply,mask:frameMask});
     if(mixed){s.turns.push({ref});s.ref=ref;}
     s.draft='';onIdentify();
   }catch(err){s.error=err.message}
   finally{
     s.busy=false;
     if(valid(s)){
       persist();
       if(active===s){
         note.value=s.draft;transcript(s);controls();
         if(!s.error && mixed){drawGallery(ref);refs.open=true;}
         if(!s.error && window.matchMedia?.('(max-width:760px)').matches)log.scrollIntoView({block:'nearest'});
       }else drawTabs();
     }
   }
 };
 save.onclick=()=>{
   const s=active;if(!s)return;
   const lines=['LabMate · '+title(s),document.getElementById('lab-site')?.textContent||''];
   for(const x of s.turns){
     if(x.question)lines.push(t('我 · ','Me · ')+x.question);
     if(x.ref)lines.push(t('课堂对照图 · ','Reference images · ')+(lookup(x.ref)?.name||t('课堂样本','Classroom samples')));
     else lines.push((x.note?t('课堂提示','Field note'):t('生物识别小助手','Organism ID assistant'))+(s.video?' · '+t('帧 ','Frames ')+x.mask.split('').join(', '):'')+'\n'+x.reply);
   }
   const a=el('a');
   a.href=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\n\n')],{type:'text/plain;charset=utf-8'}));
   a.download='LabMate-'+title(s)+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 render();
}
