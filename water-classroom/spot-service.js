// Only the classroom map is shared. Never send student work, photographs,
// the invitation itself, or device identities to another group's browser.
export const round = new URLSearchParams(location.search).get('round') || 'class';
export const en = document.documentElement.lang.startsWith('en');
export const msg = (zh, english) => en ? english : zh;
const endpoint = 'https://labmate-water-spots-7017.ldngxn.chatgpt.site/api/spots';
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
export const clock = expires => new Date(expires*1000).toTimeString().slice(0,5);
export function getItem(name) { try { return localStorage.getItem(name); } catch { return null; } }
export function putItem(name,value) {
  try { localStorage.setItem(name,value); return true; } catch { return false; }
}
export function identifier(name) {
  const previous = getItem(name);
  if (/^[a-f0-9]{64}$/.test(previous)) return previous;
  const value = hex(crypto.getRandomValues(new Uint8Array(32)));
  if (!putItem(name,value) || getItem(name)!==value) throw new Error(msg('请允许浏览器保存组号，或使用点位码。','Enable browser storage or use a map code.'));
  return value;
}
export async function room() {
  const lesson = new URLSearchParams(location.search).get('lesson');
  if (!lesson) throw new Error(msg('请使用老师分享的完整课堂链接。','Use the complete invitation link.'));
  const key=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('labmate-water-spots/'+lesson))));
  return {key,root:'labmate.map.'+key.slice(0,16)+'.'+round};
}
function validRows(rows) {
  return Array.isArray(rows) && rows.length<=6 &&
    rows.every(c=>Number.isInteger(c?.group) && c.group>=1 && c.group<=6 && /^spot-[1-6]$/.test(c.spot)
      && typeof c.id==='string' && c.id.length && Number.isFinite(c.expires) && typeof c.can_manage==='boolean') &&
    new Set(rows.map(c=>c.spot)).size===rows.length && new Set(rows.map(c=>c.group)).size===rows.length;
}
// A failed read can use the tablet's older XHR implementation. Never replay
// a write, even on a timeout. Both transports reach the same reservation store.
function readWithXHR(body,signal) {
  return new Promise((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    const abort=()=>xhr.abort();
    const fail=()=>reject(new Error('Map read failed'));
    xhr.open('POST',endpoint,true);
    xhr.withCredentials=false;
    xhr.setRequestHeader('Content-Type','text/plain;charset=UTF-8');
    xhr.timeout=19000;
    xhr.onerror=xhr.onabort=xhr.ontimeout=fail;
    xhr.onloadend=()=>signal.removeEventListener('abort',abort);
    xhr.onload=()=>{
      if(xhr.responseURL&&xhr.responseURL!==endpoint)return fail();
      resolve({status:xhr.status,ok:xhr.status>=200&&xhr.status<300,json:async()=>JSON.parse(xhr.responseText)});
    };
    signal.addEventListener('abort',abort,{once:true});
    xhr.send(body);
  });
}
export async function exchange(key,device,data,signal,alternate=false) {
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  signal?.addEventListener('abort',cancel,{once:true});
  const timer=setTimeout(cancel,20000);
  try {
    const body=JSON.stringify({key,device,round,...data});
    const res=alternate && data.action==='state' && typeof XMLHttpRequest!=='undefined'
      ? await readWithXHR(body,controller.signal) : await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',
      headers:{'Content-Type':'text/plain;charset=UTF-8'},referrerPolicy:'no-referrer',
      body,signal:controller.signal});
    const result=await res.json().catch(()=>null);
    if(res.status===403 && result?.error)throw Object.assign(new Error(msg('课堂链接未通过验证，请核对老师发的链接。','The invitation was not accepted. Check the class link.')),{denied:true});
    if((!res.ok && res.status!==409)||!validRows(result?.claims))throw new Error('HTTP '+res.status);
    if (res.status===409 && !result.error) result.error='changed';
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',cancel);
  }
}

// Read-only handoff. The first six digits map group -> site. The time and
// check digits detect stale codes, copying mistakes and different classrooms.
// This is not authorization. Codes never trigger a claim, release or move.
const minute = () => Math.floor(Date.now()/60000);
function digits(key,layout,until) {
  let check=0;
  for(const c of [key,round,layout,until].join('/')) check=(check*31+c.charCodeAt(0))%97;
  return layout+String(until%1000).padStart(3,'0')+String(check).padStart(2,'0');
}
export function encodeMap(key,rows) {
  const layout=Array(6).fill('0');
  let until=minute()+240;
  for(const c of rows) {
    const expiry=Math.floor(c.expires/60);
    if(expiry<=minute())continue;
    layout[c.group-1]=c.spot.slice(-1);
    until=Math.min(until,expiry);
  }
  if(!layout.some(n=>n!=='0'))return '';
  return digits(key,layout.join(''),until).replace(/^(...)(...)(...)(..)$/,'$1 $2 $3 $4');
}
export function decodeMap(key,input) {
  const code=input.replace(/[\s-]/g,'');
  const layout=code.slice(0,6);
  const sites=layout.replaceAll('0','');
  const now=minute(), until=now+(Number(code.slice(6,9))-now%1000+1000)%1000;
  if(!/^[0-6]{6}\d{5}$/.test(code)||!sites||new Set(sites).size!==sites.length||
     until<=now || until>now+245 || digits(key,layout,until)!==code) return null;
  return Array.from(layout,(n,i)=>n==='0'?null:{
    group:i+1,spot:'spot-'+n,id:'copy-'+until+'-'+(i+1)+'-'+n,can_manage:false,expires:until*60
  }).filter(Boolean);
}
