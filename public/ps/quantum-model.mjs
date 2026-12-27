export const add=([x,y],[u,v])=>[x+u,y+v], sub=([x,y],[u,v])=>[x-u,y-v], mul=([x,y],[u,v])=>[x*u-y*v,x*v+y*u], scale=([x,y],s)=>[x*s,y*s], norm=([x,y])=>x*x+y*y;
const cis=t=>[Math.cos(t),Math.sin(t)];
function div(a,[x,y]){return scale(mul(a,[x,-y]),1/(x*x+y*y))}
function sqrt([x,y]){const r=Math.hypot(x,y);return [Math.sqrt(Math.max(0,(r+x)/2)),(y<0?-1:1)*Math.sqrt(Math.max(0,(r-x)/2))]}
export const SPIN1={coherent:[.5,Math.SQRT1_2,.5],polar:[0,1,0],north:[1,0,0]};
export function spinCoeffs(key,t,lin,q){return SPIN1[key].map((a,i)=>{const m=1-i;return scale(cis(-t*(lin*m+q*m*m)),a)})}
function onto(z){if(z===null)return [0,0,-1];const [x,y]=z,r=norm(z),d=1+r;return [2*x/d||0,2*y/d||0,(1-r)/d||0]}
export function stars(c){
 const [C,B,A]=[scale(c[0],Math.SQRT1_2),c[1],scale(c[2],Math.SQRT1_2)]; // c+ / √2 + c0*z + c- / √2*z².
 if(norm(A)<1e-22)return norm(B)<1e-22?[onto(null),onto(null)]:[onto(div(scale(C,-1),B)),onto(null)];
 const d=sub(mul(B,B),scale(mul(A,C),4)), D=norm(d)<1e-28?[0,0]:sqrt(d);
 const r1=add(scale(B,-1),D),r2=sub(scale(B,-1),D);
 const r=norm(r1)>norm(r2)?r1:r2, z=div(r,scale(A,2));
 return [onto(z),onto(norm(z)>1e-24?div(C,mul(A,z)):div(norm(r1)>norm(r2)?r2:r1,scale(A,2)))];
}
export const starAngle=(p,q)=>Math.acos(Math.max(-1,Math.min(1,p.reduce((s,x,i)=>s+x*q[i],0))))*180/Math.PI;
const a=1.12,s=.70,ov=Math.exp(-a*a/(s*s)),n=(Math.PI*s*s)**(-.75);
export function orbitals(x,y,z){
 const g=f=>n*Math.exp(-((x-f)**2+y*y+z*z)/(2*s*s));
 const L=g(-a),R=g(a);return [(L+R)/Math.sqrt(2*(1+ov)),(L-R)/Math.sqrt(2*(1-ov))];
}
export function orbitalMix(alpha,phase,t,delta,k){
 // Exact two-state propagator in the even/odd basis: H = [[0,k],[k,delta]] (ℏ=1).
 const c=[Math.cos(alpha),0],d=scale(cis(phase),Math.sin(alpha)),w=Math.hypot(delta/2,k);
 if(w<1e-12)return [c,d];
 const f=Math.sin(w*t)/w,g=Math.cos(w*t),global=cis(-delta*t/2);
 const ac=add(scale(c,-delta/2),scale(d,k)),ad=add(scale(c,k),scale(d,delta/2));
 return [mul(global,add(scale(c,g),mul([0,-f],ac))),mul(global,add(scale(d,g),mul([0,-f],ad)))];
}
