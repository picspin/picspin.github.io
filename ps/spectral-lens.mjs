import {createSpectrumFan,createSpectrumPanels,createSpectrumFlight,bindSpectrumPorts,flightToPanel,pt} from './spectrum-fan.mjs?v=fan1';
import {trace,wavelengths,projection} from './lens-physics.mjs?v=lunar-dive-1229';
import {startRenderer} from './lens-render.mjs?v=hero3d-a1';
import {installLunarDive} from './lunar-dive.mjs?v=lunar-dive-1229';
import {installLightLab} from './light-lab.mjs?v=fan1';
const $=(s,root=document)=>root.querySelector(s), $$=(s,root=document)=>[...root.querySelectorAll(s)];
const html=document.documentElement,stage=$('#spectrum'), field=$('#ray-field'), rays=$('#dispersion');
const canvas=$('#lens-gl'),housing=$('.glass-housing'), grab=$('.lens-grab');
const incoming=$('#incoming'), halo=$('#incoming-halo'), gradient=$('#white-in'), flight=$('#selection-flight');
const ports=$$('.beam-port'), panels=$$('.lens-panel'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
const motion=$('#lens-motion');
let lab, dive, light=[-.90,.30,.31];
const say=(en,zh)=>html.lang.startsWith('zh')?zh:en;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
let renderer, width=0,height=0,split=0,phaseId,active=null,drag=null,available=[];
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
 if(quiet())flightFX.finish(false);
}
motion.addEventListener('click',()=>{manual=!manual;try{localStorage.setItem('pic-spin-optics-off',manual?'1':'0')}catch{}motionState()});
reduce.addEventListener('change',motionState);
function localize(){
 motionState();
 ports.forEach((p,i)=>p.setAttribute('aria-label',($('.port-label',p).getAttribute(say('data-en','data-zh')))+' · '+wavelengths[i]+' nm'));
 grab.setAttribute('aria-label',grab.getAttribute(say('data-label-en','data-label-zh')));
}
new MutationObserver(localize).observe(html,{attributes:true,attributeFilter:['lang']});
const fan=createSpectrumFan(rays,ports.length,{select,highlight});
const flightFX=createSpectrumFlight(stage,flight,field);
const panelFX=createSpectrumPanels(panels,ports);
localize();
let yaw=.42,roll=-.062,targetYaw=yaw,targetRoll=roll;
let centerX,centerY;
const pxy=(p,k)=>[centerX+p[0]*k,centerY-p[1]*k];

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
  fan.setPath(i,d);
  ports[i].style.setProperty('--port-x',xend+'px');ports[i].style.setProperty('--port-y',point[1]+'px');
  return point;
 });
 const halfGap=span/12;
 for(let i=0;i<ports.length;i++){
  const exit=result[i].exit, [x,y]=available[i];
  const top=i?(y+available[i-1][1])/2+.48:y-halfGap*.54;
  const bottom=i<6?(y+available[i+1][1])/2-.48:y+halfGap*.54;
  fan.setBand(i,'M'+pt(exit)+' L'+pt([x,top])+' L'+pt([x,bottom])+' Z');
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
 stage.toggleAttribute('data-hot',i>=0);
 fan.highlight(i);
 ports.forEach((p,j)=>p.toggleAttribute('data-preview',i===j&&document.activeElement!==p));
}
bindSpectrumPorts(ports,{select,highlight});
function hidePanels(){panelFX.hide();}
function reveal(panel,to,opts={}){
 active=panel;panelFX.reveal(panel,to,{...opts,emerge:100*split/width});
}
function cancelFlight(){flightFX.cancel();}
function select(i){
 const port=ports[i],panel=$(port.hash);
 lab?.dismiss();
 if(!panel)return;
 cancelFlight();
 if(location.hash!==port.hash)history.pushState(null,'',port.hash);
 if(quiet()||!available[i]){reveal(panel,panel,{focus:true});return;}
 highlight(i);
 const origin=available[i];
 flightFX.play(flightToPanel({origin,width,height}),i,animated=>reveal(panel,panel,{animated,focus:true}));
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
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(active||flightFX.active)&&!document.querySelector('dialog[open]'))close()});
const ready=()=>{if(location.hash)setTimeout(resolve,100);else resolve()};
ready();
