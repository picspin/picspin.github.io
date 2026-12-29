// Art-directed open water; this is not a local tide predictor or fluid solver.
const vert='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const frag=`
precision highp float;
uniform vec2 res;
uniform float t;
uniform vec3 light;
uniform float amp;
float sea(vec2 p){
 p.x+=.24*sin(p.y*.23+p.x*.19);p.y+=.36*sin(p.x*.52+t*.19);
 return sin(.64*p.y+.46*p.x+t*1.07)*.161
      + sin(1.52*p.y-.32*p.x+t*1.37)*.072
      + sin(2.31*p.x+2.17*p.y-t*.91)*.031
      + sin(5.9*p.y-3.8*p.x+t*1.9)*.010
      + sin(10.2*p.x+8.1*p.y+t*2.15)*.005;
}
void main(){
 vec2 uv=gl_FragCoord.xy/res;
 float x=(uv.x-.5)*res.x/res.y;
 float shore=1.0-(.002+.021*amp*sin(t*.27));
 float y=max(.007,shore-uv.y);
 vec2 p=vec2(x*2.1/y,1.7/y);
 float e=.048;
 float h=sea(p);
 vec3 n=normalize(vec3((h-sea(p+vec2(e,0.)))/e,(h-sea(p+vec2(0.,e)))/e,1.));
 vec3 v=normalize(vec3(-x*.53,-1.,y*.76));
 vec3 l=normalize(vec3(.27*light.x,.94,.16+.26*max(light.z,0.)));
 vec3 halfv=normalize(l+v);
 float spec=pow(max(0.,dot(n,halfv)),43.);
 float broad=pow(max(0.,dot(n,halfv)),10.);
 float path=exp(-pow((x-light.x*.13+.08*n.x)/(.12+y*.56),2.));
 float moon=.31+.69*max(0.,light.z);
 float edge=smoothstep(.004,.18,y);
 float depth=.24+.68*smoothstep(.05,.83,y);
 float flicker=.75+.25*sin(h*19.+p.y*.36);
 vec3 col=mix(vec3(.018,.030,.045),vec3(.033,.057,.075),clamp(h*1.65+.4,0.,1.))*depth;
 col+=vec3(.62,.76,.87)*(path*moon*edge)*(spec*.68+broad*.097)*flicker;
 col+=vec3(.12,.20,.25)*broad*.045;
 gl_FragColor=vec4(col,smoothstep(.0,.11,y)*smoothstep(0.,.37,uv.y)*.94);
}`;
export function water(canvas){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false});
 if(!gl)return null;
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vert));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))return null;
 gl.useProgram(p);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const attr=gl.getAttribLocation(p,'p');gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
 const [res,t,light,amp]=['res','t','light','amp'].map(k=>gl.getUniformLocation(p,k));
 canvas.dataset.ready='true';
 return (time,dir,coefficient)=>{
  const {width,height}=canvas.getBoundingClientRect();
  const scale=Math.min(1,900/Math.max(1,width));
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  gl.uniform2f(res,w,h);gl.uniform1f(t,time);gl.uniform3fv(light,dir);gl.uniform1f(amp,coefficient);gl.drawArrays(gl.TRIANGLES,0,3);
 };
}
