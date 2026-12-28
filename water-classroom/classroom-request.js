// No credentials are sent across origins. A random visit ID scopes the short-lived usage counter.
const mirror=location.origin==='https://robot7017.github.io';
const host=mirror?'https://labmate-pond-classroom.ldngxn.chatgpt.site':'';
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
export async function askClassroom(path,body){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),74000);
 try{
  const headers={'Content-Type':'application/json','X-LabMate-Course':'water'};
  if(mirror)headers['X-Classroom-Visit']=visit;
  const response=await fetch(host+path,{method:'POST',credentials:'same-origin',headers,body:JSON.stringify(body),signal:controller.signal});
  const data=await response.json().catch(()=>null);
  if(!response.ok||!data?.reply)throw new Error(data?.error||'未收到完整回答，请再试一次。');
  return data;
 }catch(err){
  if(controller.signal.aborted)throw new Error('等待超时，已保留本次输入。请再发送一次。');
  if(err instanceof TypeError)throw new Error('暂时连不上课堂 AI，已保留本次输入。请切换网络后重试。');
  throw err;
 }finally{clearTimeout(timer)}
}
