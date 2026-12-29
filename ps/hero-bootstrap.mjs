const qs=new URLSearchParams(location.search);
const legacy=()=>import('./spectral-lens.mjs?v=fan1');
if(qs.get('hero')!=='classic'){
 const stage=document.getElementById('spectrum');
 const isolated=await import('./hero-graybox.mjs?v=calendar1b').then(m=>m.mountGraybox(stage,qs)).catch(()=>{
  stage?.classList.remove('hero3d-enabled');stage?.querySelector('.hero3d')?.remove();return false;
 });
 if(!isolated){if(location.hash==='#sea-blog')location.replace(new URL('../blog/',import.meta.url));else await legacy();}
}else await legacy();
