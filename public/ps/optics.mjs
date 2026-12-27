const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const prefersReduce = matchMedia('(prefers-reduced-motion: reduce)');
const chinese = () => document.documentElement.lang.startsWith('zh');
const say = (en, zh) => chinese() ? zh : en;
const html = document.documentElement;
const stage = $('.prism-hero');
const canvas = $('#prism-flow');
const ctx = canvas.getContext('2d', {alpha:true});
const toggle = $('#light-motion');
const optics = $('.optics');
let manual = false;
try {manual=localStorage.getItem('pic-spin-optics-off') === '1'} catch {}
const quiet = () => manual || prefersReduce.matches;
let onScreen = true, frame=0, prev=0, width=0, height=0, tracks=[], gust=0, pointer=0;
const alphabet = ['0','1','+','−','φ','·'];
function size(){
  const box=stage.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,1.5);
  width=box.width; height=box.height;
  canvas.width=Math.max(1,Math.round(width*dpr)); canvas.height=Math.max(1,Math.round(height*dpr));
  ctx?.setTransform(dpr,0,0,dpr,0,0);
  tracks=Array.from({length:Math.ceil(width/28)},(_,i)=>({x:14+i*28,y:(i*51+(i%7)*33)%Math.max(height,1),speed:25+i%5*4}));
}
function paint(t){
  frame=0;
  if(quiet()||!onScreen||document.hidden||!ctx) return;
  if(!prev||t-prev>=31){
    const dt=prev?Math.min(.075,(t-prev)/1000):.033; prev=t;
    ctx.clearRect(0,0,width,height);ctx.font='12px ui-monospace, monospace';ctx.textAlign='center';
    tracks.forEach((col,i)=>{
      const near=Math.exp(-(((col.x-pointer)/100)**2)/2);
      col.y=(col.y+dt*(col.speed+gust*near*80))%(height+124);
      for(let j=0;j<7;j++){
        const y=col.y-j*17; if(y<0||y>height)continue;
        const light=(7-j)/7;
        ctx.fillStyle='rgba('+ (j===0?'139,243,226':'82,163,201') +','+(.12+.58*light)+')';
        ctx.fillText(alphabet[((Math.floor(col.y/17)+3*i+j)%alphabet.length)],col.x,y);
      }
    }); gust*=Math.pow(.07,dt);
  }
  frame=requestAnimationFrame(paint);
}
function running(){
  if(!frame&&ctx&&!quiet()&&onScreen&&!document.hidden) frame=requestAnimationFrame(paint);
}
function halt(){
  if(frame)cancelAnimationFrame(frame); frame=prev=0;
}
function sync(){
  html.toggleAttribute('data-prism-quiet',quiet());
  toggle.setAttribute('aria-pressed',String(!quiet()));
  const state=$('.motion-state',toggle);
  state.textContent=quiet()?say('OFF','关'):say('ON','开');
  if(quiet()){halt();ctx?.clearRect(0,0,width,height);stopAtlas();}else running();
}
const state=document.createElement('span');state.className='motion-state';state.setAttribute('aria-hidden','true');toggle.append(state);
toggle.addEventListener('click',()=>{manual=!manual;try{localStorage.setItem('pic-spin-optics-off',manual?'1':'0')}catch{}sync()});
prefersReduce.addEventListener('change',sync);
if('ResizeObserver' in window)new ResizeObserver(size).observe(stage);else addEventListener('resize',size,{passive:true});
if('IntersectionObserver' in window)new IntersectionObserver(([e])=>{onScreen=e.isIntersecting;if(onScreen)running();else halt()}).observe(stage);
document.addEventListener('visibilitychange',()=>{if(document.hidden){halt();stopAtlas()}else running()});
stage.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;pointer=e.clientX-stage.getBoundingClientRect().left;gust=Math.min(1.4,gust+.19)},{passive:true});
const rays=$$('[data-ray]',optics);
const links=$$('[data-channel]',optics);
const route=(id)=>{optics.toggleAttribute('data-active',!!id);rays.forEach(r=>r.classList.toggle('beam-hot',r.dataset.ray===id))};
for(const a of links){
  const id=a.dataset.channel, target=$(a.hash);
  a.addEventListener('pointerenter',()=>route(id));
  a.addEventListener('pointerleave',()=>route(a===document.activeElement?id:null));
  a.addEventListener('focus',()=>route(id));
  a.addEventListener('blur',()=>route(null));
  a.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0)return;
    e.preventDefault(); if(location.hash!==a.hash)history.pushState(null,'',a.hash);
    links.forEach(n=>n===a?n.setAttribute('aria-current','location'):n.removeAttribute('aria-current'));
    target.focus({preventScroll:true});
    target.scrollIntoView({behavior:quiet()?'instant':'smooth'});
    target.classList.remove('spark');
    if(!quiet()){requestAnimationFrame(()=>{target.classList.add('spark');setTimeout(()=>target.classList.remove('spark'),1400)})}
  });
}
const map=$('#life-map'), stamp=$('#atlas-stamp'), scrub=$('#atlas-time'), play=$('#atlas-play');
const stops=$$('[data-place]',map), arcs=$$('.atlas-arcs path',map), order=[0,1,2,3,4,6,5];
let pos=0, timer=0;
const initial=()=>say('Tap a light to explore','点亮地图，探索旅居片段');
function labelNow(){
 const active=stops.find(el=>+el.dataset.place===order[pos-1]);
 stamp.textContent=active?(chinese()?active.dataset.placeZh:active.dataset.placeEn):initial();
 stops.forEach(el=>{el.setAttribute('aria-label',chinese()?el.dataset.placeZh:el.dataset.placeEn)});
 scrub.setAttribute('aria-valuetext',stamp.textContent);
 play.setAttribute('aria-label',timer?say('Pause atlas','暂停旅居动效'):say('Play atlas','播放旅居动效'));
}
function show(i){
 pos=i;scrub.value=String(i);const key=order[i-1];
 stops.forEach(el=>el.querySelector('[data-city-dot]').toggleAttribute('data-selected',+el.dataset.place===key));
 arcs.forEach(el=>el.toggleAttribute('data-lit',+el.dataset.to===key||+el.dataset.from===key));
 labelNow();
}
function stopAtlas(){
 if(!timer)return;clearInterval(timer);timer=0;
 play.setAttribute('aria-pressed','false');play.textContent='▶';labelNow();
}
function startAtlas(){
 if(quiet()){show(pos>=order.length?1:pos+1);return}
 if(pos===0||pos>=order.length)show(1);
 timer=setInterval(()=>{if(pos>=order.length)stopAtlas();else show(pos+1)},1850);
 play.setAttribute('aria-pressed','true');play.textContent='Ⅱ';labelNow();
}
play.addEventListener('click',()=>timer?stopAtlas():startAtlas());
scrub.addEventListener('input',()=>{stopAtlas();show(+scrub.value)});
stops.forEach(el=>{
 const pick=()=>{stopAtlas();show(1+order.indexOf(+el.dataset.place))};
 el.addEventListener('click',pick);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick()}});
});
if('IntersectionObserver' in window){
 const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting&&!quiet()&&pos===0){observer.disconnect();startAtlas()}},{threshold:.55});
 observer.observe(map);
}
$('#copy-wechat').addEventListener('click',async()=>{
 const status=$('#wechat-status');
 try{await navigator.clipboard.writeText('Hilbert-Hotel');status.textContent=say('Copied','已复制')}
 catch{status.textContent=say('Search: Hilbert-Hotel','请搜索：Hilbert-Hotel')}
});
new MutationObserver(()=>{labelNow();sync()}).observe(html,{attributes:true,attributeFilter:['lang']});
if(!quiet())stage.setAttribute('data-play','');
setTimeout(()=>stage.removeAttribute('data-play'),2000);
size();sync();show(0);
const ask=$('.ask-panel');
if(ask)import('./portfolio-chat.mjs').then(m=>m.mountPortfolioChat(ask)).catch(()=>{});
