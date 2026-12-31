import {bindNotebook} from './sample-notebook.js?build=mentor4';
// Course field specimens. These are working identifications, not species determinations.
export const FIELD = [
 {id:'disc',name:'盘星藻',latin:'Pediastrum-like',category:'群体绿藻',tagline:'先看外轮廓，再看边缘细胞。',motionBadge:'照片 · 截图裁切',
 features:['许多绿色小格拼成一片近圆形的薄盘。','部分边缘细胞向外突出，中心的细胞排列紧密。'],
 inspirations:['可把盘状群体的出现频率与光照、营养盐记录放在一起比较。','同样观察五个视野，每个完整群体只记一次。'],
 whyDeep:'藻类生长会受光照和营养盐共同影响。盘状群体多的地方是否也更向阳？需要多个样点的记录才能比较。',pitfallTip:'截图细节有限。仅凭边缘突出，无法确定是短棘盘星藻，也不能直接判断富营养化。',likelyWhere:'对比向阳与背阴的开阔水面',habitatTags:['水面','光照'],ask:'小格是沿一条线排开，还是在两个方向上拼成一片？'},
 {id:'row',name:'栅藻',latin:'Scenedesmus-like',category:'群体绿藻',tagline:'数数有几个细胞并排。',motionBadge:'照片 · 原视野',
 features:['四个黄绿色长形单元并排，像一段小栅栏。','观察相邻单元是否相连，边缘有没有细长突起。'],
 inspirations:['比较不同点位，一排排的群体是否同样常见。','可和盘星藻分别计数，再比较绿藻群体组成。'],
 whyDeep:'浮游绿藻可参与初级生产。光照、水体停留时间和摄食都可能影响数量，观察到一排无法推算氮磷浓度。',pitfallTip:'照片偏模糊，细刺看不清。栅藻类也有相似近属，宜保留到形态类群。',likelyWhere:'比较静水区和有水流的水面',habitatTags:['浮游','缓流'],ask:'并排的单元能逐个数出来吗？它们之间有连续的边界吗？'},
 {id:'diatom',name:'羽纹硅藻',latin:'Pennate diatom',category:'硅藻',tagline:'沿长轴想象一条线，比较两侧。',motionBadge:'视频 01 · 近景',clip:'pennate',
 features:['黄褐色，轮廓狭长，像一只小舟。','沿长轴两侧近似对称，暂停后看两端是否逐渐收窄。'],
 inspirations:['可比较附着物附近与开阔水中的硅藻记录。','若要评价水质，需要进一步区分不同类群及其相对丰度。'],
 whyDeep:'不同硅藻对营养盐等环境条件的响应不同。正式评价常看群落组成，单独一枚舟形目标给不出水质等级。',pitfallTip:'视频中看不清细纹和壳缝，先记为疑似羽纹硅藻。形状相似不等于同属。',likelyWhere:'观察石面、水草旁与开阔水的差异',habitatTags:['附着物','水草'],ask:'暂停后，能看到两端收窄、左右近似对称的连续外壳吗？'},
 {id:'rotifer',name:'轮虫',latin:'Rotifera',category:'微型动物',tagline:'用连续画面区分自身伸缩与随水漂动。',motionBadge:'视频 02 · 近景',clip:'wheel',
 features:['半透明的身体从弯曲、缩短到逐渐伸长。','以旁边的绿色团块为参照，比较头端和身体轮廓的变化。'],
 inspirations:['把轮虫的活动记录与同一视野里的微藻、碎屑放在一起比较。','不同点位中，轮虫和微藻的数量是否一起变化？'],
 whyDeep:'一些轮虫摄食微藻和微小颗粒。它们的数量和类群组成可提供食物网线索，也会受捕食和季节影响。',pitfallTip:'这段未清楚显示头冠或咀嚼器。不能仅凭活动断言水中无毒、溶氧充足或适合饮用。',likelyWhere:'比较碎屑边缘与开阔水中的活动个体',habitatTags:['碎屑旁','浮游'],ask:'旁边的碎屑不动时，身体还会缩短或伸长吗？能看到头端纤毛吗？'}
].map(m=>({...m,photo:'./media/field/'+(m.clip||m.id)+'.webp',video:m.clip?'./media/field/'+m.clip+'.mp4':'',photoAlt:m.tagline,shortCue:m.tagline,observeChips:m.features,annotations:[],waterInspiration:m.inspirations.join(' '),whyMechanism:m.whyDeep,boundaryTip:m.pitfallTip}));
// High-resolution references stay separate from field samples and from model input.
export const REFERENCES={
 disc:[
  ['disc-1.jpg','沿外圈数一数，哪些细胞向外伸出了角？','Luis Fernández García · CC BY-SA 2.1 ES','Pediastrum.jpg','https://creativecommons.org/licenses/by-sa/2.1/es/'],
  ['disc-2.jpg','比较中心多边形小格与最外圈的突起。','AllTogetherAsOneForever · CC0','Pediastrum_sp.jpg','https://creativecommons.org/publicdomain/zero/1.0/']],
 row:[
  ['row-3.webp','课堂参考截图 · 对比排列方式与外缘细刺。','课堂提供 · Google AI Overview 截图，图源标注见原图'],
  ['row-1.png','比较四个细胞的排列和外侧的长刺。','PavelB01 · CC BY-SA 4.0','Modelový_organismus_-_zelená_řasa_Scenedesmus_quadricauda.png','https://creativecommons.org/licenses/by-sa/4.0/'],
  ['row-2.jpg','去掉颜色线索，还能从排列认出它吗？','NOAA GLERL · 公有领域','Scenedesmus_GLERL.jpg']],
 diatom:[
  ['diatom-1.webp','沿长轴对比两侧的黄褐色区域，留意两端如何收窄。','课堂提供 · 羽纹硅藻参考图'],
  ['diatom-2.webp','混合硅藻视野。试找一枚舟形个体，再比较旁边的圆盘形个体。','Gordon T. Taylor · 公有领域','Diatoms_through_the_microscope.jpg']],
 rotifer:[
  ['rotifer-1.webp','从身体较宽的头端看向较窄的足端。比例尺仅适用于这张图。','© Michael Plewka 2018 · 课堂提供'],
  ['rotifer-2.webp','留意右侧的纤毛和左侧的趾。实拍中看不清的结构应记作待核对。','Sergii Trofymchuk · Dreamstime 78290727 · 预览图']]
};
export function mountReferences(m, mount=document.getElementById('field-refs')){
 if(!mount||mount.dataset.id===m.id)return;
 mount.dataset.id=m.id;
 const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
 mount.replaceChildren();
 const title=make('div','','rf-head');title.append(make('strong','高清对照  /  '+m.name),make('span','点击放大 · 不同个体，倍率可能不同'));mount.append(title);
 const group=make('div','','rf-grid');mount.append(group);if(REFERENCES[m.id].length===3)group.classList.add('rf-three');
 let dialog=document.getElementById('rf-viewer');
 if(!dialog){
  dialog=make('dialog','','rf-viewer');dialog.id='rf-viewer';
  const close=make('button','关闭 ×');close.type='button';close.onclick=()=>dialog.close();
  dialog.append(close,make('img'),make('p'));document.body.append(dialog);
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
 }
 for(const [file,tip,author,link,license] of REFERENCES[m.id]){
  const card=make('figure'),pic=make('img'),zoom=make('button'),credit=make('small');
  pic.src=fieldSource('./media/field/refs/'+file);pic.alt=m.name+' · '+tip;
  zoom.type='button';zoom.append(pic,make('span','放大 ↗'));zoom.onclick=()=>{
   const full=dialog.querySelector('img');full.src=pic.src;full.alt=pic.alt;
   dialog.querySelector('p').textContent=author;dialog.showModal()
  };
  if(link){
   const a=make('a',author);a.href='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(link);a.target='_blank';a.rel='noopener noreferrer';credit.append(a);
   if(license){const b=make('a','许可');b.href=license;b.target='_blank';b.rel='noopener noreferrer';credit.append(' · ',b)}
  }else credit.textContent=author;
  card.append(zoom,credit);group.append(card)
 }

}
function fieldSource(file){return file}

