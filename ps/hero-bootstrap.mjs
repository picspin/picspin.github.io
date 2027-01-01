const routes=document.querySelector('.header-routes details');
if(routes){
 const toggle=routes.querySelector('summary');
 routes.addEventListener('click',e=>{
  if(e.target.closest('a')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){
   if(e.detail===0)toggle.focus({preventScroll:true});
   routes.open=false;
  }
 });
 document.addEventListener('pointerdown',e=>{if(routes.open&&!routes.contains(e.target))routes.open=false;});
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&routes.open){e.preventDefault();e.stopImmediatePropagation();routes.open=false;toggle.focus({preventScroll:true});}
 },true);
}
const qs=new URLSearchParams(location.search);
if(document.documentElement.dataset.picspinEdition==='spectrum'&&!qs.has('review'))qs.set('review','1');
// The rejected shore study is opt-in; the accepted ocean scene stays public.
if(qs.get('shore')!=='1'||qs.get('review')==='1')qs.set('shore','0');
const legacy=()=>import('./spectral-lens.mjs?v=fan1');
if(qs.get('hero')!=='classic'){
 const stage=document.getElementById('spectrum');
 const isolated=await import('./hero-graybox.mjs?v=orbit-nav1').then(m=>m.mountGraybox(stage,qs)).catch(()=>{
  stage?.classList.remove('hero3d-enabled');stage?.querySelector('.hero3d')?.remove();return false;
 });
 if(!isolated){if(location.hash==='#sea-blog')location.replace(new URL('../blog/',import.meta.url));else await legacy();}
}else await legacy();
