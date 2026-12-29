// Course field specimens. These are working identifications, not species determinations.
export const FIELD = [
 {id:'disc',name:"Pediastrum",latin:'Pediastrum-like',category:"Colonial green algae",tagline:"Look at the outer outline first, then the edge cells.",motionBadge:"Photo · screenshot crop",
 features:["Many small green squares form a nearly circular thin disc.","Some edge cells stick outward, while the center cells are tightly packed."],
 inspirations:["You can compare how often the disc-shaped colonies appear with the light and nutrient records.","Observe five fields of view the same way, count each complete colony only once."],
 whyDeep:"Algal growth is affected by both light and nutrients. Are places with more disc-shaped colonies also more sunny? You need records from multiple sites to compare.",pitfallTip:"The screenshot detail is limited. From the outward projections alone, you cannot determine if it is Pediastrum duplex, nor directly judge eutrophication.",likelyWhere:"Compare sunny and shady open water surfaces",habitatTags:["Water surface","Light"],ask:"Are the small squares lined up along one line, or packed into a sheet in two directions?"},
 {id:'row',name:"Scenedesmus",latin:'Scenedesmus-like',category:"Colonial green algae",tagline:"Count how many cells are side by side.",motionBadge:"Photo · original field of view",
 features:["Four yellow-green elongated units side by side, like a little fence.","Check whether adjacent units are connected and whether the edges have long thin projections."],
 inspirations:["Compare different sites to see if the row-like colonies are equally common.","You can count them separately from Pediastrum, then compare the green algae colony composition."],
 whyDeep:"Planktonic green algae can take part in primary production. Light, water residence time, and grazing can all affect their numbers. Seeing a row cannot tell you the nitrogen and phosphorus concentrations.",pitfallTip:"The photo is a bit blurry, and the fine spines are unclear. Scenedesmus has similar related genera, so it is better to keep it at the morphotype group level.",likelyWhere:"Compare still water areas and water surfaces with flow",habitatTags:["Planktonic","Slow flow"],ask:"Can the side-by-side units be counted one by one? Is there a continuous boundary between them?"},
 {id:'diatom',name:"Pennate diatoms",latin:'Pennate diatom',category:"Diatoms",tagline:"Imagine a line along the long axis and compare the two sides.",motionBadge:"Video 01 · close-up",clip:'pennate',
 features:["Yellow-brown, narrow outline, like a little boat.","Nearly symmetrical on both sides along the long axis. When paused, see if the ends gradually narrow."],
 inspirations:["Compare diatom records near attachments and in open water.","To evaluate water quality, you need to further distinguish different groups and their relative abundance."],
 whyDeep:"Different diatoms respond differently to environmental conditions like nutrients. Formal assessments often look at community composition. A single boat-shaped target cannot give a water quality grade.",pitfallTip:"The fine stripes and raphe are not clear in the video, so record it as suspected pennate diatom. Similar shape does not mean the same genus.",likelyWhere:"Observe differences on rocks, beside aquatic plants, and in open water",habitatTags:["Attachments","Aquatic plants"],ask:"When paused, can you see a continuous shell that narrows at both ends and is nearly symmetrical left and right?"},
 {id:'rotifer',name:"Rotifers",latin:'Rotifera',category:"Microscopic animals",tagline:"Use continuous footage to tell self-contraction from drifting with water.",motionBadge:"Video 02 · close-up",clip:'wheel',
 features:["A translucent body goes from bending and shortening to gradually lengthening.","Use the green clump beside it as a reference to compare changes in the head end and body outline."],
 inspirations:["Compare the rotifer activity records with the microalgae and debris in the same field of view.","At different sites, do rotifer and microalgae numbers change together?"],
 whyDeep:"Some rotifers feed on microalgae and tiny particles. Their numbers and group composition can provide food web clues, and they are also affected by predation and season.",pitfallTip:"This clip does not clearly show the corona or mastax. You cannot claim from movement alone that the water is non-toxic, has enough dissolved oxygen, or is safe to drink.",likelyWhere:"Compare active individuals at debris edges and in open water",habitatTags:["Beside debris","Planktonic"],ask:"When the debris beside it is still, does the body still shorten or lengthen? Can you see cilia at the head end?"}
].map(m=>({...m,photo:'./media/field/'+(m.clip||m.id)+'.webp',video:m.clip?'./media/field/'+m.clip+'.mp4':'',photoAlt:m.tagline,shortCue:m.tagline,observeChips:m.features,annotations:[],waterInspiration:m.inspirations.join(' '),whyMechanism:m.whyDeep,boundaryTip:m.pitfallTip}));
// High-resolution references stay separate from field samples and from model input.
export const REFERENCES={
 disc:[
  ['disc-1.jpg',"Count along the outer ring, which cells have projections sticking outward?",'Luis Fernández García · CC BY-SA 2.1 ES','Pediastrum.jpg','https://creativecommons.org/licenses/by-sa/2.1/es/'],
  ['disc-2.jpg',"Compare the central polygonal small squares with the projections on the outermost ring.",'AllTogetherAsOneForever · CC0','Pediastrum_sp.jpg','https://creativecommons.org/publicdomain/zero/1.0/']],
 row:[
  ['row-3.webp',"Classroom reference screenshot · compare arrangement and outer edge fine spines.","Provided for class · Google AI Overview screenshot, see original for image credits"],
  ['row-1.png',"Compare the arrangement of the four cells and the long spines on the outside.",'PavelB01 · CC BY-SA 4.0','Modelový_organismus_-_zelená_řasa_Scenedesmus_quadricauda.png','https://creativecommons.org/licenses/by-sa/4.0/'],
  ['row-2.jpg',"Without color cues, can you still recognize it from the arrangement?","NOAA GLERL · Public domain",'Scenedesmus_GLERL.jpg']],
 diatom:[
  ['diatom-1.webp',"Compare the yellow-brown areas on both sides along the long axis and notice how the ends narrow.","Provided for class · Pennate diatom reference image"],
  ['diatom-2.webp',"Mixed diatom field of view. Try to find a boat-shaped individual, then compare it with the round disc-shaped individual next to it.","Gordon T. Taylor · Public domain",'Diatoms_through_the_microscope.jpg']],
 rotifer:[
  ['rotifer-1.webp',"Look from the wider head end to the narrower foot end. The scale bar applies only to this image.","© Michael Plewka 2018 · Provided for class"],
  ['rotifer-2.webp',"Notice the cilia on the right and the toe on the left. Structures that cannot be clearly seen in the live photo should be recorded as to be confirmed.","Sergii Trofymchuk · Dreamstime 78290727 · Preview image"]]
};
export function mountReferences(m){
 const mount=document.getElementById('field-refs');
 if(!mount||mount.dataset.id===m.id)return;
 mount.dataset.id=m.id;
 const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e};
 mount.replaceChildren();
 const title=make('div','','rf-head');title.append(make('strong',"High-definition comparison  /  "+m.name),make('span',"Click to enlarge · Different individuals, magnification may vary"));mount.append(title);
 const group=make('div','','rf-grid');mount.append(group);if(REFERENCES[m.id].length===3)group.classList.add('rf-three');
 let dialog=document.getElementById('rf-viewer');
 if(!dialog){
  dialog=make('dialog','','rf-viewer');dialog.id='rf-viewer';
  const close=make('button',"Close ×");close.type='button';close.onclick=()=>dialog.close();
  dialog.append(close,make('img'),make('p'));document.body.append(dialog);
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
 }
 for(const [file,tip,author,link,license] of REFERENCES[m.id]){
  const card=make('figure'),pic=make('img'),zoom=make('button'),credit=make('small');
  pic.src=fieldSource('./media/field/refs/'+file);pic.alt=m.name+' · '+tip;
  zoom.type='button';zoom.append(pic,make('span',"Enlarge ↗"));zoom.onclick=()=>{
   const full=dialog.querySelector('img');full.src=pic.src;full.alt=pic.alt;
   dialog.querySelector('p').textContent=tip+'  ·  '+author;dialog.showModal()
  };
  if(link){
   const a=make('a',author);a.href='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(link);a.target='_blank';a.rel='noopener noreferrer';credit.append(a);
   if(license){const b=make('a',"License");b.href=license;b.target='_blank';b.rel='noopener noreferrer';credit.append(' · ',b)}
  }else credit.textContent=author;
  card.append(zoom,make('figcaption',tip),credit);group.append(card)
 }
 const footer=make('div','','rf-foot');
 footer.append(make('span',"Comparison images are for reference only. After sampling, upload your own microscope image in step 5, or choose this sample to practice."));mount.append(footer);
}
function fieldSource(file){return file}