// Field observations belong to existing cards. They never affect course progress.
export const sampleIds = {'green-algae': ['disc', 'row'], diatom: ['diatom'], rotifer: ['rotifer']};

const waterClue = {
  "disc": "比较向阳和背阴处的盘星藻群体数。光照和营养盐都能影响生长，看见一团还不能判断水体富营养化。",
  "row": "在相同数量的视野里，哪处的栅藻更常见？水流和光照也会影响数量，不能直接推算氮磷浓度。",
  "diatom": "不同硅藻对营养盐的反应不同。比较各点位有哪些硅藻、各占多少，比只找到一枚更有用。",
  "rotifer": "一些轮虫以微藻为食。哪处轮虫和微藻一起增多？这能提示食物来源的变化，单凭轮虫活跃无法判断水质好坏。"
};
export function mountSamples() {
  const host = document.getElementById('sample-options');
  if (host.firstChild) return;
  const bar = document.createElement('div');
  bar.className = 'sample-bar';
  const panel = document.createElement('div');
  panel.id = 'sample-panel';
  panel.hidden = true;
  host.append(bar, panel);
  for (const m of FIELD) {
    const btn = document.createElement('button');
    btn.dataset.sample = m.id;
    const cover = document.createElement('div');
    cover.className = 'field-cover';
    const image=document.createElement('img');
    image.src=fieldSource(m.photo);
    image.alt=m.name+'课堂样本';
    cover.append(image);
    const label = document.createElement('strong');
    label.textContent = m.name;
    const tag = document.createElement('span');
    tag.textContent = m.video ? '▶ 实拍视频' : '实拍照片';
    btn.append(cover,label,tag);
    btn.type = 'button';

    btn.setAttribute('aria-controls', panel.id);
    btn.setAttribute('aria-expanded', 'false');
    bar.append(btn);
    btn.onclick = () => {
      const closing = btn.getAttribute('aria-expanded') === 'true';
      panel.querySelector('video')?.pause();
      panel.replaceChildren();
      for (const tab of bar.querySelectorAll('button')) {
        tab.setAttribute('aria-expanded', String(!closing && tab === btn));
      }
      panel.hidden = closing;
      if (closing) return;
      const parent = Object.keys(sampleIds).find(k=>sampleIds[k].includes(m.id));
      document.querySelector('#microbe-grid [data-id="'+parent+'"]')?.click();
      panel.innerHTML = `<div class="sample-view">
        <div><strong></strong><p></p></div>
      </div><section class="field-refs" id="field-refs"></section>`;
      const media = document.createElement(m.video ? 'video' : 'img');
      if (m.video) {
        Object.assign(media, {id:'field-clip', controls:true, muted:true, loop:true,
          playsInline:true, preload:'metadata', poster:m.photo, src:m.video});
        media.setAttribute('aria-label', m.name + '课堂实拍');
      } else {
        media.src = m.photo;
        media.alt = m.name + '课堂实拍';
      }
      panel.querySelector('.sample-view').prepend(media);
      panel.querySelector('strong').textContent = "水质线索 · " + m.name;
      panel.querySelector('p').textContent = waterClue[m.id];
      mountReferences(m);
      panel.scrollIntoView({behavior:'smooth',block:'start'});
    };
  }
}

