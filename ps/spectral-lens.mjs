import {trace,wavelengths,projection} from './lens-physics.mjs';
import {startRenderer} from './lens-render.mjs';
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const html=document.documentElement,stage=$('#spectrum'), field=$('#ray-field'), rays=$('#dispersion');
const canvas=$('#lens-gl'),housing=$('.glass-housing'), grab=$('.lens-grab');
const incoming=$('#incoming'), halo=$('#incoming-halo'), gradient=$('#white-in'), flight=$('#selection-flight');
const ports=$$('.beam-port'), panels=$$('.lens-panel'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
const motion=$('#lens-motion'), violet=ports.length-1;
const say=(en,zh)=>html.lang.startsWith('zh')?zh:en;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
let renderer, width=0,height=0,split=0,phaseId,transitionId,active=null,hot=-1,drag=null,available=[];
let manual=false;try{manual=localStorage.getItem('pic-spin-optics-off')==='1'}catch{}
function setRenderer(){
 try{renderer=startRenderer(canvas)}catch{renderer=null}
 housing.toggleAttribute('data-webgl',!!renderer);
}
setRenderer();
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;housing.removeAttribute('data-webgl')});
canvas.addEventListener('webglcontextrestored',()=>{setRenderer();paint()});
const quiet=()=>manual||reduce.matches;
function motionState(){
 html.toggleAttribute('data-prism-quiet',quiet());
 motion.setAttribute('aria-pressed',String(!quiet()));
 $('output',motion).textContent=quiet()?say('OFF','关'):say('ON','开');
}
motion.addEventListener('click',()=>{manual=!manual;try{localStorage.setItem('pic-spin-optics-off',manual?'1':'0')}catch{}motionState()});
reduce.addEventListener('change',motionState);
function localize(){
 motionState();
 ports.forEach((p,i)=>p.setAttribute('aria-label',($('.port-label',p).getAttribute(say('data-en','data-zh')))+' · '+wavelengths[i]+' nm'));
 grab.setAttribute('aria-label',grab.getAttribute(say('data-label-en','data-label-zh')));
}
new MutationObserver(localize).observe(html,{attributes:true,attributeFilter:['lang']});
localize();
const SVG='http://www.w3.org/2000/svg';
const groups=ports.map((port,i)=>{
 const g=document.createElementNS(SVG,'g');g.classList.add('spectral-channel');g.dataset.ray=i;g.style.setProperty('--beam','var(--wave-'+i+')');g.style.setProperty('--delay',(-i*.17)+'s');
 const paths=['glow','ray','pulse','hit'].map(tag=>{
  const p=document.createElementNS(SVG,'path');p.setAttribute('pathLength','1');p.classList.add('channel-'+tag);g.append(p);return p;
 });
 paths[3].addEventListener('pointerenter',()=>highlight(i));
 paths[3].addEventListener('pointerleave',()=>highlight(-1));
 paths[3].addEventListener('click',()=>select(i));
 rays.append(g);
 return {g,paths};
});
flight.setAttribute('pathLength','1');
let yaw=.43,roll=-.10,targetYaw=yaw,targetRoll=roll;
const pxy=(p,k)=>[width*.5+p[0]*k,height*.5-p[1]*k];
const pt=p=>p.map(x=>x.toFixed(2)).join(' ');
function paint(){
 if(width<1||height<1)return;
 renderer?.(yaw,roll);
 if(!renderer) $('.glass-fallback',housing).style.transform='rotate('+roll+'rad) scaleX('+(.78+yaw*.6)+')';
 const k=housing.getBoundingClientRect().width/(2*projection);
 const mobile=width<680;
 const xend=width*(mobile?.86:.81);
 const half=clamp(height*(mobile?.234:.276),105,mobile?155:215);
 const paths=wavelengths.map(nm=>trace(nm,{yawAngle:yaw,rollAngle:roll}));
 const entries=paths.map(r=>r?pxy(r.entry,k):[width*.43,height*.43]);
 const input=entries[3], start=[width*.045,input[1]];
 const insideExit=paths[3]?pxy(paths[3].exit,k):input;
 for(const line of [incoming,halo])line.setAttribute('d','M'+pt(start)+' L'+pt(input)+' L'+pt(insideExit));
 gradient.setAttribute('x1',start[0]);gradient.setAttribute('y1',start[1]);gradient.setAttribute('x2',insideExit[0]);gradient.setAttribute('y2',insideExit[1]);
 const ticks=paths.map((r,i)=>{
   if(!r)return {exit:[width*.59,height*.45],sample:[width*.64,height*.48],entry:entries[i]};
   const exit=pxy(r.exit,k);
   const look=.69;
   const sample=pxy(r.exit.map((v,j)=>v+r.direction[j]*look),k);
   return {entry:entries[i],exit,sample};
 });
 const high=ticks[0].sample[1], low=ticks[violet].sample[1];
 available=ticks.map(({exit,sample},i)=>{
  // Small physical angle differences are exaggerated only after the sampling plane.
  const linear=(1-2*i/violet), denom=low-high;
  const measured=Math.abs(denom)>.01?(1-2*(sample[1]-high)/denom):linear;
  const spread=.84*linear+.16*measured;
  const yend=height*.49-spread*half;
  const point=[xend,yend], sx=Math.min(xend-13,sample[0]);
  const distance=xend-sx, cue1=[sx+distance*.31,sample[1]+(sample[1]-exit[1])*.18];
  const cue2=[sx+distance*.62,yend];
  const d='M'+pt(exit)+' L'+pt([sx,sample[1]])+' C'+pt(cue1)+' '+pt(cue2)+' '+pt(point);
  groups[i].paths.forEach(path=>path.setAttribute('d',d));
  ports[i].style.setProperty('--port-x',xend+'px');ports[i].style.setProperty('--port-y',yend+'px');
  return point;
 });
 split=xend;
}
function resize(){
 const box=stage.getBoundingClientRect();width=box.width;height=box.height;field.setAttribute('viewBox','0 0 '+width+' '+height);paint();
}
function refocus(){
 phaseId=0;
 if(quiet()){yaw=targetYaw;roll=targetRoll;paint();return}
 yaw+=(targetYaw-yaw)*.28;roll+=(targetRoll-roll)*.28;paint();
 if(Math.abs(targetYaw-yaw)+Math.abs(targetRoll-roll)>.004)phaseId=requestAnimationFrame(refocus);
}
function tilt(y,r){
 targetYaw=clamp(y,.20,.66);targetRoll=clamp(r,-.22,.07);
 if(!phaseId)phaseId=requestAnimationFrame(refocus);
}
grab.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw:targetYaw,roll:targetRoll};grab.setPointerCapture(e.pointerId)});
grab.addEventListener('pointermove',e=>{if(drag)tilt(drag.yaw+(e.clientX-drag.x)*.004,drag.roll+(e.clientY-drag.y)*.003)});
for(const name of ['pointerup','pointercancel','lostpointercapture'])grab.addEventListener(name,()=>{drag=null});
grab.addEventListener('keydown',e=>{
 const dir={ArrowLeft:[-.06,0],ArrowRight:[.06,0],ArrowUp:[0,-.047],ArrowDown:[0,.047],Home:[.43-targetYaw,-.1-targetRoll]}[e.key];
 if(dir){e.preventDefault();tilt(targetYaw+dir[0],targetRoll+dir[1])}
});
if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);else window.addEventListener('resize',resize,{passive:true});
resize();
function highlight(i){
 hot=i;stage.toggleAttribute('data-hot',i>=0);
 groups.forEach(({g},j)=>g.toggleAttribute('data-lit',i===j));
 ports.forEach((p,j)=>p.toggleAttribute('data-preview',i===j&&document.activeElement!==p));
}
ports.forEach((port,i)=>{
 port.addEventListener('pointerenter',()=>highlight(i));
 port.addEventListener('pointerleave',()=>highlight(document.activeElement===port?i:-1));
 port.addEventListener('focus',()=>highlight(i));
 port.addEventListener('blur',()=>highlight(-1));
 port.addEventListener('click',e=>{if(e.button||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;e.preventDefault();select(i)});
});
function hidePanels(){
 for(const p of panels){
  if(p.hasAttribute('data-open'))document.dispatchEvent(new CustomEvent('lens:closed',{detail:p.id}));
  p.removeAttribute('data-open');p.removeAttribute('data-animate');p.setAttribute('aria-hidden','true');
 }
 ports.forEach(p=>p.setAttribute('aria-expanded','false'));
}
function reveal(panel,to,{animated=false,focus=false}={}){
 hidePanels();active=panel;
 panel.setAttribute('data-open','');panel.removeAttribute('aria-hidden');
 if(animated){panel.setAttribute('data-animate','');setTimeout(()=>panel.removeAttribute('data-animate'),750)}
 panel.style.setProperty('--emerge',clamp(100*split/width,10,91)+'%');
 const port=ports.find(p=>p.hash==='#'+panel.id);port?.setAttribute('aria-expanded','true');
 dispatchEvent(new Event('resize'));
 if(focus)panel.focus({preventScroll:true});
 to?.scrollIntoView({behavior:animated?'smooth':'instant',block:'start'});
}
function select(i){
 const port=ports[i],panel=$(port.hash);
 if(!panel)return;
 clearTimeout(transitionId);
 if(location.hash!==port.hash)history.pushState(null,'',port.hash);
 if(quiet()||!available[i]){stage.removeAttribute('data-flight');reveal(panel,panel,{focus:true});return;}
 highlight(i);
 stage.style.setProperty('--chosen','var(--wave-'+i+')');
 const origin=available[i];
 flight.setAttribute('d','M'+pt(origin)+' C'+pt([origin[0]+36,origin[1]+24])+' '+pt([split,height*.87])+' '+pt([split,height+12]));
 stage.removeAttribute('data-flight');void field.getBoundingClientRect();stage.setAttribute('data-flight','');
 transitionId=setTimeout(()=>{stage.removeAttribute('data-flight');reveal(panel,panel,{animated:true,focus:true})},245);
}
function resolve(){
 clearTimeout(transitionId);stage.removeAttribute('data-flight');
 let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{id=''}
 const t=document.getElementById(id==='writing'?'broadcast':id);
 const panel=t?.closest('.lens-panel');
 if(panel){reveal(panel,t);return}
 hidePanels();active=null;highlight(-1);
 if(id==='spectrum')stage.scrollIntoView({behavior:'instant'});
}
function close(){
 const prev=ports.find(p=>p.hash==='#'+active?.id);
 clearTimeout(transitionId);stage.removeAttribute('data-flight');hidePanels();active=null;
 if(location.hash)history.pushState(null,'',location.pathname+location.search);
 stage.scrollIntoView({behavior:'instant'});if(prev)prev.focus({preventScroll:true});
}
$$('.back-to-lens').forEach(a=>a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();close()}));
$('.lens-header .brand')?.addEventListener('click',e=>{if(!active||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();close()});
window.addEventListener('hashchange',resolve);window.addEventListener('popstate',resolve);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&active&&!document.querySelector('dialog[open]'))close()});
const ready=()=>{if(location.hash)setTimeout(resolve,100);else resolve()};
ready();
