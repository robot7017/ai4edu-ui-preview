// Site ownership is shared across language and exercise modes. No free text,
// lesson invitation, photographs, votes or chat turns are sent to this service.
const endpoint = 'https://labmate-water-spots-7017.ldngxn.chatgpt.site/api/spots';
const query = new URLSearchParams(location.search);
const round = query.get('round') ?? 'class';
const en = document.documentElement.lang.startsWith('en');
const msg = (zh, english) => en ? english : zh;
const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
async function hash(text) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}
function identifier(storageKey) {
  const previous = localStorage.getItem(storageKey);
  if (/^[a-f0-9]{64}$/.test(previous)) return previous;
  const value = hex(crypto.getRandomValues(new Uint8Array(32)));
  localStorage.setItem(storageKey, value);
  return value;
}

export function createSpotSync({spots, state, record, classKey, onUpdate, notify}) {
  const group = document.getElementById('group-label-input');
  const pill = document.getElementById('sse-status-pill');
  const hint = document.getElementById('spot-sync-help');
  const offline = msg('选点同步中断，暂时无法确认操作。联网后将重新核对。','Site sync unavailable. Changes are unconfirmed. Reconnecting automatically.');
  const changed = msg('选点已变化，已更新地图，请重新确认。','The reservation changed. Check the updated map.');
  let key, device, groupKey, claims = [], live = false, started = false;
  let reading = false, writing = false, generation = 0, timer, failures = 0;
  const mine = () => claims.find(c => c.group === Number(group.value));
  const owner = () => claims.find(c => c.can_manage);
  const save = () => { try { localStorage.setItem(classKey, JSON.stringify(record)); } catch {} };
  const label = n => en ? 'Group '+n : '第'+n+'组';
  const lastClaim = record.claim;
  // Never republish legacy browser-only reservations. Keep the draft locally
  // while the first read determines whether the group still has a site.
  if (!lastClaim?.reservation || lastClaim.round !== round) record.claim = null;

  function controls() {
    group.disabled = writing || !!owner();
    pill.dataset.sync = writing ? 'connecting' : live ? 'live' : 'polling';
    pill.textContent = writing ? msg('正在确认选点…','Confirming site…')
      : live ? msg('全班选点已同步','Class map synced')
      : msg('同步中断 · 自动重连中','Offline · Reconnecting');
    const c = mine();
    hint.textContent = c ? (c.can_manage
      ? msg('本机可换点或释放。换点成功后原点自动释放。','This device can move or release the reservation. Moving frees the previous site.')
      : msg('同组已选点，可继续实验。仅认领设备能换点或释放。','Your group has a site. Continue your work here. Only the claiming device can move or release it.'))
      : msg('同组选同一组号。每组限一个点，每个点限一组。','Use the same group number on all group devices. One site per group and one group per site.');
    if(c) hint.textContent += msg(' 占用至 ',' Reserved until ')+new Date(c.expires*1000).toLocaleTimeString(en?'en-GB':'zh-CN',{hour:'2-digit',minute:'2-digit'})+msg('。','.');
  }

  function snapshot() {
    const rows = spots.map(s => {
      const c = claims.find(x => x.spot === s.id);
      const ours = !!c && c.group === Number(group.value);
      const verified = ours && record.claim?.reservation === c.id && record.claim.status === 'verified';
      return {...s, claimed:!!c, is_mine:ours, can_manage:!!c?.can_manage,
        reservation:c?.id, holder_display:c ? label(c.group) : '',
        status:!c ? 'free' : verified ? 'verified' : 'locked'};
    });
    const votes = {sample_a:0,sample_b:0,unsure:0,total:0,my_vote:null};
    if (record.vote) { votes[record.vote]=1; votes.total=1; votes.my_vote={choice:record.vote}; }
    return {spots:rows, total_spots:rows.length, claimed_count:claims.length, round_number:1,
      my_claim:rows.find(s => s.is_mine) || null, blind_votes:votes, synced:live, me:{requires_access_code:false}};
  }

  function reconcile() {
    const c = owner();
    if (c) group.value = String(c.group);
    state.groupLabel = group.value;
    if (groupKey) localStorage.setItem(groupKey,group.value);
    const selected = mine();
    if (!selected) record.claim = null;
    else if (record.claim?.reservation !== selected.id) {
      record.claim = {id:selected.spot,reservation:selected.id,status:'locked',round,group_label:group.value};
    }
    save();
    controls();
    return snapshot();
  }

  async function exchange(data) {
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),10000);
    try {
      const res = await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',
        headers:{'Content-Type':'text/plain;charset=UTF-8'},referrerPolicy:'no-referrer',
        body:JSON.stringify({key,device,round,...data}),signal:controller.signal});
      const value = await res.json();
      if (res.status===403) throw Object.assign(new Error(msg('请使用老师分享的完整课堂链接。','Use the full class invitation link.')),{denied:true});
      if ((!res.ok && res.status!==409) || !Array.isArray(value.claims)) throw new Error(offline);
      return value;
    } finally { clearTimeout(timeout); }
  }

  function schedule() {
    clearTimeout(timer);
    if (!document.hidden && (state.stage===4 || state.stage===5 || !live)) {
      timer = setTimeout(refresh,live ? (state.stage===4?2200:10000) : Math.min(20000,2000*2**failures));
    }
  }

  async function refresh() {
    if (!device || writing || reading || document.hidden) return;
    const seq=generation;
    reading=true;
    try {
      const data=await exchange({action:'state'});
      if (seq!==generation) return;
      const update=!live || JSON.stringify(data.claims)!==JSON.stringify(claims);
      claims=data.claims;
      live=true;
      failures=0;
      if (update) onUpdate(reconcile());
    } catch(err) {
      if (seq!==generation) return;
      live=false;
      failures++;
      controls();
      if (err.denied) {pill.textContent=err.message; device=null;}
    } finally {
      reading=false;
      schedule();
    }
  }

  async function request(path,body={}) {
    if (path.endsWith('/vote')) {record.vote=body.choice; save();}
    if (path.endsWith('/progress') && body.reset) {
      if (writing) throw new Error(msg('选点确认中，请稍后再重置。','Wait for site confirmation before resetting.'));
      record.vote=null;
      if(record.claim) record.claim.status='locked';
      if(!owner()) group.value='';
      return reconcile();
    }
    if (path.includes('/teacher/')) throw new Error(msg('请由认领设备释放点位。','Release the site on the claiming device.'));
    if (!path.includes('/spots/')) return snapshot();
    const action=path.split('/').pop();
    const groupNo=Number(group.value);
    if (!groupNo) throw new Error(msg('请先选择本组组号。','Choose your group first.'));
    if (!live || !device || !navigator.onLine) {
      void refresh();
      throw new Error(offline);
    }
    if(writing) throw new Error(msg('正在确认上一次选点，请稍候。','Waiting for site confirmation.'));
    const current=mine();
    if (action!=='claim'&&!current) throw new Error(changed);
    if (action!=='verify'&&current&&!current.can_manage) throw new Error(msg('请在原认领设备上更换或释放点位。','Use the original device to move or release the site.'));
    generation++;
    writing=true;
    controls();
    try {
      const data=await exchange({action,group:groupNo,spot:action==='claim'?body.spot_id:current.spot,expected:current?.id||null});
      claims=data.claims;
      live=true;
      failures=0;
      if (!data.error && action==='verify' && record.claim?.reservation===current.id) record.claim.status='verified';
      const result=reconcile();
      if (data.error) {
        const message=data.error==='taken'?msg('这个点已被其他组认领，请另选空闲点。','Another group claimed this site. Choose a free site.')
          :data.error==='group'?msg('本组已在另一台设备选点，已同步本组结果。','Your group has already chosen a site. The map has been updated.'):changed;
        throw Object.assign(new Error(message),{data:result,status:409});
      }
      return result;
    } catch(err) {
      if (err.status===409) throw err;
      live=false;
      throw new Error(err.denied?err.message:offline);
    } finally {
      writing=false;
      controls();
      schedule();
    }
  }

  async function start() {
    if (started) return;
    started=true;
    const lesson=query.get('lesson');
    if (!lesson) {pill.textContent=msg('需完整课堂链接才能选点','Class invitation required');return;}
    try {
      key=await hash('labmate-water-spots/'+lesson);
      const root='labmate.map.'+key.slice(0,16)+'.'+round;
      groupKey=root+'.group';
      const create=()=>identifier(root+'.device');
      device=navigator.locks ? await navigator.locks.request(root,create) : create();
      const prior=localStorage.getItem(groupKey);
      group.value=prior??(/^([1-6])$/.test(state.groupLabel)?state.groupLabel:'');
      state.groupLabel=group.value;
    } catch {
      pill.textContent=msg('请允许浏览器保存本组标识后重试','Enable browser storage to choose a site');
      return;
    }
    group.addEventListener('change',()=>{
      if(owner()||writing) {group.value=String(owner()?.group||state.groupLabel); return;}
      notify('');
      if(live) onUpdate(reconcile());
      else {state.groupLabel=group.value;localStorage.setItem(groupKey,group.value);void refresh();}
    });
    const resume=()=>{ if (!document.hidden && (state.stage>=4||!live)) void refresh(); else schedule(); };
    window.addEventListener('online',resume);
    window.addEventListener('offline',()=>{generation++;live=false;controls();schedule();});
    window.addEventListener('pageshow',resume);
    document.addEventListener('visibilitychange',resume);
    const map=group.closest('[data-panel]')||group.closest('section');
    if(map) new MutationObserver(resume).observe(map,{attributes:true,attributeFilter:['hidden']});
    await refresh();
  }
  return {start,request};
}
