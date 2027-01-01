import {seaAmbience} from './hero-sea-audio.mjs?v=review3';
import {makeDownstreamFlow} from './hero-downstream.mjs?v=review3';
import {reviewCamera,makeLunarHaze,makeReviewWater} from './hero-visual-review.mjs?v=review3';
import {createReviewRelay,routeToCard} from './hero-review-relay.mjs?v=review2';
import {approximateTideLocation,sampleTidalDay,tideHeightAt,tideEnvelope,TIDAL_DAY_MS} from './hero-tide.mjs?v=shore1';
import {mountShore} from './hero-shore.mjs?v=shore1';
import {siteDay,unwrapLunarPhase,phaseMarker,quarterDate,phaseDays,phaseCopy,postsToday} from './hero-moon-calendar.mjs?v=calendar1';
import {tidalWaterVertex,tidalWaterFragment,tidalRange,tidalWaveScale} from './hero-tidal-water.mjs?v=ocean1';
import {blogEntries} from './hero-sea-blog.mjs?v=calendar1';
import {mountSolarBeam} from './hero-solar-beam.mjs?v=daylight5';
import {mountCrystal} from './hero-crystal-material.mjs?v=crystal3';
import {createSpectrumFan,createSpectrumPanels,createSpectrumFlight,bindSpectrumPorts,flightToPanel,flightFromSelection,clickOrigin,spectrumPalette,makeObservationSwitch,createSpectralSampler,projectedFan} from './spectrum-fan.mjs?v=review3';
import * as T from './vendor/three-r180/three.module.min.js';
import {initialHero,transition} from './hero-state.mjs?v=a1';
import {station,heightAt,triangle,prismScale,nominalExit} from './hero-geometry.mjs?v=incidence4';
import {currentMoon} from './lunar-dive.mjs?v=hero3d-a1';
import {moonBasis,prepareMoonTexture,prepareReliefTexture,moonVertex,moonFrag,waterFrag} from './hero-moon-material.mjs?v=moon2';
const presets={new:[0,0,-1],q1:[1,0,0],full:[0,0,1],q3:[-1,0,0],next:[0,0,-1]}, phases=Object.keys(presets);
const v=a=>new T.Vector3(...a),up=new T.Vector3(0,1,0);
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
const smooth=(lo,hi,p)=>{const t=clamp((p-lo)/(hi-lo));return t*t*(3-2*t)};
function lunarSun(preset){if(presets[preset])return presets[preset];try{const d=currentMoon(),a=d.az*Math.PI/180;return [Math.sin(a),0,Math.cos(a)]}catch{return presets.q3}}
function geo(){const s=new T.Shape();triangle.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return new T.ExtrudeGeometry(s,{depth:.98,bevelEnabled:false}).translate(0,0,-.49);}

