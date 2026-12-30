const ns='http://www.w3.org/2000/svg';
const create=(name,attrs)=>{
 const node=document.createElementNS(ns,name);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 return node;
};
const xy=p=>p.map(v=>v.toFixed(2)).join(' ');
export function routeToCard({origin,samples,target,fromCard}){
 const start=origin??target;
 if(fromCard||!origin||!samples?.length)return {start,target,d:'M'+xy(start)+' L'+xy(target)};
 let best={d:Infinity,j:1,q:samples[0]};
 for(let j=1;j<samples.length;j++){
  const a=samples[j-1],b=samples[j],x=b[0]-a[0],y=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((start[0]-a[0])*x+(start[1]-a[1])*y)/(x*x+y*y||1)));
  const q=[a[0]+x*t,a[1]+y*t],d=(q[0]-start[0])**2+(q[1]-start[1])**2;
  if(d<best.d)best={d,j,q};
 }
 return {start,target,d:'M'+xy(start)+[best.q,...samples.slice(best.j),target].map(p=>' L'+xy(p)).join('')};
}
export function createReviewRelay(field,hero){
 let cur=null;
 function cancel(){
  if(!cur)return;
  const s=cur;cur=null;cancelAnimationFrame(s.raf);clearTimeout(s.timer);
  s.card.removeAttribute('data-relay-hit');s.g.remove();hero.removeAttribute('data-review-flight');hero.removeAttribute('data-flight');
 }
 function finish(animated=false){
  const s=cur;if(!s||s.arrived)return;
  cancel();s.arrive(animated);
 }
 function play({d,start,target,card,color,arrive,fromCard}){
  cancel();hero.setAttribute('data-review-flight','');hero.setAttribute('data-flight','');
  const g=create('g',{'pointer-events':'none','aria-hidden':'true','data-relay':'review'});field.append(g);
  const line=(width,opacity)=>create('path',{d,fill:'none',stroke:color,'stroke-width':width,'stroke-opacity':opacity,'stroke-linejoin':'round','stroke-linecap':'round'});
  const halo=line(22,.23),core=line(7,.98),spark=line(1.9,.86);spark.setAttribute('stroke','#fff0bf');g.append(halo,core,spark);
  const ring=create('circle',{cx:start[0],cy:start[1],r:6,fill:'none',stroke:color,'stroke-width':2.4});
  const head=create('circle',{cx:start[0],cy:start[1],r:5,fill:'#fff6d9'});g.append(ring,head);
  const len=core.getTotalLength();
  for(const p of [halo,core,spark]){p.setAttribute('stroke-dasharray',len+2);p.setAttribute('stroke-dashoffset',len+2);}
  const s=cur={g,card,arrive,raf:0,timer:0,arrived:false};let zero;
  function step(now){
   if(cur!==s)return;
   zero??=now;const t=Math.min(1,(now-zero)/(fromCard?390:870));
   const e=t*t*(3-2*t),p=len>0?core.getPointAtLength(len*e):{x:target[0],y:target[1]};
   for(const path of [halo,core,spark])path.setAttribute('stroke-dashoffset',(len+2)*(1-e));
   head.setAttribute('cx',p.x);head.setAttribute('cy',p.y);ring.setAttribute('r',6+13*Math.min(1,t*3));
   ring.setAttribute('opacity',String(.82-.55*t));
   if(t<1){s.raf=requestAnimationFrame(step);return;}
   card.setAttribute('data-relay-hit','');
   s.timer=setTimeout(()=>{
    if(cur!==s)return;
    s.arrived=true;arrive(true);
    if(cur===s)s.timer=setTimeout(cancel,590);
   },420);
  }
  s.raf=requestAnimationFrame(step);
 }
 return {play,cancel,finish,get active(){return !!cur&&!cur.arrived}};
}
