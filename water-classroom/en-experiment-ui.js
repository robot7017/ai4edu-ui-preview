// Shared, dependency-free helpers for the experiment catalogue and workspace.
export const METHODS={pcr:"PCR experiment",data:"Public data study",observation:"Observational study",chemistry:"Chemistry experiment",mixed:"Integrated inquiry"};
export const PROPOSAL_STATUS={researching:"Looking up information",review:"Waiting for teacher review",failed:"Information research not complete",approved:"Approved",changes_requested:"Teacher suggests changes",rejected:"Not used this time"};
export const $=id=>document.getElementById(id);
export const list=value=>Array.isArray(value)?value:[];
export function node(tag,cls='',text){const item=document.createElement(tag);if(cls)item.className=cls;if(text!==undefined)item.textContent=String(text??'');return item;}
export function safeURL(value){try{const url=new URL(String(value));return ['http:','https:'].includes(url.protocol)?url.href:null;}catch{return null;}}
export function externalLink(label,url){const href=safeURL(url);if(!href)return node('span','muted',label);const a=node('a','source-link',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a;}
export function dateLabel(value){const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleDateString('en-GB',{timeZone:'Asia/Shanghai',month:'long',day:'numeric'}):'';}
export function detailText(value){if(value==null)return '';if(typeof value==='string'||typeof value==='number')return String(value);if(Array.isArray(value))return value.map(detailText).filter(Boolean).join('；');if(typeof value==='object')return Object.entries(value).map(([key,item])=>`${key}: ${detailText(item)}`).join('；');return '';}
export function bulletList(values,empty="Not provided yet."){const ul=node('ul','content-list');const entries=Array.isArray(values)?values:values?[values]:[];for(const value of entries){const text=detailText(value);if(text)ul.append(node('li','',text));}if(!ul.childNodes.length)ul.append(node('li','muted',empty));return ul;}
export function download(text,name,type='text/plain;charset=utf-8'){const url=URL.createObjectURL(new Blob([text],{type}));const a=node('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function readJSON(key){try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
export function writeJSON(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
export function storedToken(){for(const storage of [()=>sessionStorage,()=>localStorage]){try{const value=storage().getItem('labmate_trial_code');if(value)return value;}catch{}}return '';}
export function participantId(data){return data?.tracking?.participant_id||data?.participant?.id||data?.participant_id||'';}
export const IDEA_DECISIONS={question:"Research question",groups:"Comparison and groups",paper_choices:"Paper selection",materials:"Research materials",method:"Research methods",resources:"Available resources"};
export function pendingIdeaDecisions(decisions={}){return Object.entries(IDEA_DECISIONS).filter(([key])=>!detailText(decisions?.[key]).trim()).map(([,label])=>label);}
export function ideaRequestIdentity(previous,payload,newId=()=>crypto.randomUUID()){const signature=JSON.stringify(payload);return previous?.signature===signature?previous:{signature,request_id:newId()};}
export function newestIdeaSession(current,incoming){
  if(!incoming||typeof incoming!=='object'||!incoming.id)return current;
  if(current?.id===incoming.id&&Number(incoming.revision)<Number(current.revision))return current;
  return incoming;
}
export function rankedIdeaSources(report={}){
  const sources=list(report?.sources).filter(source=>source&&safeURL(source.url)),byId=new Map(sources.map(source=>[source.id,source])),ordered=[],seen=new Set();
  const include=source=>{const key=source.id||source.url;if(!seen.has(key)){seen.add(key);ordered.push(source);}};
  for(const candidate of list(report?.candidates))for(const id of list(candidate?.source_ids)){const source=byId.get(id);if(source)include(source);}
  for(const source of sources)include(source);return ordered;
}
export function audienceMatches(value,filter=''){
  if(!filter)return true;
  const audience=detailText(value),middle=/初中|初高中|初[一二三123]|[七八九]年级/.test(audience),high=/高中|初高中|高[一二三123]/.test(audience),uni=/大学|本科|高校/.test(audience);
  if(filter==="Middle and high school")return middle&&high;
  if(filter==="University")return uni;
  return filter==="Middle school"?middle:filter==="High school"?high:audience.includes(filter);
}
export function normalizeProgress(raw={},stepIds=[]){
  const allowed=new Set(stepIds),notes={};
  for(const [id,text] of Object.entries(raw?.notes||{}))if(allowed.has(id)&&typeof text==='string')notes[id]=text.slice(0,6000);
  const messages=list(raw?.messages).filter(item=>item&&['user','assistant'].includes(item.role)&&typeof item.content==='string').map(item=>({...item,step_id:allowed.has(item.step_id)?item.step_id:stepIds[0],content:item.content}));
  return {notes,messages,current_step:allowed.has(raw?.current_step)?raw.current_step:stepIds[0]||'',updated_at:typeof raw?.updated_at==='string'?raw.updated_at:null};
}
// Only fields that were actually edited locally win over a recovered server
// snapshot. Authoritative chat messages always come from the server.
export function reconcileProgress(remote,local,{stepIds=[],dirtyNotes=[],stepChanged=false}={}){
  const server=normalizeProgress(remote,stepIds),browser=normalizeProgress(local,stepIds),notes={...server.notes};
  for(const id of dirtyNotes)if(stepIds.includes(id))notes[id]=browser.notes[id]||'';
  return {...server,notes,current_step:stepChanged?browser.current_step:server.current_step,updated_at:dirtyNotes.length||stepChanged?browser.updated_at:server.updated_at};
}
export function progressPatch(progress,{dirtyNotes=[],stepChanged=false}={}){
  return {notes:Object.fromEntries(dirtyNotes.map(id=>[id,progress.notes[id]||''])),...(stepChanged?{current_step:progress.current_step}:{})};
}
export function acknowledgeProgress(remote,local,sent,{stepIds=[],dirtyNotes=[],stepChanged=false}={}){
  const remaining=dirtyNotes.filter(id=>!Object.hasOwn(sent.notes||{},id)||(local.notes[id]||'')!==sent.notes[id]);
  const remainingStep=stepChanged&&(!Object.hasOwn(sent,'current_step')||local.current_step!==sent.current_step);
  // A save from this or another tab must never navigate the current editor.
  const progress=reconcileProgress(remote,local,{stepIds,dirtyNotes:remaining,stepChanged:true});
  progress.updated_at=remaining.length||remainingStep?local.updated_at:remote?.updated_at||local.updated_at;
  return {progress,dirtyNotes:remaining,stepChanged:remainingStep};
}

export class ApiError extends Error{constructor(message,status,data=null){super(message);this.status=status;this.data=data;}}
export class ExperimentClient{
  constructor(){this.token=storedToken();this.bootstrap=null;this.profileId='';this.onUnauthorized=()=>{};}
  async request(path,{method='GET',body,timeout=35000}={}){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const response=await fetch(path,{method,credentials:'same-origin',cache:'no-store',headers:{...(this.token?{'X-LabMate-Token':this.token}:{}),...(this.profileId?{'X-LabMate-Profile':this.profileId}:{}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:controller.signal});
      let data;try{data=await response.json();}catch{throw new ApiError("The server did not return readable content. Please try again later.",response.status);}
      if(!response.ok){if(response.status===401)this.onUnauthorized();throw new ApiError(data.error||"Request not completed. Please try again later.",response.status,data);}
      return data;
    }catch(error){if(error.name==='AbortError')throw new ApiError("The connection is taking long. Please retry. Your local record will be kept.",0);if(error instanceof ApiError)throw error;throw new ApiError("Cannot connect to the server right now. Check your network and try again.",0);}finally{clearTimeout(timer);}
  }
  async boot(){this.bootstrap=await this.request('/api/bootstrap');return this.bootstrap;}
  async access(code){await this.request('/api/access',{method:'POST',body:{code}});this.token=code;try{sessionStorage.setItem('labmate_trial_code',code);}catch{}return this.boot();}
}

// Both pages contain the same small, inline access form. The input is never
// prefilled and the submitted code is cleared before any other work starts.
export function attachAccess(client,onReady){
  const panel=$('access-panel'),form=$('access-form'),input=$('access-code'),status=$('access-status'),submit=$('access-submit');
  const dialog=panel.tagName==='DIALOG';
  function hide(){if(dialog&&panel.open)panel.close();panel.hidden=true;}
  function show(message="Enter the invitation code from your teacher to continue saving your exploration."){panel.hidden=false;status.textContent=message;if(dialog&&!panel.open)panel.showModal();}
  client.onUnauthorized=()=>show("The invite code needs to be verified again. What you have entered will stay on this page.");
  $('access-cancel')?.addEventListener('click',hide);
  form.addEventListener('submit',async event=>{event.preventDefault();const code=input.value.trim();if(!code)return;submit.disabled=true;status.textContent="Verifying…";try{await client.access(code);input.value='';hide();await onReady();}catch(error){status.textContent=error.message;}finally{submit.disabled=false;}});
  return {show,hide,async start({prompt=true}={}){const data=await client.boot();if(data.requires_access_code&&!client.token){if(prompt)show();return false;}hide();await onReady();return true;}};
}
