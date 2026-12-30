import {room, identifier, exchange, encodeMap, clock} from './spot-service.js?build=map12';
const $=id=>document.getElementById(id);
const url=new URL(location.href);
const en=url.searchParams.get('lang')==='en';
document.documentElement.lang=en?'en':'zh-CN';
const t=(zh,eng)=>en?eng:zh;
const text=(id,...words)=>$(id).textContent=t(...words);
const group=n=>t('第 '+n+' 组','Group '+n);
const sites=t(['河道上游','连桥下缓流区','中转弯岸边','行政楼前下游','红鸟广场','红鸟广场外围浅水区'],
  ['Upstream','Under the bridge','River bend','Administration building','Red Bird Plaza','Plaza shallows']);
const site=i=>t('点位 ','Site ')+i+' · '+sites[i-1];
const desk=$('desk-state'),team=$('team'),place=$('site'),book=$('book'),result=$('result');
$('language').onclick=()=>{url.searchParams.set('lang',en?'zh':'en');location.href=url.href};
text('language','English','中文');
document.title=text('title','全班选点台','Class site board');
text('intro','在能同步的电脑上，替连不上的小组认领。已选好的点位会保留，无需退出原组。','Reserve sites here for groups that cannot connect. Existing reservations stay in place.');
text('code-label','给平板的点位码','Map code for tablets');
text('help','代选成功后，平板在第 4 步选本组，点「输入点位码」。同一个码可给多组使用。换点后请重新输入最新的码。','Once booked, select your group in Step 4 on the tablet and choose “Enter map code”. All groups can use the same code. Enter a fresh code after any changes.');
text('seats','全班采样点','Class reservations');
text('book-title','代小组认领','Reserve for a group');
text('team-label','小组','Group');text('site-label','采样点','Site');
text('reload','刷新','Refresh');text('book','确认代选','Reserve site');
text('limits','仅代选尚未选点的小组。这里不能更改其他设备的认领。请保留此浏览器，方便释放本机代选的点位。','Only unassigned groups can be booked. Other devices’ reservations cannot be changed here. Use this browser to release sites booked at this desk.');
let key,root,rows=[],busy=false,saving=false,ready=false,timer;
function update(){
  book.disabled=saving||!ready||!team.value||!place.value;
  $('reload').disabled=busy;team.disabled=saving||!ready;place.disabled=team.disabled;
  for(const b of $('list').querySelectorAll('button')) b.disabled=saving||!ready;
}
team.onchange=place.onchange=update;
function render() {
  const oldTeam=team.value,oldSite=place.value;
  $('list').replaceChildren();
  team.replaceChildren(new Option(t('选择小组','Select group'),''));
  place.replaceChildren(new Option(t('选择采样点','Select site'),''));
  for(let i=1;i<=6;i++) {
    const c=rows.find(c=>c.group===i);
    const li=document.createElement('li');
    const head=document.createElement('strong');head.textContent=group(i);
    const info=document.createElement('span');
    li.append(head,info);
    if(c) {
      info.textContent=site(c.spot.slice(-1))+' · '+clock(c.expires)+t(' 到期',' expiry');
      if(c.local) {
        const btn=document.createElement('button');
        btn.textContent=t('释放代选','Release');
        btn.onclick=()=>{
          if(confirm(t('确定释放','Release ')+group(i)+' · '+site(c.spot.slice(-1))+'?'))void processDesk('release',i,c.spot,c.id);
        };
        li.append(btn);
      }
    }else{
      info.textContent=t('未选点','Unassigned');
      team.add(new Option(group(i),String(i)));
    }
    if(!rows.some(c=>c.spot==='spot-'+i))place.add(new Option(site(i),'spot-'+i));
    $('list').append(li);
  }
  team.value=oldTeam;place.value=oldSite;
  if(!team.value)team.selectedIndex=0;
  if(!place.value)place.selectedIndex=0;
  $('code').textContent=encodeMap(key,rows)||'—';
}
const toDevice=n=>identifier(root+'.desk.'+n);
const owned=new Set(), checked=new Set();
let seq=0;
async function processDesk(action='state',n,spot,expected=null){
  if(saving||(busy&&!n)||!key||!root)return;
  const call=++seq;
  busy=true;saving=!!n;clearTimeout(timer);update();
  if(n)result.textContent=t('正在核对…','Checking…');
  try{
    const device=toDevice(n||0);
    const reply=await exchange(key,device,n?{action,group:n,spot,expected}:{action});
    if(call!==seq)return;
    if(n&&action==='release'&&!reply.error)owned.delete(expected);
    for(const c of reply.claims)if(c.can_manage&&n===c.group)owned.add(c.id);
    const next=reply.claims.map(c=>({...c,local:owned.has(c.id)}));
    if(!ready||n||JSON.stringify(next)!==JSON.stringify(rows)){rows=next;render()}
    ready=true;update();desk.textContent=t('全班选点已同步','Class map synced');
    if(!n&&result.textContent)result.textContent='';
    if(n)result.textContent=reply.error
      ?t('选点已变化，请核对后重选。','Reservations changed. Please check again.')
      :group(n)+(action==='claim'?t(' 已锁定 ',' reserved '):t(' 已释放 ',' released '))+site(spot.slice(-1));
    if(!n) {
      // Restore release controls only when the service confirms the desk owns the exact reservation.
      for(const c of rows.filter(c=>!c.local)) {
        let stored;
        try{stored=localStorage.getItem(root+'.desk.'+c.group)}catch{}
        if(!stored||checked.has(c.id))continue;
        const match=await exchange(key,stored,{action:'state'});
        if(call!==seq)return;
        checked.add(c.id);
        if(match.claims.some(r=>r.can_manage && r.id===c.id && r.group===c.group)){
          owned.add(c.id);c.local=true;render();
        }
      }
    }
  }catch(e){
    if(call!==seq)return;
    ready=false;desk.textContent=e.denied?e.message:t('未同步，暂不能代选。请在能连接全班地图的电脑上打开。','Offline. Open this page on a computer that can sync the map.');
    $('code').textContent='—';
    if(n)result.textContent=t('未收到确认，请刷新核对，先不要重复提交。','No confirmation. Refresh before retrying.');
  }finally{
    if(call===seq){
      busy=false;saving=false;update();
      timer=setTimeout(()=>{if(!document.hidden)void processDesk()},ready?8000:5000);
    }
  }
}
book.onclick=()=>{if(!book.disabled)void processDesk('claim',Number(team.value),place.value)};
$('reload').onclick=()=>void processDesk();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void processDesk()});
window.addEventListener('online',()=>void processDesk());
(async()=>{
  try{({key,root}=await room());await processDesk()}
  catch(e){desk.textContent=e.message}
})();
