// Local-only observation photos. Images are compressed in the browser and
// kept with the student's local record; they are not sent to the chat model or
// the school server by this module.
export const PHOTO_LIMIT=2;
const MAX_EDGE=1200;
const MAX_FILE_BYTES=12*1024*1024;
const TARGET_DATA_BYTES=420000;

const makeId=()=>globalThis.crypto?.randomUUID?.()||`photo-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const imageLike=file=>/^image\//i.test(file?.type||'')||/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file?.name||'');

function readFile(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result||''));
    reader.onerror=()=>reject(new Error("Failed to load image."));
    reader.readAsDataURL(file);
  });
}
function loadImage(dataUrl){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error("The browser cannot read this image. Please use a JPG, PNG, or WebP."));
    image.src=dataUrl;
  });
}
async function compressPhoto(file){
  const image=await loadImage(await readFile(file));
  const scale=Math.min(1,MAX_EDGE/Math.max(image.naturalWidth||image.width,image.naturalHeight||image.height));
  const width=Math.max(1,Math.round((image.naturalWidth||image.width)*scale)),height=Math.max(1,Math.round((image.naturalHeight||image.height)*scale));
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const context=canvas.getContext('2d');
  if(!context)throw new Error("The browser cannot process this image.");
  context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(image,0,0,width,height);
  let quality=.72,dataUrl=canvas.toDataURL('image/jpeg',quality);
  while(dataUrl.length>TARGET_DATA_BYTES&&quality>.42){quality-=.08;dataUrl=canvas.toDataURL('image/jpeg',quality);}
  if(dataUrl.length>TARGET_DATA_BYTES*1.4)throw new Error("The image is still too large after compression. Please use a smaller photo.");
  return {id:makeId(),name:file.name||"Observation photos",dataUrl,width,height,added_at:new Date().toISOString()};
}

export async function addPhotoFiles(existing=[],files=[],{limit=PHOTO_LIMIT}={}){
  const photos=[...(existing||[])],errors=[],incoming=[...files||[]];
  let room=Math.max(0,limit-photos.length);
  if(incoming.length>room)errors.push(`Keep up to ${limit} observation photos.`);
  for(const file of incoming){
    if(room<=0)break;
    if(!imageLike(file)){errors.push(`${file.name||"This file"} is not an image.`);continue;}
    if(file.size>MAX_FILE_BYTES){errors.push(`${file.name||"This image"} exceeds 12 MB. Please reduce it first.`);continue;}
    try{photos.push(await compressPhoto(file));room--;}catch(error){errors.push(`${file.name||"This image"}: ${error.message}`);}
  }
  return {photos,errors};
}

export function renderPhotoGrid(container,photos=[],{onRemove=null,onOpen=null}={}){
  if(!container)return;
  container.replaceChildren();
  const list=Array.isArray(photos)?photos:[];
  container.hidden=!list.length;
  for(const photo of list){
    const card=document.createElement('figure');card.className='photo-card';
    const open=document.createElement('button');open.type='button';open.className='photo-open';open.setAttribute('aria-label',`View photo ${photo.name||''}`);
    const image=document.createElement('img');image.className='photo-thumb';image.src=photo.dataUrl;image.alt=photo.name||"Observation photos";image.loading='lazy';open.append(image);
    open.addEventListener('click',()=>onOpen?.(photo));
    const remove=document.createElement('button');remove.type='button';remove.className='photo-remove';remove.setAttribute('aria-label',`Remove photo ${photo.name||''}`);remove.textContent='×';
    remove.addEventListener('click',()=>onRemove?.(photo));
    card.append(open,remove);container.append(card);
  }
}

let dialogWired=false;
export function openPhotoDialog(photo){
  const dialog=document.getElementById('photo-dialog'),image=document.getElementById('photo-dialog-image'),caption=document.getElementById('photo-dialog-caption');
  if(!dialog||!image||!photo)return;
  if(!dialogWired){
    dialogWired=true;
    document.getElementById('photo-dialog-close')?.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  }
  image.src=photo.dataUrl;image.alt=photo.name||"Observation photo large view";
  if(caption)caption.textContent=photo.name||'';
  if(!dialog.open)dialog.showModal();
}
