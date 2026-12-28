// Illustrated habitats and original microscopy images remain separate from the students' evidence.
const slides={
 'camera-vs-video':[['beakers','瞬时水样'],['balanced','长期生活的环境']],
 'three-tenants':[['diatom','硅藻'],['vorticella','钟虫'],['cyanobacteria','蓝藻']],
 'causal-chain':[['balanced','观察环境'],['green-algae','查看群落'],['eutrophic','对比水况']]
};
const habitats=['toxic','balanced','eutrophic'];
export function buildStorySvg(kind){
 const strip=document.createElement('div');strip.className='story-plates';
 for(const [key,name] of slides[kind]){
   const figure=document.createElement('figure'),img=new Image(),caption=document.createElement('figcaption');
   img.src=(habitats.includes(key)||key==='beakers'?'./':'./media/microbes/')+key+'.webp';
   img.alt=name;caption.textContent=name;figure.append(img,caption);strip.append(figure);
 }
 return strip;
}
export function buildPondSandboxSvg(regime){
 const figure=document.createElement('figure');
 figure.className='pond-scene';
 const img=new Image();
 img.alt=regime.clarityLabel;img.src='./'+regime.id+'.webp';figure.append(img);
 const caption=document.createElement('figcaption');
 const species={balanced:[['diatom','硅藻'],['green-algae','绿藻'],['rotifer','轮虫'],['vorticella','钟虫'],['paramecium','草履虫']],eutrophic:[['cyanobacteria','蓝藻占优'],['euglena','眼虫'],['paramecium','草履虫']],toxic:[]};
 caption.textContent=regime.id==='toxic'?'模拟镜下观察 · 几乎看不到活体':'模拟镜下观察';
 for(const [key,name] of species[regime.id]){
   const el=document.createElement('span'),thumb=new Image();
   thumb.src='./media/microbes/'+key+'.webp';thumb.alt='';el.append(thumb,name);caption.append(el);
 }
 figure.append(caption);return figure;
}
