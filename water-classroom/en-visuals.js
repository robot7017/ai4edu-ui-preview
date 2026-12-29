// Illustrated habitats and original microscopy images remain separate from the students' evidence.
const slides={
 'camera-vs-video':[['beakers',"Instant water sample"],['balanced',"Long-term living environment"]],
 'three-tenants':[['diatom',"Diatoms"],['vorticella',"Vorticella"],['cyanobacteria',"Cyanobacteria"]],
 'causal-chain':[['balanced',"Observe environment"],['green-algae',"View community"],['eutrophic',"Compare water conditions"]]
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
 const species={balanced:[['diatom',"Diatoms"],['green-algae',"Green algae"],['rotifer',"Rotifers"],['vorticella',"Vorticella"],['paramecium',"Paramecium"]],eutrophic:[['cyanobacteria',"Cyanobacteria dominant"],['euglena',"Euglena"],['paramecium',"Paramecium"]],toxic:[]};
 caption.textContent=regime.id==='toxic'?"Simulated microscope view · almost no living organisms visible":"Simulated microscope view";
 for(const [key,name] of species[regime.id]){
   const el=document.createElement('span'),thumb=new Image();
   thumb.src='./media/microbes/'+key+'.webp';thumb.alt='';el.append(thumb,name);caption.append(el);
 }
 figure.append(caption);return figure;
}
