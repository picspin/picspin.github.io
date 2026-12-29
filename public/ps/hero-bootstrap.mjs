const qs=new URLSearchParams(location.search);
const legacy=()=>import('./spectral-lens.mjs?v=hero3d-a1');
if(qs.get('hero')==='3d'){
 const stage=document.getElementById('spectrum');
 const isolated=await import('./hero-graybox.mjs?v=a2').then(m=>m.mountGraybox(stage,qs)).catch(()=>{
  stage?.classList.remove('hero3d-enabled');stage?.querySelector('.hero3d')?.remove();return false;
 });
 if(!isolated)await legacy();
}else await legacy();
