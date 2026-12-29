import * as T from './vendor/three-r180/three.module.min.js';
import {initialHero,transition} from './hero-state.mjs?v=a1';
import {station,heightAt,triangle,prismScale} from './hero-geometry.mjs?v=a1';
import {currentMoon,tone} from './lunar-dive.mjs?v=hero3d-a1';
const matVertex='varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}';
const gray=`
uniform vec3 sun;
vec3 moonGray(vec3 n){
 float lit=max(0.,dot(n,sun));
 return vec3(.25,.276,.31)*(.16+.84*sqrt(lit));
}`;
const moonFrag=gray+`varying vec3 wp;void main(){gl_FragColor=vec4(moonGray(normalize(wp)),1.);}`;
const waterFrag=gray+`
varying vec3 wp;
void main(){
 vec3 glance=normalize(wp-cameraPosition);
 vec3 ray=reflect(glance,vec3(0.,1.,0.));
 float b=dot(wp,ray), det=b*b-dot(wp,wp)+1.;
 float near=-b-sqrt(max(det,0.));
 float fres=.02+.98*pow(1.-abs(glance.y),5.);
 vec3 base=mix(vec3(.046,.071,.092),vec3(.016,.025,.04),exp(-distance(wp,cameraPosition)*.14));
 if(det>0.&&near>0.)base+=moonGray(normalize(wp+near*ray))*(.32+.53*fres);
 gl_FragColor=vec4(base,1.);
}`;
const presets={new:[0,0,-1],q1:[1,0,0],full:[0,0,1],q3:[-1,0,0]}, phases=Object.keys(presets);
const v=a=>new T.Vector3(...a),up=new T.Vector3(0,1,0);
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const smooth=(lo,hi,p)=>{const t=clamp((p-lo)/(hi-lo));return t*t*(3-2*t)};
function lunarSun(preset){if(presets[preset])return presets[preset];try{const d=currentMoon(),a=d.az*Math.PI/180;return [Math.sin(a),0,Math.cos(a)]}catch{return presets.q3}}
function geo(){const s=new T.Shape();triangle.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return new T.ExtrudeGeometry(s,{depth:.98,bevelEnabled:false}).translate(0,0,-.49);}

