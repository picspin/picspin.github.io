// One direction drives a real spherical terminator and shared lighting cues.
export function installLunarLight(stage,onLight){
 const dial=stage.querySelector('#lunar-angle'), moon=stage.querySelector('.lunar-disc');
 const source=stage.querySelector('.lunar-albedo'), canvas=stage.querySelector('#lunar-surface');
 const scene=stage.querySelector('.lunar-scene'),ctx=canvas.getContext('2d');
 let tex,out,frame=0,size=320, normals;
 let direction=[-.91,.30,.28];
 function read(){
  if(!ctx||!source.naturalWidth)return;
  canvas.width=canvas.height=size;
  ctx.drawImage(source,0,0,size,size);
  tex=ctx.getImageData(0,0,size,size).data;out=ctx.createImageData(size,size);
  normals=new Float32Array(size*size*3);
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=3){
   const nx=(x+.5-size/2)/(size/2-1.55),ny=(size/2-y-.5)/(size/2-1.55);
   normals[i]=nx;normals[i+1]=ny;normals[i+2]=Math.sqrt(Math.max(0,1-nx*nx-ny*ny));
  }
  paint();
 }
 function paint(){
  frame=0;
  if(!tex)return;
  const [lx,ly,lz]=direction;
  for(let i=0,j=0;i<tex.length;i+=4,j+=3){
   const a=tex[i+3];if(!a){out.data[i+3]=0;continue}
   const nx=normals[j],ny=normals[j+1],nz=normals[j+2];
   const daylight=Math.max(0,nx*lx+ny*ly+nz*lz);
   const silver=tex[i]*(.039+.94*Math.sqrt(daylight));
   out.data[i]=silver*.91;out.data[i+1]=silver*.98;out.data[i+2]=silver*1.045;out.data[i+3]=a;
  }
  ctx.putImageData(out,0,0);moon.hidden=true;canvas.hidden=false;
 }
 function aim(){
  const a=Number(dial.value)*Math.PI/180;
  direction=[Math.sin(a)*.954,.30,Math.cos(a)*.954];
  dial.setAttribute('aria-valuetext',dial.value+'°');
  scene.style.setProperty('--illum',String(.33+.41*Math.max(0,direction[2])));
  if(!frame)frame=requestAnimationFrame(paint);
  onLight(direction);
 }
 source.addEventListener('load',read,{once:true});if(source.complete)read();
 dial.addEventListener('input',aim);
 let drag=null;
 const handle=stage.querySelector('.moon-drag');
 handle.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  drag={start:e.clientX,a:Number(dial.value)};
  handle.setPointerCapture(e.pointerId);e.preventDefault();
 });
 handle.addEventListener('pointermove',e=>{
  if(!drag)return;
  dial.value=String(Math.max(-132,Math.min(132,drag.a+(e.clientX-drag.start)*1.18)));
  aim();
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,()=>{drag=null});
 aim();
 return ()=>direction;
}
