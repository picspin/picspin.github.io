const qs=new URLSearchParams(location.search);
if(document.documentElement.dataset.picspinEdition==='spectrum'&&!qs.has('review'))qs.set('review','1');
// The rejected shore study is opt-in; the accepted ocean scene stays public.
if(qs.get('shore')!=='1'||qs.get('review')==='1')qs.set('shore','0');
const legacy=()=>import('./spectral-lens.mjs?v=fan1');
if(qs.get('hero')!=='classic'){
 const stage=document.getElementById('spectrum');
 const isolated=await import('./hero-graybox.mjs?v=picspin-title1').then(m=>m.mountGraybox(stage,qs)).catch(()=>{
  stage?.classList.remove('hero3d-enabled');stage?.querySelector('.hero3d')?.remove();return false;
 });
 if(!isolated){if(location.hash==='#sea-blog')location.replace(new URL('../blog/',import.meta.url));else await legacy();}
}else await legacy();
