const qs=new URLSearchParams(location.search);
const legacy=()=>import('./spectral-lens.mjs?v=fan1');
if(qs.get('hero')==='3d'){
 const stage=document.getElementById('spectrum');
 const isolated=await import('./hero-graybox.mjs?v=incidence4').then(m=>m.mountGraybox(stage,qs)).catch(()=>{
  stage?.classList.remove('hero3d-enabled');stage?.querySelector('.hero3d')?.remove();return false;
 });
 if(!isolated)await legacy();
}else await legacy();
