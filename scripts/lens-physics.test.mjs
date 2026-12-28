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
test('prism transmits ordered wavelengths through two side faces across the drag envelope',()=>{
 for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
  const opts={yawAngle:.15+.31*i/24,rollAngle:-.13+.155*j/24};
  const rays=wavelengths.map(nm=>trace(nm,opts));
  assert.ok(rays.every(r=>r && r.faces.join(',')==='2,1'&&r.direction[0]>.5&&r.direction[1]<0));
  const slopes=rays.map(r=>-r.direction[1]/r.direction[0]);
  assert.ok(slopes.every((x,k)=>!k||x>slopes[k-1]));
 }
 assert.ok(glassIndex(420)>glassIndex(650));
});
