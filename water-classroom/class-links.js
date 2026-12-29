// Keep the classroom invitation across local page changes only.
(() => {
 const here=new URL(location.href);
 const id=here.searchParams.get('lesson');
 const root=new URL('./',here);
 const en=document.documentElement.lang==='en';
 for(const link of document.querySelectorAll('a[href^="./"]')){
  const next=new URL(link.href);
  if(next.origin!==root.origin || !['','index.html','water-microscope.html','credits.html','en.html','en-card.html','en-credits.html'].includes(next.pathname.slice(root.pathname.length)))continue;
  if(id){
    next.searchParams.set('lesson',id);
    if(here.searchParams.has('round'))next.searchParams.set('round',here.searchParams.get('round'));
    link.href=next.href;
  }
  if(link.classList.contains('language-link'))link.addEventListener('click',e=>{
   const active=document.querySelector('.fl-frames img,.fl-frames button,.fl-log .chat-turn');
   const writing=Array.from(document.querySelectorAll('textarea,input[type=text]')).some(x=>x.value.trim() && document.activeElement===x);
   if((active||writing) && !confirm(en?'Switching languages will clear the current upload, its chat and unsent text. Save your notes first. Switch now?':'切换语言会清除本次上传的素材、识别对话和未发出的文字。建议先保存记录。仍要切换吗？'))e.preventDefault();
  });
 }
})();