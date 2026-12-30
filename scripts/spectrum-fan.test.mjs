import test from 'node:test';
import assert from 'node:assert/strict';
import {projectedFan,flightToPanel,pt} from '../public/ps/spectrum-fan.mjs';
const exits=Array.from({length:7},(_,i)=>[142+i*.1,344+i*.07]);
test('projected fan grows from every optical exit with the camera progress',()=>{
 for(const [width,height,portWidth] of [[1360,844,185],[390,844,129]]){
  const ribbon=p=>projectedFan({width,height,portWidth,exits,progress:p});
  for(const [i,start] of ribbon(.805).entries())assert.deepEqual(start.target,exits[i]);
  for(const [i,partial] of ribbon(.92).entries()){
   const ray=ribbon(1)[i];
   assert.equal(ray.path.slice(0,ray.path.indexOf(' C')),'M'+pt(exits[i]));
   assert.ok(partial.target[0]>exits[i][0]&&partial.target[0]<ray.target[0]);
   assert.deepEqual(ray.samples[0],exits[i]);
   assert.deepEqual(ray.samples.at(-1),ray.target);
   assert.ok(flightToPanel({path:ray.path,origin:ray.target,width,height}).startsWith(ray.path+' C'));
   assert.ok(ray.target[0]+portWidth<=width);
  }
  assert.ok(ribbon(1).slice(1).every((r,i)=>r.target[1]-ribbon(1)[i].target[1]>=42));
 }
});

test('the ribbon is tangent to the physical exit projection even as targets are fixed',()=>{
 const headings=exits.map(([x,y])=>[x+24,y-18]);
 const rays=projectedFan({width:390,height:844,portWidth:129,exits,headings,progress:1});
 const [x,y]=rays[0].path.match(/ C([0-9.]+) ([0-9.]+)/).slice(1).map(Number);
 assert.ok(x>exits[0][0]&&y<exits[0][1]);
 assert.ok(Math.abs((y-exits[0][1])/(x-exits[0][0])+.75)<.004);
});

test('new selected ray grows from click projection through the selected card',async()=>{
 const {flightFromSelection}=await import('../public/ps/spectrum-fan.mjs');
 const args={origin:[29,14],samples:[[0,10],[20,11],[40,13],[60,14]],target:[60,14],width:100,height:200};
 const result=flightFromSelection(args);
 assert.match(result.d,/^M29\.00 14\.00 L/);
 assert.match(result.d,/ L60\.00 14\.00 C/);
 assert.equal(result.emerge,60);
 assert.ok(Math.abs(flightFromSelection({...args,fromCard:true}).emerge-29)<1e-9);
});
