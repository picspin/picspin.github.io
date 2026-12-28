// Visualizations share ray geometry: phase fronts and discrete detector events are
// complementary teaching models, not simultaneous measurements of one photon.
export function installLightLab({stage, ports, wavelengths, quiet, say, select, highlight}){
 const $=(s,root=document)=>root.querySelector(s);
 const make=(tag,cn)=>{const node=document.createElement(tag);node.className=cn;return node};
 const matrix=make('canvas','lab-matrix');matrix.setAttribute('aria-hidden','true');
 const bench=make('div','optic-bench');bench.setAttribute('aria-hidden','true');
 for(const c of ['bench-floor','lens-foot','lens-post','lens-grip','lens-clamp'])bench.append(make('i',c));
 stage.prepend(bench);stage.prepend(matrix);
 const sampling=make('canvas','light-samples');sampling.setAttribute('aria-hidden','true');stage.append(sampling);
 const bg=matrix.getContext('2d'), fg=sampling.getContext('2d');
 const caption=$('.lens-caption',stage);
 const hint=$('.lens-caption>span',stage);
 hint.dataset.en='Drag glass · tap spectrum';hint.dataset.zh='拖动玻璃 · 点击光谱';
 const scale=$('.lens-scale',stage);
 scale.dataset.en='Dispersion enlarged · illustrative phase and detections';
 scale.dataset.zh='色散角放大 · 相位与探测事件为示意';
 function tag(button,en,zh){button.dataset.en=en;button.dataset.zh=zh;}
 const sw=make('div','optical-switch');
 for(const [key,en,zh] of [['wave','Wave','波动'],['particle','Photon','光子']]){
  const b=make('button','mode-key');b.type='button';b.dataset.mode=key;tag(b,en,zh);sw.append(b);
 }
 const matrixKey=make('button','matrix-key');matrixKey.type='button';tag(matrixKey,'Matrix','矩阵');sw.append(matrixKey);
 caption.append(sw);
 const detector=make('button','spectral-detector');detector.type='button';detector.setAttribute('aria-expanded','false');detector.setAttribute('aria-controls','spectrum-loupe');
 detector.innerHTML='<svg viewBox="0 0 18 24" aria-hidden="true"><path d="M12 1H4v22h8M6 5h2m-2 7h4m-4 7h2" fill="none" stroke="currentColor" stroke-width="1"/></svg>';
 stage.append(detector);
 const loupe=make('div','spectrum-loupe');loupe.id='spectrum-loupe';loupe.hidden=true;
 const tab=make('nav','spectrum-options');loupe.append(tab);
 wavelengths.forEach((nm,i)=>{
  const a=make('button','spectral-option');a.type='button';a.style.setProperty('--beam','var(--wave-'+i+')');
  const color=make('i','option-color'),label=$('.port-label',ports[i]).cloneNode(true),unit=make('small','option-nm');
  label.className='option-name';unit.textContent=nm+' nm';a.append(color,label,unit);tab.append(a);
  a.addEventListener('click',()=>select(i));a.addEventListener('focus',()=>highlight(i));a.addEventListener('pointerenter',()=>highlight(i));
 });
 stage.append(loupe);
 let mode='wave', background=true,data=null,last=0,elapsed=0,frame=0,onScreen=true,px=-1,gust=0,pending=false,columns=[];
 try{background=localStorage.getItem('pic-spin-matrix')!=='0';mode=localStorage.getItem('pic-spin-observation')==='particle'?'particle':'wave'}catch{}
 const palette=['#ff7879','#ffab67','#ffde83','#a7f2a6','#71e4e0','#8db5ff','#c297fc'];
 const glyphs='01+−·';
 function sizeCanvas(c,ctx){
  if(!ctx||!data)return;
  const d=Math.min(devicePixelRatio||1,1.5),w=Math.max(1,Math.round(data.w*d)),h=Math.max(1,Math.round(data.h*d));
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;ctx.setTransform(d,0,0,d,0,0)}
 }
 function update(model){
  const resized=!data||data.w!==model.w||data.h!==model.h;data=model;
  sizeCanvas(matrix,bg);sizeCanvas(sampling,fg);
  if(resized)columns=Array.from({length:Math.ceil(data.w/27)},(_,i)=>({x:i*27+8,y:((i*83+13)%Math.max(data.h,1)),v:19+i%6*4}));
  const first=model.targets[0],last=model.targets.at(-1);if(!first||!last)return;
  detector.style.setProperty('--detect-x',first[0]+15+'px');
  detector.style.setProperty('--detect-y',((first[1]+last[1])/2)+'px');
  detector.style.setProperty('--detect-h',Math.max(46,last[1]-first[1]+24)+'px');
  draw(0);start();
 }
 function matrixFrame(dt){
  if(!bg)return;
  const {w,h}=data;bg.clearRect(0,0,w,h);
  if(!background||quiet())return;
  bg.font='11px ui-monospace, monospace';bg.textAlign='center';
  for(const [i,c] of columns.entries()){
   const push=Math.exp(-((c.x-px)*(c.x-px))/8200)*gust*93;
   c.y=(c.y+(c.v+push)*dt)%(h+176);
   for(let j=0;j<(i%5===0?13:8);j++){
    const y=c.y-j*14;if(y<0||y>h)continue;
    const far=.67+.33*Math.min(1,Math.abs(c.x-w/2)/(w*.35)+Math.abs(y-h/2)/(h*.34));
    const a=Math.min(.54,(j===0?.45:(.025+.21*(1-j/14)))*far);
    bg.fillStyle='rgba(105,220,170,'+a+')';
    bg.fillText(glyphs[(Math.floor(c.y/14)+i*3+j)%glyphs.length],c.x,y);
   }
  }
  gust*=Math.pow(.026,dt);
 }
 function mark(a,b,step,phase,color,amp){
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<4)return;
  const ux=dx/l,uy=dy/l;
  fg.lineWidth=.9;
  for(let x=phase%step;x<l;x+=step){
   if(x<2)continue;
   const t=x/l, x0=a[0]+ux*x,y0=a[1]+uy*x;
   fg.strokeStyle=color;fg.globalAlpha=Math.min(1,Math.sin(Math.PI*t)*3)*amp;
   fg.beginPath();fg.moveTo(x0-uy*3,y0+ux*3);fg.lineTo(x0+uy*3,y0-ux*3);fg.stroke();
  }
  fg.globalAlpha=1;
 }
 function glow(x,y,r,c,a){
  fg.fillStyle=c;fg.shadowColor=c;fg.shadowBlur=r*3;fg.globalAlpha=a;
  fg.beginPath();fg.arc(x,y,r,0,Math.PI*2);fg.fill();fg.shadowBlur=0;fg.globalAlpha=1;
 }
 function draw(dt){
  if(!data)return;
  matrixFrame(dt);if(!fg)return;
  const {w,h,start,input,insideExit,results,targets}=data;
  fg.clearRect(0,0,w,h);if(quiet())return;
  if(mode==='wave'){
   mark(start,input,19,elapsed*82,'#deedff',.55);
   mark(input,insideExit,19/(results[3]?.index||1.64),elapsed*82/(results[3]?.index||1.64),'#f5f4ee',.49);
   results.forEach(({exit},i)=>mark(exit,targets[i],19*wavelengths[i]/535,elapsed*82,palette[i],.30));
  }else{
   results.forEach(({exit,index},i)=>{
    const end=targets[i], offset=i*.173+(i%3)*.214;
    // Samples are an animated demonstration of discrete events; arbitrary time scale.
    const u=(elapsed*(.41+(i%3)*.017)+offset)%1;
    if(u<.46){
     const k=u/.46;glow(start[0]+(input[0]-start[0])*k,input[1],1.45,'#fff8e9',.81);
    }else if(u<.53){
     const q=(u-.46)/.07;const t=Math.pow(q,1+(index-1)*.36);
     glow(input[0]+(insideExit[0]-input[0])*t,input[1]+(insideExit[1]-input[1])*t,1.35,'#fff5df',.85);
    }else if(u<.94){
     const k=(u-.53)/.41;glow(exit[0]+(end[0]-exit[0])*k,exit[1]+(end[1]-exit[1])*k,1.65,palette[i],.92);
    }else{
     const a=Math.max(0,(1-u)/.06);glow(end[0],end[1],1+2*a,palette[i],a);
    }
   });
  }
 }
 function render(ts){
  frame=0;
  if(!onScreen||quiet()||document.hidden)return;
  if(!last||ts-last>=32){const d=last?Math.min(.07,(ts-last)/1000):.033;last=ts;elapsed+=d;draw(d);}
  frame=requestAnimationFrame(render);
 }
 function start(){if(!frame&&!quiet()&&onScreen&&!document.hidden&&(fg||bg))frame=requestAnimationFrame(render)}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=0;last=0}
 function dismiss(){pending=false;loupe.hidden=true;detector.setAttribute('aria-expanded','false')}
 function sync(){
  const chinese=document.documentElement.lang.startsWith('zh');
  stage.dataset.lightMode=mode;stage.toggleAttribute('data-matrix',background&&!quiet());
  for(const b of [...sw.children]){
   b.textContent=chinese?b.dataset.zh:b.dataset.en;
   b.setAttribute('aria-pressed',String(b===matrixKey?background:b.dataset.mode===mode));
  }
  hint.textContent=chinese?hint.dataset.zh:hint.dataset.en;
  scale.textContent=chinese?scale.dataset.zh:scale.dataset.en;
  detector.setAttribute('aria-label',say('Choose a wavelength at the detector','在探测屏选择波长'));
  tab.setAttribute('aria-label',say('Magnified spectrum','放大光谱'));
  $$('.option-name',loupe).forEach(n=>{n.textContent=chinese?n.dataset.zh:n.dataset.en});
  if(quiet())stop();
  draw(0); start();
 }
 const $$=(s,root=document)=>[...root.querySelectorAll(s)];
 detector.addEventListener('click',()=>{if(pending){dismiss();return}pending=true;loupe.hidden=false;detector.setAttribute('aria-expanded','true')});
 stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&pending){dismiss();detector.focus()}});
 sw.addEventListener('click',e=>{
  if(e.target===matrixKey){background=!background;try{localStorage.setItem('pic-spin-matrix',background?'1':'0')}catch{}}
  else if(e.target.dataset.mode){mode=e.target.dataset.mode;try{localStorage.setItem('pic-spin-observation',mode)}catch{}}
  sync();
 });
 stage.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;px=e.clientX-stage.getBoundingClientRect().left;gust=Math.min(1.4,gust+.19)},{passive:true});
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{onScreen=entry.isIntersecting;onScreen?start():stop()}).observe(stage);
 document.addEventListener('visibilitychange',()=>{document.hidden?stop():start()});
 sync();
 return {update,sync,dismiss};
}
