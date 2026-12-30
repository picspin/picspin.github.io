// Visual navigation layer: projected card -> the actual panel in document space.
// This is independent of the optical ray tracer and does not move the prism.
const ns='http://www.w3.org/2000/svg';
const el=(tag,props)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(props))n.setAttribute(k,v);return n;};
const pt=([x,y])=>x.toFixed(1)+' '+y.toFixed(1);
const clamp=x=>Math.max(0,Math.min(1,x));
export function downstreamPath(start,end){
 const dy=Math.max(80,end[1]-start[1]),bend=Math.min(115,dy*.20);
 return 'M'+pt(start)+' C'+pt([start[0],start[1]+bend])+' '+pt([end[0],end[1]-bend])+' '+pt(end);
}
export function makeDownstreamFlow(){
 let active=null;
 function cancel(){
  if(!active)return;
  const s=active;active=null;
  cancelAnimationFrame(s.frame);clearTimeout(s.timer);
  s.svg.remove();s.panel.removeAttribute('data-flow-entering');
  window.removeEventListener('resize',s.resize);
 }
 function finish(){if(active)active.done(false);}
 function play({card,panel,color,prepare,land}){
  cancel();
  const from=card.getBoundingClientRect(),scroll0=window.scrollY;
  prepare();panel.setAttribute('data-flow-entering','');panel.setAttribute('data-flow-bridged','');
  const r=panel.getBoundingClientRect();
  const end=[r.left+Math.min(r.width*.20,152),r.top+scroll0+17];
  const start=[from.left+from.width*.48,from.bottom+scroll0-1];
  const d=downstreamPath(start,end),vw=window.innerWidth,vh=window.innerHeight;
  const svg=el('svg',{class:'hero-downstream-tunnel',viewBox:'0 0 '+vw+' '+vh,'aria-hidden':'true'});
  const group=el('g',{});svg.append(group);
  const stroke=(width,opacity,c)=>el('path',{d,fill:'none',stroke:c,'stroke-width':width,'stroke-opacity':opacity,'stroke-linecap':'round'});
  const haze=stroke(47,.13,color),band=stroke(18,.85,color),edge=stroke(3,.77,'#fff1c5');
  const head=el('circle',{r:8,fill:color,cx:start[0],cy:start[1]});group.append(haze,band,edge,head);
  document.body.append(svg);
  const length=band.getTotalLength(),scrollEnd=Math.max(scroll0,end[1]-Math.min(vh*.14,102));
  for(const p of [haze,band,edge]){p.setAttribute('stroke-dasharray',length+2);p.setAttribute('stroke-dashoffset',length+2);}
  const resize=()=>finish();
  const s=active={svg,panel,frame:0,timer:0,resize,done(animated){
   if(active!==s)return;
   window.scrollTo({top:scrollEnd,behavior:'instant'});
   panel.removeAttribute('data-flow-entering');
   land(animated);svg.style.opacity='0';
   window.removeEventListener('resize',resize);
   s.timer=setTimeout(cancel,animated?350:0);
  }};
  window.addEventListener('resize',resize,{once:true});
  let epoch;
  function frame(ts){
   if(active!==s)return;
   epoch??=ts;
   const t=clamp((ts-epoch)/1130),e=t*t*(3-2*t),front=band.getPointAtLength(length*e);
   // Draw first, then have the viewport follow the leading light rather than jump to the panel.
   const y=Math.min(scrollEnd,Math.max(scroll0,front.y-vh*(.63-.47*e)));
   window.scrollTo({top:y,behavior:'instant'});group.setAttribute('transform','translate(0 '+(-window.scrollY)+')');
   for(const p of [haze,band,edge])p.setAttribute('stroke-dashoffset',(length+2)*(1-e));
   head.setAttribute('cx',front.x);head.setAttribute('cy',front.y);
   if(t<1)s.frame=requestAnimationFrame(frame);else s.done(true);
  }
  s.frame=requestAnimationFrame(frame);
 }
 return {play,cancel,finish,get active(){return !!active}};
}
