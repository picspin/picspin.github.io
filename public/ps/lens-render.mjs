import {planes,projection} from './lens-physics.mjs?v=hero3d-a1';
const vertex='#version 300 es\nin vec2 xy;void main(){gl_Position=vec4(xy,0.,1.);}';
const fragment=`#version 300 es
precision highp float;
out vec4 pixel;
uniform vec2 shape;
uniform vec2 angles;
uniform vec3 lunarLight;
uniform float extent;
uniform vec4 faces[5];
vec3 yaw(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z);}
vec3 roll(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
vec3 local(vec3 p){return yaw(roll(p,-angles.y),-angles.x);}
vec3 global(vec3 p){return roll(yaw(p,angles.x),angles.y);}
bool clipPrism(vec3 o,vec3 d,out float lo,out float hi,out int faceIn,out int faceOut){
 lo=-1.e6;hi=1.e6;faceIn=0;faceOut=0;
 for(int i=0;i<5;i++){
  float q=faces[i].w-dot(faces[i].xyz,o), u=dot(faces[i].xyz,d);
  if(abs(u)<.000001){if(q<0.)return false;continue;}
  float t=q/u;
  if(u<0.&&t>lo){lo=t;faceIn=i;}
  if(u>0.&&t<hi){hi=t;faceOut=i;}
 }
 return hi>=max(lo,0.);
}
vec3 studio(vec3 v){
 vec3 keyDir=normalize(vec3(lunarLight.xy,abs(lunarLight.z)*.68+.25));
 float key=pow(max(0.,dot(v,keyDir)),22.);
 float sky=pow(max(0.,dot(v,normalize(vec3(.65,.52,.33)))),13.);
 float sheen=1.-smoothstep(.006,.065,abs(v.y+.10*v.x+.23));
 return vec3(.013,.019,.025)+vec3(.95,.98,1.)*key*1.25+vec3(.63,.75,.82)*sky*.27+vec3(.23,.28,.32)*sheen;
}
void main(){
 vec2 uv=(gl_FragCoord.xy/shape*2.-1.)*extent;
 vec3 o=local(vec3(uv,4.)),d=local(vec3(0.,0.,-1.));
 float lo,hi; int faceIn,faceOut;
 if(!clipPrism(o,d,lo,hi,faceIn,faceOut)){pixel=vec4(0.);return;}
 vec3 hit=o+d*lo, n=faces[faceIn].xyz;
 vec3 inside=refract(d,n,1./1.642), p=hit+.0001*inside;
 float cut, travel; int i2,j2;
 if(!clipPrism(p,inside,cut,travel,i2,j2)){pixel=vec4(0.);return;}
 vec3 backN=faces[j2].xyz;
 vec3 outRay=refract(inside,-backN,1.642);
 float cosine=max(dot(-d,n),0.);
 float F=.059+.941*pow(1.-cosine,5.);
 vec3 front=studio(global(reflect(d,n)));
 vec3 transmitted=studio(global(length(outRay)>.01?outRay:reflect(inside,-backN)));
 float edge=pow(1.-cosine,3.);
 float nearest=1.;
 for(int i=0;i<5;i++){if(i!=faceIn)nearest=min(nearest,abs(faces[i].w-dot(faces[i].xyz,hit)));}
 float rear=1.;
 vec3 through=p+inside*travel;
 for(int i=0;i<5;i++){if(i!=j2)rear=min(rear,abs(faces[i].w-dot(faces[i].xyz,through)));}
 float thin=exp(-nearest*100.), groove=exp(-max(0.,nearest-.014)*36.);
 float innerEdge=exp(-rear*74.);
 vec3 volume=vec3(.044,.064,.073)*(1.-exp(-travel*2.1));
 float etch=exp(-abs(hit.y-.015+hit.x*.18)*180.)*smoothstep(.028,.09,nearest)*.045;
 float shoulder=pow(max(0.,dot(global(backN),normalize(vec3(-.21,-.55,-.81)))),38.);
 vec3 sharp=vec3(.86,.92,.95)*thin*(.48+.39*max(0.,dot(global(n),lunarLight))) + vec3(.42,.49,.55)*groove*.22;
 vec3 glints=front*(.22+.78*F) + transmitted*.23+sharp+vec3(.47,.52,.57)*innerEdge*.42+volume+vec3(etch)+vec3(.76,.84,1.)*shoulder*.35;
 float illumination=clamp(max(glints.r,max(glints.g,glints.b)),0.,1.);
 vec3 rgb=pow(clamp(glints+vec3(.023,.030,.037),0.,1.),vec3(.82));
 float alpha=clamp(.075+.72*illumination+.45*edge+.28*thin,.09,.98);
 pixel=vec4(rgb,alpha*smoothstep(0.,.004,hi-lo));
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
 const uniforms=Object.fromEntries(['shape','angles','faces[0]','extent','lunarLight'].map(k=>[k,gl.getUniformLocation(program,k)]));
 gl.uniform4fv(uniforms['faces[0]'],new Float32Array(planes.flat()));gl.uniform1f(uniforms.extent,projection);gl.clearColor(0,0,0,0);
 return (yaw,roll,light)=>{
  const scale=Math.min(devicePixelRatio||1,1.6),size=Math.max(1,Math.round(canvas.getBoundingClientRect().width*scale));
  if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;gl.viewport(0,0,size,size)}
  gl.uniform3fv(uniforms.lunarLight,light);gl.uniform2f(uniforms.shape,size,size);gl.uniform2f(uniforms.angles,yaw,roll);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,3);
 }
}
