import {mountSolarBeam} from './hero-solar-beam.mjs?v=daylight5';
import {mountCrystal} from './hero-crystal-material.mjs?v=crystal3';
import {createSpectrumFan,createSpectrumPanels,createSpectrumFlight,bindSpectrumPorts,flightToPanel,makeObservationSwitch,createSpectralSampler,projectedFan} from './spectrum-fan.mjs?v=beam4';
import * as T from './vendor/three-r180/three.module.min.js';
import {initialHero,transition} from './hero-state.mjs?v=a1';
import {station,heightAt,triangle,prismScale,nominalExit} from './hero-geometry.mjs?v=incidence4';
import {currentMoon,tone} from './lunar-dive.mjs?v=hero3d-a1';
import {moonBasis,prepareMoonTexture,prepareReliefTexture,moonVertex,moonFrag,waterFrag} from './hero-moon-material.mjs?v=moon2';
const presets={new:[0,0,-1],q1:[1,0,0],full:[0,0,1],q3:[-1,0,0]}, phases=Object.keys(presets);
const v=a=>new T.Vector3(...a),up=new T.Vector3(0,1,0);
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const smooth=(lo,hi,p)=>{const t=clamp((p-lo)/(hi-lo));return t*t*(3-2*t)};
function lunarSun(preset){if(presets[preset])return presets[preset];try{const d=currentMoon(),a=d.az*Math.PI/180;return [Math.sin(a),0,Math.cos(a)]}catch{return presets.q3}}
function geo(){const s=new T.Shape();triangle.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return new T.ExtrudeGeometry(s,{depth:.98,bevelEnabled:false}).translate(0,0,-.49);}

