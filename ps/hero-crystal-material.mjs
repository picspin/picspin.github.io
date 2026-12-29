// Perspective mesh port of lens-render's five-plane optical model.
// The existing mesh supplies depth/coverage; no extra scene, camera or framebuffer.
import {planes,glassIndex} from './lens-physics.mjs?v=hero3d-a1';
import {lunarSurfaceGLSL} from './hero-moon-material.mjs?v=moon2';
export const crystalHull=planes;
export const crystalIOR=glassIndex(535);
export const crystalVertex=`
varying vec3 localPoint;
void main(){
 localPoint=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const crystalOptics=`
uniform vec4 faces[5];
uniform vec3 eyeLocal;
uniform float glassIOR;
varying vec3 localPoint;
bool clipPrism(vec3 o,vec3 d,out float lo,out float hi,out int faceIn,out int faceOut){
 lo=-1.e6;hi=1.e6;faceIn=0;faceOut=0;
 for(int i=0;i<5;i++){
  float q=faces[i].w-dot(faces[i].xyz,o),u=dot(faces[i].xyz,d);
  if(abs(u)<.000001){if(q<-.00001)return false;continue;}
  float t=q/u;
  if(u<0.&&t>lo){lo=t;faceIn=i;}
  if(u>0.&&t<hi){hi=t;faceOut=i;}
 }
 return hi>=max(lo,0.);
}
float fresnel(float cosine){
 float f=(glassIOR-1.)/(glassIOR+1.);f*=f;
 return f+(1.-f)*pow(1.-clamp(cosine,0.,1.),5.);
}
float edgeGap(vec3 at,int activeFace){
 float gap=1.;
 for(int i=0;i<5;i++){if(i!=activeFace)gap=min(gap,abs(faces[i].w-dot(faces[i].xyz,at)));}
 return gap;
}
bool enterCrystal(out vec3 incident,out vec3 point,out vec3 normal,out vec3 inside,out int i){
 incident=normalize(localPoint-eyeLocal);float entry,leave;int j;
 if(!clipPrism(eyeLocal,incident,entry,leave,i,j))return false;
 point=eyeLocal+incident*entry;
 normal=faces[i].xyz;inside=refract(incident,normal,1./glassIOR);
 return true;
}
`;
export const crystalFrag=crystalOptics+lunarSurfaceGLSL+`
uniform mat4 crystalWorld;
vec3 posWorld(vec3 local){return (crystalWorld*vec4(local,1.)).xyz;}
vec3 dirWorld(vec3 local){return normalize(mat3(crystalWorld)*local);}
float moonDistance(vec3 o,vec3 d){
 float b=dot(o,d),det=b*b-dot(o,o)+1.;
 return det>0.?-b-sqrt(det):-1.;
}
vec3 environment(vec3 o,vec3 d){
 float m=moonDistance(o,d);
 float sea=d.y<-.0001?(-1.53-o.y)/d.y:-1.;
 if(m>.00035&&(sea<=0.||m<sea))return lunarSurface(normalize(o+d*m),.55);
 if(sea>.0003){
  vec3 w=o+sea*d;
  vec3 ray=reflect(d,vec3(0.,1.,0.));
  float mr=moonDistance(w,ray);
  float f=.02+.98*pow(1.-abs(d.y),5.);
  vec3 base=mix(vec3(.046,.071,.092),vec3(.016,.025,.04),exp(-sea*.14));
  if(mr>0.)base+=lunarSurface(normalize(w+mr*ray),.82)*(.32+.53*f);
  return base;
 }
 return vec3(.035,.052,.088);
}
vec3 studio(vec3 reflected){
 // Small photographic softboxes carry over the original renderer's stylized
 // highlights. The broad reflection/transmission still comes from the Moon.
 vec3 d=dirWorld(reflected);
 float key=pow(max(0.,dot(d,sun)),26.);
 float strip=(1.-smoothstep(.015,.095,abs(reflected.y+.39*reflected.x+.08)))
  *smoothstep(-.58,.24,reflected.z);
 float fill=pow(max(0.,dot(reflected,normalize(vec3(.55,-.62,.59)))),13.);
 return vec3(.90,.94,1.)*(.25*key+.087*strip+.105*fill);
}
void main(){
 vec3 incoming,hit,n,inside;int faceIn;
 if(!enterCrystal(incoming,hit,n,inside,faceIn))discard;
 vec3 reflected=reflect(incoming,n);
 float f=fresnel(dot(-incoming,n)),near=edgeGap(hit,faceIn);
 vec3 envReflect=environment(posWorld(hit)+.00037*dirWorld(reflected),dirWorld(reflected));
 vec3 result=f*envReflect+studio(reflected)*(.42+.58*f);
 vec3 direct=dirWorld(incoming),background=environment(posWorld(hit)+.00037*direct,direct);
 vec3 point=hit,ray=inside;float power=1.-f,totalTravel=0.,rearEdges=0.;
 // The first exit can totally internally reflect. Continue on the exact
 // reflected ray for two further interfaces, with a bounded mobile cost.
 for(int bounce=0;bounce<3;bounce++){
  vec3 start=point+.00005*ray;
  float lo,travel;int i,j;
  if(!clipPrism(start,ray,lo,travel,i,j))break;
  point=start+ray*travel;totalTravel+=travel;
  vec3 back=faces[j].xyz;
  vec3 through=refract(ray,-back,glassIOR);
  float exitF=fresnel(dot(ray,back));
  float rear=edgeGap(point,j);
  rearEdges+=exp(-rear*65.)*power*(.58+.42*exitF);
  if(dot(through,through)>.01){
   vec3 d=dirWorld(through);
   vec3 absorption=exp(-totalTravel*vec3(.39,.32,.29));
   vec3 below=environment(posWorld(point)+.00037*d,d);
   result+=power*(1.-exitF)*below*absorption;
   power*=exitF;
   if(power<.022)break;
  }
  ray=reflect(ray,-back);
 }
 // Edge terms sit on the true hull; they are not an outline sprite.
 float thin=exp(-near*99.),rim=exp(-max(0.,near-.009)*41.);
 float faceLight=max(0.,dot(dirWorld(n),sun));
 result+=vec3(.84,.91,.98)*thin*(.39+.26*faceLight);
 result+=vec3(.25,.31,.37)*rim*(.16+.14*f);
 result+=vec3(.54,.65,.77)*rearEdges*.15;
 result+=vec3(.016,.023,.031)*(1.-exp(-totalTravel));
 gl_FragColor=vec4(clamp(mix(result,background,.19),0.,1.),1.);
}
`;
export const crystalPathFrag=crystalOptics+`
uniform vec3 beamEntry;
uniform vec3 beamExit[7];
uniform float pathGain;

