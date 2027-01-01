import {entries,searchPortfolio} from './portfolio-kb.mjs';

export function mountPortfolioChat(root){
 if(root.dataset.spinReady)return;
 root.dataset.spinReady='1';
 const $=s=>root.querySelector(s),form=$('#ask-form'),input=$('#ask-input'),log=$('#ask-log'),clear=$('#ask-clear'),status=$('#ask-status'),send=form.querySelector('button[type="submit"]');
 const zh=()=>document.documentElement.lang.startsWith('zh');
 const say=(en,cn)=>zh()?cn:en;
 const endpoint=root.dataset.agentEndpoint||'';
 const avatar=(root.dataset.base||'')+'/ps/little-spin.svg';
 const lookup=id=>entries.find(row=>row[0]===id);
 let busy=false, history=[], quota=null;
 const phrase=()=>quota?say(quota.remaining+' of '+quota.limit+' replies left today',`今日剩余 ${quota.remaining}/${quota.limit} 次`):'';
 const note=$('#ask-service-note');
 function localize(){
  if(note)note.textContent=endpoint?say('Ask about public projects. Your message and recent replies are sent to Magpie. Please leave out private details.','可以问公开项目。当前问题和最近对话会发至 Magpie，请勿填写私密信息。'):say('Little Spin can look up public project notes. Live model chat is not connected on this page yet.','小自旋子可以查阅公开项目资料；此页面暂未接通模型对话。');
  if(!busy&&quota)status.textContent=phrase();
  input.placeholder=say('Ask about Flow-Image, MRQLab, or another project…','问问 Flow-Image、MRQLab 或其他项目…');
 }
 localize();new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 function bubble(text,side,sources=[]){
  const row=document.createElement('article');row.dataset.side=side;
  if(side==='site'){const icon=document.createElement('img');icon.src=avatar;icon.alt='';icon.width=28;icon.height=28;row.append(icon);}
  const body=document.createElement('div');body.className='spin-message';
  const p=document.createElement('p');p.textContent=text;body.append(p);
  if(sources.length){
   const list=document.createElement('ul');
   for(const [,title,,en,cn,url] of sources){const li=document.createElement('li');const a=document.createElement('a');a.href=url;a.textContent=title;li.append(a,document.createTextNode(' · '+(zh()?cn:en)));list.append(li);}
   body.append(list);
  }
  row.append(body);log.append(row);
  while(log.children.length>15)log.firstElementChild.remove();
  log.scrollTop=log.scrollHeight;
 }
 const welcome=()=>bubble(say('Hi, I’m Little Spin. Pick a question below or ask your own.','你好，我是小自旋子。可以点一个问题，也可以自己问。'),'site');
 welcome();
 clear.addEventListener('click',()=>{if(busy)return;history=[];log.replaceChildren();welcome();input.focus();});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();form.requestSubmit();}});
 async function reply(question,id){
  if(busy||!question.trim())return;
  busy=true;send.disabled=true;clear.disabled=true;log.setAttribute('aria-busy','true');
  bubble(question,'user');status.textContent=say('Little Spin is looking…','小自旋子正在查找…');
  const results=id?[lookup(id)].filter(Boolean):searchPortfolio(question);
  let feedback='';
  try{
   if(!endpoint){bubble(results.length?say('Matching public notes:','找到这些公开资料：'):say('No matching project. Try Flow-Image or MRQLab.','没有匹配的项目。可以试试 Flow-Image 或 MRQLab。'),'site',results);return;}
   const recent=history.slice(-6).map(x=>({...x,content:x.content.slice(0,x.role==='assistant'?500:300)}));
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,language:zh()?'zh':'en',history:recent}),credentials:endpoint.startsWith('/')?'same-origin':'omit',signal:AbortSignal.timeout(29000)});
   const j=await r.json().catch(()=>null);
   if(Number.isInteger(j?.quota?.remaining)&&Number.isInteger(j?.quota?.limit))quota=j.quota;
   if(!r.ok){
    if(r.status===429){
     if(j?.error==='visitor_day')feedback=say('You’ve reached today’s reply limit.','今日对话额度已用完。');
     else if(j?.error==='global_day')feedback=say('The site has reached today’s reply limit.','本站今日的对话额度已用完。');
     else feedback=say('Little Spin is busy. Try again in a moment.','小自旋子正在忙，稍后再试。');
    }
    throw Error('model unavailable');
   }
   if(typeof j?.answer!=='string'||!j.answer.trim())throw Error('no answer');
   bubble(j.answer,'site',(Array.isArray(j.sourceIds)?j.sourceIds:[]).slice(0,4).map(lookup).filter(Boolean));
   if(j.mode!=='local')history=[...history,{role:'user',content:question},{role:'assistant',content:j.answer}].slice(-8);
  }catch{
   feedback ||= say('Live chat is unavailable right now.','模型对话暂时不可用。');
   bubble(feedback+' '+say('Here are matching public notes.','以下是站内查到的公开资料。'),'site',results);
  }finally{
   busy=false;send.disabled=false;clear.disabled=false;log.setAttribute('aria-busy','false');
   status.textContent=feedback||phrase();
  }
 }
 form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();if(!busy&&q){input.value='';reply(q);}});
 root.querySelectorAll('[data-prompt]').forEach(el=>el.addEventListener('click',()=>reply(el.textContent.trim(),el.dataset.prompt)));
}