export async function mountGraybox(stage,params=new URLSearchParams(location.search)){
 if(!stage)return false;
 const debug=params.get('debug')==='1',ocean=params.get('ocean')!=='0',shoreOn=ocean&&params.get('shore')!=='0',review=ocean&&params.get('review')==='1',tideOn=shoreOn||review;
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
 const seaLevel0=review?-1.245:-1.53;
 const sea={...lunar,waveTime:{value:0},waveScale:{value:1},seaLevel:{value:seaLevel0},tideVelocity:{value:0}};
 const water=new T.Mesh(ocean?new T.PlaneGeometry(36,48,104,114):new T.PlaneGeometry(100,100),
  new T.ShaderMaterial({uniforms:ocean?sea:lunar,vertexShader:ocean?tidalWaterVertex:moonVertex,
   fragmentShader:review?makeReviewWater(tidalWaterFragment):ocean?tidalWaterFragment:waterFrag,toneMapped:false,side:ocean?T.DoubleSide:T.FrontSide}));
 water.name=ocean?'Tidal sea':'Sea reflection';water.rotation.x=-Math.PI/2;water.position.y=seaLevel0;scene.add(water);
 let reef,motes,shore,haze;
 if(ocean){
  reef=new T.Mesh(new T.DodecahedronGeometry(1,1),new T.ShaderMaterial({
   uniforms:sea,vertexShader:moonVertex,fragmentShader:`uniform float seaLevel;varying vec3 wp;
   void main(){vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
    float grain=sin(wp.x*195.+sin(wp.z*99.))*sin(wp.z*163.);
    float wet=1.-smoothstep(seaLevel,seaLevel+.029,wp.y);
    vec3 col=mix(vec3(.087,.105,.116),vec3(.025,.047,.058),wet);
    gl_FragColor=vec4(col*(.70+.30*max(n.y,0.))*(1.+.10*grain),1.);
   }`,toneMapped:false}));
  if(shoreOn){shore=mountShore(T,sea,seaLevel0);scene.add(shore.ground,shore.halo);}
  if(review){haze=makeLunarHaze(T);scene.add(haze);reef.visible=false;}
  reef.name='Tidal waterline reference';reef.scale.set(.124,.044,.082);reef.rotation.y=.43;scene.add(reef);
  const geometry=new T.BufferGeometry(), count=124;
  const hash=i=>{const t=Math.sin(i*127.1+77.7)*43758.54;return t-Math.floor(t);};
  geometry.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:count},(_,i)=>
   [(hash(i)-.5)*5,seaLevel0-.03-hash(i+124)*.92,-hash(i+248)*4.4-.07]).flat(),3));
  motes=new T.Points(geometry,new T.ShaderMaterial({
   uniforms:{time:sea.waveTime,wet:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
   vertexShader:`uniform float time,wet;varying float fade;
   void main(){
    vec3 b=position;float phase=position.x*21.+position.z*13.;
    b.x+=.05*sin(time*.35+phase);b.y+=.03*sin(time*.42+phase);
    vec4 mv=modelViewMatrix*vec4(b,1.);
    fade=wet*smoothstep(.12,.4,-mv.z)*exp(mv.z*.55)*(.60+.40*sin(phase)*sin(phase));
    gl_Position=projectionMatrix*mv;gl_PointSize=clamp(2.1/max(-mv.z,.07),1.,3.);
   }`,fragmentShader:`varying float fade;
   void main(){vec2 d=gl_PointCoord-.5;gl_FragColor=vec4(.30,.67,.77,fade*.24*exp(-dot(d,d)*16.));}`}));
  motes.name='Underwater motes';motes.visible=false;scene.add(motes);
 }
 const sky=new T.Color('#090e18'),deep=new T.Color('#041e2b');
 const ephemeris=(date)=>{try{return currentMoon(date);}catch{return {lon:0,lat:0};}};
 let lunarEpoch=ephemeris(),phaseWalk=(lunarEpoch.phase||0)/360,calendarTimer=0,phaseShown=null,phaseSignature='',dailyEntries=null,blogDay='';
 let archiveItems=[];
 const mount=new T.Group();mount.name='Prism mount';grayMoon.add(mount);
 const crystal=mountCrystal(T,geo(),lunar);
 mount.add(crystal.mesh,crystal.path);mount.scale.setScalar(prismScale);
 const key=new T.DirectionalLight('#eef6ff',2.5);
 scene.add(new T.AmbientLight('#a8bede',1.5),key);
 const beam=mountSolarBeam(T);scene.add(beam.group);
 const contact=new T.Mesh(new T.CylinderGeometry(.010,.014,.0015,32),new T.MeshLambertMaterial({color:'#53555a',transparent:true,opacity:.37,depthWrite:false}));
 grayMoon.add(contact);
 let pPhase=phases.includes(params.get('phase'))?params.get('phase'):'now';
 if(pPhase!=='now')phaseWalk=phases.indexOf(pPhase)/4;
 let current=station(lunarSun(pPhase)), lastStation=null, state={...initialHero},previous=0,frame=0,visible=true,displayed=0,paused=false,sound,playing=false,disposed=false;
 const panels=[...document.querySelectorAll('.lens-panel')], panelFor=id=> document.getElementById(id==='writing'?'broadcast':id)?.closest('.lens-panel');
 const q=s=>container.querySelector(s);
 const container=document.createElement('div');container.className='hero3d';container.toggleAttribute('data-debug',debug);container.toggleAttribute('data-ocean',ocean);container.toggleAttribute('data-shore',shoreOn);container.toggleAttribute('data-review',review);container.dataset.moonAlbedo=textured?'world':'fallback';
 container.innerHTML=`
 <div class="hero3d__viewport" role="group" tabindex="0" aria-label="Moon: arrow keys adjust light"></div>
 <div class="hero3d__title"></div>
 <label class="hero3d__phase"><span></span> <select id="hero-light">
 <option value="now"></option><option value="new"></option><option value="q1"></option><option value="full"></option><option value="q3"></option><option value="manual"></option><option value="next"></option></select></label>
 <svg class="hero3d__fan ray-field" aria-hidden="true" preserveAspectRatio="none"><defs>
 <linearGradient id="hero-fan-fade"><stop stop-color="white" stop-opacity="0"/><stop offset=".48" stop-color="white" stop-opacity=".70"/><stop offset="1" stop-color="white"/></linearGradient>
 <mask id="hero-fan-mask" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#hero-fan-fade)"/></mask>
 </defs><g class="hero3d__ribbons"></g><path class="hero3d__flight"/></svg>
 ${review?'<svg class="hero3d__review-connection" aria-hidden="true" preserveAspectRatio="none"></svg>':''}
 <canvas class="hero3d__samples light-samples" aria-hidden="true"></canvas>
 <div class="hero3d__observation" hidden></div>
 <nav class="hero3d__links" aria-label="Portfolio" hidden></nav>
 ${ocean?`<div class="hero3d__entry-pair"><button type="button" class="hero3d__moon-door"></button><a class="hero3d__sea-door" href="#sea-blog"></a></div>
 <details class="hero3d__calendar"><summary></summary><div>
  ${['now',...phases].map(name=>'<button type="button" data-moon-phase="'+name+'"></button>').join('')}
 </div></details>
 <aside class="hero3d__phase-note" hidden><strong></strong><span></span><small></small></aside>
 <div class="hero3d__today" hidden><time></time><div class="hero3d__today-posts"><span></span> <a hidden></a><b></b></div></div>
 <section class="hero3d__sea-blog" id="sea-blog" hidden inert aria-labelledby="hero-sea-title">
  <div class="hero3d__sea-copy"><span class="hero3d__sea-kicker"></span><h2 id="hero-sea-title" tabindex="-1"></h2></div>
  <div class="hero3d__sea-items"></div><details class="hero3d__sea-archives" hidden><summary></summary><div class="hero3d__archive-items"></div></details><a class="hero3d__sea-index" href="${new URL('../blog/',import.meta.url).pathname}"></a>
 </section><span class="hero3d__tide-note"></span>
 ${tideOn?`<figure class="hero3d__tide-plot" hidden>
 <figcaption><span></span><small></small></figcaption>
 <svg viewBox="0 0 154 53" aria-hidden="true"><path class="tide-area"/><path class="spring-range" d="M2 5H152M2 47H152"/><path class="tide-line"/><circle r="2.6"/></svg>
 <button type="button" class="hero3d__tide-replay" hidden></button></figure>`:''}`:''}
 <div class="hero3d__toolbar">
  <label for="hero-p"><span>p</span><input id="hero-p" type="range" min="${ocean?-1:0}" max="1" step=".001" value="0"><output id="hero-p-number">0.00</output></label>
  <div class="hero3d__actions"><button type="button" id="hero-go"></button>
   <details class="hero3d__settings"${debug?' open':''}><summary></summary>
    <div><button type="button" id="hero-stop"></button><button type="button" id="hero-sound" aria-pressed="false"></button></div>
   </details>
  </div>
  <p class="hero3d__hint" id="hero3d-hint"></p>
 </div>`;
 const viewport=q('.hero3d__viewport'), slider=q('#hero-p'), phase=q('#hero-light'), links=q('.hero3d__links');
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./hero-graybox.css?v=picspin-title1',import.meta.url);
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
 const flow=review?makeDownstreamFlow():null;
 const relayField=q('.hero3d__review-connection');
 const flying=review?createReviewRelay(relayField,container):createSpectrumFlight(container,q('.hero3d__flight'),fan);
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
  flying.cancel();flow?.cancel();chosen=-1;highlight(-1);
  if(review&&optics){samples.setEnabled(true);syncBeam();}
 }
 function select(i,inputEvent){
  if(disposed||state.p<.95||!optics)return;
  const port=ports[i],panel=panelFor(port.hash.slice(1));if(!panel)return;
  haltFlight();
  const {ribbons,width,height}=optics,ray=ribbons[i];
  if(location.hash!==port.hash)history.pushState(null,'',port.hash);
  const fromCard=inputEvent?.currentTarget===port,origin=clickOrigin(fan,inputEvent);
  const relay=shoreOn?flightFromSelection({origin:clickOrigin(fan,inputEvent),samples:ray.samples,target:ray.target,width,height,fromCard:inputEvent?.currentTarget===port}):null;
  const arrive=(animated)=>{
   const origin=relay?.emerge??(ray.target[0]+(review?15:0))/width*100;
   if(review&&animated){
    flow.play({card:port,panel,color:spectrumPalette[i],
     prepare(){
      event({type:'PANEL',id:panel.id});panelFX.reveal(panel,null,{focus:false,animated:false,emerge:18});
     },
     land(motion){
      if(motion){
       panel.dataset.flowLanded='';panel.style.setProperty('--arrival-color',spectrumPalette[i]);
       setTimeout(()=>panel.removeAttribute('data-flow-landed'),950);
      }
      panel.focus({preventScroll:true});chosen=-1;highlight(i);
     }
    });
    return;
   }
   chosen=-1;highlight(i);showPanel(panel,panel,true,animated,origin);
   if((relay||review)&&animated){
    panel.setAttribute('data-spectrum-arrival','');
    if(review){panel.setAttribute('data-review-arrival','');panel.removeAttribute('data-animate');void panel.offsetWidth;panel.setAttribute('data-animate','');}
    panel.style.setProperty('--arrival-color','var(--wave-'+i+')');
   }
  };
  if(quiet()||paused){arrive(false);return;}
  chosen=i;highlight(i);
  if(review){
   const edge=[ray.target[0]+Math.min(24,width*.055),ray.target[1]];
   const path=routeToCard({origin,samples:ray.samples,target:edge,fromCard});
   flying.play({...path,card:port,color:spectrumPalette[i],arrive,fromCard:fromCard||!origin});
   samples.setEnabled(false);syncBeam();
  }else flying.play(relay?.d??flightToPanel({path:ray.path,origin:ray.target,width,height}),i,arrive);
 }
 bindSpectrumPorts(ports,{select,highlight});
 pref.addEventListener('change',()=>{if(disposed)return;if(quiet()){flying.finish(false);flow?.finish();}if(review)q('.hero3d__tide-replay').hidden=quiet()||!tide;syncObservation();draw();});
 const look=new T.Object3D(),q1=new T.Quaternion(),q2=new T.Quaternion(),axis=new T.Quaternion(),identity=new T.Quaternion();
 const view0=new T.Vector3(),m=new T.Matrix4(),p=new T.Vector3(),beamScreen=new T.Vector3(),edgeScreen=new T.Vector3();
 function localize(){
  const zh=document.documentElement.lang.startsWith('zh'),words=(s,en,z)=>q(s).textContent=zh?z:en;
  words('.hero3d__title','Lunar descent / optical preview','月面下潜 / 光学预览');
  words('.hero3d__phase span','Light','光照');
  ['Now','New Moon','First quarter','Full Moon','Last quarter','Manual','Next New Moon'].forEach((s,i)=>phase.options[i].textContent=zh?['此刻','新月','上弦','满月','下弦','手动','次朔'][i]:s);
  const down=state.target>.5 || state.p>=.99;
  if(ocean){
   words('.hero3d__moon-door','Dive into Moonshot','潜入月面');
   words('.hero3d__sea-door','Dive into the blog','潜入博客');
   words('#hero-sea-title','PicSpin Blog','PicSpin 博客');
   words('.hero3d__calendar summary','Moon phase','月相');
   words('.hero3d__today-posts span',"Today's posts",'今日博文');
   words('.hero3d__sea-archives summary','Archive','旧文');
   for(const [i,name] of ['now',...phases].entries()){
    const b=q('[data-moon-phase="'+name+'"]');
    b.textContent=(zh?['回到今日','新月','上弦','满月','下弦','次朔']:['Back to today','New Moon','First quarter','Full Moon','Last quarter','Next New Moon'])[i];
    b.setAttribute('aria-pressed',String(pPhase===name));
   }
   updateToday();
   if(phaseShown!==null)paintPhase(phaseShown);
   words('.hero3d__sea-kicker','PICSPIN / BELOW THE WATERLINE','PICSPIN / 海面之下');
   words('.hero3d__sea-index','Open text-only index ↗','打开纯文字目录 ↗');
   words('.hero3d__tide-note',tideOn?'Relative tide · not a forecast':'Tide demo · 40 s per cycle',tideOn?'平衡潮示意 · 非潮汐预报':'潮汐示意 · 40 秒一周期');
   if(tideOn){
    words('.hero3d__tide-plot figcaption span','Equilibrium tide','平衡潮');
    if(review){
     const phaseKind=['new','full','next'].includes(pPhase)?['Spring tide','大潮']:['q1','q3'].includes(pPhase)?['Neap tide','小潮']:['Today','今日'];
     words('.hero3d__tide-plot figcaption small',...phaseKind);
     words('.hero3d__tide-replay','Replay tidal day','重播一天');
    }else words('.hero3d__tide-plot figcaption small','Zone reference','时区参考点');
   }
  }
  words('#hero-go',state.p<0?'Surface':down?'Ascend':'Dive',state.p<0?'返回海面':down?'返回海上':'下潜月面');
  words('.hero3d__settings summary','Options','选项');
  links.setAttribute('aria-label',zh?'站点导航':'Portfolio');
  words('#hero-stop',paused?'Resume motion':'Pause motion',paused?'恢复动效':'暂停动效');
  words('#hero-sound',playing?'Mute sea':'Play sea ambience',playing?'关闭海声':'播放海声');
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
 let beamRAF=0,beamLast=0,beamElapsed=0,seaFocus=false;
 let rangeGoal=1,swellGoal=1,tideRange=1,feedInFlight=false,lastFeedAttempt=-Infinity;
 function updateToday(date=new Date()){
  if(!ocean)return;
  const zone=postsToday(dailyEntries??[],date),wrap=q('.hero3d__today');
  const link=wrap.querySelector('a'),number=wrap.querySelector('b'),time=wrap.querySelector('time');
  time.dateTime=zone.date;time.textContent=zone.date;
  const count=zone.posts.length;
  if(count){
   link.textContent=String(count);
   link.href=count===1?zone.posts[0].url:new URL('../blog/date/'+zone.date+'/',import.meta.url).pathname;
  }
  link.hidden=count===0;number.hidden=count>0;number.textContent=dailyEntries===null?'–':String(count);
  wrap.hidden=pPhase!=='now';
 }
 function fetchBlog(){
  const now=performance.now(),minInterval=dailyEntries===null?4000:30000;
  if(feedInFlight||now-lastFeedAttempt<minInterval)return;
  feedInFlight=true;lastFeedAttempt=now;
  const url=new URL('../feed.json',import.meta.url);
  fetch(url,{signal:AbortSignal.timeout?.(4500),cache:'no-cache'}).then(r=>r.ok?r.json():null).then(feed=>{
   if(!feed)return;
   const entries=blogEntries({items:[...(Array.isArray(feed.items)?feed.items:[]),...(Array.isArray(feed._picspin_archive)?feed._picspin_archive:[])]},location.origin);
   blogDay=siteDay(new Date());
   if(JSON.stringify(entries)===JSON.stringify(dailyEntries)){updateToday();return;}
   dailyEntries=entries;
   archiveItems=dailyEntries.filter(p=>p.archive);
   const rows=q('.hero3d__sea-items'),old=q('.hero3d__archive-items');
   rows.replaceChildren();old.replaceChildren();
   for(const item of dailyEntries){
    const link=document.createElement('a'),h=document.createElement('strong'),summary=document.createElement('span');
    link.href=item.url;h.textContent=item.title;summary.textContent=item.summary;
    if(item.published){
     const when=document.createElement('time');when.dateTime=item.published;when.textContent=siteDay(new Date(item.published));
     link.append(when);
    }
    link.append(h);if(item.summary)link.append(summary);
    (item.archive?old:rows).append(link);
   }
   q('.hero3d__sea-archives').hidden=archiveItems.length===0;
   q('.hero3d__sea-index').hidden=dailyEntries.length>0;
   updateToday();
  }).catch(()=>{}).finally(()=>{feedInFlight=false;}); // Keep the last-good list and permit retry.
 }
 function relativeDays(event,now,zh){
  if(!event)return '';
  const d=phaseDays(event,now);
  return zh?(d===0?'就在今日':d>0?`${d} 日之后`:`${-d} 日之前`):
   d===0?'Today':d>0?`In ${d} day${d===1?'':'s'}`:`${-d} day${d===-1?'':'s'} ago`;
 }
 function paintPhase(index){
  const stamp=q('.hero3d__phase-note'),zh=document.documentElement.lang.startsWith('zh');
  const normalized=(index%4+4)%4;
  const words=phaseCopy[index===4?4:normalized];
  const now=new Date(),date=quarterDate(globalThis.Astronomy,now,index);
  stamp.querySelector('strong').textContent=words[zh?1:0];
  stamp.querySelector('span').textContent=words[zh?3:2];
  stamp.querySelector('small').textContent=relativeDays(date,now,zh);
  stamp.dataset.mark=String(index/4);stamp.hidden=false;
 }
 function queuePhase(index){
  const signature=index===null?'':String(index);
  if(signature===phaseSignature)return;
  phaseSignature=signature;clearTimeout(calendarTimer);phaseShown=null;
  q('.hero3d__phase-note').hidden=true;
  if(index!==null)calendarTimer=setTimeout(()=>{if(disposed)return;phaseShown=index;paintPhase(index)},quiet()?0:440);
 }
 const tideSite=tideOn?approximateTideLocation():null;
 let tide=null,tideStart=0,tideElapsed=0,offsetY=0,lastManual=null;
 function setupTide(date){
  if(!tideOn)return;
  const model=sampleTidalDay(globalThis.Astronomy,new Date(+date-TIDAL_DAY_MS),tideSite);
  tideStart=tideElapsed;lastManual=null;
  const figure=q('.hero3d__tide-plot');
  figure.hidden=!model;
  if(review)q('.hero3d__tide-replay').hidden=quiet()||!model;
  if(!model){tide=null;return;}
  tide={model,amp:tideEnvelope(model),mid:(model.min+model.max)/2,instant:date};
  const coord=(i,h)=>[2+150*i,26-21*h/.040];
  tide.y=h=>model.range>1e-7?(h-tide.mid)*2*tide.amp/model.range:0;
  const path=model.points.map(({height},i)=>(i?'L':'M')+coord(i/(model.points.length-1),tide.y(height)).map(n=>n.toFixed(2)).join(',')).join('');
  figSet(path);
  if(review)figure.querySelector('.tide-area').setAttribute('d',path+' L152,47 L2,47 Z');
  container.dataset.tideAmplitude=tide.amp.toFixed(5);
  container.dataset.tideHours='24h50m';
 }
 function figSet(path){
  const p=q('.hero3d__tide-plot .tide-line');
  p.setAttribute('d',path);
 }
 function choosePhase(name){
  if(name==='manual'||(!phases.includes(name)&&name!=='now'))return;
  pPhase=name;phase.value=name;
  const instant=name==='now'?undefined:quarterDate(globalThis.Astronomy,new Date(),phases.indexOf(name))??undefined;
  lunarEpoch=ephemeris(instant);
  phaseWalk=name==='now'?(lunarEpoch.phase||0)/360:phases.indexOf(name)/4;
  current=station(lunarSun(name));sound?.tint((current.light[2]+1)*.5);
  if(ocean){q('.hero3d__calendar').open=false;queuePhase(name==='now'?null:phases.indexOf(name));}
  if(tideOn)setupTide(instant??new Date());
  localize();draw();
 }
 function updateWater(dt){
  const blend=1-Math.exp(-dt*5.5);
  tideRange+=(rangeGoal-tideRange)*blend;
  sea.waveScale.value+=((shoreOn ? .54 : 1)*swellGoal-sea.waveScale.value)*blend;
  sea.waveTime.value=beamElapsed;
  const raw=.035*tideRange*Math.sin(2*Math.PI*beamElapsed/40);
  if(tideOn){
   let y=raw;
   if(pPhase==='manual'){
    if(review)sea.tideVelocity.value=0;
    lastManual??={y:offsetY,amp:tide?.amp??Math.max(.015,.040*tideRange)};
    y=clamp(lastManual.y*Math.max(.015,.040*tideRange)/lastManual.amp,-.040,.040);
    shore?.levels(seaLevel0-Math.max(.015,.040*tideRange),seaLevel0+Math.max(.015,.040*tideRange));
   }else if(tide){
    const f=quiet()?1:clamp((tideElapsed-tideStart)/10);
    y=tide.y(tideHeightAt(tide.model,f));
    if(review){
     const speed=Math.abs(tide.y(tideHeightAt(tide.model,f+.018))-y);
     sea.tideVelocity.value=quiet()?0:clamp(speed/.0032);
    }
    shore?.levels(seaLevel0-tide.amp,seaLevel0+tide.amp);
    const dot=q('.hero3d__tide-plot circle');dot.setAttribute('cx',String(2+150*f));dot.setAttribute('cy',String(26-21*y/.040));
    container.dataset.tideProgress=f.toFixed(3);
   }
   offsetY=quiet()?y:offsetY+(y-offsetY)*blend;
   sea.seaLevel.value=seaLevel0+clamp(offsetY,-.040,.040);
  }else sea.seaLevel.value=seaLevel0+raw;
  water.position.y=sea.seaLevel.value;
  const skyDepth=clamp((sea.seaLevel.value-camera.position.y)/.33);
  scene.background.copy(sky).lerp(deep,skyDepth);
  motes.visible=skyDepth>.01;motes.material.uniforms.wet.value=skyDepth;
  container.dataset.tideRange=rangeGoal.toFixed(4);
  container.dataset.waterLevel=sea.seaLevel.value.toFixed(6);
 }
 function updateSeaBlog(){
  const cover=q('.hero3d__sea-blog'),at=Math.max(0,-state.p);
  cover.hidden=at<.35;cover.inert=at<.82;
  cover.style.setProperty('--surfacing',String(smooth(.36,.91,at)));
  container.toggleAttribute('data-sea-blog',at>=.82);
  container.toggleAttribute('data-ocean-orbit',Math.abs(state.p)<.014&&!state.panel);
  if(seaFocus&&at>=.92){q('#hero-sea-title').focus({preventScroll:true});seaFocus=false;}
 }
 const beamRunning=()=>!disposed&&visible&&!document.hidden&&!paused&&!quiet()&&!state.panel&&(!review||!flying.active);
 function renderScene(t=performance.now()){
  if(beamRunning()){
   if(beamLast){
    const elapsed=Math.max(0,t-beamLast)/1000;
    beamElapsed+=Math.min(.06,elapsed);
    if(tideOn)tideElapsed+=Math.min(.25,elapsed);
   }
   beamLast=t;beam.animate(beamElapsed);
  }else beamLast=0;
  if(ocean)updateWater(quiet()?1/8:.035);
  renderer.render(scene,camera);
  container.dataset.frame=String(renderer.info.render.frame);
  container.dataset.beamTime=beamElapsed.toFixed(4);
 }
 function beamTick(t){
  beamRAF=0;
  if(beamRunning()&&!frame&&(!beamLast||t-beamLast>=(ocean?47:33)))renderScene(t);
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
  const model=review?reviewCamera(aspect):null;
  const initialDepth=model?.depth??(ocean?(aspect<.7?Math.max(5.5,2.80/aspect):shoreOn?7.25:5.48):(aspect<.7?7.56:7.17));
  const harborY=model?.y??-1.448, pitch=ocean?Math.atan(((model?.horizon??.618)-.5)*2*Math.tan(camera.fov*Math.PI/360)):null;
  const under=ocean?smooth(0,1,-state.p):0;
  if(ocean){
   const elongation=Math.acos(clamp(st.light[2],-1,1));
   rangeGoal=tidalRange(elongation);swellGoal=tidalWaveScale(elongation);
   if(shoreOn){
    const r=shore.place(initialDepth,aspect,camera.fov);
    reef.position.set(r.x,seaLevel0-.006,r.z);
    reef.scale.set(r.width,.039,.049);
   }else reef.position.set(-.51,seaLevel0-.014,initialDepth-.88);
   motes.position.z=initialDepth;
  }
  view0.set(0,harborY,initialDepth).normalize();
  lunar.libration.value.set(...moonBasis(lunarEpoch,Math.atan2(-harborY,initialDepth)));
  const height=heightAt(progress,Math.hypot(harborY,initialDepth)-1,aspect<.8?.205:.127);
  lunar.altitude.value=height;
  const terminal=v(st.normal).multiplyScalar(1.086).addScaledVector(v(st.matrix[2]),.14).addScaledVector(v(st.matrix[0]),.025).normalize();
  axis.setFromUnitVectors(view0,terminal);
  p.copy(view0).applyQuaternion(q1.copy(identity).slerp(axis,smooth(.12,.93,progress)));
  camera.position.copy(p.multiplyScalar(1+height));
  camera.near=Math.max(.0017,height*.022);camera.updateProjectionMatrix();
  if(under>0){
   camera.position.set(under*.09,harborY-.66*under,initialDepth-.91*under);
   camera.near=.0027;camera.updateProjectionMatrix();
  }
  const harborTarget=ocean?harborY+initialDepth*Math.tan(pitch):- .785;
  look.position.copy(camera.position);look.up.copy(up);
  if(under>0){
   const a=pitch+under*.57;
   look.lookAt(camera.position.x,camera.position.y+Math.sin(a),camera.position.z-Math.cos(a));
  }else look.lookAt(0,harborTarget,0);
  q1.copy(look.quaternion);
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
  if(review){
   haze.position.copy(camera.position).normalize().multiplyScalar(-1.10);
   haze.quaternion.copy(camera.quaternion);
   haze.material.uniforms.lit.value=st.light[0];
   const gain=(.085+.915*(1+st.light[2])*.5)*(1-smooth(.05,.35,progress))*(1-smooth(0,.25,under));
   haze.material.uniforms.gain.value=gain;haze.visible=gain>.002;
   if(debug&&!progress){
    const half=Math.asin(1/camera.position.length()),ang=Math.atan2(-harborY,initialDepth);
    container.dataset.moonTop=(.5-Math.tan(ang+half-pitch)/(2*Math.tan(camera.fov*Math.PI/360))).toFixed(4);
    container.dataset.moonSize=((Math.tan(ang+half-pitch)-Math.tan(ang-half-pitch))/(2*Math.tan(camera.fov*Math.PI/360))).toFixed(4);
    container.dataset.reefVisible=String(reef.visible);
   }
  }
  if(shoreOn){
   shore.halo.position.copy(camera.position).normalize().multiplyScalar(-1.20);
   shore.halo.quaternion.copy(camera.quaternion);
   const gain=(.10+.90*(1+st.light[2])*.5)*(1-smooth(.05,.35,progress))*(1-smooth(0,.25,under));
   shore.halo.material.uniforms.gain.value=gain;
   shore.halo.visible=gain>.002;
   shore.ground.visible=progress<.44;
   if(debug&&progress===0){
    const r=reef.position.clone().project(camera);
    container.dataset.reefScreen=[(r.x+1)*.5,(1-r.y)*.5].map(x=>x.toFixed(4)).join(',');
   }
  }
  crystal.frame(camera,smooth(.46,.91,progress));
  beam.frame(camera,W,H,renderer.getPixelRatio(),smooth(.27,.88,progress));
  renderScene();syncBeam();
  updateSpectrum(st,progress,W,H);
  if(ocean)updateSeaBlog();
  const dx=displayed=ocean?state.p:progress;container.style.setProperty('--debug-dock',String(smooth(.025,.19,progress)));
  slider.value=String(dx);q('#hero-p-number').textContent=dx.toFixed(2);
  phase.disabled=Math.abs(state.p)>.002;
  viewport.classList.toggle('hero3d__viewport--aim',state.phase==='orbit');
  container.dataset.incidence=(Math.atan2(st.incoming[1],st.incoming[0])*180/Math.PI).toFixed(3);
  const entry=mount.localToWorld(v(st.entryLocal));
  edgeScreen.copy(entry).project(camera);
  beam.endpoint(beamScreen).project(camera);
  if(debug&&ocean)container.dataset.entryScreen=[(edgeScreen.x+1)*W*.5,(1-edgeScreen.y)*H*.5].join(',');
  container.dataset.entryError=String(Math.hypot((edgeScreen.x-beamScreen.x)*W*.5,(edgeScreen.y-beamScreen.y)*H*.5));
  container.dataset.p=String(dx);container.dataset.height=String(height);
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
  if(review)relayField.setAttribute('viewBox',`0 0 ${W} ${H}`);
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
  pPhase=phase.value='manual';sound?.tint((current.light[2]+1)*.5);
  if(ocean){
   phaseWalk=unwrapLunarPhase(current.light,phaseWalk);
   queuePhase(phaseMarker(current.light,phaseWalk));
   updateToday();
   if(tideOn)q('.hero3d__tide-plot').hidden=true;
   for(const b of container.querySelectorAll('[data-moon-phase]'))b.setAttribute('aria-pressed','false');
  }
  draw();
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
  if(ocean&&to===-1)fetchBlog();
  if(push){
   if(to===1&&!location.hash)history.pushState(null,'','#spectrum');
   if(ocean&&to===-1&&location.hash!=='#sea-blog')history.pushState(null,'','#sea-blog');
   if(to===0&&location.hash)history.replaceState(null,'',location.pathname+location.search);
  }
  event({type:'TRAVEL',to,instant:pref.matches});scrollStage();
 }
 function resolve(){
  haltFlight();
  let id='';try{id=decodeURIComponent(location.hash.slice(1))}catch{}
  const target=document.getElementById(id),panel=panelFor(id);
  if(panel){showPanel(panel,target??panel);return}
  showPanel(null);travel(id==='spectrum'?1:ocean&&id==='sea-blog'?-1:0,false);
 }
 function goOrBack(){travel(state.p<0||state.target>.5||state.p>=.99?0:1)}
 const originalBlogLinks=new Map();
 if(ocean){
  for(const a of [q('.hero3d__sea-door'),...document.querySelectorAll('[data-sea-link]')]){
   if(!a)continue;
   originalBlogLinks.set(a,a.getAttribute('href'));a.href='#sea-blog';
   a.addEventListener('click',e=>{
    if(disposed||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    e.preventDefault();seaFocus=e.detail===0;
    if(state.p===-1){q('#hero-sea-title').focus({preventScroll:true});seaFocus=false;}
    else travel(-1);
   });
  }
  for(const b of container.querySelectorAll('[data-moon-phase]'))b.addEventListener('click',()=>choosePhase(b.dataset.moonPhase));
 }
 const seaAt=y=>{const b=viewport.getBoundingClientRect();return ocean&&y>=b.top+b.height*.618;};
 const hitEntrance=(x,y)=>{
  const b=viewport.getBoundingClientRect();
  if(edgeScreen.z < -1||edgeScreen.z>1)return false;
  return Math.hypot(x-b.left-(edgeScreen.x+1)*b.width*.5,y-b.top-(1-edgeScreen.y)*b.height*.5)<(b.width<680?33:26);
 };
 function doubleAim(e){
  if(!ocean)return goOrBack();
  if(state.p<0)return;
  if((hitEntrance(e.clientX,e.clientY)||overMoon(e.clientX,e.clientY))&&state.p<.88)travel(1);
 }
 slider.addEventListener('input',()=>{
  haltFlight();paused=false;
  const value=Number(slider.value);
  if(value>0&&!location.hash)history.pushState(null,'','#spectrum');
  if(value===0&&location.hash==='#spectrum')history.replaceState(null,'',location.pathname+location.search);
  event({type:'SCRUB',p:value});
 });
 q('#hero-go').addEventListener('click',goOrBack);
 q('.hero3d__moon-door')?.addEventListener('click',e=>{travel(1);if(e.detail===0)viewport.focus({preventScroll:true});});
 q('#hero-stop').addEventListener('click',()=>{paused=!paused;if(paused){flying.finish(false);flow?.finish();}localize();syncBeam();if(!paused&&(state.p!==state.target||state.v))kick()});
 phase.value=pPhase;phase.addEventListener('change',()=>choosePhase(phase.value));
 q('#hero-sound').addEventListener('click',async()=>{
  const button=q('#hero-sound');if(button.dataset.pending)return;
  button.dataset.pending='1';button.removeAttribute('title');
  try{
   sound??=seaAmbience();if(!sound)throw Error('No Web Audio support');
   if(playing){sound.stop();playing=false;}
   else{const started=sound.start();sound.tint((current.light[2]+1)*.5);await started;playing=true;}
  }catch{playing=false;button.title=document.documentElement.lang.startsWith('zh')?'声音未能启动，请再点一次。':'Audio could not start. Try again.';}
  finally{delete button.dataset.pending;button.setAttribute('aria-pressed',String(playing));localize();}

 });
 viewport.addEventListener('dblclick',doubleAim);
 viewport.addEventListener('wheel',e=>{
  const d=e.ctrlKey?-e.deltaY:e.deltaY;if(Math.abs(d)<2)return;e.preventDefault();
  if(ocean&&!e.ctrlKey&&state.p<=.014&&seaAt(e.clientY)){
   if(d>0&&state.p>-.014)travel(-1);
   if(d<0&&state.p<0)travel(0);
   return;
  }
  if(ocean&&state.p<0){if(d<0)travel(0);return;}
  haltFlight();
  const np=clamp(state.p+d*(e.deltaMode===1?.025:.0022));
  if(np>.90&&d>0)travel(1);else if(np<.095&&d<0)travel(0);
  else{if(np>0&&!location.hash)history.pushState(null,'','#spectrum');event({type:'SCRUB',p:np});}
 },{passive:false});
 let pinch=null,drag=null,seaDrag=null,tap=null;const points=new Map();
 const distance=()=>{const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 viewport.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(e.pointerType==='touch')points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(points.size===2){haltFlight();pinch={start:Math.max(distance(),1),p:state.p};drag=null;seaDrag=null;tap=null;}
  else if(ocean&&Math.abs(state.p)<.014&&seaAt(e.clientY))seaDrag={id:e.pointerId,x:e.clientX,y:e.clientY};
  else if(manual()&&(overMoon(e.clientX,e.clientY)||ocean&&hitEntrance(e.clientX,e.clientY)))drag={id:e.pointerId,x:e.clientX,y:e.clientY,light:current.light};
  if(points.has(e.pointerId)||drag||seaDrag)viewport.setPointerCapture(e.pointerId);
 });
 viewport.addEventListener('pointermove',e=>{
  if(points.has(e.pointerId))points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&points.size===2){const np=clamp(pinch.p+.67*Math.log(Math.max(.18,distance()/pinch.start)));
   if(np>.89&&pinch.p<.89){pinch=null;travel(1)}else if(np<.08&&pinch.p>.08){pinch=null;travel(0)}else{
    if(np>0&&!location.hash)history.pushState(null,'','#spectrum');event({type:'SCRUB',p:np});
   }
  }else if(seaDrag?.id===e.pointerId){
   const d=e.clientY-seaDrag.y,h=viewport.clientHeight;
   if(d>3||state.p<0)event({type:'SCRUB',p:-clamp(d/h*.98,0,.49)});
  }else if(drag?.id===e.pointerId&&manual()){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(Math.hypot(dx,dy)>3){const speed=7/Math.min(viewport.clientWidth,viewport.clientHeight);tune(drag.light,dx*speed,-dy*speed);}
  }
 });
 for(const e of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(e,ev=>{
  const wasTouch=points.delete(ev.pointerId);
  if(wasTouch)pinch=null;
  if(seaDrag?.id===ev.pointerId){
   const accept=e==='pointerup'&&(ev.clientY-seaDrag.y)>viewport.clientHeight*.22;
   seaDrag=null;if(state.p<0)travel(accept?-1:0);
  }
  if(drag?.id===ev.pointerId){
   if(ocean&&e==='pointerup'&&ev.pointerType==='touch'&&manual()&&hitEntrance(ev.clientX,ev.clientY)
     &&Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<13){
    const time=performance.now();
    if(tap&&time-tap.time<330&&Math.hypot(ev.clientX-tap.x,ev.clientY-tap.y)<25){tap=null;travel(1);}
    else tap={time,x:ev.clientX,y:ev.clientY};
   }
   drag=null;
  }
 });
 for(const a of document.querySelectorAll('.back-to-lens'))a.addEventListener('click',e=>{if(disposed||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();haltFlight();history.pushState(null,'','#spectrum');showPanel(null);event({type:'TRAVEL',to:1,instant:true});scrollStage();});
 window.addEventListener('popstate',()=>{if(!disposed)resolve()});window.addEventListener('hashchange',()=>{if(!disposed)resolve()});
 document.addEventListener('keydown',e=>{
  if(disposed||e.key!=='Escape'||document.querySelector('dialog[open]'))return;
  const menu=ocean&&q('.hero3d__calendar').open?q('.hero3d__calendar'):q('.hero3d__settings');
  if(!debug&&menu.open){menu.open=false;menu.querySelector('summary').focus();return;}
  if(flying.active||flow?.active||state.panel){
   const previous=ports.find(p=>p.hash===location.hash);
   haltFlight();showPanel(null);history.replaceState(null,'','#spectrum');scrollStage();previous?.focus({preventScroll:true});
  }
  else if(state.p!==0||state.target!==0)travel(0);
 });
 document.querySelector('.lens-header .brand')?.addEventListener('click',e=>{if(disposed||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();travel(0)});
 new ResizeObserver(draw).observe(viewport);
 new IntersectionObserver(([r])=>{visible=r.isIntersecting;syncBeam();if(visible){draw();if(state.p!==state.target||state.v)kick();}}).observe(stage);
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 document.addEventListener('visibilitychange',()=>{syncBeam();if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;if(playing){playing=false;sound.stop();localize();q('#hero-sound').setAttribute('aria-pressed','false');}}else{if(ocean)fetchBlog();draw();if(state.p!==state.target||state.v)kick();}});
 const todayTick=(event)=>{if(disposed||document.hidden)return;
  if(ocean){
   if(blogDay&&blogDay!==siteDay(new Date()))fetchBlog();
   else if(event?.type==='focus')fetchBlog();
   updateToday();
  }
  if(state.station)return;
  if(pPhase==='now'){lunarEpoch=ephemeris();current=station(lunarSun('now'));phaseWalk=(lunarEpoch.phase||0)/360;}draw();
 };
 const calendarInterval=setInterval(todayTick,45000);
 window.addEventListener('focus',todayTick);
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();disposed=true;clearTimeout(calendarTimer);clearInterval(calendarInterval);window.removeEventListener('focus',todayTick);for(const [a,href] of originalBlogLinks)a.setAttribute('href',href);syncBeam();haltFlight();samples.dispose();beam.dispose();if(motes){motes.geometry.dispose();motes.material.dispose();}texture.dispose();reliefMap.dispose();crystal.dispose();renderer.dispose();style.remove();container.remove();stage.classList.remove('hero3d-enabled');if(playing)sound.stop();import('./spectral-lens.mjs?v=fan1');},{once:true});
 if(tideOn){const day=pPhase==='now'?new Date():quarterDate(globalThis.Astronomy,new Date(),phases.indexOf(pPhase))??new Date();setupTide(day);}
 if(review)q('.hero3d__tide-replay').addEventListener('click',()=>{
  tideStart=tideElapsed;draw();syncBeam();
 });
 localize();draw();if(ocean){fetchBlog();if(pPhase!=='now')queuePhase(phases.indexOf(pPhase));}if(location.hash)resolve();
 return true;
}
