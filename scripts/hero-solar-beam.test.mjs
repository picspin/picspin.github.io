import test from 'node:test';
import assert from 'node:assert/strict';
import {station} from '../public/ps/hero-geometry.mjs';
import {ribbonPositions,subdivisions} from '../public/ps/hero-solar-beam.mjs';

test('solar strip pairs lie exactly on the traced world axis, anchored to the same point on the glass',()=>{
 for(const bearing of [[1,0,0],[-1,0,0],[0,0,-1],[0,0,1],[.2,.5,.8]]){
  const {source,entry,light}=station(bearing);
  const centers=ribbonPositions(source,entry);
  assert.equal(centers.length,6*(subdivisions+1));
  assert.deepEqual(centers.slice(0,3),source);
  assert.deepEqual(centers.slice(-3),entry);
  for(let i=0;i<=subdivisions;i++){
   const p=centers.slice(i*6,i*6+3);
   assert.deepEqual(p,centers.slice(i*6+3,i*6+6));
   assert.ok(p.every((v,j)=>Math.abs(v-(entry[j]+light[j]*5.7*(1-i/subdivisions)))<1e-13));
  }
 }
});
