import './astronomy.browser.min.js';
import {water} from './lunar-water.mjs?v=lunar-dive-1229';
const rad=Math.PI/180, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const say=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
const signAngle=x=>((x+180)%360+360)%360-180;
const phaseNames=[['New Moon','新月'],['Waxing crescent','蛾眉月'],['First quarter','上弦月'],['Waxing gibbous','盈凸月'],['Full Moon','满月'],['Waning gibbous','亏凸月'],['Last quarter','下弦月'],['Waning crescent','残月']];
export function currentMoon(date=new Date()){
 const A=globalThis.Astronomy;
 const phase=A.MoonPhase(date),fraction=A.Illumination(A.Body.Moon,date).phase_fraction,l=A.Libration(date);
 const az=(phase<180?1:-1)*Math.acos(clamp(2*fraction-1,-1,1))/rad;
 return {phase,fraction,az,lon:l.elon||0,lat:l.elat||0};
}
export function tone(){
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
 const ctx=new AC(), master=ctx.createGain(),low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=550;
 master.gain.value=0;low.connect(master);master.connect(ctx.destination);
 // Original, intentionally non-melodic ambient bed. No samples or recordings.
 for(const [i,f] of [55,82.36,110.18,164.6,220.42].entries()){
  const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=f;o.type=i<3?'sine':'triangle';
  g.gain.value=.12/(i+1);o.connect(g);g.connect(low);o.start();
 }
 const swell=ctx.createOscillator(),depth=ctx.createGain();swell.frequency.value=.116;depth.gain.value=.022;swell.connect(depth);depth.connect(master.gain);swell.start();
 return {async start(){await ctx.resume();master.gain.setTargetAtTime(.19,ctx.currentTime,.4)}, stop(){master.gain.setTargetAtTime(0,ctx.currentTime,.21);ctx.suspend().catch(()=>{})},
 tint(f){low.frequency.setTargetAtTime(155+f*425,ctx.currentTime,.65)}};
}
export function installLunarDive(stage,onLight,onReturn,quiet){
 const q=s=>stage.querySelector(s), act=q('#lunar-act'),prism=q('#prism-act'), orbit=q('.lunar-orbit'), hit=q('.lunar-gesture'),view=q('.lunar-viewport'), canvas=q('#lunar-surface');
 const dial=q('#lunar-angle'), now=q('#lunar-live'), sound=q('#lunar-sound'), enter=q('.lunar-dive'), back=q('.lunar-back'), state=q('#moon-state'), number=q('#moon-fraction');
 const ctx=canvas.getContext('2d'), size=430, texCanvas=document.createElement('canvas'), tex=texCanvas.getContext('2d',{willReadFrequently:true});
 let source,out,norm,terrain,terrainKey,frame=0, ocean, lastFrame=0,waterTime=4,latest=null,az=0,elev=0,live=true,light=[0,0,1],motion,progress=0,audio,sounding=false,timer=0,onScreen=true;
 try{ocean=water(q('#ocean-gl'))}catch{}
 const img=new Image;img.src=new URL('./lunar-world.webp',import.meta.url);
 img.onload=()=>{
  if(!ctx||!tex)return;
  texCanvas.width=img.width;texCanvas.height=img.height;
  tex.drawImage(img,0,0);source=tex.getImageData(0,0,img.width,img.height).data;
  canvas.width=canvas.height=size;out=ctx.createImageData(size,size);norm=new Float32Array(size*size*3);terrain=new Uint8Array(size*size);
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++,k+=3){
   const x=(i+.5-size*.5)/(size*.5-1.4),y=(size*.5-j-.5)/(size*.5-1.4);
   norm[k]=x;norm[k+1]=y;norm[k+2]=Math.sqrt(Math.max(0,1-x*x-y*y));
  }
  paintMoon();
 };
 function paintMoon(){
  if(!out||!latest)return;
  const a=latest.lon*rad,b=latest.lat*rad, sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
  const [lx,ly,lz]=light, w=img.width,h=img.height,key=latest.lon+':'+latest.lat;
  const reproject=key!==terrainKey;terrainKey=key;
  for(let i=0,j=0;i<out.data.length;i+=4,j+=3){
   const x=norm[j],y=norm[j+1],z=norm[j+2],r=Math.sqrt(x*x+y*y);
   if(r>1.006){out.data[i+3]=0;continue}
   if(reproject){
    // Spin is synchronized: the Earth view shows libration, not a decorative full rotation.
    const Y=y*cb+z*sb,Z=z*cb-y*sb,X=x*ca+Z*sa, ZZ=Z*ca-x*sa;
    const u=((Math.atan2(X,ZZ)/(2*Math.PI)+1.5)*w|0)%w;
    const v=clamp((.5-Math.asin(clamp(Y,-1,1))/Math.PI)*h|0,0,h-1);terrain[i>>2]=source[(v*w+u)*4];
   }
   const L=Math.max(0,x*lx+y*ly+z*lz),a0=terrain[i>>2];
   const value=(.45*a0+64)*(.081+1.13*Math.sqrt(L));
   out.data[i]=value*.92;out.data[i+1]=value*.98;out.data[i+2]=value*1.04;
   out.data[i+3]=255*clamp((1-r)*size/1.9+.5,0,1);
  }
  ctx.putImageData(out,0,0);canvas.hidden=false;view.querySelector('img').hidden=true;
 }
 function text(){
  if(!latest)return;
  const near=Math.round(latest.phase/90);
  const phaseIndex=Math.abs(latest.phase-near*90)<4?(near*2)%8:(Math.floor(latest.phase/90)*2+1);
  state.textContent=live?say(...phaseNames[phaseIndex]):say('Light study','光照实验');
  number.textContent=Math.round((1+light[2])*50)+'%';
  dial.setAttribute('aria-valuetext',Math.round(az)+'°');
  sound.textContent=sounding?say('Sound on','声音开'):say('Sound off','声音关');
  sound.setAttribute('aria-pressed',String(sounding));
 }
 function apply(){
  const a=az*rad,e=elev*rad;
  light=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)];
  dial.value=String(Math.round(az));
  act.style.setProperty('--moon-x-light',String(light[0]));
  text();paintMoon();onLight(light);
  audio?.tint((1+light[2])*.5);
  if(stage.dataset.act!=='prism'&&quiet())ocean?.(waterTime,light,tideStrength());
 }
 function tideStrength(){
  // Schematic spring/neap envelope, including the Sun's contribution. No location or tide chart.
  return .48+.36*Math.cos(2*az*rad);
 }
 function tick(nowTime){
  frame=0;if(stage.dataset.act==='prism'||document.hidden||!onScreen)return;
  if(!quiet()&&(nowTime-lastFrame>36)){waterTime+=Math.min(.070,(nowTime-lastFrame)/1000);lastFrame=nowTime;ocean?.(waterTime,light,tideStrength())}
  if(!quiet())frame=requestAnimationFrame(tick);
 }
 function run(){if(!frame&&!quiet()&&!document.hidden&&onScreen&&stage.dataset.act!=='prism'){lastFrame=performance.now();frame=requestAnimationFrame(tick)}}
 function updateClock(){
  try{latest=currentMoon()}catch{latest={phase:270,fraction:.5,az:-90,lon:0,lat:0}}
  if(live){az=latest.az;elev=0}
  apply();
 }
 function zoom(z){
  progress=clamp(z,0,1.16);
  orbit.style.setProperty('--zoom',String(1+.63*progress+1.72*progress**2.7));
  if(progress>=1)open(true);
 }
 function open(animate=true){
  if(stage.dataset.act==='prism')return;
  if(stage.dataset.act==='dive'&&animate)return;
  clearTimeout(timer);motion?.cancel();
  const reveal=()=>{
   if(stage.dataset.act==='prism')return;clearTimeout(timer);
   stage.dataset.act='prism';act.inert=true;prism.inert=false;document.querySelectorAll('.spectral-detector,.spectrum-loupe').forEach(v=>v.inert=false);
   onLight(light);window.dispatchEvent(new Event('resize'));if(animate)back.focus({preventScroll:true});
  };
  if(!animate||quiet()||!orbit.animate){reveal();return}
  stage.dataset.act='dive';act.inert=true;
  const from=1+.63*progress+1.72*progress**2.7;
  motion=orbit.animate([{transform:'scale('+from+')',opacity:1,filter:'blur(0px)'},{transform:'scale('+Math.max(2.85,from*1.37)+')',opacity:1,filter:'blur(0px)',offset:.52},{transform:'scale(16)',opacity:.05,filter:'blur(5px)'}],{duration:1020,easing:'cubic-bezier(.55,.06,.69,.96)',fill:'forwards'});
  motion.finished.then(reveal,()=>{});timer=setTimeout(reveal,1090);
 }
 function home(){
  clearTimeout(timer);motion?.cancel();motion=null;stage.dataset.act='moon';act.inert=false;prism.inert=true;
  document.querySelectorAll('.spectral-detector,.spectrum-loupe').forEach(v=>v.inert=true);
  zoom(0);updateClock();run();onReturn();enter.focus({preventScroll:true});
 }
 stage.dataset.act='moon';prism.inert=true;
 document.querySelectorAll('.spectral-detector,.spectrum-loupe').forEach(v=>v.inert=true);
 enter.addEventListener('click',()=>open());back.addEventListener('click',home);
 stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&(stage.dataset.act==='dive'||(stage.dataset.act==='prism'&&!document.querySelector('.lens-panel[data-open]')&&!stage.hasAttribute('data-flight')))){e.preventDefault();home()}});
 dial.addEventListener('input',()=>{live=false;az=Number(dial.value);apply()});
 now.addEventListener('click',()=>{live=true;zoom(0);updateClock()});
 sound.addEventListener('click',async()=>{
  try{audio??=tone();if(!audio)return;if(sounding){audio.stop();sounding=false}else {audio.tint((1+light[2])*.5);await audio.start();sounding=true}}catch{sounding=false}text();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&sounding){audio.stop();sounding=false;text()}if(!document.hidden)run()});
 let pointers=new Map(), gesture=null;
 const two=()=>{const a=[...pointers.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0};
 hit.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  hit.setPointerCapture(e.pointerId);
  gesture=pointers.size===2?{kind:'zoom',dist:two(),zoom:progress}:{kind:'light',x:e.clientX,y:e.clientY,az,elev};
 });
 hit.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)||!gesture)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(gesture.kind==='zoom'&&pointers.size===2){zoom(gesture.zoom+Math.log(Math.max(.3,two()/gesture.dist))*1.48);return}
  if(gesture.kind==='light'){
   if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<3)return;
   live=false;az=signAngle(gesture.az+(e.clientX-gesture.x)*.91);elev=clamp(gesture.elev-(e.clientY-gesture.y)*.56,-85,85);apply();
  }
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])hit.addEventListener(event,e=>{pointers.delete(e.pointerId);gesture=null});
 hit.addEventListener('dblclick',()=>open());
 act.addEventListener('wheel',e=>{
  if(e.target.closest('button,input')&&!e.ctrlKey)return;
  if(stage.dataset.act!=='moon')return;
  e.preventDefault();zoom(progress+(e.ctrlKey?-1:1)*e.deltaY*.0017*(e.deltaMode===1?16:1));
 },{passive:false});
 prism.addEventListener('wheel',e=>{if(e.ctrlKey&&e.deltaY>28){e.preventDefault();home()}},{passive:false});
 new MutationObserver(text).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 new MutationObserver(()=>{if(quiet()){if(frame)cancelAnimationFrame(frame);frame=0;apply()}else run()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-prism-quiet']});
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;if(onScreen)run()}).observe(stage);
 if('ResizeObserver' in window)new ResizeObserver(()=>{if(stage.dataset.act!=='prism')ocean?.(waterTime,light,tideStrength())}).observe(act);
 updateClock();ocean?.(waterTime,light,tideStrength());run();setInterval(updateClock,45000);
 return {open,home};
}
