import test from 'node:test';
import assert from 'node:assert/strict';
import A from '../public/ps/astronomy.browser.min.js';
import {approximateTideLocation,sampleTidalDay,tideHeight,tideHeightAt,tideEnvelope,TIDAL_DAY_MS} from '../public/ps/hero-tide.mjs';
const now=new Date('2026-12-30T12:00:00Z');
test('coarse time-zone reference only, no GPS',()=>{
 const {lat,lon}=approximateTideLocation('Asia/Shanghai',now);
 assert.deepEqual([lat,lon],[31,121]);
 assert.equal(approximateTideLocation('Asia/Kathmandu',now).lon,86);
 assert.equal(approximateTideLocation('No/SuchZone',now).source,'illustrative-default');
});
test('quadrupolar potential: zenith/nadir equal, right angle negative, missing engine null',()=>{
 const fake={Rotation_EQJ_EQD:()=>null,SiderealTime:()=>0,RotateVector:(_,v)=>v,Body:{Moon:'Moon',Sun:'Sun'},GeoVector:body=>({x:body==='Moon'?.0025696:1,y:0,z:0})};
 assert.ok(Math.abs(tideHeight(fake,now,{lat:0,lon:0})-.522)<1e-9);
 assert.ok(Math.abs(tideHeight(fake,now,{lat:0,lon:180})-.522)<1e-9);
 assert.ok(Math.abs(tideHeight(fake,now,{lat:0,lon:90})+.261)<1e-9);
 assert.equal(sampleTidalDay(null,now,{lat:0,lon:0}),null);
});
test('real new/full have a larger range than quarters in the sample lunar month',()=>{
 const site=approximateTideLocation('Asia/Shanghai',now);
 const phases=['2026-12-09','2026-12-17','2026-12-24','2026-12-30'].map((s,i)=>A.SearchMoonPhase(i*90,new Date(s),2).date);
 const days=phases.map(d=>sampleTidalDay(A,d,site));
 assert.equal(days[0].endMs-days[0].startMs,TIDAL_DAY_MS);
 assert.equal(tideHeightAt(days[0],0),tideHeight(A,phases[0],site));
 assert.equal(tideHeightAt(days[0],1),days[0].points.at(-1).height);
 assert.ok(Math.min(days[0].range,days[2].range)>1.5*Math.max(days[1].range,days[3].range));
 assert.ok(tideEnvelope(days[0])>tideEnvelope(days[1]));
});
