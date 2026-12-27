import {spinCoeffs,stars,starAngle,orbitals,orbitalMix,add,scale,norm} from './quantum-model.mjs';
const deck=document.querySelector('#quantum'),$=s=>deck.querySelector(s);
const dark='#112423';
const spin=$('#constellation'), sc=spin.getContext('2d');
const slice=$('#density-2d'), c2=slice.getContext('2d'), vol=$('#density-webgl'),mode=$('#density-mode');
const note=$('#density-note');
const tr=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
const get=id=>+$('#'+id).value;
const clock=$('#q-time'),play=$('#q-play');
let running=false, raf=0, prev=0, elapsed=0, renderer=null, noGL=false, wasOpen=false;
const sphere=(p)=>{const c=.935,s=.355,[x,y,z]=p;return [x*c+y*s,y*c-x*s,z]};
const P=(p)=>{const [x,y,z]=sphere(p);return [160+80*x,108-80*z,y]};
function sky(){
 sc.clearRect(0,0,320,216);sc.fillStyle=dark;sc.fillRect(0,0,320,216);
 const ring=(points,color)=>{sc.beginPath();points.forEach((p,i)=>{const[x,y]=P(p);if(i)sc.lineTo(x,y);else sc.moveTo(x,y)});sc.strokeStyle=color;sc.stroke()};
 const a=Array.from({length:101},(_,i)=>i/100*2*Math.PI), g='#739688';
 sc.beginPath();sc.arc(160,108,80,0,Math.PI*2);sc.strokeStyle=g;sc.stroke();sc.lineWidth=1;
 for(const f of [t=>[Math.cos(t),Math.sin(t),0],t=>[Math.sin(t),0,Math.cos(t)],t=>[0,Math.sin(t),Math.cos(t)]])ring(a.map(f),'#426156');
 const p=stars(spinCoeffs($('#q-state').value,elapsed,get('q-linear'),get('q-quad')));
 const sep=starAngle(...p);
 if(sep<.1){paint(p[0],9);sc.fillStyle='#edf3dc';sc.font='12px system-ui';const [x,y]=P(p[0]);sc.fillText('×2',x+12,y+4)}
 else p.slice().sort((a,b)=>P(b)[2]-P(a)[2]).forEach(z=>paint(z,7));
 function paint(p,r){const [x,y,d]=P(p);sc.beginPath();sc.arc(x,y,r,0,Math.PI*2);sc.fillStyle=d<0?'#d9dcb1':'#486b61';sc.fill();sc.strokeStyle='#fff3cc';sc.lineWidth=1.4;sc.stroke()}
 sc.fillStyle='#bcd3c4';sc.font='11px monospace';sc.fillText('+z',165,24);sc.fillText('−z',165,204);
 $('#star-output').textContent=tr('Star separation: ','星间夹角：')+sep.toFixed(1)+'°';
}
const rgb=(t)=>{
 const h=(t+2*Math.PI)%(2*Math.PI)/(2*Math.PI)*6;
 return [5,3,1].map(n=>{const k=(n+h)%6;return 1-.75*Math.max(0,Math.min(k,4-k,1));});
};
function image2(m){
 const w=slice.width,h=slice.height,layer=get("q-slice"),im=c2.createImageData(w,h);const data=im.data;
 for(let v=0;v<h;v++)for(let u=0;u<w;u++){
  const x=(u+.5-w/2)*6/w,y=(.5*h-v-.5)*6/w, [g,e]=orbitals(x,y,layer);
  const z=add(scale(m[0],g),scale(m[1],e)),light=1-Math.exp(-12*norm(z)),color=rgb(Math.atan2(z[1],z[0]));
  const i=(v*w+u)*4;data[i]=16+223*light*color[0];data[i+1]=30+207*light*color[1];data[i+2]=28+208*light*color[2];data[i+3]=255;
 }c2.putImageData(im,0,0);
}
function makeGL(){
 const gl=vol.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});if(!gl)throw Error('WebGL2 unavailable');
 const glslV='#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
 const glslF=`#version 300 es
 precision highp float; precision highp sampler3D;
 uniform sampler3D basis;uniform vec2 A,B;uniform vec3 shape;uniform float yaw;out vec4 outColor;
 vec3 hue(float t){return 0.50+0.44*cos(t+vec3(0.,-2.094,2.094));}
 void main(){
 vec2 xy=(gl_FragCoord.xy-shape.xy*.5)/shape.x*6.;
 float co=cos(yaw),si=sin(yaw);vec3 acc=vec3(0.);float opacity=0.;
 for(int i=0;i<64;i++){
   float z=(float(i)+.5)*6./64.-3.;
   vec3 r=vec3(co*xy.x+si*z,xy.y,-si*xy.x+co*z);
   vec3 tex=r/6.+.5;
   if(any(lessThan(tex,vec3(0.)))||any(greaterThan(tex,vec3(1.))))continue;
   vec2 phi=(texture(basis,tex).rg*255.-127.)/127.*shape.z;
   vec2 p=A*phi.x+B*phi.y;float rho=dot(p,p);
   float a=1.-exp(-rho*.85);float wt=a*(1.-opacity);
   acc+=wt*hue(atan(p.y,p.x));opacity+=wt;
 }
 outColor=vec4(acc+(1.-opacity)*vec3(.06,.12,.11),1.);
 }`;
 function shader(type,source){let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,glslV));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,glslF));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 const N=40, samples=new Float32Array(N*N*N*2);let i=0,max=0;
 for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const v=orbitals(...[x,y,z].map(p=>(p+.5)/N*6-3));
   for(const q of v){samples[i++]=q;max=Math.max(max,Math.abs(q))}
 }
 const raw=new Uint8Array(samples.length);for(let j=0;j<raw.length;j++)raw[j]=Math.round(127+127*samples[j]/max);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,tex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage3D(gl.TEXTURE_3D,0,gl.RG8,N,N,N,0,gl.RG,gl.UNSIGNED_BYTE,raw);
 for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,p,gl.CLAMP_TO_EDGE);
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,p,gl.LINEAR);
 const U=id=>gl.getUniformLocation(prog,id),a=U('A'),b=U('B'),sh=U('shape'),y=U('yaw');
 gl.uniform1i(U('basis'),0);gl.viewport(0,0,vol.width,vol.height);
 return (m)=>{gl.uniform2fv(a,m[0]);gl.uniform2fv(b,m[1]);gl.uniform3f(sh,vol.width,vol.height,max);gl.uniform1f(y,get('q-yaw')*Math.PI/180);gl.drawArrays(gl.TRIANGLES,0,3);if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL draw failed')};
}
function render(){
 if(!deck.open)return;
 sky();const m=orbitalMix(get('q-mix')*Math.PI/180,get('q-phase')*Math.PI/180,elapsed,1.15,get('q-bias'));
 if(mode.value==='vol'&&!noGL){
  try{renderer||=makeGL();renderer(m)}
  catch{noGL=true;mode.value='slice';mode.querySelector('[value=vol]').disabled=true;}
 }
 const gl=mode.value==='vol'&&!noGL;
 slice.hidden=gl;vol.hidden=!gl;$('#q-slice-control').hidden=gl;$('#q-yaw-control').hidden=!gl;
 if(!gl)image2(m);
 note.textContent=gl?tr('WebGL2 · 40³ signed RG basis grid · 64 ray steps','WebGL2 · 40³ 有符号 RG 基函数网格 · 64 步射线采样'):noGL?tr('WebGL2 unavailable: Canvas 2D slice','WebGL2 不可用：回退到 Canvas 2D 切片'):tr('Canvas 2D · transverse slice at the selected z','Canvas 2D · 选定 z 深度的横截面');
 $('#orbital-pop').textContent=tr('Even / odd probability: ','偶态 / 奇态概率：')+m.map(z=>(100*norm(z)).toFixed(1)+'%').join(' / ');
 deck.dataset.renderer=gl?'webgl2':'canvas';
}
function loop(ts){
 raf=0;if(!running||document.hidden||!deck.open)return;
 if(prev)elapsed=Math.min(+clock.max,elapsed+Math.min(.055,(ts-prev)/1000));
 prev=ts;clock.value=elapsed;render();if(elapsed>=+clock.max)stop();else raf=requestAnimationFrame(loop);
}
function stop(){running=false;prev=0;play.setAttribute('aria-pressed','false');if(raf)cancelAnimationFrame(raf);raf=0;}
play.addEventListener('click',()=>{if(running){stop();return}if(elapsed>=+clock.max)elapsed=0;running=true;play.setAttribute('aria-pressed','true');raf=requestAnimationFrame(loop)});
deck.addEventListener('toggle',()=>{if(deck.open){wasOpen=true;render()}else stop()});
deck.addEventListener('input',e=>{if(e.target===clock)elapsed=+clock.value;render()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
new MutationObserver(()=>{if(wasOpen)render()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
vol.addEventListener('webglcontextlost',e=>{e.preventDefault();renderer=null;noGL=true;mode.value='slice';mode.querySelector('[value=vol]').disabled=true;render()});
