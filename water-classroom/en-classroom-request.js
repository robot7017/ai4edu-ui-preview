// No credentials are sent across origins. A random visit ID scopes the short-lived usage counter.
const mirror=location.origin==='https://robot7017.github.io';
const host=mirror?'https://1419301894-lhboceh1tr.ap-guangzhou.tencentscf.com':'';
// The class invitation stays with the link and is separate from the server's credentials.
const lesson=mirror?(new URLSearchParams(location.search).get('lesson')||''):'';
function visitId(){
 const bytes=crypto.getRandomValues(new Uint8Array(18));
 const id=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 try {
  const prior=sessionStorage.getItem('water.visit');
  if(/^[a-f0-9]{36}$/.test(prior))return prior;
  sessionStorage.setItem('water.visit',id);
 } catch {}
 return id;
}
const visit=mirror?visitId():'';
const net=typeof document==='undefined'?null:document.querySelector('#classroom-link');
const label=net?.querySelector('[role="status"]');
const testButton=net?.querySelector('button');
const advice=net?.querySelector('p');
let generation=0;
function show(state,message,help=''){
 if(!net)return;
 net.dataset.state=state;
 label.textContent=message;
 advice.hidden=!help;
 advice.textContent=help;
 testButton.disabled=state==='checking';
 testButton.textContent=testButton.disabled?"Checking…":"Check connection";
}

const notConnected=mirror
 ? "The courseware opens, but this device could not connect to the class server. In WeChat, choose Open in browser from the top right menu, or ask your teacher for a backup entry."
 : "Cannot connect to the class server. Make sure the network is working, or ask your teacher for a backup entry for this lesson.";

function connectionFailure(detail){
 return Object.assign(new Error(detail),{connectivity:true});
}

async function send(path,body,timeout){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeout);
 try{
  // The mirror uses a simple POST. The worker still enforces the exact origin,
  // course marker and per-visit quota. Never resend an AI request automatically.
  const headers=mirror?{'Content-Type':'text/plain;charset=UTF-8'}:
    {'Content-Type':'application/json','X-LabMate-Course':'water'};
  const payload=mirror?{...body,course:'water',visit,lesson,language:'en'}:body;
  if(mirror&&!lesson)throw connectionFailure("Please open the complete class link your teacher shared for this lesson.");
  const response=await fetch(host+path,{method:'POST',credentials:mirror?'omit':'same-origin',
    referrerPolicy:'no-referrer',redirect:'error',headers,body:JSON.stringify(payload),signal:controller.signal});
  if(response.status===403)throw connectionFailure("The class server refused this access. Please use the backup class entry provided by your teacher.");
  if (path==='/api/water/dialogue' && ['part1_dimensions','part2_intro','part2_reflection','part4_design'].includes(body.mode) &&
      [502,504].includes(response.status)) {
    throw Object.assign(new Error('The tutor did not respond. Your input is saved. Please retry.'),{tutorUnavailable:true});
  }
  const data=await response.json().catch(()=>null);
  if(!data)throw connectionFailure("The class server did not return usable data. Check your connection, or ask your teacher for a backup entry.");
  if(!response.ok){
   if(response.status===401)throw connectionFailure('Please use the complete link shared by your teacher.');
   if(response.status===429)throw new Error('Class limit reached. Please wait before retrying or ask your teacher.');
   if(response.status===413)throw new Error('Try a smaller photo or select fewer frames.');
   throw new Error('The assistant could not answer this time. Please try again shortly.');
  }
  return data;
 }catch(err){
  if(controller.signal.aborted)throw connectionFailure("Timed out waiting for the class server. Please check your connection.");
  if(err instanceof TypeError)throw connectionFailure(navigator.onLine===false?"This device is offline. Restore network access and try again.":notConnected);
  throw err;
 }finally{clearTimeout(timer)}
}
async function checkConnection(){
 const current=++generation;
 show('checking',"Checking class connection");
 try{
  const data=await send('/api/water/dialogue',{connection_check:true},10000);
  if(current!==generation)return;
  if(data.connection!=='ok')throw connectionFailure(notConnected);
  show('ok',"Class server connected");
 }catch(err){
  if(current===generation)show('error',"Class connection not ready",err.message+" Checking the connection will not send your answers or photos.");
 }
}
if(net){
 testButton.addEventListener('click',checkConnection);
 window.addEventListener('online',()=>{if(net.dataset.state==='error')checkConnection()});
 void checkConnection();
}
export async function askClassroom(path,body){
 const payload=Array.isArray(body.history)?
    {...body,history:body.history.filter(t=>!['连接提示','Connection tip'].includes(t.provider))}:body;
 try{
  const data=await send(path,payload,74000);
  if(!data?.reply)throw new Error("No complete answer received. Please try again.");
  generation++;
  show('ok',"Class server connected");
  return data;
 }catch(err){
  generation++;
  if(err.connectivity){
    show('error',"Class connection interrupted",err.message);
    throw new Error(err.message+" This input stays on the current page. Do not refresh.");
  }
  show('warn',"Server response received",err.message);
  throw err;
 }
}

