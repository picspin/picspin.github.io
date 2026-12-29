import test from 'node:test';
import assert from 'node:assert/strict';
import {moonBasis,moonCoordinates,makeCraterRelief,lunarSurfaceGLSL,moonFrag,waterFrag} from '../public/ps/hero-moon-material.mjs';
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} ≠ ${b}`);
test('libration and orientation agree with the original Canvas convention',()=>{
 const uv=moonCoordinates([0,0,1],moonBasis({lon:7.5,lat:-4.1},0));
 approx(uv[0],.5+7.5/360);approx(uv[1],.5-4.1/180);
 const incline=Math.atan2(1.448,7.17);
 for(const v of [[0,-Math.sin(incline),Math.cos(incline)],[0,0,1],[0,0,-1],[0,1,0]]){
  assert.ok(moonCoordinates(v,moonBasis({},incline)).every(k=>Number.isFinite(k)&&k>=0&&k<=1));
 }
 const centered=moonCoordinates([0,-Math.sin(incline),Math.cos(incline)],moonBasis({},incline));
 approx(centered[0],.5);approx(centered[1],.5);
});
test('surface and reflected sightline use the same texture, lighting, and color code',()=>{
 for(const frag of [moonFrag,waterFrag])assert.ok(frag.startsWith(lunarSurfaceGLSL));
 assert.ok(waterFrag.includes('reflect(glance,vec3(0.,1.,0.))'));
 assert.ok(waterFrag.includes('lunarSurface(normalize(wp+near*ray),.82)'));
});

test('the seeded relief texture is repeatable and has signed normal perturbations',()=>{
 const a=makeCraterRelief(128);assert.deepEqual(a,makeCraterRelief(128));
 assert.equal(a.length,128*128*4);assert.ok(a.some((v,i)=>i%4===0&&v<100));
 assert.ok(a.some((v,i)=>i%4===1&&v>155));
});
