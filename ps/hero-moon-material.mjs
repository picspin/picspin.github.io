// Use the default lunar renderer's display-referred albedo and photometry. This
// shader writes encoded sRGB to match Canvas2D's ImageData, not scene-linear RGB.

const tau=Math.PI*2;
export function moonBasis({lon=0,lat=0}={},orbitTilt=Math.atan2(1.448,7.17)){
 const a=lon*tau/360,b=lat*tau/360+orbitTilt;
 return [Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b)];
}
export function moonCoordinates([x,y,z],[ca,sa,cb,sb]){
 const vert=y*cb+z*sb,depth=z*cb-y*sb,east=x*ca+depth*sa,forward=depth*ca-x*sa;
 const u=(((Math.atan2(east,forward)/tau+.5)%1)+1)%1;
 return [u,.5+Math.asin(Math.max(-1,Math.min(1,vert)))/Math.PI];
}

export async function prepareMoonTexture(T){
 const fallback=new T.DataTexture(new Uint8Array([140,140,140,255]),1,1);
 fallback.needsUpdate=true;
 let loaded;
 try{
  // In normal use this resolves before the first 3D frame. Don't strand the
  // optics when a cached script works but the image is blocked or unavailable.
  loaded=await new Promise((resolve,reject)=>{
   let pastDeadline=false;
   const deadline=setTimeout(()=>{pastDeadline=true;reject(new Error('Lunar albedo timed out'));},4000);
   new T.TextureLoader().load(new URL('./lunar-world.webp',import.meta.url).href,tex=>{
    clearTimeout(deadline);
    if(pastDeadline)tex.dispose();else resolve(tex);
   },undefined,err=>{clearTimeout(deadline);reject(err);});
  });
 }catch{return {texture:fallback,textured:false};}
 fallback.dispose();
 loaded.colorSpace=T.NoColorSpace;
 loaded.wrapS=T.RepeatWrapping;loaded.wrapT=T.ClampToEdgeWrapping;
 loaded.minFilter=T.LinearMipmapLinearFilter;loaded.magFilter=T.LinearFilter;
 return {texture:loaded,textured:true};
}

// Two slope channels baked once from seeded crater bowls and imperfect rims.
// Map domain is the tangent patch around the station; this is not surveyed relief.
export function makeCraterRelief(size=512){
 const radius=.47,spatial=2*radius/size;
 const sx=new Float32Array(size*size),sy=new Float32Array(size*size);
 let seed=63031;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<176;i++){
  const extent=radius*(i<52?.83:1),cx=(rand()*2-1)*extent,cy=(rand()*2-1)*extent;
  const r=i<52?.013+.030*rand()**2.2:.0038+.013*rand()**1.8;
  const depth=(i<52?.126:.090)*(.43+.57*rand()),angle=rand()*Math.PI*2;
  const ax=Math.cos(angle),ay=Math.sin(angle),bound=r*1.55;
  const lo=(x)=>Math.max(0,Math.floor((x-bound+radius)/spatial));
  const hi=(x)=>Math.min(size-1,Math.ceil((x+bound+radius)/spatial));
  for(let y=lo(cy);y<=hi(cy);y++)for(let x=lo(cx);x<=hi(cx);x++){
   const dx=(x+.5)*spatial-radius-cx,dy=(y+.5)*spatial-radius-cy,d=Math.hypot(dx,dy);
   if(d<1e-7||d>=bound)continue;
   const ux=dx/d,uy=dy/d,cu=ux*ax+uy*ay,su=uy*ax-ux*ay;
   const lopsided=1+.067*(4*cu*cu*cu-3*cu)+.043*(2*su*cu);
   const q=d/(r*lopsided),u=(q-.94)/.148;
   const bowl=2.55*q*Math.max(0,1-q*q),rim=-1.22*u*Math.exp(-u*u);
   const f=depth*(bowl+rim)*(.80+.19*cu+.06*su);
   sx[y*size+x]+=ux*f;sy[y*size+x]+=uy*f;
  }
 }
 const pixels=new Uint8Array(size*size*4);
 for(let i=0,j=0;i<sx.length;i++,j+=4){
  pixels[j]=Math.round(127.5+127.5*Math.max(-1,Math.min(1,4*sx[i])));
  pixels[j+1]=Math.round(127.5+127.5*Math.max(-1,Math.min(1,4*sy[i])));
  pixels[j+2]=128;pixels[j+3]=255;
 }
 return pixels;
}
export function prepareReliefTexture(T){
 const size=512,tex=new T.DataTexture(makeCraterRelief(size),size,size);
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
 tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}

export const moonVertex='varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}';
export const lunarSurfaceGLSL=`
uniform vec3 sun;
uniform sampler2D lunarAlbedo,reliefMap;
uniform vec4 libration;
uniform float altitude;
uniform vec3 groundNorth,groundEast,groundNormal;
const float PI=3.141592653589793;

float lunarAlbedoAt(vec3 n,float lod){
 vec4 r=libration;
 float y=n.y*r.z+n.z*r.w, z=n.z*r.z-n.y*r.w;
 float x=n.x*r.x+z*r.y, depth=z*r.x-n.x*r.y;
 vec2 uv=vec2(.5+atan(x,depth)/(2.*PI),.5+asin(clamp(y,-1.,1.))/PI);
 if(lod>=0.)return textureLod(lunarAlbedo,uv,lod).r;
 // Many camera directions cross the longitude seam during a descent. Use the
 // shortest wrapped gradients, so anisotropic sampling doesn't blur a stripe.
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
 return textureGrad(lunarAlbedo,uv,dx,dy).r;
}

vec3 lunarSurface(vec3 n,float lod){
 float albedo=lunarAlbedoAt(n,lod);
 float ground=smoothstep(.856,.979,dot(n,groundNormal));
 float detail=ground*(1.-smoothstep(.125,.31,altitude));
 vec3 shaped=n;
 if(detail>.002){
  vec2 map=vec2(dot(n,groundEast),dot(n,groundNorth));
  float patchWeight=1.-smoothstep(.36,.46,max(abs(map.x),abs(map.y)));
  vec2 slope=(textureLod(reliefMap,map/.94+.5,.0).rg*2.-1.)*.25;
  vec3 perturb=slope.x*groundEast+slope.y*groundNorth;
  shaped=normalize(n-patchWeight*detail*(perturb-dot(perturb,n)*n));
 }
 float L=max(0.,dot(shaped,sun));
 float value=(.45*albedo+64./255.)*(.081+1.13*sqrt(L));
 return clamp(value*vec3(.92,.98,1.04),0.,1.);
}`;

export const moonFrag=lunarSurfaceGLSL+`
varying vec3 wp;
void main(){gl_FragColor=vec4(lunarSurface(normalize(wp),-1.),1.);}`;

export const waterFrag=lunarSurfaceGLSL+`
varying vec3 wp;
void main(){
 vec3 glance=normalize(wp-cameraPosition);
 vec3 ray=reflect(glance,vec3(0.,1.,0.));
 float b=dot(wp,ray),det=b*b-dot(wp,wp)+1.;
 float near=-b-sqrt(max(det,0.));
 float fres=.02+.98*pow(1.-abs(glance.y),5.);
 vec3 base=mix(vec3(.046,.071,.092),vec3(.016,.025,.04),exp(-distance(wp,cameraPosition)*.14));
 if(det>0.&&near>0.)base+=lunarSurface(normalize(wp+near*ray),.82)*(.32+.53*fres);
 gl_FragColor=vec4(base,1.);
}`;