// Field observations belong to existing cards. They never affect course progress.
export const sampleIds = {'green-algae': ['disc', 'row'], diatom: ['diatom'], rotifer: ['rotifer']};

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
    const [file]=REFERENCES[m.id][m.id==='row'?1:0];
    const image=document.createElement('img');
    image.src=fieldSource('./media/field/refs/'+file);
    image.alt=m.name+"Reference image";
    cover.append(image);
    const label = document.createElement('strong');
    label.textContent = m.name;
    const tag = document.createElement('span');
    tag.textContent = m.video ? "▶ Live video" : "Live photo";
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
        <div><strong></strong><p></p><p></p></div>
      </div><section class="field-refs" id="field-refs"></section>`;
      const media = document.createElement(m.video ? 'video' : 'img');
      if (m.video) {
        Object.assign(media, {id:'field-clip', controls:true, muted:true, loop:true,
          playsInline:true, preload:'metadata', poster:m.photo, src:m.video});
        media.setAttribute('aria-label', m.name + "Classroom photo");
      } else {
        media.src = m.photo;
        media.alt = m.name + "Classroom photo";
      }
      panel.querySelector('.sample-view').prepend(media);
      panel.querySelector('strong').textContent = m.ask;
      const [cue, tip] = panel.querySelectorAll('p');
      cue.textContent = m.whyDeep;
      tip.textContent = m.pitfallTip;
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
 throw Error("Image is too large, please crop and try again.");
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
     const fail=()=>{clean();reject(new Error("Video cannot be decoded, please use MP4 or a screenshot."))};
     const id=setTimeout(fail,12000);v.onerror=fail;v['on'+type]=()=>{clean();resolve()};action();
   });
 }
 try{
  await wait('loadedmetadata',()=>{v.src=source;v.load()});
  if(!Number.isFinite(v.duration)||v.duration<=0)throw Error("Invalid video duration.");
  const out=[];
  for(const t of [.18,.5,.82]){await wait('seeked',()=>{v.currentTime=v.duration*t});out.push(capture(v))}
  return out;
 }finally{v.removeAttribute('src');v.load()}
}
export function mountLab(host,request,onIdentify){
 host.innerHTML=`\n <div class=\"lab-board\">\n   <section class=\"lab-half\">\n    <h3>Choose a photo or video</h3>\n    <label class=\"upload-zone\">\n     <svg width=\"42\" height=\"42\" viewBox=\"0 0 40 40\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"7\" width=\"31\" height=\"26\" rx=\"5\"/><path d=\"M4 27l9-9 7 7 4-4 9 9\"/><circle cx=\"25\" cy=\"15\" r=\"3\"/><circle cx=\"31\" cy=\"29\" r=\"8\" fill=\"#f5fcf9\"/><path d=\"M31 25v8m-4-4h8\"/></svg>\n     <strong>Select photo or video</strong>\n     <span>You can also drag and drop files here</span>\n     <input type=\"file\" aria-label=\"Select microscope photo or video\" accept=\"image/jpeg,image/webp,image/png,image/heic,image/heif,video/mp4,video/quicktime,video/webm,.jpg,.jpeg,.png,.webp,.heic,.heif,.mov,.mp4,.webm\">\n    </label>\n    <div class=\"file-tools\"><span>Photo or short video, limit 32 MB. Recommended JPG or MP4, HEIC and MOV depend on whether your phone can decode them.</span><button type=\"button\" class=\"fl-clear\" hidden>Clear</button></div>\n    <div class=\"fl-frames\"></div>\n    <p class=\"fl-info\" role=\"status\">After selecting, preview on your device first. Videos will extract 3 frames, and you can cancel blurry images.</p>\n    <details class=\"practice\"><summary>Practice with classroom sample</summary><div></div></details>\n   </section>\n   <section class=\"lab-half lab-talk\">\n    <h3>Identify with AI</h3>\n    <div class=\"fl-log\" aria-live=\"polite\"></div>\n    <div class=\"lab-welcome\"><b>What do you see?</b><p>Is it alone or several arranged together? Notice shape, color and relative position, and think about what details are still unclear.</p></div>\n    <form>\n      <label class=\"fl-note\">Your observation or question (optional)<input maxlength=\"240\" placeholder=\"For example, are the four central small squares the same colony?\"></label>\n      <div class=\"fl-actions\"><button class=\"fl-ai\" type=\"submit\" disabled>Identify sample</button><button class=\"fl-save\" type=\"button\" hidden>Save Q&amp;A record</button></div>\n    </form>\n    <p class=\"lab-request\" role=\"status\"></p>\n    <p class=\"fl-privacy\">When you click identify or follow up, the selected image and related Q&amp;A will be sent to a third-party AI service for processing. Please crop out names and faces. The entire video and sound will not be uploaded.</p>\n   </section>\n </div>\n <div class=\"lab-conclusion\"><strong>Back to the initial guess</strong><p>Compare AI candidates with the field guide. Record one piece of evidence that can be verified in the image and one remaining uncertainty. Overall water quality cannot be judged from a single photo.</p></div>`;
 const q=s=>host.querySelector(s),input=q('input'),zone=q('.upload-zone'),info=q('.fl-info'),status=q('.lab-request'),log=q('.fl-log'),note=q('.fl-note input'),cloud=q('.fl-ai'),save=q('.fl-save'),clearBtn=q('.fl-clear');
 let frames=[],turns=[],busy=false,revision=0,source='';
 const chosen=()=>frames.filter(f=>!f.omit);
 function update(){
   cloud.disabled=busy||!chosen().length;
   cloud.textContent=busy?"Processing…":turns.length?"Ask a follow-up":"Identify sample";
   note.readOnly=busy;
   note.placeholder=turns.length?"For example, which features still need additional photos?":"For example, are the four central small squares the same colony?";
   q('.lab-welcome').hidden=!!turns.length;
   save.hidden=!turns.length;
   clearBtn.hidden=!frames.length&&!busy;
   zone.classList.toggle('compact',frames.length>0);
 }
 function forget(){
   turns=[];log.replaceChildren();note.value='';status.textContent='';
 }
 function clear(){
   revision++;busy=false;frames=[];input.value='';source='';forget();q('.fl-frames').replaceChildren();
   info.textContent="Please select a microscope photo or video.";update();
 }
 function say(label,content){
   const p=document.createElement('p'),b=document.createElement('b');
   b.textContent=label;p.append(b,document.createTextNode(content));log.append(p);log.scrollTop=log.scrollHeight;
 }
 async function preview(src,video,origin){
   if(turns.length&&!confirm("Switching samples will clear the current Q&A. Are you sure you want to continue?")){input.value='';return}
   clear();source=origin;const version=revision;busy=true;update();info.textContent="Preparing image…";
   try{
    const batch=await framesOf(src,video);if(version!==revision)return;frames=batch;
    for(const [i,f] of frames.entries()){
     const pic=new Image(),toggle=document.createElement('button'),caption=document.createElement('span');
     pic.src=f.url;pic.alt="Image to be identified "+(i+1);toggle.type='button';toggle.setAttribute('aria-pressed','true');
     caption.textContent="✓ Selected "+(i+1);toggle.append(pic,caption);
     toggle.onclick=()=>{
       if(busy)return;
       if(turns.length&&!confirm("Changing the selected image will clear the current Q&A. Are you sure you want to continue?"))return;
       f.omit=!f.omit;forget();toggle.setAttribute('aria-pressed',String(!f.omit));caption.textContent=(f.omit?"Not selected ":"✓ Selected ")+(i+1);
       info.textContent=chosen().length?"Selected "+chosen().length+" frames. The image has changed, a new conversation will start.":"Please select at least one frame.";update();
     };
     q('.fl-frames').append(toggle);
    }
    info.textContent=origin+' · '+(video?"Display 3 frames in chronological order. Click on a frame to cancel or restore it.":"Please confirm the target is clear and centered. A single photo can only show static features.");
   }catch{if(version===revision)info.textContent="The device cannot read the image. Please open the file in your album, take a screenshot of the clear image and upload it as a photo, or use an MP4 video."}
   finally{if(version===revision){busy=false;update()}}
 }
 async function loadFile(f){
   if(!f)return;
   const type=(!f.type||f.type==='application/octet-stream')?({heic:'image/heic',heif:'image/heif',mov:'video/quicktime',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',webm:'video/webm'})[f.name.split('.').pop().toLowerCase()]:f.type;
   if(!f.size||f.size>32*1024*1024||! /^(image\/(png|jpeg|webp|heic|heif)|video\/(mp4|webm|quicktime))$/.test(type)){
    input.value='';info.textContent=f.size>32*1024*1024?"File exceeds 32 MB. Please trim the video in your album or capture a clearer frame.":"File is empty or format unsupported. Please use another photo or short video.";return;
   }
   const url=URL.createObjectURL(f);
   try{await preview(url,type.startsWith('video/'),"Our group's real captures")}finally{URL.revokeObjectURL(url)}
 }
 input.onchange=()=>loadFile(input.files[0]);
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};
 zone.ondragleave=()=>zone.classList.remove('over');
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');loadFile(e.dataTransfer.files[0])};
 clearBtn.onclick=()=>{if(!turns.length||confirm("Clear this sample and Q&A record?"))clear()};host.addEventListener('lab-clear',clear);
 for(const m of FIELD){
   const button=document.createElement('button');button.type='button';
   button.textContent=m.name+(m.video?" · Video":" · Photo");
   button.onclick=()=>preview(m.video||m.photo,!!m.video,"Classroom sample");q('.practice div').append(button);
 }
 q('form').onsubmit=async e=>{
   e.preventDefault();if(cloud.disabled)return;
   const question=note.value.trim();
   if(turns.length&&!question){status.textContent="Enter your follow-up question.";note.focus();return}
   const v=revision;busy=true;update();note.blur();status.textContent="Microscopy Assistant is reviewing the selected frame, please wait…";
   const started=Date.now();
   const waiting=setInterval(()=>{
     if(v!==revision){clearInterval(waiting);return}
     status.textContent="Microscopy Assistant is reviewing the frame · waited "+Math.round((Date.now()-started)/1000)+" seconds, do not submit again.";
   },1000);
   try{
     const result=await request('/api/water/identify',{method:'POST',body:{frames:chosen().map(f=>f.url.split(',')[1]),question,turns:turns.slice(-2)}});
     if(v!==revision)return;
     if(!result.reply)throw Error("No reply received, please try again.");
     const reply=result.reply.replace(/\*\*/g,'');
     if(question)say("Me",question);
     say("Microscopy Assistant",reply);turns.push({question,reply});note.value='';status.textContent="You can keep asking about the same frame. Save the record before switching frames or refreshing.";
     onIdentify();
     if(matchMedia('(max-width:760px)').matches){
       log.scrollTop=log.lastElementChild.offsetTop-log.offsetTop;
       log.scrollIntoView({block:'start',behavior:'smooth'});
     }
   }catch(err){if(v===revision)status.textContent=err.message}
   finally{clearInterval(waiting);if(v===revision){busy=false;update()}}
 };
 save.onclick=()=>{
   const text=["LabMate · Microscope observation record",source==="Classroom sample"?source:document.getElementById('lab-site').textContent,chosen().length+" frame",log.innerText].join('\n\n');
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/plain;charset=utf-8'}));a.download="LabMate-microscope-observation-record.txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
 update();
}
