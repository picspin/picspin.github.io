import test from 'node:test';
import assert from 'node:assert/strict';
import A from '../public/ps/astronomy.browser.min.js';
import {phaseMarker,unwrapLunarPhase,siteDay,phaseDays,quarterDate,postsToday} from '../public/ps/hero-moon-calendar.mjs';
test('gesture endpoints correspond to real new moons one lunation apart',()=>{
 const now=new Date('2026-12-28T00:00:00Z');
 assert.equal(unwrapLunarPhase([0,0,-1],.96),1);
 assert.equal(unwrapLunarPhase([0,0,-1],.02),0);
 assert.equal(phaseMarker([1,0,0],.251),1);
 assert.equal(phaseMarker([1,.3,0],.251),null);
 assert.equal(phaseMarker([1,0,0],.29),null);
 const events=[0,1,2,3,4].map(i=>quarterDate(A,now,i));
 assert.ok(events.every(e=>e instanceof Date));
 assert.ok(events.every((e,i)=>i===0||e>events[i-1]));
 const expected=new Date('2026-12-30T19:00:07Z');
 assert.ok(Math.abs(+events[3]-+expected)<2000);
 assert.equal(phaseDays(events[3],now),3);
});
test('publication list uses the site-date boundary, without counting archives or substituting older articles',()=>{
 const d=new Date('2026-12-27T16:02:00Z');
 assert.equal(siteDay(d),'2026-12-28');
 const published='2026-12-27T16:00:00Z';
 assert.equal(postsToday([{published},{published,archive:true},{published:'2026-12-27T15:59:00Z'}],d).posts.length,1);
 assert.equal(postsToday([],d).posts.length,0);
});
