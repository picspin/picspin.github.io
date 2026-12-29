import {lunarSurfaceGLSL} from './hero-moon-material.mjs?v=moon2';

const lunarSolarRatio=.46;
// Equilibrium spring/neap envelope, not a prediction for a real coastline.
export function tidalRange(angle){
 if(!Number.isFinite(angle))return 1;
 const r=lunarSolarRatio;
 return Math.sqrt(1+r*r+2*r*Math.cos(2*angle))/(1+r);
}
// Wind swell persists at neap. Apply only a small artistic current modulation.
export const tidalWaveScale=angle=>.84+.16*tidalRange(angle);
const swell=`
uniform float waveTime,waveScale;
void wave(in vec2 x,in vec2 d,in float k,in float a,in float speed,in float phase,inout vec3 offset,inout vec2 slope){
 float p=k*dot(d,x)-speed*waveTime+phase;
 offset.xz+=.26*a*d*cos(p);offset.y+=a*sin(p);
 slope+=a*k*d*cos(p);
}
void waterWave(vec2 x,out vec3 offset,out vec2 slope){
 offset=vec3(0.);slope=vec2(0.);
 wave(x,vec2(.8,.6),3.4,.012,1.38,.4,offset,slope);
 wave(x,vec2(-.6,.8),5.1,.0055,1.64,2.1,offset,slope);
 wave(x,vec2(.28,-.96),8.2,.0028,2.08,4.1,offset,slope);
 wave(x,vec2(.96,.28),16.2,.00115,2.93,1.,offset,slope);
 offset*=waveScale;slope*=waveScale;
}`;
export const tidalWaterVertex=swell+`
varying vec3 waterWorld;
varying vec2 waterAnchor;
void main(){
 vec3 p=(modelMatrix*vec4(position,1.)).xyz;
 waterAnchor=p.xz;
 vec3 displacement=vec3(0.);vec2 slope=vec2(0.);
 wave(waterAnchor,vec2(.8,.6),3.4,.012,1.38,.4,displacement,slope);
 waterWorld=p+displacement*waveScale;
 gl_Position=projectionMatrix*viewMatrix*vec4(waterWorld,1.);
}`;
export const tidalWaterFragment=lunarSurfaceGLSL+swell+`
uniform float seaLevel;
varying vec3 waterWorld;
varying vec2 waterAnchor;
vec3 waterMoon(vec3 origin,vec3 ray){
 float b=dot(origin,ray),disc=b*b-dot(origin,origin)+1.;
 if(disc<=0.)return vec3(0.);
 float t=-b-sqrt(disc);
 if(t<=0.)return vec3(0.);
 vec3 moonColor=lunarSurface(normalize(origin+t*ray),.82);
 return pow(moonColor,vec3(2.2))*smoothstep(0.,.009,disc);
}
void main(){
 vec3 off;vec2 slope;waterWave(waterAnchor,off,slope);
 vec3 inc=normalize(waterWorld-cameraPosition);
 float path=distance(waterWorld,cameraPosition);
 float whisper=exp(-path*.08);
 // Capillary ripple normals break the reflected disk into a moving silver trail.
 vec2 uv=waterAnchor;
 float a=14.*uv.x+28.*uv.y-waveTime*4.4;
 float b=29.*uv.x-15.*uv.y-waveTime*3.7;
 slope+=vec2(.016*cos(a)+.010*cos(b),.031*cos(a)-.009*cos(b))*exp(-path*.38);
 vec3 normal=normalize(vec3(-slope.x*whisper,1.,-slope.y*whisper));
 bool below=!gl_FrontFacing;
 vec3 n=below?-normal:normal;
 float cosI=clamp(-dot(n,inc),0.,1.);
 float fres=.0204+.9796*pow(1.-cosI,5.);
 vec3 visual;
 if(below){
  vec3 transmitted=refract(inc,n,1.333);
  float window=step(.25,dot(transmitted,transmitted));
  vec3 blue=vec3(.016,.062,.096);
  vec3 through=window>.5?waterMoon(waterWorld,normalize(transmitted)):vec3(0.);
  float clearPath=exp(-path*.78);
  vec3 waterSky=vec3(.076,.205,.269)+pow(through,vec3(1./2.2))*.58;
  float cosT=sqrt(max(0.,1.-1.333*1.333*(1.-cosI*cosI)));
  float fs=(1.333*cosI-cosT)/max(.001,1.333*cosI+cosT);
  float fp=(cosI-1.333*cosT)/max(.001,cosI+1.333*cosT);
  visual=mix(blue,waterSky,window*(1.-.5*(fs*fs+fp*fp))*clearPath);
  visual+=vec3(.001,.018,.024)*(.5+.5*sin((slope.x+slope.y)*28.))*clearPath;
 }else{
  vec3 reflected=reflect(inc,n);
  vec3 base=mix(vec3(.026,.045,.062),vec3(.020,.035,.050),exp(-path*.18));
  vec3 moon=waterMoon(waterWorld,reflected);
  visual=pow(pow(base,vec3(2.2))+moon*fres*.65,vec3(1./2.2));
  float facet=pow(clamp(.5+slope.y*5.,0.,1.),2.4);
  visual+=vec3(.016,.033,.046)*whisper*facet;
  float lunarPath=exp(-abs(waterWorld.x)*8.)*exp(-path*.42)*clamp((1.+sun.z)*.5,.04,1.);
  visual+=vec3(.045,.061,.074)*lunarPath*facet;
 }
 gl_FragColor=vec4(clamp(visual,0.,1.),1.);
}`;