function capture(obj){
 const w=obj.videoWidth||obj.naturalWidth,h=obj.videoHeight||obj.naturalHeight;
 const scale=Math.min(1,1080/Math.max(w,h)),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(w*scale)); c.height=Math.max(1,Math.round(h*scale));
 c.getContext('2d').drawImage(obj,0,0,c.width,c.height);
 let url;
 for(const quality of [.88,.78,.68,.54]){
   url=c.toDataURL('image/jpeg',quality);
   if(url.length<850000) return {url};
 }
 throw Error('画面过大，请裁剪后重试。');
}
async function framesOf(source,video){
 if(!video){
  const i=new Image();let id;
  try{
   await new Promise((resolve,reject)=>{
    id=setTimeout(reject,15000);i.onload=resolve;i.onerror=reject;i.src=source;
   });
   return [capture(i)]
  }finally{clearTimeout(id);i.removeAttribute('src')}
 }
 const v=document.createElement('video');v.muted=true;v.preload='auto';v.playsInline=true;
 function wait(type,action){
   return new Promise((resolve,reject)=>{
     const clean=()=>{clearTimeout(id);v.onerror=null;v['on'+type]=null};
     const fail=()=>{clean();reject(new Error('视频无法解码，请换用 MP4 或截图。'))};
     const id=setTimeout(fail,12000);v.onerror=fail;v['on'+type]=()=>{clean();resolve()};action();
   });
 }
 try{
  await wait('loadedmetadata',()=>{v.src=source;v.load()});
  if(!Number.isFinite(v.duration)||v.duration<=0)throw Error('视频时长无效。');
  const out=[];
  for(const t of [.18,.5,.82]){await wait('seeked',()=>{v.currentTime=v.duration*t});out.push(capture(v))}
  return out;
 }finally{v.removeAttribute('src');v.load()}
}
export function mountLab(host,request,onIdentify){
 host.innerHTML=`
 <div class="lab-board">
   <section class="lab-half">
    <h3>选择显微画面</h3>
    <label class="upload-zone">
     <svg width="42" height="42" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="3" y="7" width="31" height="26" rx="5"/><path d="M4 27l9-9 7 7 4-4 9 9"/><circle cx="25" cy="15" r="3"/><circle cx="31" cy="29" r="8" fill="#f5fcf9"/><path d="M31 25v8m-4-4h8"/></svg>
     <strong>选择照片或视频</strong>
     <span>也可以拖放文件到这里</span>
     <input type="file" aria-label="选择显微照片或视频" accept="image/jpeg,image/webp,image/png,image/heic,image/heif,video/mp4,video/quicktime,video/webm,.jpg,.jpeg,.png,.webp,.heic,.heif,.mov,.mp4,.webm">
    </label>
    <div class="file-tools"><span>照片或短视频，限 32 MB。推荐 JPG 或 MP4，HEIC 和 MOV 取决于手机能否解码。</span><button type="button" class="fl-clear" hidden>清空</button></div>
    <div class="fl-frames"></div>
    <p class="fl-info" role="status">选好后先在本机预览。视频会抽取 3 帧，可取消模糊的画面。</p>
    <details class="practice"><summary>用课堂样本练习</summary><div></div></details>
   </section>
   <section class="lab-half lab-talk">
    <h3>与 AI 一起辨认</h3>
    <div class="fl-log" aria-live="polite"></div>
    <div class="lab-welcome"><b>你看到了什么？</b><p>它是单独出现，还是几个排在一起？留意形状、颜色和相对位置，想想还有什么细节看不清。</p></div>
    <form>
      <label class="fl-note">你的观察或问题（选填）<input maxlength="240" placeholder="例如，中央四个小格是同一个群体吗？"></label>
      <div class="fl-actions"><button class="fl-ai" type="submit" disabled>开始识别</button><button class="fl-save" type="button" hidden>保存问答记录</button></div>
    </form>
    <p class="lab-request" role="status"></p>
    <p class="fl-privacy">点击识别或追问时，所选画面和相关问答会发送给第三方 AI 服务处理。请裁去姓名和人脸。整段视频和声音不会上传。</p>
   </section>
 </div>
 <div class="lab-conclusion"><strong>回到最初的猜想</strong><p>把 AI 提出的候选与课堂样本对照。记下一条能在画面中核实的证据和一个仍不确定的地方。只凭一张照片不能判断整体水质。</p></div>`;
 bindNotebook({host, request, onIdentify, en:false, samples:FIELD, framesOf, mountReferences});
}
