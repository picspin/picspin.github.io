import test from 'node:test';
import assert from 'node:assert/strict';
import {initialHero,transition} from '../public/ps/hero-state.mjs';
import {station,dot,heightAt} from '../public/ps/hero-geometry.mjs';
import {trace,traceRay,planes,wavelengths} from '../public/ps/lens-physics.mjs';
const travel=(s,to)=>transition(s,{type:'TRAVEL',to,station:{locked:true}});
const step=s=>transition(s,{type:'STEP',dt:1/60});
test('closed-form critical damping reaches the end and can reverse without resetting velocity',()=>{
 let s=travel(initialHero,1),prev=0;
 for(let i=0;i<42;i++){s=step(s);assert.ok(s.p>=prev&&s.p<=1);prev=s.p;}
 const velocity=s.v;
 s=travel(s,0);assert.equal(s.phase,'ascending');assert.equal(s.v,velocity);assert.ok(s.station.locked);
 for(let i=0;i<210;i++){s=step(s);assert.ok(s.p>=0&&s.p<=1);}
 assert.equal(s.phase,'orbit');assert.equal(s.station,null);
});
test('crossing between the two destinations goes through sea level; panel and immediate modes are explicit',()=>{
 let s=transition(initialHero,{type:'TRAVEL',to:1,instant:true});assert.equal(s.phase,'surface');
 s=transition(s,{type:'PANEL',id:'lab'});assert.equal(s.phase,'panelOpen');
 s=travel(s,-1);assert.equal(s.target,0);
 let zero=false;for(let i=0;i<330;i++){s=step(s);zero||=s.p===0;}
 assert.ok(zero);assert.equal(s.phase,'underwater');
 assert.equal(transition(s,{type:'RETURN',instant:true}).phase,'orbit');
});
test('changing solar bearing changes prism-local incidence and dispersion at a sunlit station',()=>{
 const bearings=[[0,0,1],[0,0,-1],[1,0,0],[-1,0,0],[0,1,0]];
 const rays=Array.from({length:360},(_,i)=>{const y=1-2*(i+.5)/360,b=i*2.39996323,r=Math.sqrt(1-y*y);return [r*Math.cos(b),y,r*Math.sin(b)]});
 const signatures=[];
 for(const light of [...bearings,...rays]){
  const s=station(light);
  const elevation=Math.asin(dot(s.normal,s.light))*180/Math.PI;
  assert.ok(elevation>=10-1e-8&&elevation<=30+1e-8);
  assert.ok(Math.abs(dot(s.normal,s.matrix[0])+Math.sin(Math.PI/9))<1e-10,'mount stays at its fixed local pitch');
  assert.ok(s.incoming.every((x,i)=>Math.abs(x+dot(s.light,s.matrix[i]))<1e-10));
  const dir=s.source.map((u,i)=>(u-s.entry[i])/5.7);
  assert.ok(dot(dir,s.light)>.999999999);
  assert.ok(planes.some(face=>Math.abs(dot(face.slice(0,3),s.entryLocal)-face[3])<1e-8));
  assert.ok(s.center.every(Number.isFinite));
  assert.deepEqual(s.rays.map(r=>r.nm),wavelengths);
  for(const r of s.rays){
   assert.deepEqual(r.entry,s.entryLocal);
   assert.ok(dot(r.exit,r.direction)>0,'emergent rays travel away from lunar surface');
   assert.ok(dot(r.exit,r.exit)>1,'exit is above terrain');
  }
  const localSlopes=s.rays.map(r=>dot(r.direction,s.matrix[1])/dot(r.direction,s.matrix[0]));
  signatures.push([s.incoming[1],s.entryLocal[1],localSlopes[3],localSlopes[0]-localSlopes[6]]);
  assert.ok(localSlopes.every((slope,i)=>i===0||slope<localSlopes[i-1]),'shorter wavelengths deviate farther');
 }
 for(let k=0;k<4;k++)assert.equal(new Set(signatures.slice(0,4).map(v=>v[k].toFixed(4))).size,4);
 assert.equal(heightAt(.5,4,.25),1);
});
test('arbitrary ray path agrees with legacy reference in local coordinates, and rejects invalid origins',()=>{
 for(const n of wavelengths)assert.deepEqual(traceRay(n,[-3.5,.27,0],[1,0,0]).entry,trace(n,{yawAngle:0,rollAngle:0}).entry);
 assert.equal(traceRay(520,[0,0,0],[1,0,0]),null);
 assert.equal(traceRay(520,[-4,0,0],[0,0,0]),null);
 assert.equal(traceRay(520,[-4,0,0],[-1,0,0]),null);
 assert.ok(traceRay(520,[-4,.1,.08],[1,.025,.01]));
});