export function mountGraybox(stage,params=new URLSearchParams(location.search)){
 if(!stage)return false;
 let renderer;
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch{return false;}
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.006,95);
 scene.background=new T.Color('#090e18');
 const light={value:new T.Vector3()},grayMoon=new T.Mesh(new T.SphereGeometry(1,96,64),new T.ShaderMaterial({uniforms:{sun:light},vertexShader:matVertex,fragmentShader:moonFrag}));
 grayMoon.name='Moon';scene.add(grayMoon);
 const water=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShaderMaterial({uniforms:{sun:light},vertexShader:matVertex,fragmentShader:waterFrag}));
 water.name='Sea reflection graybox';water.rotation.x=-Math.PI/2;water.position.y=-1.53;scene.add(water);
 const mount=new T.Group();mount.name='Prism mount';grayMoon.add(mount);
 const shape=geo(),prism=new T.Mesh(shape,new T.MeshLambertMaterial({color:'#c4d6e7',flatShading:true,transparent:true,opacity:.82}));
 const rim=new T.LineSegments(new T.EdgesGeometry(shape),new T.LineBasicMaterial({color:'#dae7ee',transparent:true,opacity:.75}));
 mount.add(prism,rim);mount.scale.setScalar(prismScale);
 const key=new T.DirectionalLight('#eef6ff',2.5);
 scene.add(new T.AmbientLight('#a8bede',1.5),key);
 const sphere=new T.Mesh(new T.SphereGeometry(.0021,14,10),new T.MeshBasicMaterial({color:'#fff0cd'}));sphere.name='Surface entry point';scene.add(sphere);
 const lineGeo=new T.BufferGeometry(),buf=new T.Float32BufferAttribute(new Float32Array(6),3);
 lineGeo.setAttribute('position',buf);
 const line=new T.Line(lineGeo,new T.LineBasicMaterial({color:'#ffe6b5'}));line.name='Solar ray (illustrative)';line.frustumCulled=false;scene.add(line);
 const contact=new T.Mesh(new T.CylinderGeometry(.036,.042,.002,36),new T.MeshLambertMaterial({color:'#637081'}));
 grayMoon.add(contact);
 const labelGroup=new T.Group();scene.add(labelGroup);
 let pPhase=phases.includes(params.get('phase'))?params.get('phase'):'now';
 let current=station(lunarSun(pPhase)), lastStation=null, state={...initialHero},previous=0,frame=0,visible=true,displayed=0,paused=false,sound,playing=false,disposed=false;
 const panels=[...document.querySelectorAll('.lens-panel')], panelFor=id=> document.getElementById(id==='writing'?'broadcast':id)?.closest('.lens-panel');
 const q=s=>container.querySelector(s);
 const container=document.createElement('div');container.className='hero3d';
 container.innerHTML=`
 <div class="hero3d__viewport" role="img" aria-label="Continuous camera from the ocean to a lunar prism"></div>
 <div class="hero3d__title"></div>
 <label class="hero3d__phase"><span></span> <select id="hero-light">
 <option value="now"></option><option value="new"></option><option value="q1"></option><option value="full"></option><option value="q3"></option></select></label>
 <nav class="hero3d__links" aria-label="Portfolio" hidden></nav>
 <div class="hero3d__toolbar">
  <label for="hero-p"><span>p</span><input id="hero-p" type="range" min="0" max="1" step=".001" value="0"><output id="hero-p-number">0.00</output></label>
  <div class="hero3d__actions"><button type="button" id="hero-go"></button><button type="button" id="hero-stop"></button><button type="button" id="hero-sound" aria-pressed="false"></button></div>
  <p class="hero3d__hint"></p>
 </div>`;
 const viewport=q('.hero3d__viewport'), slider=q('#hero-p'), phase=q('#hero-light'), links=q('.hero3d__links');
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./hero-graybox.css?v=a1',import.meta.url);
 document.head.append(style);stage.classList.add('hero3d-enabled');stage.append(container);
 viewport.append(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true');
 document.querySelectorAll('.beam-port').forEach(link=>{
  const a=document.createElement('a');a.href=link.hash;const name=link.querySelector('.port-label');a.dataset.en=name.dataset.en;a.dataset.zh=name.dataset.zh;links.append(a);
 });
 const pref=matchMedia('(prefers-reduced-motion: reduce)');
 const look=new T.Object3D(),q1=new T.Quaternion(),q2=new T.Quaternion(),axis=new T.Quaternion(),identity=new T.Quaternion();
 const view0=new T.Vector3(),m=new T.Matrix4(),p=new T.Vector3(),beamScreen=new T.Vector3(),edgeScreen=new T.Vector3();
 function localize(){
  const zh=document.documentElement.lang.startsWith('zh'),words=(s,en,z)=>q(s).textContent=zh?z:en;
  words('.hero3d__title','Lunar descent / graybox','月面下潜 / 灰盒');
  words('.hero3d__phase span','Light','光照');
  ['Now','New Moon','First quarter','Full Moon','Last quarter'].forEach((s,i)=>phase.options[i].textContent=zh?['此刻','新月','上弦','满月','下弦'][i]:s);
  const down=state.target>.5 || state.p>=.99;
  words('#hero-go',down?'Ascend':'Dive',down?'返回海上':'下潜月面');
  words('#hero-stop',paused?'Resume':'Pause',paused?'继续':'暂停');
  words('#hero-sound',playing?'Sound on':'Sound off',playing?'声音开':'声音关');
  words('.hero3d__hint','Drag p, pinch or double-click. Solar ray and still-water reflection are illustrative.','可拖动 p、双指缩放或双击。光束与平静水面倒影为示意。');
  slider.setAttribute('aria-label',zh?'镜头进度':'Camera progress');
  for(const a of links.children)a.textContent=zh?a.dataset.zh:a.dataset.en;
 }
 function setupStation(s){
  if(lastStation===s)return;lastStation=s;
  light.value.copy(v(s.light));key.position.copy(light.value);
  mount.position.copy(v(s.center));mount.quaternion.setFromRotationMatrix(m.makeBasis(...s.matrix.map(v)));
  contact.position.copy(v(s.normal).multiplyScalar(1.0008));contact.quaternion.setFromUnitVectors(up,v(s.normal));
  const marker=mount.localToWorld(v(s.entryLocal));
  sphere.position.copy(marker);
  buf.setXYZ(0,...s.source);buf.setXYZ(1,...s.entry);buf.needsUpdate=true;
 }
 function draw(){
  if(!visible||document.hidden||disposed)return;
  const progress=clamp(state.p),st=state.station??current;
  setupStation(st);
  const [W,H]=[viewport.clientWidth,viewport.clientHeight];if(!W||!H)return;
  const aspect=W/H;
  if(camera.aspect!==aspect||renderer.domElement.clientWidth!==W||renderer.domElement.width!==Math.floor(W*renderer.getPixelRatio())){
   renderer.setPixelRatio(Math.min(devicePixelRatio||1,aspect<.85?1.35:1.6));renderer.setSize(W,H,false);
   camera.aspect=aspect;
  }
  // Near-sea camera height and lunar distance are chosen together so the *geometric*
  // reflected moon has room below the horizon, rather than adding a second disk.
  const initialDepth=aspect<.7?7.56:7.17;
  view0.set(0,-1.448,initialDepth).normalize();
  const height=heightAt(progress,Math.hypot(1.448,initialDepth)-1,.086);
  const terminal=v(st.normal).multiplyScalar(1.086).addScaledVector(v(st.matrix[2]),.14).addScaledVector(v(st.matrix[0]),.025).normalize();
  axis.setFromUnitVectors(view0,terminal);
  p.copy(view0).applyQuaternion(q1.copy(identity).slerp(axis,smooth(.12,.93,progress)));
  camera.position.copy(p.multiplyScalar(1+height));
  camera.near=Math.max(.0017,height*.022);camera.updateProjectionMatrix();
  look.position.copy(camera.position);look.up.copy(up);look.lookAt(0,-.785,0);q1.copy(look.quaternion);
  look.lookAt(v(st.center).addScaledVector(v(st.matrix[0]),-.008));q2.copy(look.quaternion);
  // Object3D looks +Z; a camera looks -Z. Use the native camera look-at convention.
  const flip=new T.Quaternion().setFromAxisAngle(up,Math.PI);
  camera.quaternion.copy(q1.slerp(q2,smooth(.045,.60,progress))).multiply(flip);
  camera.updateMatrixWorld();
  renderer.render(scene,camera);
  const dx=displayed=progress;container.style.setProperty('--debug-dock',String(smooth(.025,.19,progress)));
  slider.value=String(dx);q('#hero-p-number').textContent=dx.toFixed(2);
  phase.disabled=progress>.002;
  links.hidden=progress<.985;
  const entry=mount.localToWorld(v(st.entryLocal));
  edgeScreen.copy(entry).project(camera);
  beamScreen.set(buf.getX(1),buf.getY(1),buf.getZ(1)).project(camera);
  container.dataset.entryError=String(Math.hypot((edgeScreen.x-beamScreen.x)*W*.5,(edgeScreen.y-beamScreen.y)*H*.5));
  container.dataset.p=String(progress);container.dataset.height=String(height);container.dataset.frame=String(renderer.info.render.frame);
  container.dataset.state=state.phase;
 }
 function tick(t){
  frame=0;if(disposed||!visible||document.hidden||paused)return;
  if(!previous)previous=t;
  state=transition(state,{type:'STEP',dt:(t-previous)/1000});previous=t;draw();
  if(state.p!==state.target||state.v)frame=requestAnimationFrame(tick);else{previous=0;localize()}
 }
 function kick(){if(!frame&&!paused&&visible&&!document.hidden){previous=0;frame=requestAnimationFrame(tick);}}
 function event(e){state=transition(state,{...e,station:state.station??current});localize();draw();if(state.p!==state.target||state.v)kick()}
 function scrollStage(){stage.scrollIntoView({behavior:'instant',block:'start'})}
 function showPanel(panel,target=panel,focus=false){
  for(const node of panels){
   if(node===panel){node.setAttribute('data-open','');node.removeAttribute('aria-hidden');continue}
   if(node.hasAttribute('data-open'))document.dispatchEvent(new CustomEvent('lens:closed',{detail:node.id}));
   node.removeAttribute('data-open');node.setAttribute('aria-hidden','true');
  }
  if(panel){
   event({type:'PANEL',id:panel.id});dispatchEvent(new Event('resize'));
   target?.scrollIntoView({behavior:'instant',block:'start'});if(focus)panel.focus({preventScroll:true});
  }else if(state.panel)event({type:'CLOSE_PANEL'});
 }
 function travel(to,push=true){
  paused=false;showPanel(null);
  if(push){
   if(to===1&&!location.hash)history.pushState(null,'','#spectrum');
   if(to===0&&location.hash)history.replaceState(null,'',location.pathname+location.search);
  }
  event({type:'TRAVEL',to,instant:pref.matches});scrollStage();
 }
 function resolve(){
  let id='';try{id=decodeURIComponent(location.hash.slice(1))}catch{}
  const target=document.getElementById(id),panel=panelFor(id);
  if(panel){showPanel(panel,target??panel);return}
  showPanel(null);travel(id==='spectrum'?1:0,false);
 }
 function goOrBack(){travel(state.target>.5||state.p>=.99?0:1)}
 slider.addEventListener('input',()=>{
  paused=false;
  const value=Number(slider.value);
  if(value>0&&!location.hash)history.pushState(null,'','#spectrum');
  if(value===0&&location.hash==='#spectrum')history.replaceState(null,'',location.pathname+location.search);
  event({type:'SCRUB',p:value});
 });
 q('#hero-go').addEventListener('click',goOrBack);
 q('#hero-stop').addEventListener('click',()=>{paused=!paused;localize();if(!paused)kick()});
 phase.value=pPhase;phase.addEventListener('change',()=>{pPhase=phase.value;current=station(lunarSun(pPhase));draw()});
 q('#hero-sound').addEventListener('click',async()=>{
  try{sound??=tone();if(!sound)return;if(playing){sound.stop();playing=false}else{sound.tint((current.light[2]+1)*.5);await sound.start();playing=true}}catch{playing=false}
  q('#hero-sound').setAttribute('aria-pressed',String(playing));localize();
 });
 viewport.addEventListener('dblclick',goOrBack);
 viewport.addEventListener('wheel',e=>{
  const d=e.ctrlKey?-e.deltaY:e.deltaY;if(Math.abs(d)<2)return;e.preventDefault();
  const np=clamp(state.p+d*(e.deltaMode===1?.025:.0022));
  if(np>.90&&d>0)travel(1);else if(np<.095&&d<0)travel(0);
  else{if(np>0&&!location.hash)history.pushState(null,'','#spectrum');event({type:'SCRUB',p:np});}
 },{passive:false});
 let pinch=null;const points=new Map();
 const distance=()=>{const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 viewport.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});viewport.setPointerCapture(e.pointerId);
  if(points.size===2)pinch={start:distance(),p:state.p};});
 viewport.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&points.size===2){const np=clamp(pinch.p+.67*Math.log(Math.max(.18,distance()/pinch.start)));
   if(np>.89&&pinch.p<.89){pinch=null;travel(1)}else if(np<.08&&pinch.p>.08){pinch=null;travel(0)}else{
    if(np>0&&!location.hash)history.pushState(null,'','#spectrum');event({type:'SCRUB',p:np});
   }
  }
 });
 for(const e of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(e,v0=>{points.delete(v0.pointerId);pinch=null;});
 links.addEventListener('click',e=>{const a=e.target.closest('a');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();history.pushState(null,'',a.hash);showPanel(panelFor(a.hash.slice(1)),undefined,true);});
 for(const a of document.querySelectorAll('.back-to-lens'))a.addEventListener('click',e=>{if(disposed||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();history.pushState(null,'','#spectrum');showPanel(null);event({type:'TRAVEL',to:1,instant:true});scrollStage();});
 window.addEventListener('popstate',()=>{if(!disposed)resolve()});window.addEventListener('hashchange',()=>{if(!disposed)resolve()});
 document.addEventListener('keydown',e=>{
  if(disposed||e.key!=='Escape'||document.querySelector('dialog[open]'))return;
  if(state.panel){showPanel(null);history.replaceState(null,'','#spectrum');scrollStage();}
  else if(state.p>0||state.target>0)travel(0);
 });
 document.querySelector('.lens-header .brand')?.addEventListener('click',e=>{if(disposed||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();travel(0)});
 new ResizeObserver(draw).observe(viewport);
 new IntersectionObserver(([r])=>{visible=r.isIntersecting;if(visible){draw();if(state.p!==state.target||state.v)kick();}}).observe(stage);
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;if(playing){playing=false;sound.stop();localize();q('#hero-sound').setAttribute('aria-pressed','false');}}else{draw();if(state.p!==state.target||state.v)kick();}});
 setInterval(()=>{if(disposed||pPhase!=='now'||state.station||document.hidden)return;current=station(lunarSun('now'));draw()},45000);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();disposed=true;renderer.dispose();style.remove();container.remove();stage.classList.remove('hero3d-enabled');if(playing)sound.stop();import('./spectral-lens.mjs?v=hero3d-a1');},{once:true});
 localize();draw();if(location.hash)resolve();
 return true;
}