float segmentGap(vec3 p,vec3 q,vec3 a,vec3 b){
 vec3 v=q-p,w=b-a,r=p-a;
 float vv=dot(v,v),ww=dot(w,w),vw=dot(v,w),vr=dot(v,r),wr=dot(w,r);
 float det=vv*ww-vw*vw;
 float s=det>1.e-9?clamp((vw*wr-vr*ww)/det,0.,1.):0.;
 float t=clamp((vw*s+wr)/max(ww,1.e-9),0.,1.);
 s=clamp((vw*t-vr)/max(vv,1.e-9),0.,1.);
 return length(r+v*s-w*t);
}
void main(){
 vec3 incident,hit,n,inside;int i,j;
 if(!enterCrystal(incident,hit,n,inside,i))discard;
 vec3 start=hit+.00005*inside;
 float lo,travel;
 if(!clipPrism(start,inside,lo,travel,i,j))discard;
 vec3 end=start+travel*inside;
 // A restrained unwarped tracer marks the exact segment for the teaching
 // view, so the entrance and exit meet the external beams. The fainter
 // secondary image is its appearance through the refracting face.
 vec3 lineStart=hit+.00005*incident;
 float directLength;
 if(!clipPrism(lineStart,incident,lo,directLength,i,j))discard;
 vec3 lineEnd=lineStart+directLength*incident;
 float core=0.,halo=0.,ghost=0.;
 for(int k=0;k<7;k++){
  float d=segmentGap(lineStart,lineEnd,beamEntry,beamExit[k]);
  float bent=segmentGap(start,end,beamEntry,beamExit[k]);
  core+=exp(-d*d/.000073)/7.;
  halo+=exp(-d*d/.00077)/7.;
  ghost+=exp(-bent*bent/.000085)/7.;
 }
 float alpha=pathGain*(1.-fresnel(dot(-incident,n)))*(.89*core+.24*halo+.115*ghost);
 gl_FragColor=vec4(vec3(1.,.94,.83),min(alpha,.96));
}
`;

export function mountCrystal(T,shape,lunar){
 const common={
  faces:{value:crystalHull.map(f=>new T.Vector4(...f))},
  glassIOR:{value:crystalIOR},eyeLocal:{value:new T.Vector3()}
 };
 const mesh=new T.Mesh(shape,new T.ShaderMaterial({
  uniforms:{...lunar,...common,crystalWorld:{value:new T.Matrix4()}},
  vertexShader:crystalVertex,fragmentShader:crystalFrag,toneMapped:false
 }));
 mesh.name='Lunar crystal';
 mesh.material.uniforms.crystalWorld.value=mesh.matrixWorld;
 const pathUniforms={...common,beamEntry:{value:new T.Vector3()},beamExit:{value:Array.from({length:7},()=>new T.Vector3())},pathGain:{value:0}};
 const path=new T.Mesh(shape,new T.ShaderMaterial({
  uniforms:pathUniforms,vertexShader:crystalVertex,fragmentShader:crystalPathFrag,
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
 }));
 path.name='Visible refracted beam inside the crystal';path.renderOrder=4;
 return {
  mesh,path,
  setRays(station){pathUniforms.beamEntry.value.fromArray(station.entryLocal);station.rays.forEach((r,i)=>pathUniforms.beamExit.value[i].fromArray(r.exitLocal));},
  frame(camera,amount){mesh.worldToLocal(common.eyeLocal.value.copy(camera.position));pathUniforms.pathGain.value=amount;path.visible=amount>.001;},
  dispose(){mesh.material.dispose();path.material.dispose();shape.dispose();}
 };
}
