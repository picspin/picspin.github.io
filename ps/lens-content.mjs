const $=(s,root=document)=>root.querySelector(s);
const $$=(s,root=document)=>[...root.querySelectorAll(s)];
const html=document.documentElement;
const chinese=()=>html.lang.startsWith('zh');
const say=(en,zh)=>chinese()?zh:en;
const quiet=()=>html.hasAttribute('data-prism-quiet')||matchMedia('(prefers-reduced-motion: reduce)').matches;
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
new MutationObserver(()=>{labelNow();if(quiet())stopAtlas()}).observe(html,{attributes:true,attributeFilter:['lang','data-prism-quiet']});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAtlas()});
document.addEventListener('lens:closed',e=>{if(e.detail==='about')stopAtlas()});
show(0);
const ask=$('.ask-panel');
if(ask)import('./portfolio-chat.mjs').then(m=>m.mountPortfolioChat(ask)).catch(()=>{});
