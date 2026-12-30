// Original procedural chamber: rolling surf, two slow grains of foam and a quiet harmonic bed.
// No recording or sampled song, and the AudioContext is only created on a click.
export function seaAmbience(){
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!AC)return null;
 const a=new AC(),dest=a.createGain(), ceiling=a.createDynamicsCompressor();
 dest.gain.value=0;dest.connect(ceiling);ceiling.threshold.value=-23;ceiling.connect(a.destination);
 const active=[];
 function osc(hz,target,level,type='sine'){
  const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.value=hz;g.gain.value=level;
  o.connect(g);g.connect(target);o.start();active.push(o);return o;
 }
 function sway(param,period,amount){osc(1/period,param,amount);}
 const pink=a.createBuffer(1,Math.floor(a.sampleRate*18),a.sampleRate),samples=pink.getChannelData(0);
 let slow=0,medium=0,z=0x70ab51d1;
 for(let i=0;i<samples.length;i++){
  z=(Math.imul(z,1664525)+1013904223)>>>0;const v=z/2147483648-1;
  slow=.986*slow+.014*v;medium=.86*medium+.14*v;
  const seam=Math.min(1,i/(a.sampleRate*.38),(samples.length-i-1)/(a.sampleRate*.38));
  samples[i]=(.57*v+.68*medium+1.46*slow)*seam;
 }
 function surf(frequency,period,offset,pan){
  const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
  s.buffer=pink;s.loop=true;f.type='lowpass';f.frequency.value=frequency;f.Q.value=.2;
  g.gain.value=.23;sway(g.gain,period,.16);sway(f.frequency,period+1.5,frequency*.29);
  s.connect(f);f.connect(g);
  if(a.createStereoPanner){const p=a.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(dest);}
  else g.connect(dest);
  s.start(0,offset);active.push(s);
 }
 surf(550,10.3,0,-.44);surf(1180,15.7,7.4,.42);
 const air=a.createBiquadFilter();air.type='lowpass';air.frequency.value=435;air.Q.value=.13;air.connect(dest);
 for(const [i,hz] of [55,82.41,110,130.81,164.81,220].entries()){
  const g=a.createGain();g.gain.value=i<2?.046:.023;sway(g.gain,17+i*2.7,g.gain.value*.75);g.connect(air);
  osc(hz,g,.31);if(i>1)osc(hz*1.0019,g,.135);
 }
 let generation=0;
 return {
  async start(){
   const id=++generation;
   await a.resume();if(id!==generation||a.state!=='running')throw Error('Audio playback did not start');
   dest.gain.cancelScheduledValues(a.currentTime);dest.gain.setTargetAtTime(.39,a.currentTime,.62);
  },
  stop(){
   const id=++generation,t=a.currentTime;
   dest.gain.cancelScheduledValues(t);dest.gain.setTargetAtTime(0,t,.16);
   setTimeout(()=>{if(id===generation&&a.state==='running')void a.suspend().catch(()=>{});},720);
  },
  tint(f){air.frequency.setTargetAtTime(295+Math.max(0,Math.min(1,f))*290,a.currentTime,1.35);},
  get state(){return a.state;}
 };
}
