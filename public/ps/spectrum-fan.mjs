// Shared, camera-agnostic optical overlay and selection. The scene owns optics;
// the overlay only receives projected geometry and draws a labeled UI relay.
export const spectrumPalette=['#ff7879','#ffab67','#ffde83','#a7f2a6','#71e4e0','#8db5ff','#c297fc'];
export const pt=p=>p.map(x=>x.toFixed(2)).join(' ');
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const svg='http://www.w3.org/2000/svg';
export function createSpectrumFan(root,count,{select,highlight}){
 const groups=Array.from({length:count},(_,i)=>{
  const g=document.createElementNS(svg,'g');g.classList.add('spectral-channel');g.dataset.ray=i;
  g.style.setProperty('--beam','var(--wave-'+i+')');g.style.setProperty('--delay',(-i*.17)+'s');
  const band=document.createElementNS(svg,'path');band.classList.add('channel-band');g.append(band);
  const paths=['glow','ray','pulse','hit'].map(tag=>{
   const p=document.createElementNS(svg,'path');p.setAttribute('pathLength','1');p.classList.add('channel-'+tag);g.append(p);return p;
  });
  paths[3].addEventListener('pointerenter',()=>highlight(i));
  paths[3].addEventListener('pointerleave',()=>highlight(-1));
  paths[3].addEventListener('click',e=>select(i,e));
  root.append(g);return {g,band,paths};
 });
 return {
  setPath(i,path,hit=path){groups[i].paths.forEach((p,k)=>p.setAttribute('d',k===3?hit:path));},
  setBand(i,path){groups[i].band.setAttribute('d',path);},
  highlight(i){groups.forEach(({g},j)=>g.toggleAttribute('data-lit',i===j));}
 };
}
export function createSpectrumFlight(stage,path,field){
 path.setAttribute('pathLength','1');
 let pending=null;
 function cancel(){
  if(pending){clearTimeout(pending.timer);pending=null;}
  stage.removeAttribute('data-flight');
 }
 function play(d,index,arrive){
  cancel();stage.style.setProperty('--chosen','var(--wave-'+index+')');path.setAttribute('d',d);
  void field.getBoundingClientRect();stage.setAttribute('data-flight','');
  const flight={finish(animated=true){if(pending!==flight)return;cancel();arrive(animated);}};
  pending=flight;
  const anim=path.getAnimations?.().find(a=>['exit-light','hero-band-grow'].includes(a.animationName));
  const ms=anim?.effect?.getComputedTiming().endTime;
  flight.timer=setTimeout(()=>flight.finish(),Number.isFinite(ms)?Math.min(ms+130,1400):850);
  anim?.finished.then(()=>flight.finish(),()=>{});
 }
 return {play,cancel,finish:(animated=true)=>pending?.finish(animated),get active(){return !!pending}};
}
export function createSpectrumPanels(panels,ports){
 const timers=new WeakMap();
 function hide(){
  for(const panel of panels){
   clearTimeout(timers.get(panel));
   if(panel.hasAttribute('data-open'))document.dispatchEvent(new CustomEvent('lens:closed',{detail:panel.id}));
   panel.removeAttribute('data-open');panel.removeAttribute('data-animate');panel.removeAttribute('data-spectrum-arrival');panel.removeAttribute('data-review-arrival');panel.removeAttribute('data-flow-bridged');panel.removeAttribute('data-flow-landed');panel.setAttribute('aria-hidden','true');
  }
  ports.forEach(p=>p.setAttribute('aria-expanded','false'));
 }
 function reveal(panel,to,{animated=false,focus=false,emerge=75}={}){
  hide();
  panel.setAttribute('data-open','');panel.removeAttribute('aria-hidden');
  if(animated){panel.setAttribute('data-animate','');timers.set(panel,setTimeout(()=>panel.removeAttribute('data-animate'),750));}
  panel.style.setProperty('--emerge',clamp(emerge,10,91)+'%');
  ports.find(p=>p.hash==='#'+panel.id)?.setAttribute('aria-expanded','true');
  dispatchEvent(new Event('resize'));
  if(focus)panel.focus({preventScroll:true});
  to?.scrollIntoView({behavior:animated?'smooth':'instant',block:'start'});
 }
 return {hide,reveal};
}
export function bindSpectrumPorts(ports,{select,highlight}){
 ports.forEach((port,i)=>{
  port.addEventListener('pointerenter',()=>highlight(i));
  port.addEventListener('pointerleave',()=>highlight(document.activeElement===port?i:-1));
  port.addEventListener('focus',()=>highlight(i));
  port.addEventListener('blur',()=>highlight(-1));
  port.addEventListener('click',e=>{
   if(e.button||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return;
   e.preventDefault();select(i,e);
  });
 });
}
const mix=(a,b,t)=>a+(b-a)*t;
const curve=(a,b,c,d,t)=>{const u=1-t;return [0,1].map(i=>u*u*u*a[i]+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*d[i]);};
export function projectedFan({width,height,exits,headings,portWidth,progress}){
 const grow=smooth(.805,1,progress);
 const compact=height<580,top=compact?118:Math.max(168,height*.21);
 const bottom=compact?height-25:Math.min(height-116,height*.80),gap=Math.max(1,(bottom-top)/(exits.length-1));
 const right=width-portWidth-(width<680?15:Math.min(56,width*.045));
 return exits.map((exit,i)=>{
  const target=[mix(exit[0],right,grow),mix(exit[1],top+i*gap,grow)];
  const w=target[0]-exit[0],spread=gap*.43*grow;
  const h=headings?.[i];
  // The cubic begins along the projected physical ray; only the tail bends to the UI.
  const dx=h?h[0]-exit[0]:1,dy=h?h[1]-exit[1]:0,len=Math.hypot(dx,dy)||1;
  const size=Math.abs(w)*.32;
  const a=[exit[0]+size*dx/len,exit[1]+size*dy/len],b=[target[0]-w*.36,target[1]];
  const tail=' C'+pt(a)+' '+pt(b)+' '+pt(target);
  const path='M'+pt(exit)+tail;
  const upper=[target[0],target[1]-spread],lower=[target[0],target[1]+spread];
  const band='M'+pt(exit)+' C'+pt(a)+' '+pt([b[0],upper[1]])+' '+pt(upper)+' L'+pt(lower)+
   ' C'+pt([b[0],lower[1]])+' '+pt(a)+' '+pt(exit)+' Z';
  const samples=Array.from({length:21},(_,k)=>curve(exit,a,b,target,k/20));
  const hit=samples.slice(8).map((p,j)=>(j?' L':'M')+pt(p)).join('');
  return {exit,target,path,band,samples,hit};
 });
}
export function flightToPanel({path,origin,width,height}){
 return (path??'M'+pt(origin))+' C'+pt([origin[0]+width*.064,origin[1]+10])+
  ' '+pt([origin[0]+width*.032,height-80])+' '+pt([origin[0],height+12]);
}
export function clickOrigin(field,event){
 if(!event||event.detail<=0||!Number.isFinite(event.clientX)||!Number.isFinite(event.clientY))return null;
 const matrix=field.getScreenCTM?.();
 if(!matrix)return null;
 try{const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());return [p.x,p.y];}catch{return null;}
}
export function flightFromSelection({origin,samples,target,width,height,fromCard=false}){
 const start=origin??target;
 let route='M'+pt(start);
 if(!fromCard&&samples?.length>1&&origin){
  let best={d:Infinity,next:1,proj:samples[0]};
  for(let j=1;j<samples.length;j++){
   const a=samples[j-1],b=samples[j],dx=b[0]-a[0],dy=b[1]-a[1];
   const t=clamp(((start[0]-a[0])*dx+(start[1]-a[1])*dy)/(dx*dx+dy*dy||1));
   const proj=[a[0]+dx*t,a[1]+dy*t],d=(start[0]-proj[0])**2+(start[1]-proj[1])**2;
   if(d<best.d)best={d,next:j,proj};
  }
  route+=' L'+pt(best.proj)+samples.slice(best.next).map(p=>' L'+pt(p)).join('');
 }
 const bend=fromCard?start:target;
 return {d:flightToPanel({path:route,origin:bend,width,height}),emerge:bend[0]/width*100};
}
export function makeObservationSwitch(parent,onChange){
 let mode='wave';
 try{mode=localStorage.getItem('pic-spin-observation')==='particle'?'particle':'wave';}catch{}
 const sw=document.createElement('div');sw.className='optical-switch';
 for(const [key,en,zh] of [['wave','Wave','波动'],['particle','Photon','光子']]){
  const b=document.createElement('button');b.className='mode-key';b.type='button';b.dataset.mode=key;
  b.dataset.en=en;b.dataset.zh=zh;sw.append(b);
 }
 parent.append(sw);
 sw.addEventListener('click',e=>{
  if(!e.target.dataset.mode)return;
  mode=e.target.dataset.mode;try{localStorage.setItem('pic-spin-observation',mode);}catch{}
  onChange();
 });
 return {element:sw,get mode(){return mode;},localize(zh){
  for(const b of sw.children){b.textContent=zh?b.dataset.zh:b.dataset.en;b.setAttribute('aria-pressed',String(b.dataset.mode===mode));}
 }};
}
export function createSpectralSampler(canvas,{stage,wavelengths,quiet,mode,defer=false}){
 const fg=canvas.getContext('2d');
 let data=null,last=0,elapsed=0,frame=0,onScreen=true,enabled=true,disposed=false;
 function size(){
  if(!fg||!data)return;
  const d=Math.min(devicePixelRatio||1,1.5),w=Math.max(1,Math.round(data.w*d)),h=Math.max(1,Math.round(data.h*d));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;fg.setTransform(d,0,0,d,0,0);}
 }
 function mark(a,b,step,phase,color,amp){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<4)return;
  const ux=dx/l,uy=dy/l;
  fg.lineWidth=.9;
  for(let x=phase%step;x<l;x+=step){
   if(x<2)continue;
   const t=x/l,x0=a[0]+ux*x,y0=a[1]+uy*x;
   fg.strokeStyle=color;fg.globalAlpha=Math.min(1,Math.sin(Math.PI*t)*3)*amp;
   fg.beginPath();fg.moveTo(x0-uy*3,y0+ux*3);fg.lineTo(x0+uy*3,y0-ux*3);fg.stroke();
  }
  fg.globalAlpha=1;
 }
 function along(samples,k){
  if(samples.length===2){return [mix(samples[0][0],samples[1][0],k),mix(samples[0][1],samples[1][1],k)];}
  const i=Math.min(samples.length-2,Math.floor(k*(samples.length-1))),t=k*(samples.length-1)-i;
  return [mix(samples[i][0],samples[i+1][0],t),mix(samples[i][1],samples[i+1][1],t)];
 }
 function curveMarks(samples,step,phase,color){
  const lengths=samples.slice(1).map((b,j)=>Math.hypot(b[0]-samples[j][0],b[1]-samples[j][1]));
  const total=lengths.reduce((s,l)=>s+l,0);let used=0,j=0;
  for(let d=phase%step;d<total;d+=step){
   while(j<lengths.length-1&&used+lengths[j]<d){used+=lengths[j++];}
   const len=lengths[j];if(len===0||d<2)continue;
   const a=samples[j],b=samples[j+1],u=(d-used)/len,x=mix(a[0],b[0],u),y=mix(a[1],b[1],u),nx=-(b[1]-a[1])/len*3,ny=(b[0]-a[0])/len*3;
   fg.lineWidth=.9;fg.strokeStyle=color;fg.globalAlpha=.40*Math.min(1,Math.sin(Math.PI*d/total)*3);
   fg.beginPath();fg.moveTo(x-nx,y-ny);fg.lineTo(x+nx,y+ny);fg.stroke();
  }
  fg.globalAlpha=1;
 }
 function glow(x,y,r,c,a){
  fg.fillStyle=c;fg.shadowColor=c;fg.shadowBlur=r*3;fg.globalAlpha=a;
  fg.beginPath();fg.arc(x,y,r,0,Math.PI*2);fg.fill();fg.shadowBlur=0;fg.globalAlpha=1;
 }
 function draw(){
  if(!data||!fg)return;
  const {w,h,start,input,insideExit,results,targets,incoming=true,insideSamples=true,incidentSamples=true}=data;
  fg.clearRect(0,0,w,h);if(quiet()||!enabled)return;
  if(mode()==='wave'){
   if(incoming){if(incidentSamples)mark(start,input,19,elapsed*82,'#deedff',.55);if(insideSamples)mark(input,insideExit,19/(results[3]?.index||1.64),elapsed*82/(results[3]?.index||1.64),'#f5f4ee',.49);}
   results.forEach(({exit,samples},i)=>samples?curveMarks(samples,19*wavelengths[i]/535,elapsed*82,spectrumPalette[i]):mark(exit,targets[i],19*wavelengths[i]/535,elapsed*82,spectrumPalette[i],.30));
  }else results.forEach(({exit,index,samples},i)=>{
   const end=targets[i],offset=i*.173+(i%3)*.214;
   const u=(elapsed*(.41+(i%3)*.017)+offset)%1;
   if(incoming&&u<.46){if(incidentSamples)glow(...along([start,input],u/.46),1.45,'#fff8e9',.81);}
   else if(incoming&&u<.53){if(insideSamples)glow(...along([input,insideExit],Math.pow((u-.46)/.07,1+(index-1)*.36)),1.35,'#fff5df',.85);}
   else if(u<.94){glow(...along(samples??[exit,end],incoming?(u-.53)/.41:u/.94),1.65,spectrumPalette[i],.92);}
   else{const a=Math.max(0,(1-u)/.06);glow(end[0],end[1],1+2*a,spectrumPalette[i],a);}
  });
 }
 const canRun=()=>!disposed&&enabled&&data&&onScreen&&!quiet()&&!document.hidden&&fg;
 function tick(ts){
  frame=0;if(!canRun())return;
  if(!last||ts-last>=32){elapsed+=last?Math.min(.07,(ts-last)/1000):.033;last=ts;draw();}
  frame=requestAnimationFrame(tick);
 }
 function start(){if(!frame&&canRun())frame=requestAnimationFrame(tick);}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;}
 function sync(){if(!canRun())stop();draw();start();}
 const visibility=()=>document.hidden?stop():start();
 const observer='IntersectionObserver' in window?new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;onScreen?start():stop();}):null;
 observer?.observe(stage);document.addEventListener('visibilitychange',visibility);
 return {
  update(model){data=model;size();if(!defer)draw();start();},sync,
  setEnabled(v){if(v!==enabled){enabled=v;sync();}},
  dispose(){disposed=true;stop();observer?.disconnect();document.removeEventListener('visibilitychange',visibility);}
 };
}
