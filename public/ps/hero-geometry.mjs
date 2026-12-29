import {traceRay,wavelengths} from './lens-physics.mjs?v=hero3d-a1';
const add=(u,v)=>u.map((x,i)=>x+v[i]), mul=(u,t)=>u.map(x=>x*t);
export const dot=(u,v)=>u.reduce((a,x,i)=>a+x*v[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=u=>mul(u,1/Math.hypot(...u)), perpendicular=(v,n)=>add(v,mul(n,-dot(v,n)));
export const prismScale=.029, radius=1;
export const triangle=[[-.56,-.67],[.56,-.67],[0,.78]];
const vertices=[-.49,.49].flatMap(z=>triangle.map(([x,y])=>[x,y,z]));
const rad=Math.PI/180, mountTilt=20*rad;
// At each landing site this cradle has the same pitch relative to the local horizon.
// Select a sunlit site at different solar elevations; do not pitch the glass with the sun.
const siteBias=unit([.94,.24,.24]);
export function station(sun,view=[0,0,1],up=[0,1,0]){
 const light=unit(sun);
 let t=perpendicular(unit(view),light);
 if(Math.hypot(...t)<1e-6)t=perpendicular(up,light);
 if(Math.hypot(...t)<1e-6)t=perpendicular([1,0,0],light);
 t=unit(t);
 const elevation=mountTilt+10*rad*dot(light,siteBias);
 const normal=add(mul(light,Math.sin(elevation)),mul(t,Math.cos(elevation)));
 const horizon=unit(perpendicular(light,normal));
 const x=add(mul(horizon,-Math.cos(mountTilt)),mul(normal,-Math.sin(mountTilt)));
 const y=mul(unit(perpendicular(normal,x)),-1),z=unit(cross(x,y));
 const incoming=unit(mul([dot(light,x),dot(light,y),dot(light,z)],-1));
 // Aim at a common local impact plane, not at a fixed entry point on the glass.
 const origin=add([0,.27,0],mul(incoming,-4/incoming[0]));
 const matrix=[x,y,z], orient=p=>matrix.reduce((sum,axis,k)=>add(sum,mul(axis,p[k])),[0,0,0]);
 const gap=Math.min(...vertices.map(v=>dot(orient(v),normal)))*prismScale;
 const center=mul(normal,radius-gap+.001);
 const rays=wavelengths.map(nm=>{
  const ray=traceRay(nm,origin,incoming);
  if(!ray)throw Error('Lunar prism has no transmitting ray');
  return {nm,...ray};
 });
 const ray=rays[3];
 const point=p=>add(center,mul(orient(p),prismScale));
 const entry=point(ray.entry),source=add(entry,mul(light,5.7));
 return {light,normal,incoming,center,matrix,entry,entryLocal:ray.entry,source,exit:point(ray.exit),rays:rays.map(r=>({...r,exitLocal:r.exit,exit:point(r.exit),direction:orient(r.direction)}))};
}
export function heightAt(p,start,end){return start**(1-p)*end**p}

export const nominalExit=traceRay(535,[-4,.27,0],[1,0,0]).direction;
