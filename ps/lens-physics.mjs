// An ideal double-convex lens: the intersection of two spheres of radius R.
export const R=2.50, C=2.25, projection=1.30;
export const wavelengths=[650,610,575,535,500,460,420];
export const glassIndex=nm=>1.6020+.01150/(nm/1000)**2;
const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i]), mul=(a,k)=>a.map(x=>x*k);
export const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=a=>mul(a,1/Math.sqrt(dot(a,a)));
const plus=[C,0,0], minus=[-C,0,0];
function yaw([x,y,z],a){return [x*Math.cos(a)-z*Math.sin(a),y,x*Math.sin(a)+z*Math.cos(a)]}
function roll([x,y,z],a){return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z]}
const toWorld=(p,y,r)=>roll(yaw(p,y),r);
const toLocal=(p,y,r)=>yaw(roll(p,-r),-y);
function interval(p,d,o){
 const q=sub(p,o), b=dot(q,d), h=b*b-dot(q,q)+R*R;
 if(h<0)return null;
 const s=Math.sqrt(h);return [-b-s,-b+s];
}
function boundary(p,d){
 const a=interval(p,d,plus),b=interval(p,d,minus);
 if(!a||!b)return null;
 const low=Math.max(a[0],b[0]), high=Math.min(a[1],b[1]);
 if(high<Math.max(0,low))return null;
 const entering=low>1e-7;
 const distance=entering?low:high;
 const center=entering?(a[0]>b[0]?plus:minus):(a[1]<b[1]?plus:minus);
 const point=add(p,mul(d,distance));
 return {point,normal:unit(sub(point,center))};
}
export function refract(i,normal,n1,n2){
 const n=dot(i,normal)>0?mul(normal,-1):normal;
 const cosine=-dot(i,n), eta=n1/n2;
 const disc=1-eta*eta*(1-cosine*cosine);
 return disc<0?null:unit(add(mul(i,eta),mul(n,eta*cosine-Math.sqrt(disc))));
}
export function trace(nm,{yawAngle=.43,rollAngle=-.10,impact=.54}={}){
 const p=toLocal([-3.5,impact,0],yawAngle,rollAngle), d=toLocal([1,0,0],yawAngle,rollAngle);
 const hit=boundary(p,d);if(!hit)return null;
 const n=glassIndex(nm), inside=refract(d,hit.normal,1,n);if(!inside)return null;
 const out=boundary(add(hit.point,mul(inside,.00002)),inside);if(!out)return null;
 const away=refract(inside,out.normal,n,1);if(!away)return null;
 return {
  entry:toWorld(hit.point,yawAngle,rollAngle),exit:toWorld(out.point,yawAngle,rollAngle),
  direction:toWorld(away,yawAngle,rollAngle),index:n
 };
}
