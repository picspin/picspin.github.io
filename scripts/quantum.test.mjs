import {test} from 'node:test';import assert from 'node:assert/strict';
import {stars,spinCoeffs,starAngle,orbitals,orbitalMix,norm} from '../public/ps/quantum-model.mjs';
const Sep=(t,k)=>starAngle(...stars(spinCoeffs('coherent',t,1,k)));
test('two stars, including coincident roots and pole at infinity',()=>{
 assert.ok(Sep(0,0)<1e-4);assert.deepEqual(stars(spinCoeffs('polar',0,1,0)),[[0,0,1],[0,0,-1]]);
 assert.deepEqual(stars(spinCoeffs('north',0,1,0)),[[0,0,-1],[0,0,-1]]);
});
test('linear field keeps pair distance fixed; quadratic term deforms',()=>{
 for(const t of [0,.1,.8,1.5,12])assert.ok(Sep(t,0)<1e-4,t+' '+Sep(t,0));
 assert.ok(Sep(.65,1)>50);
});
test('unitary double well with odd basis node and mirroring',()=>{
 for(const t of [0,.2,1.1,7])assert.ok(Math.abs(orbitalMix(.38,.34,t,1.15,-.72).map(norm).reduce((a,b)=>a+b,0)-1)<1e-12);
 assert.equal(orbitals(0,0,0)[1],0);
 const [g,e]=orbitals(1,0,0);assert.deepEqual(orbitals(-1,0,0),[g,-e]);
});
