export function mountShore(T,sea,base){
 const material=new T.ShaderMaterial({
  uniforms:{seaLevel:sea.seaLevel,low:{value:base-.035},high:{value:base+.035}},
  vertexShader:`varying vec3 world;varying vec2 local;
   void main(){local=position.xz; vec4 p=modelMatrix*vec4(position,1.);
    p.y+=position.z*.085-.025*pow(abs(position.x)*2.,2.)+
      .0032*sin(position.z*27.+position.x*12.);
    world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
   }`,
  fragmentShader:`uniform float seaLevel,low,high;varying vec3 world;varying vec2 local;
   void main(){
    if(dot(local*vec2(2.03,1.98),local*vec2(2.03,1.98))>1.)discard;
    float grain=sin(world.x*426.+sin(world.z*399.))*sin(world.z*568.);
    float wet=1.-smoothstep(high-.003,high+.005,world.y);
    float edge=1.-smoothstep(.001,.006,abs(world.y-seaLevel));
    float band=(1.-smoothstep(.001,.0028,abs(world.y-high)))+(1.-smoothstep(.001,.0028,abs(world.y-low)));
    vec3 dark=vec3(.105,.122,.129),sand=vec3(.252,.235,.198);
    vec3 color=mix(sand,dark,wet)+.025*grain+edge*vec3(.13,.17,.17)+band*vec3(.047,.052,.047);
    gl_FragColor=vec4(color,1.);
   }`,toneMapped:false});
 const ground=new T.Mesh(new T.PlaneGeometry(1,1,30,32).rotateX(-Math.PI/2),material);
 ground.name='Six-degree intertidal shore';
 const halo=new T.Mesh(new T.PlaneGeometry(4.2,4.2),new T.ShaderMaterial({
  uniforms:{gain:{value:0}},transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float gain;varying vec2 q;void main(){
    float r=length(q),a=(.68*exp(-9.*r*r)+.32*exp(-4.*r*r))*(1.-smoothstep(.66,1.,r));
    gl_FragColor=vec4(.28,.40,.58,a*gain);
  }`}));
 halo.name='Moon halo';halo.frustumCulled=false;
 return {ground,halo,levels(lo,hi){material.uniforms.low.value=lo;material.uniforms.high.value=hi;},
  place(depth,aspect,fov){
   const h=.65,w=h*Math.tan(fov*Math.PI/360)*aspect;
   ground.position.set(-.76*w,base+.005,depth-h);
   ground.scale.set(Math.max(.15,.94*w),1,.81);
   return {x:-.76*w,z:depth-.61,width:Math.max(.055,.29*w)};
  }};
}
