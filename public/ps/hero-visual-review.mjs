export function reviewCamera(aspect){
 // 36% of height at the baseline; never let the disk consume the narrow sides.
 return {depth:Math.max(7.27,3.08/aspect),y:-1.39,horizon:.625};
}
export function makeLunarHaze(T){
 const m=new T.ShaderMaterial({uniforms:{gain:{value:0},lit:{value:0}},
  vertexShader:`varying vec2 p;void main(){p=(uv*2.-1.)*2.85;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p;uniform float gain,lit;
  void main(){
   float r=length(p),r2=dot(p,p);
   float lobe=.64+.36*clamp(p.x*lit,-1.,1.);
   float inner=exp(-max(0.,r-.85)*3.3)*lobe;
   float veil=exp(-r2*.61);
   float falloff=1.-smoothstep(2.07,2.80,r);
   float a=gain*falloff*(.21*inner+.064*veil);
   gl_FragColor=vec4(mix(vec3(.23,.37,.53),vec3(.45,.53,.63),inner),a);
  }`,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
 const mesh=new T.Mesh(new T.PlaneGeometry(5.7,5.7),m);
 mesh.name='Phase-weighted lunar scattered-light haze';mesh.frustumCulled=false;
 return mesh;
}
export function makeReviewWater(shader){
 return shader.replace('uniform float seaLevel;','uniform float seaLevel, tideVelocity;')
  .replace('vec2 uv=waterAnchor;','vec2 uv=waterAnchor; uv.y+=tideVelocity*.034*sin(uv.y*9.+uv.x*2.);')
  .replace('visual+=vec3(.045,.061,.074)*lunarPath*facet;',
   `visual+=vec3(.045,.061,.074)*lunarPath*facet;
    // Illustrative change in reflected streaks as water moves, not wind waves forced by the moon.
    float sheet=exp(-abs(waterWorld.x)*4.4)*exp(-path*.61);
    float streak=pow(.5+.5*sin(uv.y*19.+uv.x*4.-waveTime*1.5),6.);
    visual+=vec3(.031,.058,.081)*sheet*streak*abs(tideVelocity);`);
}
