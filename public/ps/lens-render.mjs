import {R,C,projection} from './lens-physics.mjs';
const vertex='#version 300 es\nin vec2 xy;void main(){gl_Position=vec4(xy,0.,1.);}';
const fragment=`#version 300 es
precision highp float;
out vec4 pixel;
uniform vec2 shape;
uniform vec2 angles;
uniform float R,C,extent;
vec3 yaw(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);}
vec3 roll(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
vec3 local(vec3 p){return yaw(roll(p,-angles.y),-angles.x);}
vec3 global(vec3 p){return roll(yaw(p,angles.x),angles.y);}
vec2 roots(vec3 o,vec3 d,vec3 c){
 vec3 q=o-c;float b=dot(q,d);float e=b*b-dot(q,q)+R*R;
 if(e<0.)return vec2(1.e5,-1.e5);
 float k=sqrt(e);return vec2(-b-k,-b+k);
}
vec3 studio(vec3 v){
 float bars=pow(max(0.,dot(v,normalize(vec3(-.44,.76,.58)))),20.);
 float soft=pow(max(0.,dot(v,normalize(vec3(.58,.42,.57)))),5.);
 float edge=pow(max(0.,dot(v,normalize(vec3(.2,-.8,-.4)))),10.);
 float g=1.-smoothstep(.035,.095,abs(v.y+.19*v.x-.12));
 return vec3(.028,.057,.10)+vec3(.61,.79,.97)*bars+vec3(.16,.47,.68)*soft+vec3(.36,.17,.66)*edge+vec3(.07,.23,.24)*g;
}
void main(){
 vec2 uv=(gl_FragCoord.xy/shape*2.-1.)*extent;
 vec3 o=local(vec3(uv,4.)),d=local(vec3(0.,0.,-1.));
 vec3 ca=vec3(C,0.,0.), cb=-ca;
 vec2 a=roots(o,d,ca),b=roots(o,d,cb);
 float lo=max(a.x,b.x),hi=min(a.y,b.y);
 if(lo>hi){pixel=vec4(0.);return;}
 vec3 hit=o+d*lo, n=normalize(hit-(a.x>b.x?ca:cb));
 vec3 inside=refract(d,n,1./1.519);
 vec3 p=hit+.0001*inside;
 vec2 aa=roots(p,inside,ca),bb=roots(p,inside,cb);
 float travel=min(aa.y,bb.y);
 vec3 back=p+inside*travel, backN=normalize(back-(aa.y<bb.y?ca:cb));
 vec3 outRay=refract(inside,-backN,1.519);
 float cosine=max(dot(-d,n),0.);
 float F=.042+.958*pow(1.-cosine,5.);
 vec3 reflections=studio(global(reflect(d,n)));
 vec3 transmitted=studio(global(length(outRay)>.01?outRay:reflect(inside,-backN)));
 float margin=clamp((hi-lo)*22.,0.,1.);
 float ring=exp(-abs(length(hit-cb)-R)*28.)+exp(-abs(length(hit-ca)-R)*28.);
 float strip=pow(max(0.,dot(global(n),normalize(vec3(-.43,.63,.66)))),15.);
 float glint=pow(max(0.,dot(global(backN),normalize(vec3(.38,-.49,-.77)))),27.);
 vec3 tint=vec3(.042,.12,.20)*exp(-travel*.27);
 vec3 rgb=transmitted*vec3(.38,.69,.84)*(1.-F)+ reflections*(.48+F)+tint+
 vec3(.21,.47,.73)*(strip*.59+glint*.65)+vec3(.22,.57,.84)*pow(1.-cosine,3.)+
 vec3(.048,.17,.27)*ring+vec3(.12,.25,.42)*(1.-margin);
 pixel=vec4(min(rgb,vec3(1.)),mix(.58,.98,smoothstep(.18,.88,F+strip*.37))*smoothstep(0.,.048,hi-lo));
}
`;
export function startRenderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false});
 if(!gl)return null;
 function compile(type,code){const sh=gl.createShader(type);gl.shaderSource(sh,code);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
 const program=gl.createProgram();
 gl.attachShader(program,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const xy=gl.getAttribLocation(program,'xy');gl.vertexAttribPointer(xy,2,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(xy);
 const uniforms=Object.fromEntries(['shape','angles','R','C','extent'].map(k=>[k,gl.getUniformLocation(program,k)]));
 gl.uniform1f(uniforms.R,R);gl.uniform1f(uniforms.C,C);gl.uniform1f(uniforms.extent,projection);gl.clearColor(0,0,0,0);
 return (yaw,roll)=>{
  const scale=Math.min(devicePixelRatio||1,1.6),size=Math.max(1,Math.round(canvas.getBoundingClientRect().width*scale));
  if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;gl.viewport(0,0,size,size)}
  gl.uniform2f(uniforms.shape,size,size);gl.uniform2f(uniforms.angles,yaw,roll);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
 }
}
