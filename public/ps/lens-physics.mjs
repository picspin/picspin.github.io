// A homogeneous triangular prism, extruded into depth. These five half-spaces
// are also the geometry of the WebGL glass, so rotation moves both together.
export const projection=1.16;
export const wavelengths=[650,610,575,535,500,460,420];
export const glassIndex=nm=>1.6020+.01150/(nm/1000)**2;
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k);
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=a=>mul(a,1/Math.sqrt(dot(a,a)));
const vertices=[[-.56,-.67,0],[.56,-.67,0],[0,.78,0]];
export const planes=vertices.map((a,i)=>{const b=vertices[(i+1)%3], n=unit([b[1]-a[1],a[0]-b[0],0]);return [...n,dot(a,n)]}).concat([[0,0,1,.49],[0,0,-1,.49]]);
function yaw([x,y,z],a){return [x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a)]}
function roll([x,y,z],a){return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z]}
const toWorld=(p,y,r)=>roll(yaw(p,y),r);
const toLocal=(p,y,r)=>yaw(roll(p,-r),-y);
function boundary(p,d){
 let lo=-Infinity,hi=Infinity,en,ex,frontIndex=-1,backIndex=-1;
 for(let i=0;i<planes.length;i++){
   const p4=planes[i], n=p4.slice(0,3),u=dot(n,d),q=p4[3]-dot(n,p);
   if(Math.abs(u)<1e-9){if(q<0)return null;continue;}
   const t=q/u;
   if(u<0&&t>lo){lo=t;en=n;frontIndex=i}
   if(u>0&&t<hi){hi=t;ex=n;backIndex=i}
 }
 if(hi<Math.max(0,lo))return null;
 const entering=lo>1e-7;
 return {point:add(p,mul(d,entering?lo:hi)),normal:entering?en:ex,index:entering?frontIndex:backIndex};
}
export function refract(i,normal,n1,n2){
 const n=dot(i,normal)>0?mul(normal,-1):normal;
 const cosine=-dot(i,n), eta=n1/n2;
 const disc=1-eta*eta*(1-cosine*cosine);
 return disc<0?null:unit(add(mul(i,eta),mul(n,eta*cosine-Math.sqrt(disc))));
}
export function trace(nm,{yawAngle=.29,rollAngle=.02,impact=.27,incidence=0}={}){
 const beam=[Math.cos(incidence),Math.sin(incidence),0];
 const p=toLocal(add([-3.5,impact,0],[0,-3.5*Math.tan(incidence),0]),yawAngle,rollAngle),d=toLocal(beam,yawAngle,rollAngle);
 const hit=boundary(p,d);if(!hit)return null;
 const n=glassIndex(nm), inside=refract(d,hit.normal,1,n);if(!inside)return null;
 const out=boundary(add(hit.point,mul(inside,.00002)),inside);if(!out)return null;
 const away=refract(inside,out.normal,n,1);if(!away)return null;
 return {entry:toWorld(hit.point,yawAngle,rollAngle),exit:toWorld(out.point,yawAngle,rollAngle),direction:toWorld(away,yawAngle,rollAngle),index:n,faces:[hit.index,out.index]};
}

// Arbitrary prism-local ray. Zero, non-finite, and totally internally reflected rays have no transmitted solution.
export function traceRay(nm,origin,direction){
 if(origin.length!==3||direction.length!==3||![...origin,...direction,nm].every(Number.isFinite)||nm<=0||dot(direction,direction)<1e-18)return null;
 const d=unit(direction);
 // The incoming source must be outside: boundary() returns an exit for an interior source.
 if(planes.every(f=>dot(f.slice(0,3),origin)<=f[3]+1e-8))return null;
 const en=boundary(origin,d);if(!en)return null;
 const n=glassIndex(nm),first=refract(d,en.normal,1,n);if(!first)return null;
 const ex=boundary(add(en.point,mul(first,.00002)),first);if(!ex)return null;
 const out=refract(first,ex.normal,n,1);if(!out)return null;
 return {entry:en.point,exit:ex.point,direction:out,faces:[en.index,ex.index],index:n};
}
