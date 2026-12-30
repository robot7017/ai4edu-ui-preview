// Per-browser notebook only. This module never creates a reservation or contacts a server.
export function localSites(spots,record,key) {
  const round=new URLSearchParams(location.search).get('round')||'class';
  const exists=id=>spots.some(s=>s.id===id);
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(record))}catch{}};
  const fresh=id=>({id,status:'selected',round,group_label:'',reservation:'local-'+id,notebook:'local-'+id});
  // Existing notebooks keep their identifiers even when an old reservation expires.
  if(!record.sites)record.sites={};
  if(record.claim && exists(record.claim.id)){
    const old=record.claim;
    record.claim={...fresh(old.id),reservation:old.reservation||'local-'+old.id,
      notebook:old.notebook||old.reservation||'local-'+old.id,group_label:old.group_label||'',
      status:old.status==='verified'?'verified':'selected'};
    record.sites[old.id]=record.claim;
  }else record.claim=null;
  function snapshot(){
    const votes={sample_a:0,sample_b:0,unsure:0,total:0,my_vote:null};
    if(record.vote){votes[record.vote]=1;votes.total=1;votes.my_vote={choice:record.vote}}
    const rows=spots.map(s=>({...s,is_mine:s.id===record.claim?.id,
      status:s.id===record.claim?.id?record.claim.status:'unselected',
      reservation:s.id===record.claim?.id?record.claim.reservation:undefined}));
    return {spots:rows,my_claim:rows.find(s=>s.is_mine)||null,blind_votes:votes,me:{requires_access_code:false}};
  }
  function select(id){
    if(!exists(id))return snapshot();
    record.claim=record.sites[id]||fresh(id);
    record.sites[id]=record.claim;save();return snapshot();
  }
  function confirmPlan(){
    if(!record.claim)throw new Error(document.documentElement.lang.startsWith('en')?'Select a site on the map.':'请在地图上选择采样点。');
    record.claim.status='verified';save();return snapshot();
  }
  function request(path,body={}){
    if(path.endsWith('/vote')){record.vote=body.choice;save()}
    if(path.endsWith('/progress')&&body.reset){record.vote=null;record.sites={};record.claim=null;save()}
    return snapshot();
  }
  return {select,request,confirmPlan,snapshot};
}
