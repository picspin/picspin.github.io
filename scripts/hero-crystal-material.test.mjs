import test from 'node:test';
import assert from 'node:assert/strict';
import {station,triangle,dot} from '../public/ps/hero-geometry.mjs';
import {planes,refract,glassIndex,wavelengths} from '../public/ps/lens-physics.mjs';
import {crystalHull,crystalIOR,crystalFrag,crystalPathFrag} from '../public/ps/hero-crystal-material.mjs';
const faceResidual=(p,f)=>dot(p,f.slice(0,3))-f[3];
test('crystal mesh and shader are bound by the trace solver’s five exact planes',()=>{
 assert.deepEqual(crystalHull,planes);assert.equal(crystalIOR,glassIndex(535));
 for(const z of [-.49,.49])for(const [x,y] of triangle){
  const residuals=crystalHull.map(f=>faceResidual([x,y,z],f));
  assert.ok(residuals.every(r=>r<=1e-9));
  assert.equal(residuals.filter(r=>Math.abs(r)<1e-9).length,3);
 }
 assert.ok(crystalFrag.includes('ray=reflect(ray,-back)'));
 assert.ok(crystalFrag.includes('environment(posWorld(point)'));
});
test('the internal pass takes seven physical segments and their true intersections',()=>{
 for(const sun of [[0,0,-1],[1,0,0],[0,0,1],[-1,0,0],[.4,-.5,.7]]){
  const s=station(sun);assert.deepEqual(s.rays.map(r=>r.nm),wavelengths);
  for(const r of s.rays){
   assert.deepEqual(r.entry,s.entryLocal);
   assert.ok(Math.abs(faceResidual(r.entry,planes[r.faces[0]]))<1e-8);
   assert.ok(Math.abs(faceResidual(r.exitLocal,planes[r.faces[1]]))<1e-8);
   const halfway=r.entry.map((x,i)=>(x+r.exitLocal[i])*.5);
   assert.ok(planes.every(f=>faceResidual(halfway,f)<0));
  }
 }
 assert.ok(crystalPathFrag.includes('segmentGap(start,end,beamEntry,beamExit[k])'));
 assert.equal(refract([.8,.6,0],[0,-1,0],crystalIOR,1),null,'supercritical angle has no refraction solution');
 assert.deepEqual(refract([0,1,0],[0,-1,0],crystalIOR,1),[0,1,0]);
});
