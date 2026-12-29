import {trace,wavelengths,projection} from './lens-physics.mjs?v=lunar-dive-1229';
import {startRenderer} from './lens-render.mjs?v=hero3d-a1';
import {installLunarDive} from './lunar-dive.mjs?v=lunar-dive-1229';
import {installLightLab} from './light-lab.mjs?v=hero3d-a1';
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const html=document.documentElement,stage=$('#spectrum'), field=$('#ray-field'), rays=$('#dispersion');
const canvas=$('#lens-gl'),housing=$('.glass-housing'), grab=$('.lens-grab');
const incoming=$('#incoming'), halo=$('#incoming-halo'), gradient=$('#white-in'), flight=$('#selection-flight');
const ports=$$('.beam-port'), panels=$$('.lens-panel'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
const motion=$('#lens-motion');
let lab, dive, light=[-.90,.30,.31];
const say=(en,zh)=>html.lang.startsWith('zh')?zh:en;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
let renderer, width=0,height=0,split=0,phaseId,pendingFlight=null,active=null,hot=-1,drag=null,available=[];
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
 lab?.sync();
 if(quiet()&&pendingFlight)pendingFlight.finish(false);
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
 const band=document.createElementNS(SVG,'path');band.classList.add('channel-band');g.append(band);
 const paths=['glow','ray','pulse','hit'].map(tag=>{
  const p=document.createElementNS(SVG,'path');p.setAttribute('pathLength','1');p.classList.add('channel-'+tag);g.append(p);return p;
 });
 paths[3].addEventListener('pointerenter',()=>highlight(i));
 paths[3].addEventListener('pointerleave',()=>highlight(-1));
 paths[3].addEventListener('click',()=>select(i));
 rays.append(g);
 return {g,paths,band};
});
flight.setAttribute('pathLength','1');
let yaw=.42,roll=-.062,targetYaw=yaw,targetRoll=roll;
let centerX,centerY;
const pxy=(p,k)=>[centerX+p[0]*k,centerY-p[1]*k];
const pt=p=>p.map(x=>x.toFixed(2)).join(' ');

