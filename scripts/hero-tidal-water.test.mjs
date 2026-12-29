import test from 'node:test';
import assert from 'node:assert/strict';
import {tidalRange,tidalWaveScale,tidalWaterFragment} from '../public/ps/hero-tidal-water.mjs';
import {blogEntries} from '../public/ps/hero-sea-blog.mjs';
test('tide envelope peaks at new/full, not the bright face alone',()=>{
 const spring=tidalRange(0),neap=tidalRange(Math.PI/2);
 assert.equal(spring,tidalRange(Math.PI));
 assert.ok(Math.abs(spring/neap-1.46/.54)<1e-9);
 assert.ok(tidalWaveScale(Math.PI/2)>.8,'wind swell persists at neap');
 assert.match(tidalWaterFragment,/refract\(inc,n,1.333\)/);
 assert.match(tidalWaterFragment,/lunarSurface\(normalize\(origin\+t\*ray\)/);
});
test('ocean blog accepts first-party post links only',()=>{
 const origin='https://picspin.github.io';
 const items=['/blog/field-notes/','https://other.invalid/blog/x','/cv/','javascript:alert(1)','/blog/'].map(url=>({url,title:'Example'}));
 assert.deepEqual(blogEntries({items},origin),[{title:'Example',summary:'',url:'/blog/field-notes/'}]);
 assert.deepEqual(blogEntries({},origin),[]);
});
