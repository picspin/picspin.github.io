// Display-only scattering cues. Only the solar ray axis is used by the optics.
const basis = `
vec3 sideAt(vec3 p) {
 vec3 side=cross(axis,cameraPosition-p);
 if(dot(side,side)<1e-9) side=cross(axis,abs(axis.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.));
 return normalize(side);
}
float depthAt(vec3 p) { return max(.001,-(viewMatrix*vec4(p,1.)).z); }
`;
export const ribbonVertex = `
uniform vec3 axis;
uniform float worldPerPixel, crop;
varying vec2 beamUV;
`+basis+`
void main() {
 beamUV=uv;
 float halfWidth=min(.065,depthAt(position)*worldPerPixel*mix(6.8,11.5,crop));
 vec3 edge=position+sideAt(position)*(uv.y*2.-1.)*halfWidth;
 gl_Position=projectionMatrix*viewMatrix*vec4(edge,1.);
}
`;
export const ribbonFragment = `
uniform float time,crop;
varying vec2 beamUV;
void main() {
 float x=beamUV.x,y=beamUV.y*2.-1.;
 float core=exp(-y*y*140.);
 float glow=exp(-y*y*18.);
 float halo=exp(-y*y*4.2)*(1.-smoothstep(.63,1.,abs(y)));
 float pulse=1.+.035*sin(x*92.-time*13.)+.018*sin(x*213.-time*22.)+.014*sin(x*331.-time*29.);
 vec3 color=vec3(1.,.94,.80)*core*.79+
            vec3(1.,.68,.37)*glow*.25+
            vec3(.89,.62,.41)*halo*mix(.074,.105,crop);
 // Taper the far end only; the modeled centerline ends exactly at the face.
 gl_FragColor=vec4(color*pulse*smoothstep(0.,.055,x),1.);
}
`;
const particleVertex = `
uniform vec3 axis,origin,entrance;
uniform float time,worldPerPixel,ratio,crop;
attribute vec4 seed;
varying float strength;
`+basis+`
void main() {
 // Same speed in world units for the long ray and the denser near-field sample.
 float span=mix(1.,.078,seed.w);
 float phase=fract(seed.x+time*.104/span);
 vec3 p=mix(origin,entrance,1.-span*(1.-phase));
 float taper=min(smoothstep(0.,.075,phase),1.-smoothstep(.91,1.,phase));
 float px=min(depthAt(p)*worldPerPixel,.008);
 vec3 side=sideAt(p);
 p+=px*(side*(seed.y*2.-1.+.22*sin(time*8.+seed.x*103.)+.11*sin(time*15.+seed.z*67.))
       +cross(axis,side)*(seed.z-.5));
 strength=taper*mix(.20,.82,seed.z)*(seed.w>.5?crop:1.);
 gl_PointSize=ratio*mix(1.4,3.25,seed.y)*mix(.67,1.,crop);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`;
const particleFragment = `
varying float strength;
void main() {
 vec2 q=gl_PointCoord*2.-1.;
 gl_FragColor=vec4(vec3(1.,.87,.67)*exp(-dot(q,q)*4.8)*strength,1.);
}
`;
const spotVertex = `
uniform vec3 entrance;
uniform float worldPerPixel;
varying vec2 q;
void main(){
 q=uv*2.-1.;
 vec4 p=viewMatrix*vec4(entrance,1.);
 p.xy+=q*clamp(-p.z*worldPerPixel*8.,.00012,.023);
 // Depth-test against the surrounding scene, biased slightly toward the eye
 // so the beam's exact surface endpoint does not z-fight with the glass.
 p.z+=min(.0015,-p.z*.003);
 gl_Position=projectionMatrix*p;
}
`;
const spotFragment = `
uniform float crop;
varying vec2 q;
void main(){
 float r=dot(q,q);
 vec3 flare=vec3(1.,.90,.73)*(exp(-r*16.)*.52+exp(-r*5.)*.27);
 gl_FragColor=vec4(flare*mix(.36,1.,crop)*(1.-smoothstep(.70,1.,r)),1.);
}
`;
export const subdivisions=32;
export function ribbonPositions(source,entry,count=subdivisions){
 return Array.from({length:2*(count+1)},(_,i)=>{
  const t=Math.floor(i/2)/count;
  return t===1?entry:source.map((x,j)=>x+(entry[j]-x)*t);
 }).flat();
}
export function mountSolarBeam(T){
 const group=new T.Group();group.name='Solar scattering cues (illustrative)';
 const u={
  axis:{value:new T.Vector3()},origin:{value:new T.Vector3()},entrance:{value:new T.Vector3()},
  worldPerPixel:{value:1},ratio:{value:1},time:{value:0},crop:{value:0}
 };
 const material=(vertexShader,fragmentShader)=>new T.ShaderMaterial({
  uniforms:u,vertexShader,fragmentShader,transparent:true,blending:T.AdditiveBlending,
  depthWrite:false,depthTest:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false
 });
 const ribbonGeo=new T.PlaneGeometry(1,1,subdivisions,1);
 // Interleaved pairs share the centerline, expanded sideways in the vertex shader.
 const buffer=new T.Float32BufferAttribute(new Float32Array((subdivisions+1)*6),3);
 ribbonGeo.setAttribute('position',buffer);
 ribbonGeo.setAttribute('uv',new T.Float32BufferAttribute(
  Array.from({length:buffer.count},(_,i)=>[Math.floor(i/2)/subdivisions,i%2]).flat(),2));
 const indexes=Array.from({length:subdivisions},(_,i)=>[2*i,2*i+2,2*i+1,2*i+1,2*i+2,2*i+3]).flat();
 ribbonGeo.setIndex(indexes);
 const ribbon=new T.Mesh(ribbonGeo,material(ribbonVertex,ribbonFragment));
 const particleGeo=new T.BufferGeometry();
 const maxParticles=264;
 particleGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(3*maxParticles),3));
 // Deterministic (does not resample while paused, scrubbing or changing phase).
 const hash=n=>{const k=Math.sin(n*127.1+311.7)*43758.5453;return k-Math.floor(k);};
 const seed=Array.from({length:maxParticles},(_,i)=>[
  hash(i+1),hash(i+301),hash(i+602),i%3===0?1:0]).flat();
 particleGeo.setAttribute('seed',new T.Float32BufferAttribute(seed,4));
 const dust=new T.Points(particleGeo,material(particleVertex,particleFragment));
 const spot=new T.Mesh(new T.PlaneGeometry(),material(spotVertex,spotFragment));
 // Glass draws first (opaque), then the ray, motes and entrance bloom.
 for(const [i,obj] of [ribbon,dust,spot].entries()){
  obj.frustumCulled=false;obj.renderOrder=i+10;group.add(obj);
 }
 return {
  group,
  setAxis(source,entry){
   u.origin.value.set(...source);u.entrance.value.set(...entry);
   u.axis.value.subVectors(u.entrance.value,u.origin.value).normalize();
   buffer.array.set(ribbonPositions(source,entry));buffer.needsUpdate=true;
  },
  endpoint(out){return out.fromBufferAttribute(buffer,buffer.count-1);},
  frame(camera,w,h,dpr,crop){
   u.worldPerPixel.value=2*Math.tan(camera.fov*Math.PI/360)/h;
   u.ratio.value=dpr;u.crop.value=crop;
   particleGeo.setDrawRange(0,w/h<.82?132:maxParticles);
  },
  animate(t){u.time.value=t;},
  dispose(){for(const obj of [ribbon,dust,spot]){obj.geometry.dispose();obj.material.dispose();}}
 };
}
