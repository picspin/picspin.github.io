const rad=Math.PI/180;
export const TIDAL_DAY_MS=(24*60+50)*60000;
const mean={Moon:.0025696,Sun:1},amplitude={Moon:.358,Sun:.164};
const places=new Map(Object.entries({'Asia/Shanghai':[31,121],'Asia/Hong_Kong':[22,114],'Asia/Taipei':[25,122],'Asia/Tokyo':[36,140],'Asia/Seoul':[38,127],'Asia/Singapore':[1,104],'Asia/Calcutta':[23,88],'Asia/Kolkata':[23,88],'Asia/Bangkok':[14,101],'Asia/Jakarta':[-6,107],'Asia/Dubai':[25,55],'Europe/London':[51,0],'Europe/Paris':[49,2],'Europe/Berlin':[53,13],'Europe/Rome':[42,12],'Europe/Madrid':[40,-4],'America/New_York':[41,-74],'America/Chicago':[42,-88],'America/Denver':[40,-105],'America/Los_Angeles':[34,-118],'America/Toronto':[44,-79],'America/Vancouver':[49,-123],'America/Sao_Paulo':[-24,-47],'Pacific/Honolulu':[21,-158],'Pacific/Auckland':[-37,175],'Australia/Sydney':[-34,151],'Africa/Johannesburg':[-26,28]}));
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export function approximateTideLocation(timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone,date=new Date()){
 try{
  const f=new Intl.DateTimeFormat('en',{timeZone,timeZoneName:'longOffset'});
  const site=places.get(timeZone)??places.get(f.resolvedOptions().timeZone);
  if(site)return {lat:site[0],lon:site[1],timeZone,source:'time-zone-reference'};
  const offsets=[0,6].map(m=>{
   const label=f.formatToParts(new Date(Date.UTC(date.getUTCFullYear(),m,1))).find(p=>p.type==='timeZoneName')?.value;
   if(label==='GMT'||label==='UTC')return 0;
   const g=/GMT([+-])(\d{2}):(\d{2})/.exec(label||'');
   return g?(g[1]==='-'?-1:1)*(+g[2]+g[3]/60):NaN;
  });
  if(offsets.every(Number.isFinite))return {lat:30,lon:clamp(Math.round(Math.min(...offsets)*15),-180,180),timeZone,source:'time-zone-meridian'};
 }catch{}
 return {lat:30,lon:0,timeZone:'UTC',source:'illustrative-default'};
}
// Equilibrium metres above a model mean, not a local chart datum. Geodetic latitude gives the WGS84 normal.
export function tideHeight(A=globalThis.Astronomy,date,location){
 const {lat,lon}=location??{};
 if(!A||!(date instanceof Date)||!Number.isFinite(+date)||!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180)return null;
 try{
  const rot=A.Rotation_EQJ_EQD(date),theta=(A.SiderealTime(date)*15+lon)*rad,phi=lat*rad;
  const n=[Math.cos(phi)*Math.cos(theta),Math.cos(phi)*Math.sin(theta),Math.sin(phi)];
  let h=0;
  for(const body of ['Moon','Sun']){
   const r=A.RotateVector(rot,A.GeoVector(A.Body[body],date,true)),d=Math.hypot(r.x,r.y,r.z);
   if(!Number.isFinite(d)||d<=0)return null;
   const c=clamp((n[0]*r.x+n[1]*r.y+n[2]*r.z)/d,-1,1);
   h+=amplitude[body]*(mean[body]/d)**3*(3*c*c-1)/2;
  }
  return Number.isFinite(h)?h:null;
 }catch{return null;}
}
export function sampleTidalDay(A=globalThis.Astronomy,startDate,location,count=73){
 if(!(startDate instanceof Date)||!Number.isFinite(+startDate)||!Number.isInteger(count)||count<2||count>289)return null;
 const startMs=+startDate,endMs=startMs+TIDAL_DAY_MS,stepMs=TIDAL_DAY_MS/(count-1),points=[];
 let min=Infinity,max=-Infinity;
 for(let i=0;i<count;i++){
  const ms=i===count-1?endMs:startMs+i*stepMs,height=tideHeight(A,new Date(ms),location);
  if(height===null)return null;
  points.push({ms,height});min=Math.min(min,height);max=Math.max(max,height);
 }
 return {startMs,endMs,stepMs,points,min,max,range:max-min};
}
export function tideHeightAt(sample,fraction){
 if(!sample||!Number.isFinite(fraction))return null;
 const x=clamp(fraction,0,1)*(sample.points.length-1),i=Math.floor(x);
 const a=sample.points[i].height,b=sample.points[Math.min(i+1,sample.points.length-1)].height;
 return a+(b-a)*(x-i);
}
export function tideEnvelope(sample){
 return sample?clamp(.040*sample.range/.783,.015,.040):null;
}
