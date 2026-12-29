const clamp=(x,lo=-1,hi=1)=>Math.min(hi,Math.max(lo,x));
const near=(a,b)=>Math.abs(a-b)<.00012;
export const initialHero=Object.freeze({p:0,v:0,target:0,goal:0,phase:'orbit',panel:null,station:null});
function label(s){
 if(s.panel)return 'panelOpen';
 if(s.goal===0&&near(s.p,0)&&!s.v)return 'orbit';
 if(s.goal===1&&near(s.p,1)&&!s.v)return 'surface';
 if(s.goal===-1&&near(s.p,-1)&&!s.v)return 'underwater';
 if(s.p<0||s.target<0)return s.target>s.p?'surfacing':'submerging';
 return s.target<s.p?'ascending':'diving';
}
const setStation=(s,station)=>s.station??station??null;
function aim(s,goal,event){
 goal=clamp(goal);
 if(event.instant)return {...s,p:goal,v:0,target:goal,goal,panel:null,station:goal===0?null:setStation(s,event.station)};
 const crossing=goal*s.p<0;
 return {...s,target:crossing?0:goal,goal,panel:null,station:setStation(s,event.station)};
}
export function transition(s,event){
 let n;
 switch(event.type){
  case 'TRAVEL': n=aim(s,event.to,event);break;
  case 'SCRUB': {
   const p=clamp(event.p);
   n={...s,p,v:0,target:p,goal:p,panel:null,station:p===0?null:setStation(s,event.station)};break;
  }
  case 'PANEL': n={...aim(s,1,{...event,instant:true}),panel:event.id};break;
  case 'RETURN': n=aim(s,0,event);break;
  case 'CLOSE_PANEL': n={...s,panel:null};break;
  case 'STEP': {
   if(s.p===s.target&&!s.v)return s;
   // Closed-form critically damped solution. The carried velocity makes reversal continuous.
   const dt=clamp(event.dt,0,.08),w=4.8,delta=s.p-s.target,z=s.v+w*delta,e=Math.exp(-w*dt);
   let p=s.target+(delta+z*dt)*e,v=(s.v-w*z*dt)*e;
   if((near(p,s.target)&&Math.abs(v)<.0006)||(delta!==0&&(p-s.target)*delta<=0)){
    p=s.target;v=0;
   }
   if(p>1||p< -1){p=clamp(p);v=0}
   const target=p===s.target&&s.target!==s.goal?s.goal:s.target;
   n={...s,p,v,target,station:p===0&&s.goal===0?null:s.station};break;
  }
  default:return s;
 }
 return {...n,phase:label(n)};
}
