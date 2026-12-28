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
 float key=pow(max(0.,dot(v,normalize(vec3(-.61,.62,.48)))),44.);
 float fill=pow(max(0.,dot(v,normalize(vec3(.68,.29,.60)))),18.);
 float hair=pow(max(0.,dot(v,normalize(vec3(.32,-.76,-.48)))),52.);
 float horizons=1.-smoothstep(.008,.044,abs(v.y+.14*v.x+.15));
 return vec3(.016,.025,.040)+vec3(1.0,.84,.67)*key*1.65+vec3(.66,.84,1.)*fill*.74+vec3(1.,.75,.49)*hair+vec3(.21,.28,.34)*horizons;
}
void main(){
 vec2 uv=(gl_FragCoord.xy/shape*2.-1.)*extent;
 vec3 o=local(vec3(uv,4.)),d=local(vec3(0.,0.,-1.));
 vec3 ca=vec3(C,0.,0.), cb=-ca;
 vec2 a=roots(o,d,ca),b=roots(o,d,cb);
 float lo=max(a.x,b.x),hi=min(a.y,b.y);
 if(lo>hi){pixel=vec4(0.);return;}
 vec3 hit=o+d*lo, n=normalize(hit-(a.x>b.x?ca:cb));
 vec3 inside=refract(d,n,1./1.642);
 vec3 p=hit+.0001*inside;
 vec2 aa=roots(p,inside,ca),bb=roots(p,inside,cb);
 float travel=min(aa.y,bb.y);
 vec3 back=p+inside*travel, backN=normalize(back-(aa.y<bb.y?ca:cb));
 vec3 outRay=refract(inside,-backN,1.642);
 float cosine=max(dot(-d,n),0.);
 float F=.059+.941*pow(1.-cosine,5.);
 vec3 front=studio(global(reflect(d,n)));
 vec3 transmitted=studio(global(length(outRay)>.01?outRay:reflect(inside,-backN)));
 float edge=smoothstep(.62,1.,1.-cosine), thin=(1.-smoothstep(.009,.24,hi-lo));
 float groove=exp(-abs(length(hit-(a.x>b.x?cb:ca))-R)*31.);
 float shoulder=pow(max(0.,dot(global(backN),normalize(vec3(-.21,-.55,-.81)))),38.);
 vec3 sharp=vec3(.94,.91,.84)*thin*.84 + vec3(.65,.72,.78)*groove*.44;
 vec3 glints=front*(.22+.78*F) + transmitted*.21+sharp+vec3(1.,.81,.62)*shoulder*.32;
 float illumination=clamp(max(glints.r,max(glints.g,glints.b)),0.,1.);
 vec3 rgb=pow(clamp(glints+vec3(.11,.14,.17),0.,1.),vec3(.82));
 float alpha=clamp(.07+.67*illumination+.42*edge+.37*thin,.09,.98);
 pixel=vec4(rgb,alpha*smoothstep(0.,.009,hi-lo));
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
