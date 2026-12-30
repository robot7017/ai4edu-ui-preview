import {round,en,msg,clock,room,identifier,exchange,getItem,putItem,encodeMap,decodeMap} from './spot-service.js?build=map12';

const offline=msg('尚未收到全班点位。请重试，或用已连接的电脑代选，再输入点位码。','No map response. Retry, or enter a map code after booking on a connected computer.');
const changed=msg('选点已变化，请核对更新后的地图。','The reservation changed. Check the updated map.');
const label=n=>en?'Group '+n:'第 '+n+' 组';
const make=(tag,txt='',cls='')=>{
  const el=document.createElement(tag);
  el.textContent=txt;el.className=cls;
  if(tag==='button')el.type='button';
  return el;
};

export function createSpotSync({spots,state,record,classKey,onUpdate,notify}) {
  const group=document.getElementById('group-label-input');
  const pill=document.getElementById('sse-status-pill');
  const hint=document.getElementById('spot-sync-help');
  const strip=group.closest('.identity-strip');
  let key,device,root,claims=[],live=false,started=false,writing=false,reading=null;
  let timer,alternate=false,failures=0,errorText='',generation=0,source='',lastSuccess=0;
  const mine=()=>claims.find(c=>c.group===Number(group.value));
  const owner=()=>claims.find(c=>c.can_manage);
  let expiryTimer;
  function expireLocal(){
    clearTimeout(expiryTimer);
    if(live||!claims.length)return;
    const expires=Math.min(...claims.map(c=>c.expires));
    expiryTimer=setTimeout(()=>{
      if(!live&&!writing)lost();
    },Math.max(500,expires*1000-Date.now()+100));
  }
  const save=()=>putItem(classKey,JSON.stringify(record));
  const now=()=>Math.floor(Date.now()/1000);
  if(!record.claim?.reservation || record.claim.round!==round || record.claim.expires<=now())record.claim=null;

  // Keep the native select for keyboard/screen-reader use. Buttons give tablets
  // an equivalent touch target even when the native picker is not opening.
  const choices=make('div','','map-teams');
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label',msg('快捷选组','Choose your group'));
  for(let n=1;n<=6;n++) {
    const btn=make('button',String(n));
    btn.setAttribute('aria-label',label(n));
    btn.onclick=()=>{group.value=String(n);group.dispatchEvent(new Event('change',{bubbles:true}))};
    choices.append(btn);
  }
  group.after(choices);
  const actions=make('div','','map-actions');
  const retry=make('button',msg('重新连接','Retry'));
  const desk=make('a',msg('电脑代选','Booking desk'));
  const deskUrl=new URL('./spot-desk.html',location.href);
  for(const k of ['lesson','round','v']) {
    const v=new URLSearchParams(location.search).get(k);
    if(v)deskUrl.searchParams.set(k,v);
  }
  if(en)deskUrl.searchParams.set('lang','en');
  desk.href=deskUrl.href;desk.target='_blank';desk.rel='noopener noreferrer';
  const enter=make('button',msg('输入点位码','Enter map code'));
  const present=make('button',msg('显示点位码','Show map code'));
  actions.append(retry,enter,present,desk);
  hint.after(actions);
  const panel=make('div','','map-code');
  panel.hidden=true;panel.id='map-handoff';
  enter.setAttribute('aria-controls',panel.id);present.setAttribute('aria-controls',panel.id);
  const instruction=make('span');
  const field=make('input');field.placeholder='000 000 000 00';field.inputMode='numeric';
  field.autocomplete='off';field.maxLength=18;field.setAttribute('aria-label',msg('11 位点位码','11-digit map code'));
  const use=make('button',msg('读入点位','Load map'));
  const code=make('strong'),note=make('span');
  note.setAttribute('role','status');
  panel.append(instruction,field,use,code,note);
  strip.append(panel);
  function toggle(open) {
    panel.hidden=!open;
    field.hidden=use.hidden=live;
    code.hidden=!live;
    instruction.textContent=live
      ?msg('平板选好组号后输入此码。未认领的组请先点「电脑代选」。','Enter this code on the tablet after selecting a group. Reserve unassigned groups at the booking desk first.')
      :msg('用已连接的电脑打开「电脑代选」，确认本组已分配后，输入电脑上方的 11 位码。','On a connected computer, open the booking desk and reserve your group. Enter the 11 digits from the top of that screen.');
    code.textContent=live?encodeMap(key,claims):'';
    note.textContent='';
    if(open&&!live)field.focus();
  }
  enter.onclick=present.onclick=()=>toggle(panel.hidden);
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();use.click()}};
  function controls() {
    const locked=writing||!!owner();
    if(group.disabled!==locked)group.disabled=locked;
    [...choices.children].forEach((btn,i)=>{
      btn.disabled=locked;
      btn.setAttribute('aria-pressed',String(group.value===String(i+1)));
      const c=claims.find(v=>v.group===i+1);
      const display=String(i+1)+(c?' · '+msg('点','S')+c.spot.slice(-1):'');
      if(btn.textContent!==display)btn.textContent=display;
      const description=label(i+1)+(c?msg('，点位 ',', Site ')+c.spot.slice(-1):'');
      btn.setAttribute('aria-label',description);
      const opt=group.options[i+1];if(opt && opt.textContent!==description)opt.textContent=description;
    });
    const c=mine();
    const usingCopy=!live&&claims.length>0;
    pill.dataset.sync=writing?'connecting':live?'live':usingCopy?'copy':failures?'polling':'connecting';
    pill.textContent=writing?msg('正在确认选点…','Confirming site…'): live?msg('全班选点已同步','Class map synced')
      :usingCopy?(source==='code'?msg('点位码记录 · 非实时','Map code · Not live'):msg('上次记录 · 重连中','Last known map · Reconnecting'))
      :failures?msg('选点未连接 · 自动重试中','Map offline · Retrying'):msg('正在核对全班点位…','Checking reservations…');
    retry.hidden=live||writing;
    retry.disabled=!device;
    enter.hidden=live||writing||!key;
    present.hidden=!live||!claims.length||writing;
    if(!panel.hidden && (live!==field.hidden||writing||live&&!claims.length))toggle(false);
    if(!panel.hidden&&live)code.textContent=encodeMap(key,claims);
    hint.textContent=!live
      ? errorText || (usingCopy?msg('仅供本组继续实验。换点请在认领电脑操作，再输入新码。','Continue your work here. Make changes on the booking device, then enter a new code.')
       :failures?offline:msg('可以先选本组。请等地图同步后再认领。','Choose your group while the map connects.'))
      :c?.can_manage?msg('本机可换点或释放。换点成功后原点自动释放。','This device can move or release the reservation.')
      :c?msg('同组已选点，可继续实验。仅认领设备能换点或释放。','Your group has a site. Only the original device can move or release it.')
      :msg('同组选同一组号。每组限一个点，每个点限一组。','One site per group. Use the same group number on all group devices.');
    if(c)hint.textContent+=msg(' 有效至 ',' Valid until ')+clock(c.expires)+msg('。','.');
    strip.dataset.map=live?'live':'offline';
    expireLocal();
  }
  function snapshot() {
    const rows=spots.map(s=>{
      const c=claims.find(x=>x.spot===s.id);
      const ours=!!c&&c.group===Number(group.value);
      const verified=ours && record.claim?.reservation===c.id && record.claim.status==='verified';
      return {...s,claimed:!!c,is_mine:ours,can_manage:live&&!!c?.can_manage,
        reservation:c?.id,holder_display:c?label(c.group):'',pending:!live,
        status:!c?(live?'free':'unknown'):verified?'verified':'locked'};
    });
    const votes={sample_a:0,sample_b:0,unsure:0,total:0,my_vote:null};
    if(record.vote){votes[record.vote]=1;votes.total=1;votes.my_vote={choice:record.vote};}
    return {spots:rows,total_spots:rows.length,claimed_count:claims.length,round_number:1,
      my_claim:rows.find(s=>s.is_mine)||null,blind_votes:votes,synced:live,copy:!live&&!!claims.length,
      me:{requires_access_code:false}};
  }
  function reconcile() {
    if(owner())group.value=String(owner().group);
    state.groupLabel=group.value;
    if(root)putItem(root+'.group',group.value);
    const selected=mine(),prior=record.claim;
    if(!selected) {
      if(live||claims.length)record.claim=null;
    }else if(prior?.reservation!==selected.id) {
      // Keep the same notebook and checklist when a tablet rejoins its
      // unchanged group/site. A replacement live UUID is a new reservation.
      const keep=prior && prior.id===selected.spot && prior.group_label===group.value &&
        prior.round===round && prior.expires>now() && (prior.copied||!live);
      record.claim={id:selected.spot,reservation:selected.id,group_label:group.value,round,
        status:keep?prior.status:'locked',notebook:keep?(prior.notebook||prior.reservation):selected.id};
      if(keep&&state.designClaim===prior.reservation)state.designClaim=selected.id;
    }
    if(selected){record.claim.expires=selected.expires;record.claim.copied=!live&&source==='code'}
    save();controls();return snapshot();
  }
  function publish(data) {
    const update=!live||JSON.stringify(claims)!==JSON.stringify(data.claims);
    const previous=mine(), wasOffline=!live;
    claims=data.claims;live=true;source='';errorText='';failures=0;lastSuccess=Date.now();
    putItem(root+'.last',JSON.stringify(claims));
    if(update) {
      onUpdate(reconcile());
      if(wasOffline&&previous&&previous.spot!==mine()?.spot)
        notify(msg('已重新连接，点位已变化。请按当前地图核对。','Reconnected. The assignment changed. Check the updated map.'),'warn');
      else if(wasOffline)notify('');
    }
  }
  function lost(err) {
    const update=live||!failures;
    live=false;failures++;
    if(err?.denied)errorText=err.message;
    if(err?.local)errorText=msg('本机无法保存认领权限。可用电脑代选后输入点位码。','Device storage unavailable. Use the booking desk and a map code.');
    if(err?.denied||err?.local)device=null;
    const remaining=claims.filter(c=>c.expires>now());
    if(remaining.length!==claims.length) {
      claims=remaining;
      if(record.claim?.expires<=now()) {record.claim=null;save();notify(msg('点位记录已过期，请重新核对。','Map record expired. Check your assignment.'),'warn')}
      onUpdate(reconcile());
    }else if(update)onUpdate(snapshot());
    controls();
  }
  function schedule() {
    clearTimeout(timer);
    if(document.hidden||!device||writing||reading)return;
    if(state.stage===4||state.stage===5||!live) {
      const delay=live?(state.stage===4?3000:10000):Math.min(15000,1500*2**Math.min(4,failures));
      timer=setTimeout(refresh,delay);
    }
  }
  function stopRead() {
    generation++;reading?.abort();reading=null;
  }
  async function refresh() {
    if(!device||writing||reading||document.hidden)return;
    const seq=generation;
    reading=new AbortController();
    try {
      const data=await exchange(key,device,{action:'state'},reading.signal,alternate);
      if(seq===generation)publish(data);
    }catch(err){
      if(seq===generation){alternate=!alternate;lost(err)}
    }finally{
      if(seq===generation){reading=null;schedule()}
    }
  }
  retry.onclick=()=>{
    if(writing||!device)return;
    if(reading)alternate=!alternate;
    stopRead();clearTimeout(timer);
    hint.textContent=msg('正在重新连接选点服务…','Reconnecting to the map…');
    void refresh();
  };
  function select() {
    if(owner()||writing){group.value=String(owner()?.group||state.groupLabel);return}
    notify('');
    onUpdate(reconcile());
    if(!live||Date.now()-lastSuccess>1500)void refresh();
  }
  use.onclick=()=>{
    if(live||!key||writing)return;
    const rows=decodeMap(key,field.value);
    if(!rows){note.textContent=msg('请核对 11 位数字和课堂轮次，或请电脑刷新后再试。','Check all 11 digits and the class round, or refresh the desk.');return}
    if(!group.value){note.textContent=msg('请先在上方选本组组号。','Choose your group first.');return}
    if(!rows.some(c=>c.group===Number(group.value))){
      note.textContent=msg('这份记录里本组还没有点位，请电脑代选后输入最新码。','This group is not on the map yet. Book it first, then enter the new code.');return
    }
    if(owner()){note.textContent=msg('本机已有认领，请先重连核对。','Reconnect to check this device’s existing booking.');return}
    source='code';claims=rows;errorText='';
    putItem(root+'.last',JSON.stringify(rows));
    toggle(false);
    onUpdate(reconcile());
    notify(msg('已读入电脑上的点位记录，可继续实验。','Map imported. Continue your experiment.'),'ok');
    void refresh();
  };

  async function request(path,body={}) {
    if(path.endsWith('/vote')){record.vote=body.choice;save()}
    if(path.endsWith('/progress')&&body.reset){
      if(writing)throw new Error(msg('选点确认中，请稍后再重置。','Wait for confirmation before resetting.'));
      record.vote=null;
      if(record.claim)record.claim.status='locked';
      if(!owner())group.value='';
      return reconcile();
    }
    if(path.includes('/teacher/'))throw new Error(msg('请由认领设备释放点位。','Release on the original device.'));
    if(!path.includes('/spots/'))return snapshot();
    const action=path.split('/').pop(),groupNo=Number(group.value);
    if(!groupNo)throw new Error(msg('请先选择本组组号。','Choose your group first.'));
    if(writing)throw new Error(msg('正在确认选点，请稍候。','Waiting for confirmation.'));
    const current=mine();
    // Local verification only unlocks this browser's notes. It cannot create,
    // extend, release, or change a shared assignment.
    if(action==='verify'&&!live&&current?.expires>now()&&record.claim?.reservation===current.id){
      record.claim.status='verified';save();return snapshot();
    }
    if(!live||!device){void refresh();throw new Error(offline)}
    if(action!=='claim'&&!current)throw new Error(changed);
    if(action!=='verify'&&current&&!current.can_manage)throw new Error(msg('请在原认领设备上更换或释放点位。','Use the original device to change this reservation.'));
    stopRead();writing=true;controls();
    try {
      const data=await exchange(key,device,{action,group:groupNo,spot:action==='claim'?body.spot_id:current.spot,expected:current?.id||null});
      if(!data.error&&action==='verify'&&record.claim?.reservation===current.id)record.claim.status='verified';
      // Return the snapshot to the existing form handler rather than clearing
      // an in-progress hypothesis while the form is still submitting.
      claims=data.claims;live=true;source='';failures=0;lastSuccess=Date.now();errorText='';
      putItem(root+'.last',JSON.stringify(claims));
      const result=reconcile();
      if(data.error){
        const message=data.error==='taken'?msg('这个点已被其他组认领，请另选空闲点。','Another group claimed this site. Choose another.')
          :data.error==='group'?msg('本组已在另一台设备选点，已同步本组结果。','Your group has already chosen a site.'):changed;
        throw Object.assign(new Error(message),{data:result,status:409});
      }
      return result;
    }catch(err){
      if(err.status===409)throw err;
      lost(err);
      throw new Error(err.denied?err.message:offline);
    }finally{
      writing=false;controls();schedule();
      if(!live)void refresh();
    }
  }

  async function start(){
    if(started)return;
    started=true;
    group.addEventListener('change',select);
    const resume=()=>{
      if(!writing&&claims.some(c=>c.expires<=now()))lost();
      if(!document.hidden&&(state.stage>=4||!live))void refresh();
      else schedule();
    };
    window.addEventListener('online',resume);
    window.addEventListener('offline',()=>{stopRead();lost();schedule()});
    window.addEventListener('pageshow',resume);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden)stopRead();
      resume();
    });
    const map=group.closest('[data-panel]')||group.closest('section');
    if(map)new MutationObserver(resume).observe(map,{attributes:true,attributeFilter:['hidden']});
    controls();
    try{
      ({key,root}=await room());
      const prior=getItem(root+'.group')??state.groupLabel;
      if(/^[1-6]$/.test(prior))group.value=prior;
      state.groupLabel=group.value;
      try{
        const cache=JSON.parse(getItem(root+'.last'));
        if(Array.isArray(cache)){
          claims=cache.filter(c=>c?.expires>now()&&/^[1-6]$/.test(c.group)&&/^spot-[1-6]$/.test(c.spot)&&typeof c.id==='string')
            .map(c=>({...c,can_manage:false}));
          if(claims.length){
            source=claims[0].id.startsWith('copy-')?'code':'cache';
            onUpdate(reconcile());
          }
        }
      }catch{}
      const identify=()=>identifier(root+'.device');
      try {
        device=navigator.locks?.request?await navigator.locks.request(root,identify):identify();
      } catch {device=identify()}
      controls();
      await refresh();
    }catch(err) {
      lost(key?{local:true}:{denied:true,message:err.message});
    }
  }
  return {start,request};
}