function paint(){
 if(width<1||height<1||stage.dataset.act!=='prism')return;
 renderer?.(yaw,roll,light);
 if(!renderer) $('.glass-fallback',housing).style.transform='rotate('+roll+'rad) scaleX('+(.78+yaw*.6)+')';
 const box=housing.getBoundingClientRect(), stageBox=stage.getBoundingClientRect();
 const k=box.width/(2*projection);
 centerX=box.left-stageBox.left+box.width/2;centerY=box.top-stageBox.top+box.height/2;
 const mobile=width<680, xend=width*(mobile?.671:.782);
 // An optical relay maps the celestial bearing to a finite prism aperture.
 const incidence=.115*light[0]+.045*(light[2]-.30);
 let bearing=incidence;
 let paths=wavelengths.map(nm=>trace(nm,{yawAngle:yaw,rollAngle:roll,impact:.27,incidence:bearing}));
 for(let tries=0;paths.some(x=>!x)&&tries<5;tries++){
   bearing*=.56;
   paths=wavelengths.map(nm=>trace(nm,{yawAngle:yaw,rollAngle:roll,impact:.27,incidence:bearing}));
 }
 const entries=paths.map(r=>r?pxy(r.entry,k):[width*.47,height*.46]);
 const input=entries[3], start=[0,input[1]+Math.tan(bearing)*input[0]];
 const insideExit=paths[3]?pxy(paths[3].exit,k):input;
 for(const line of [incoming,halo])line.setAttribute('d','M'+pt(start)+' L'+pt(input)+' L'+pt(insideExit));
 gradient.setAttribute('x1',start[0]);gradient.setAttribute('y1',start[1]);gradient.setAttribute('x2',insideExit[0]);gradient.setAttribute('y2',insideExit[1]);
 const result=paths.map((r,i)=>{
   const slope=r?-r.direction[1]/r.direction[0]:.17;
   const exit=r?pxy(r.exit,k):insideExit;
   return {entry:entries[i],exit,slope,physicalY:exit[1]+slope*(xend-exit[0]),index:r?.index??1.64};
 });
 const span=Math.min(height-118,clamp(height*.57,218,mobile?352:455));
 const measuredMiddle=result[3].exit[1]+(xend-result[3].exit[0])*result[3].slope*.71;
 const middle=clamp(measuredMiddle+height*.086,span/2+64,height-span/2-54);
 const low=result.at(-1).physicalY, high=result[0].physicalY;
 available=result.map(({exit,physicalY},i)=>{
  // The glass uses Snell refraction; the fan is angularly magnified in the UI.
  const linear=i/(ports.length-1), measured=(physicalY-high)/Math.max(.001,low-high);
  const point=[xend,middle+span*(.33*measured+.67*linear-.5)];
  const d='M'+pt(exit)+' L'+pt(point);
  groups[i].paths.forEach(path=>path.setAttribute('d',d));
  ports[i].style.setProperty('--port-x',xend+'px');ports[i].style.setProperty('--port-y',point[1]+'px');
  return point;
 });
 const halfGap=span/12;
 for(let i=0;i<groups.length;i++){
  const exit=result[i].exit, [x,y]=available[i];
  const top=i?(y+available[i-1][1])/2+.48:y-halfGap*.54;
  const bottom=i<6?(y+available[i+1][1])/2-.48:y+halfGap*.54;
  groups[i].band.setAttribute('d','M'+pt(exit)+' L'+pt([x,top])+' L'+pt([x,bottom])+' Z');
 }
 $('#fan-mask-left').setAttribute('offset',Math.max(0,(centerX+22)/width));
 $('#fan-mask-mid').setAttribute('offset',Math.min(.99,(centerX*.45+xend*.55)/width));
 lab?.update({w:width,h:height,start,input,insideExit,results:result,targets:available,light,centerX,centerY});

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
 targetYaw=clamp(y,.15,.46);targetRoll=clamp(r,-.13,.025);
 if(!phaseId)phaseId=requestAnimationFrame(refocus);
}
grab.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw:targetYaw,roll:targetRoll};grab.setPointerCapture(e.pointerId)});
grab.addEventListener('pointermove',e=>{if(drag)tilt(drag.yaw+(e.clientX-drag.x)*.004,drag.roll+(e.clientY-drag.y)*.003)});
for(const name of ['pointerup','pointercancel','lostpointercapture'])grab.addEventListener(name,()=>{drag=null});
grab.addEventListener('keydown',e=>{
 const dir={ArrowLeft:[-.06,0],ArrowRight:[.06,0],ArrowUp:[0,-.047],ArrowDown:[0,.047],Home:[.42-targetYaw,-.062-targetRoll]}[e.key];
 if(dir){e.preventDefault();tilt(targetYaw+dir[0],targetRoll+dir[1])}
});
if('ResizeObserver' in window)new ResizeObserver(resize).observe(stage);else window.addEventListener('resize',resize,{passive:true});
lab=installLightLab({stage,ports,wavelengths,quiet,say,select,highlight});
dive=installLunarDive(stage,dir=>{light=dir;paint()},()=>{hidePanels();active=null;highlight(-1);if(location.hash)history.replaceState(null,'',location.pathname+location.search);stage.scrollIntoView({behavior:'instant'});},quiet);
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
function cancelFlight(){
 if(pendingFlight){clearTimeout(pendingFlight.timer);pendingFlight=null;}
 stage.removeAttribute('data-flight');
}
function select(i){
 const port=ports[i],panel=$(port.hash);
 lab?.dismiss();
 if(!panel)return;
 cancelFlight();
 if(location.hash!==port.hash)history.pushState(null,'',port.hash);
 if(quiet()||!available[i]){reveal(panel,panel,{focus:true});return;}
 highlight(i);
 stage.style.setProperty('--chosen','var(--wave-'+i+')');
 const origin=available[i];
 flight.setAttribute('d','M'+pt(origin)+' C'+pt([split+width*.064,origin[1]+10])+' '+pt([split+width*.032,height-80])+' '+pt([split,height+12]));
 void field.getBoundingClientRect();
 stage.setAttribute('data-flight','');
 const selected={finish(animated=true){
  if(pendingFlight!==selected)return;
  cancelFlight();reveal(panel,panel,{animated,focus:true});
 }};
 pendingFlight=selected;
 const anim=flight.getAnimations?.().find(a=>a.animationName==='exit-light');
 const timing=anim?.effect?.getComputedTiming();const ms=timing?.endTime;
 selected.timer=setTimeout(()=>selected.finish(),Number.isFinite(ms)?Math.min(ms+130,1400):850);
 anim?.finished.then(()=>selected.finish(),()=>{});
}
function resolve(){
 cancelFlight();
 let id;try{id=decodeURIComponent(location.hash.slice(1))}catch{id=''}
 const t=document.getElementById(id==='writing'?'broadcast':id);
 const panel=t?.closest('.lens-panel');
 if(panel){dive?.open(false);reveal(panel,t);return}
 hidePanels();active=null;highlight(-1);
 if(id==='spectrum'){dive?.open(false);stage.scrollIntoView({behavior:'instant'});}
}
function close(){
 const prev=ports.find(p=>p.hash==='#'+active?.id);
 cancelFlight();hidePanels();active=null;
 if(location.hash)history.pushState(null,'',location.pathname+location.search);
 stage.scrollIntoView({behavior:'instant'});if(prev)prev.focus({preventScroll:true});
}
$$('.back-to-lens').forEach(a=>a.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();close()}));
$('.lens-header .brand')?.addEventListener('click',e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();dive?.home()});
window.addEventListener('hashchange',resolve);window.addEventListener('popstate',()=>{if(!location.hash)dive?.home();else resolve()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(active||pendingFlight)&&!document.querySelector('dialog[open]'))close()});
const ready=()=>{if(location.hash)setTimeout(resolve,100);else resolve()};
ready();
