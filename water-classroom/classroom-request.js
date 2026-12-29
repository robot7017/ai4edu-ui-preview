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
 testButton.textContent=testButton.disabled?'检测中…':'检查连接';
}

const notConnected=mirror
 ? '课件可以打开，但这台设备没能连上课堂服务器。请在微信右上角选择“在浏览器打开”，或向老师索取备用入口。'
 : '无法连接课堂服务器。请确认网络可用，或向老师索取本节课的备用入口。';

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
  const payload=mirror?{...body,course:'water',visit,lesson,language:'zh'}:body;
  if(mirror&&!lesson)throw connectionFailure("请打开老师本次分享的完整课堂链接。");
  const response=await fetch(host+path,{method:'POST',credentials:mirror?'omit':'same-origin',
    referrerPolicy:'no-referrer',redirect:'error',headers,body:JSON.stringify(payload),signal:controller.signal});
  if(response.status===403)throw connectionFailure('课堂服务器拒绝了这次访问。请使用老师提供的课堂备用入口。');
  if (path==='/api/water/dialogue' && ['part1_dimensions','part2_intro','part2_reflection','part4_design'].includes(body.mode) &&
      [502,504].includes(response.status)) {
    throw Object.assign(new Error('这次没有收到 AI 回复，已保留你的输入，可以重试。'),{tutorUnavailable:true});
  }
  const data=await response.json().catch(()=>null);
  if(!data)throw connectionFailure('课堂服务器没有返回可用的数据。请检查连接，或向老师索取备用入口。');
  if(!response.ok)throw new Error(data.error||'暂时未收到答复，请稍后重试。');
  return data;
 }catch(err){
  if(controller.signal.aborted)throw connectionFailure('等待课堂服务器响应超时，请检查连接。');
  if(err instanceof TypeError)throw connectionFailure(navigator.onLine===false?'当前设备已离线，请恢复网络后重试。':notConnected);
  throw err;
 }finally{clearTimeout(timer)}
}
async function checkConnection(){
 const current=++generation;
 show('checking','正在检查课堂连接');
 try{
  const data=await send('/api/water/dialogue',{connection_check:true},10000);
  if(current!==generation)return;
  if(data.connection!=='ok')throw connectionFailure(notConnected);
  show('ok','课堂服务器已连接');
 }catch(err){
  if(current===generation)show('error','课堂连接未就绪',err.message+' 检查连接不会发送你的答案或照片。');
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
  if(!data?.reply)throw new Error('未收到完整回答，请再试一次。');
  generation++;
  show('ok','课堂服务器已连接');
  return data;
 }catch(err){
  generation++;
  if(err.connectivity){
    show('error','课堂连接中断',err.message);
    throw new Error(err.message+' 本次输入留在当前页面，请勿刷新。');
  }
  show('warn','已收到服务器响应',err.message);
  throw err;
 }
}

