const tau=2*Math.PI, dayMs=86400000;
const isoDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
export function siteDay(date){
 const parts=Object.fromEntries(isoDay.formatToParts(date).map(p=>[p.type,p.value]));
 return `${parts.year}-${parts.month}-${parts.day}`;
}
export function unwrapLunarPhase(light,previous){
 const raw=.5-Math.atan2(light[0],light[2])/tau;
 return raw+Math.round(previous-raw);
}
export function phaseMarker(light,progress){
 const quarter=Math.round(progress*4);
 // Horizontal model marker, not the 3D camera's unrelated signed p.
 return Math.abs(progress-quarter/4)<=.022&&Math.abs(light[1])<.19?quarter:null;
}
export function quarterDate(A,now,index){
 if(!A?.SearchMoonPhase||!Number.isInteger(index))return null;
 const lastNew=A.SearchMoonPhase(0,now,-35);
 if(!lastNew)return null;
 const cycle=Math.floor(index/4),quarter=(index%4+4)%4;
 if(cycle===0&&quarter===0)return lastNew.date;
 if(cycle===0){
  const justAfter=new Date(lastNew.date.getTime()+3600000);
  return A.SearchMoonPhase(quarter*90,justAfter,35)?.date??null;
 }
 // Walk between exact new Moons; don't approximate an event date by mean month length.
 let start=lastNew.date;
 if(Math.abs(cycle)>6)return null;
 for(let i=0;i<Math.abs(cycle);i++){
  const sign=Math.sign(cycle),away=new Date(start.getTime()+sign*3600000);
  const event=A.SearchMoonPhase(0,away,sign*35);
  if(!event)return null;
  start=event.date;
 }
 return quarter?A.SearchMoonPhase(quarter*90,new Date(start.getTime()+3600000),35)?.date??null:start;
}
const utcDay=ymd=>Date.parse(ymd+'T00:00:00Z')/dayMs;
export function phaseDays(event,now){
 return Math.round(utcDay(siteDay(event))-utcDay(siteDay(now)));
}
export function postsToday(entries,now){
 const date=siteDay(now);
 return {date,posts:entries.filter(p=>p.published&&!p.archive&&siteDay(new Date(p.published))===date)};
}
export const phaseCopy=[
 ['New Moon','新月','A sliver of silence','月隐，夜未眠'],
 ['First quarter','上弦','A silver edge takes shape','半轮裁夜色'],
 ['Full Moon','满月','The night fills with light','一轮满海光'],
 ['Last quarter','下弦','The light turns homeward','半轮送夜归'],
 ['Next New Moon','次朔','The dark draws a new circle','新一轮暗潮']
];