export async function mountGraybox(stage,params=new URLSearchParams(location.search)){
 if(!stage)return false;
 const debug=params.get('debug')==='1';
 let renderer;
 try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch{return false;}
 const {texture,textured}=await prepareMoonTexture(T);
 const reliefMap=prepareReliefTexture(T);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.006,95);
 scene.background=new T.Color('#090e18');
 const light={value:new T.Vector3()};
 const lunar={
  sun:light,lunarAlbedo:{value:texture},reliefMap:{value:reliefMap},libration:{value:new T.Vector4()},
  altitude:{value:10},groundNormal:{value:new T.Vector3(0,0,1)},
  groundEast:{value:new T.Vector3(1,0,0)},groundNorth:{value:new T.Vector3(0,1,0)}
 };
 const grayMoon=new T.Mesh(new T.SphereGeometry(1,144,96),new T.ShaderMaterial({uniforms:lunar,vertexShader:moonVertex,fragmentShader:moonFrag,toneMapped:false}));
 grayMoon.name='Moon';scene.add(grayMoon);
 const water=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShaderMaterial({uniforms:lunar,vertexShader:moonVertex,fragmentShader:waterFrag,toneMapped:false}));
 water.name='Sea reflection';water.rotation.x=-Math.PI/2;water.position.y=-1.53;scene.add(water);
 const ephemeris=()=>{try{return currentMoon();}catch{return {lon:0,lat:0};}};
 let lunarEpoch=ephemeris();
 const mount=new T.Group();mount.name='Prism mount';grayMoon.add(mount);
 const crystal=mountCrystal(T,geo(),lunar);
 mount.add(crystal.mesh,crystal.path);mount.scale.setScalar(prismScale);
 const key=new T.DirectionalLight('#eef6ff',2.5);
 scene.add(new T.AmbientLight('#a8bede',1.5),key);
 const beam=mountSolarBeam(T);scene.add(beam.group);
 const contact=new T.Mesh(new T.CylinderGeometry(.010,.014,.0015,32),new T.MeshLambertMaterial({color:'#53555a',transparent:true,opacity:.37,depthWrite:false}));
 grayMoon.add(contact);
 let pPhase=phases.includes(params.get('phase'))?params.get('phase'):'now';
 let current=station(lunarSun(pPhase)), lastStation=null, state={...initialHero},previous=0,frame=0,visible=true,displayed=0,paused=false,sound,playing=false,disposed=false;
 const panels=[...document.querySelectorAll('.lens-panel')], panelFor=id=> document.getElementById(id==='writing'?'broadcast':id)?.closest('.lens-panel');
 const q=s=>container.querySelector(s);
 const container=document.createElement('div');container.className='hero3d';container.toggleAttribute('data-debug',debug);container.dataset.moonAlbedo=textured?'world':'fallback';
 container.innerHTML=`
 <div class="hero3d__viewport" role="group" tabindex="0" aria-label="Moon: arrow keys adjust light"></div>
 <div class="hero3d__title"></div>
 <label class="hero3d__phase"><span></span> <select id="hero-light">
 <option value="now"></option><option value="new"></option><option value="q1"></option><option value="full"></option><option value="q3"></option><option value="manual"></option></select></label>
 <svg class="hero3d__fan ray-field" aria-hidden="true" preserveAspectRatio="none"><defs>
 <linearGradient id="hero-fan-fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".48" stop-color="white" stop-opacity=".70"/><stop offset="1" stop-color="white"/></linearGradient>
 <mask id="hero-fan-mask" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#hero-fan-fade)"/></mask>
 </defs><g class="hero3d__ribbons"></g><path class="hero3d__flight"/></svg>
 <canvas class="hero3d__samples light-samples" aria-hidden="true"></canvas>
 <div class="hero3d__observation" hidden></div>
 <nav class="hero3d__links" aria-label="Portfolio" hidden></nav>
 <div class="hero3d__toolbar">
  <label for="hero-p"><span>p</span><input id="hero-p" type="range" min="0" max="1" step=".001" value="0"><output id="hero-p-number">0.00</output></label>
  <div class="hero3d__actions"><button type="button" id="hero-go"></button>
   <details class="hero3d__settings"${debug?' open':''}><summary></summary>
    <div><button type="button" id="hero-stop"></button><button type="button" id="hero-sound" aria-pressed="false"></button></div>
   </details>
  </div>
  <p class="hero3d__hint" id="hero3d-hint"></p>
 </div>`;
 const viewport=q('.hero3d__viewport'), slider=q('#hero-p'), phase=q('#hero-light'), links=q('.hero3d__links');
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./hero-graybox.css?v=lunar-release1',import.meta.url);
 const styled=await new Promise(resolve=>{
  const timer=setTimeout(()=>resolve(false),4000);
  style.onload=()=>{clearTimeout(timer);resolve(true)};
  style.onerror=()=>{clearTimeout(timer);resolve(false)};
  document.head.append(style);
 });
 if(!styled){
  style.remove();beam.dispose();crystal.dispose();texture.dispose();reliefMap.dispose();renderer.dispose();return false;
 }
 stage.classList.add('hero3d-enabled');stage.append(container);
 viewport.append(renderer.domElement);renderer.domElement.setAttribute('aria-hidden','true');
 const fan=q('.hero3d__fan');
 const channels=[...document.querySelectorAll('.beam-port')].map((link,i)=>{
  const a=document.createElement('a');a.href=link.hash;const name=link.querySelector('.port-label');a.dataset.en=name.dataset.en;a.dataset.zh=name.dataset.zh;
  a.setAttribute('aria-controls',link.hash.slice(1));a.setAttribute('aria-expanded','false');a.style.setProperty('--ray','var(--wave-'+i+')');
  const caption=document.createElement('span'), wave=document.createElement('small');
  a.append(wave,caption);links.append(a);
  return {a,wave,caption};
 });
 const ports=channels.map(x=>x.a),wavelengths=current.rays.map(x=>x.nm);
 const pref=matchMedia('(prefers-reduced-motion: reduce)');
 let quietChoice=false;
 try{quietChoice=localStorage.getItem('pic-spin-optics-off')==='1';}catch{}
 const quiet=()=>pref.matches||quietChoice;
 const fanFX=createSpectrumFan(q('.hero3d__ribbons'),ports.length,{select,highlight});
 const flying=createSpectrumFlight(container,q('.hero3d__flight'),fan);
 const panelFX=createSpectrumPanels(panels,ports);panelFX.hide();
 const observation=makeObservationSwitch(q('.hero3d__observation'),syncObservation);
 const samples=createSpectralSampler(q('.hero3d__samples'),{stage,wavelengths,quiet:()=>quiet()||paused,mode:()=>observation.mode,defer:true});
 samples.setEnabled(false);
 let optics=null,chosen=-1;
 function syncObservation(){
  container.dataset.lightMode=observation.mode;
  container.toggleAttribute('data-quiet',quiet()||paused);
  observation.localize(document.documentElement.lang.startsWith('zh'));
  samples.sync();
 }
 function highlight(i){
  const active=flying.active?chosen:i;
  container.toggleAttribute('data-hot',active>=0);fanFX.highlight(active);
  ports.forEach((port,j)=>port.toggleAttribute('data-preview',j===active));
 }
 function haltFlight(){
  flying.cancel();chosen=-1;highlight(-1);
 }
 function select(i){
  if(disposed||state.p<.95||!optics)return;
  const port=ports[i],panel=panelFor(port.hash.slice(1));if(!panel)return;
  haltFlight();
  const {ribbons,width,height}=optics,ray=ribbons[i];
  if(location.hash!==port.hash)history.pushState(null,'',port.hash);
  const arrive=(animated)=>{const origin=ray.target[0]/width*100;chosen=-1;highlight(i);showPanel(panel,panel,true,animated,origin);};
  if(quiet()||paused){arrive(false);return;}
  chosen=i;highlight(i);
  flying.play(flightToPanel({path:ray.path,origin:ray.target,width,height}),i,arrive);
 }
 bindSpectrumPorts(ports,{select,highlight});
 pref.addEventListener('change',()=>{if(disposed)return;if(quiet())flying.finish(false);syncObservation();draw();});
 const look=new T.Object3D(),q1=new T.Quaternion(),q2=new T.Quaternion(),axis=new T.Quaternion(),identity=new T.Quaternion();
 const view0=new T.Vector3(),m=new T.Matrix4(),p=new T.Vector3(),beamScreen=new T.Vector3(),edgeScreen=new T.Vector3();
 function localize(){
  const zh=document.documentElement.lang.startsWith('zh'),words=(s,en,z)=>q(s).textContent=zh?z:en;
  words('.hero3d__title','Lunar descent / optical preview','月面下潜 / 光学预览');
  words('.hero3d__phase span','Light','光照');
  ['Now','New Moon','First quarter','Full Moon','Last quarter','Manual'].forEach((s,i)=>phase.options[i].textContent=zh?['此刻','新月','上弦','满月','下弦','手动'][i]:s);
  const down=state.target>.5 || state.p>=.99;
  words('#hero-go',down?'Ascend':'Dive',down?'返回海上':'下潜月面');
  words('.hero3d__settings summary','Options','选项');
  links.setAttribute('aria-label',zh?'站点导航':'Portfolio');
  words('#hero-stop',paused?'Resume motion':'Pause motion',paused?'恢复动效':'暂停动效');
  words('#hero-sound',playing?'Sound on':'Sound off',playing?'声音开':'声音关');
  const orbit=state.phase==='orbit';
  words('.hero3d__hint',orbit?'Drag the Moon or use arrow keys to aim sunlight. Pinch or double-click to dive.':'Optical rays are illustrative; dispersion is widened toward the cards.',orbit?'拖动月面调光，也可用方向键。双指缩放或双击下潜。':'光路为示意；靠近卡片处的色散被放大。');
  viewport.setAttribute('aria-describedby','hero3d-hint');
  viewport.setAttribute('aria-label',zh?'月面：用方向键调光，双击下潜':'Moon: arrow keys adjust light; double-click to dive');
  for(let i=0;i<channels.length;i++){const {a,caption,wave}=channels[i];caption.textContent=zh?a.dataset.zh:a.dataset.en;wave.textContent=current.rays[i].nm+' nm';}
  slider.setAttribute('aria-label',zh?'镜头进度':'Camera progress');
  syncObservation();
 }
 function setupStation(s){
  if(lastStation===s)return;lastStation=s;
  light.value.copy(v(s.light));key.position.copy(light.value);
  lunar.groundNormal.value.copy(v(s.normal));
  lunar.groundEast.value.copy(v(s.matrix[2]));
  lunar.groundNorth.value.crossVectors(lunar.groundNormal.value,lunar.groundEast.value).normalize();
  mount.position.copy(v(s.center));mount.quaternion.setFromRotationMatrix(m.makeBasis(...s.matrix.map(v)));
  contact.position.copy(v(s.normal).multiplyScalar(1.0008));contact.quaternion.setFromUnitVectors(up,v(s.normal));
  beam.setAxis(s.source,s.entry);
  crystal.setRays(s);
  container.dataset.light=s.light.map(x=>x.toFixed(5)).join(',');
 
 }
 // Only re-render the existing GL scene for ambient beam motion. The camera,
 // DOM layout and optical intersections are recomputed only by draw().
 let beamRAF=0,beamLast=0,beamElapsed=0;
 const beamRunning=()=>!disposed&&visible&&!document.hidden&&!paused&&!quiet()&&!state.panel;
 function renderScene(t=performance.now()){
  if(beamRunning()){
   if(beamLast)beamElapsed+=Math.min(.06,Math.max(0,t-beamLast)/1000);
   beamLast=t;beam.animate(beamElapsed);
  }else beamLast=0;
  renderer.render(scene,camera);
  container.dataset.frame=String(renderer.info.render.frame);
  container.dataset.beamTime=beamElapsed.toFixed(4);
 }
 function beamTick(t){
  beamRAF=0;
  if(beamRunning()&&!frame&&(!beamLast||t-beamLast>=33))renderScene(t);
  syncBeam();
 }
 function syncBeam(){
  if(beamRunning()){
   if(!beamRAF)beamRAF=requestAnimationFrame(beamTick);
  }else{
   if(beamRAF)cancelAnimationFrame(beamRAF);
   beamRAF=0;beamLast=0;
  }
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
  lunar.libration.value.set(...moonBasis(lunarEpoch,Math.atan2(1.448,initialDepth)));
  const height=heightAt(progress,Math.hypot(1.448,initialDepth)-1,aspect<.8?.205:.127);
  lunar.altitude.value=height;
  const terminal=v(st.normal).multiplyScalar(1.086).addScaledVector(v(st.matrix[2]),.14).addScaledVector(v(st.matrix[0]),.025).normalize();
  axis.setFromUnitVectors(view0,terminal);
  p.copy(view0).applyQuaternion(q1.copy(identity).slerp(axis,smooth(.12,.93,progress)));
  camera.position.copy(p.multiplyScalar(1+height));
  camera.near=Math.max(.0017,height*.022);camera.updateProjectionMatrix();
  look.position.copy(camera.position);look.up.copy(up);look.lookAt(0,-.785,0);q1.copy(look.quaternion);
  // Keep composition tied to the cradle, not to the outgoing green ray.
  const bearing=v(st.matrix[0]).multiplyScalar(nominalExit[0]).addScaledVector(v(st.matrix[1]),nominalExit[1]);
  const target=v(st.center).addScaledVector(bearing,aspect<.8?.019:.028);
  const forward=target.clone().sub(camera.position).normalize();
  const right=bearing.clone().addScaledVector(forward,-forward.dot(bearing)).normalize();
  look.up.copy(right.cross(forward));
  look.lookAt(target);q2.copy(look.quaternion);
  // Object3D looks +Z; a camera looks -Z. Use the native camera look-at convention.
  const flip=new T.Quaternion().setFromAxisAngle(up,Math.PI);
  camera.quaternion.copy(q1.slerp(q2,smooth(.045,.60,progress))).multiply(flip);
  camera.updateMatrixWorld();
  crystal.frame(camera,smooth(.46,.91,progress));
  beam.frame(camera,W,H,renderer.getPixelRatio(),smooth(.27,.88,progress));
  renderScene();syncBeam();
  updateSpectrum(st,progress,W,H);
  const dx=displayed=progress;container.style.setProperty('--debug-dock',String(smooth(.025,.19,progress)));
  slider.value=String(dx);q('#hero-p-number').textContent=dx.toFixed(2);
  phase.disabled=progress>.002;
  viewport.classList.toggle('hero3d__viewport--aim',state.phase==='orbit');
  container.dataset.incidence=(Math.atan2(st.incoming[1],st.incoming[0])*180/Math.PI).toFixed(3);
  const entry=mount.localToWorld(v(st.entryLocal));
  edgeScreen.copy(entry).project(camera);
  beam.endpoint(beamScreen).project(camera);
  container.dataset.entryError=String(Math.hypot((edgeScreen.x-beamScreen.x)*W*.5,(edgeScreen.y-beamScreen.y)*H*.5));
  container.dataset.p=String(progress);container.dataset.height=String(height);
  container.dataset.state=state.phase;
 }
 function updateSpectrum(st,progress,W,H){
  const gain=quiet()?Number(progress>.85):smooth(.80,1,progress);
  const shown=gain>.001,available=progress>=.95;
  fan.style.opacity=String(gain);q('.hero3d__samples').style.opacity=String(gain);links.style.opacity=String(quiet()?gain:smooth(.89,.984,progress));links.hidden=!shown;links.inert=!available;
  q('.hero3d__observation').hidden=!available;
  container.toggleAttribute('data-spectrum-ready',available);
  samples.setEnabled(shown);
  if(!shown){optics=null;return;}
  fan.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const project=world=>{const point=v(world).project(camera);return [(point.x+1)*W*.5,(1-point.y)*H*.5];};
  const exits=st.rays.map(r=>project(r.exit));
  const headings=st.rays.map(r=>project(v(r.exit).addScaledVector(v(r.direction),.021).toArray()));
  const layout=projectedFan({width:W,height:H,exits,headings,portWidth:ports[0].offsetWidth,progress:quiet()?1:progress});
  optics={ribbons:layout,width:W,height:H};
  layout.forEach(({target,path,hit,band},i)=>{
   fanFX.setPath(i,path,hit);fanFX.setBand(i,band);
   ports[i].style.left=target[0]+'px';ports[i].style.top=target[1]+'px';
  });
  const input=project(st.entry),insideExit=exits[3];
  const start=project(v(st.entry).addScaledVector(v(st.light),.055).toArray());
  samples.update({w:W,h:H,start,input,insideExit,insideSamples:false,incidentSamples:false,results:layout.map((ray,i)=>({...ray,index:st.rays[i].index})),targets:layout.map(r=>r.target)});
 }
 function tune(from,dx,dy){
  const y=Math.asin(clamp(from[1],-1,1));
  const yaw=Math.atan2(from[0],from[2])+dx, pitch=clamp(y+dy,-1.22,1.22),c=Math.cos(pitch);
  current=station([c*Math.sin(yaw),Math.sin(pitch),c*Math.cos(yaw)]);
  pPhase=phase.value='manual';sound?.tint((current.light[2]+1)*.5);draw();
 }
 const manual=()=>state.phase==='orbit'&&!state.station;
 const overMoon=(x,y)=>{
  const b=viewport.getBoundingClientRect(),cen=new T.Vector3().project(camera),ed=new T.Vector3(1,0,0).project(camera);
  return Math.hypot((x-b.left)-(1+cen.x)*b.width/2,(y-b.top)-(1-cen.y)*b.height/2)<(ed.x-cen.x)*b.width*.51;
 };
 viewport.addEventListener('keydown',e=>{
  const n={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]}[e.key];
  if(n&&manual()){e.preventDefault();tune(current.light,...n);}
 });
 function tick(t){
  frame=0;if(disposed||!visible||document.hidden||paused)return;
  if(!previous)previous=t;
  state=transition(state,{type:'STEP',dt:(t-previous)/1000});previous=t;draw();
  if(state.p!==state.target||state.v)frame=requestAnimationFrame(tick);else{previous=0;localize()}
 }
 function kick(){if(!frame&&!paused&&visible&&!document.hidden){previous=0;frame=requestAnimationFrame(tick);}}
 function event(e){state=transition(state,{...e,station:state.station??current});localize();draw();if(state.p!==state.target||state.v)kick()}
 function scrollStage(){stage.scrollIntoView({behavior:'instant',block:'start'})}
 function showPanel(panel,target=panel,focus=false,animated=false,emerge=75){
  if(panel){
   event({type:'PANEL',id:panel.id});
   panelFX.reveal(panel,target,{focus,animated,emerge});
  }else{
   panelFX.hide();
   if(state.panel)event({type:'CLOSE_PANEL'});
  }
 }
 function travel(to,push=true){
  haltFlight();paused=false;showPanel(null);
  if(push){
   if(to===1&&!location.hash)history.pushState(null,'','#spectrum');
   if(to===0&&location.hash)history.replaceState(null,'',location.pathname+location.search);
  }
  event({type:'TRAVEL',to,instant:pref.matches});scrollStage();
 }
 function resolve(){
  haltFlight();
  let id='';try{id=decodeURIComponent(location.hash.slice(1))}catch{}
  const target=document.getElementById(id),panel=panelFor(id);
  if(panel){showPanel(panel,target??panel);return}
  showPanel(null);travel(id==='spectrum'?1:0,false);
 }
 function goOrBack(){travel(state.target>.5||state.p>=.99?0:1)}
 slider.addEventListener('input',()=>{
  haltFlight();paused=false;
  const value=Number(slider.value);
  if(value>0&&!location.hash)history.pushState(null,'','#spectrum');
  if(value===0&&location.hash==='#spectrum')history.replaceState(null,'',location.pathname+location.search);
  event({type:'SCRUB',p:value});
 });
 q('#hero-go').addEventListener('click',goOrBack);
 q('#hero-stop').addEventListener('click',()=>{paused=!paused;if(paused)flying.finish(false);localize();syncBeam();if(!paused&&(state.p!==state.target||state.v))kick()});
 phase.value=pPhase;phase.addEventListener('change',()=>{pPhase=phase.value;if(pPhase!=='manual')current=station(lunarSun(pPhase));sound?.tint((current.light[2]+1)*.5);draw()});
 q('#hero-sound').addEventListener('click',async()=>{
  try{sound??=tone();if(!sound)return;if(playing){sound.stop();playing=false}else{sound.tint((current.light[2]+1)*.5);await sound.start();playing=true}}catch{playing=false}
  q('#hero-sound').setAttribute('aria-pressed',String(playing));localize();
 });
 viewport.addEventListener('dblclick',goOrBack);
 viewport.addEventListener('wheel',e=>{
  const d=e.ctrlKey?-e.deltaY:e.deltaY;if(Math.abs(d)<2)return;e.preventDefault();
  haltFlight();
  const np=clamp(state.p+d*(e.deltaMode===1?.025:.0022));
  if(np>.90&&d>0)travel(1);else if(np<.095&&d<0)travel(0);
  else{if(np>0&&!location.hash)history.pushState(null,'','#spectrum');event({type:'SCRUB',p:np});}
 },{passive:false});
 let pinch=null,drag=null;const points=new Map();
 const distance=()=>{const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 viewport.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(e.pointerType==='touch')points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===2){haltFlight();pinch={start:Math.max(distance(),1),p:state.p};drag=null;}
  else if(manual()&&overMoon(e.clientX,e.clientY))drag={id:e.pointerId,x:e.clientX,y:e.clientY,light:current.light};
  if(points.has(e.pointerId)||drag)viewport.setPointerCapture(e.pointerId);
 });
 viewport.addEventListener('pointermove',e=>{
  if(points.has(e.pointerId))points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&points.size===2){const np=clamp(pinch.p+.67*Math.log(Math.max(.18,distance()/pinch.start)));
   if(np>.89&&pinch.p<.89){pinch=null;travel(1)}else if(np<.08&&pinch.p>.08){pinch=null;travel(0)}else{
    if(np>0&&!location.hash)history.pushState(null,'','#spectrum');event({type:'SCRUB',p:np});
   }
  }else if(drag?.id===e.pointerId&&manual()){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(Math.hypot(dx,dy)>3){const speed=7/Math.min(viewport.clientWidth,viewport.clientHeight);tune(drag.light,dx*speed,-dy*speed);}
  }
 });
 for(const e of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(e,ev=>{
  const wasTouch=points.delete(ev.pointerId);
  if(wasTouch)pinch=null;
  if(drag?.id===ev.pointerId)drag=null;
 });
 for(const a of document.querySelectorAll('.back-to-lens'))a.addEventListener('click',e=>{if(disposed||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();haltFlight();history.pushState(null,'','#spectrum');showPanel(null);event({type:'TRAVEL',to:1,instant:true});scrollStage();});
 window.addEventListener('popstate',()=>{if(!disposed)resolve()});window.addEventListener('hashchange',()=>{if(!disposed)resolve()});
 document.addEventListener('keydown',e=>{
  if(disposed||e.key!=='Escape'||document.querySelector('dialog[open]'))return;
  const menu=q('.hero3d__settings');
  if(!debug&&menu.open){menu.open=false;menu.querySelector('summary').focus();return;}
  if(flying.active||state.panel){
   const previous=ports.find(p=>p.hash===location.hash);
   haltFlight();showPanel(null);history.replaceState(null,'','#spectrum');scrollStage();previous?.focus({preventScroll:true});
  }
  else if(state.p>0||state.target>0)travel(0);
 });
 document.querySelector('.lens-header .brand')?.addEventListener('click',e=>{if(disposed||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();travel(0)});
 new ResizeObserver(draw).observe(viewport);
 new IntersectionObserver(([r])=>{visible=r.isIntersecting;syncBeam();if(visible){draw();if(state.p!==state.target||state.v)kick();}}).observe(stage);
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 document.addEventListener('visibilitychange',()=>{syncBeam();if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;if(playing){playing=false;sound.stop();localize();q('#hero-sound').setAttribute('aria-pressed','false');}}else{draw();if(state.p!==state.target||state.v)kick();}});
 setInterval(()=>{if(disposed||state.station||document.hidden)return;lunarEpoch=ephemeris();if(pPhase==='now')current=station(lunarSun('now'));draw()},45000);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();disposed=true;syncBeam();haltFlight();samples.dispose();beam.dispose();texture.dispose();reliefMap.dispose();crystal.dispose();renderer.dispose();style.remove();container.remove();stage.classList.remove('hero3d-enabled');if(playing)sound.stop();import('./spectral-lens.mjs?v=fan1');},{once:true});
 localize();draw();if(location.hash)resolve();
 return true;
}
