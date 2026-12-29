// Keep the classroom invitation across local page changes only.
(() => {
 const here=new URL(location.href);
 const id=here.searchParams.get('lesson');
 const root=new URL('./',here);
 const en=document.documentElement.lang==='en';
 for(const link of document.querySelectorAll('a[href^="./"]')){
  const next=new URL(link.href);
  if(next.origin!==root.origin || !['','index.html','water-microscope.html','credits.html','en.html','en-card.html','en-credits.html'].includes(next.pathname.slice(root.pathname.length)))continue;
  if(here.searchParams.has('v')) {
    next.searchParams.set('v',here.searchParams.get('v'));
    link.href=next.href;
  }
  if(id){
    next.searchParams.set('lesson',id);
    if(here.searchParams.has('round'))next.searchParams.set('round',here.searchParams.get('round'));
    link.href=next.href;
  }
  if(link.classList.contains('language-link'))link.addEventListener('click',e=>{
   const active=document.querySelector('.fl-frames img,.fl-frames button,.fl-log .chat-turn');
   const writing=Array.from(document.querySelectorAll('textarea,input[type=text]')).some(x=>x.value.trim() && document.activeElement===x);
   if((active||writing) && !confirm(en?'After switching languages, select the same file again to restore its preview. Save any important notes first. Continue?':'切换语言后，实拍预览需要重选原文件。建议先导出重要记录。继续切换吗？'))e.preventDefault();
  });
 }
})();