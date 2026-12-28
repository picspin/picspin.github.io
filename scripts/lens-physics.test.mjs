import assert from 'node:assert/strict';
import test from 'node:test';
import {trace,glassIndex,wavelengths,refract,dot} from '../public/ps/lens-physics.mjs';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,[a,b]);
test('normal incidence is unrefracted; oblique incidence follows Snell’s law',()=>{
 assert.deepEqual(refract([1,0,0],[-1,0,0],1,1.5),[1,0,0]);
 const d=[Math.sqrt(3)/2,.5,0],g=refract(d,[-1,0,0],1,1.5);
 close(g[1],.5/1.5);close(dot(g,g),1);
 assert.equal(refract([.5,Math.sqrt(3)/2,0],[-1,0,0],1.5,1),null);
});
test('seven rays refract at both surfaces and blue focuses closer than red',()=>{
 const rays=wavelengths.map(nm=>trace(nm,{yawAngle:0,rollAngle:0,impact:.54}));
 assert.ok(rays.every(r=>r.entry[0]<0&&r.exit[0]>0&&r.direction[0]>0&&r.direction[1]<0));
 const focus=r=>r.exit[0]-r.exit[1]*r.direction[0]/r.direction[1];
 assert.ok(focus(rays[6])<focus(rays[0]));
 assert.ok(glassIndex(420)>glassIndex(650));
});
test('full pointer tilt envelope keeps all seven beams transmissive',()=>{
 for(let y=.19;y<=.67;y+=.08)for(let r=-.22;r<=.07;r+=.05){
  const rays=wavelengths.map(nm=>trace(nm,{yawAngle:y,rollAngle:r}));
  assert.ok(rays.every(a=>a&&a.direction[0]>.5));
 }
});
