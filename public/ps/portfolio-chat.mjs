import {entries,searchPortfolio} from './portfolio-kb.mjs';
export function mountPortfolioChat(root){
 const $=selector=>root.querySelector(selector);
 const form=$('#ask-form'), input=$('#ask-input'),log=$('#ask-log');
 const zh=()=>document.documentElement.lang.startsWith('zh');
 const lookup=(id)=>entries.find(row=>row[0]===id);
 // A separate operator-owned, fixed-route gateway can be configured later.
 // Never send a key or the upstream model route to the browser.
 const endpoint=root.dataset.agentEndpoint || '';
 if(endpoint){
   const note=$('#ask-service-note');
   if(note){
    note.dataset.en='Your typed question is sent to the Pic Spin Magpie gateway. Do not include private information.';
    note.dataset.zh='你输入的问题会发往 Pic Spin 的 Magpie 服务，请勿填写私密信息。';
    const localize=()=>{note.textContent=zh()?note.dataset.zh:note.dataset.en;};localize();
    new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
   }
 }
 let busy=false;
 function bubble(text,side, sources=[]){
   const box=document.createElement('article');box.dataset.side=side;
   const p=document.createElement('p');p.textContent=text;box.append(p);
   if(sources.length){
     const list=document.createElement('ul');
     for(const [,title,,en,cn,url] of sources){const item=document.createElement('li');const a=document.createElement('a');a.href=url;a.textContent=title;item.append(a,document.createTextNode(' · '+(zh()?cn:en)));list.append(item)}
     box.append(list);
   }
   log.append(box);
   while(log.children.length>14)log.firstElementChild.remove();
   log.scrollTop=log.scrollHeight;
 }
 async function reply(question,id){
   if(busy||!question.trim())return;
   busy=true;form.querySelector('button').disabled=true;
   bubble(question,'user');
   const results=id?[lookup(id)].filter(Boolean):searchPortfolio(question);
   try{
     if(endpoint&&!id){
       const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,language:zh()?'zh':'en'}),credentials:endpoint.startsWith('/api/')?'same-origin':'omit',signal:AbortSignal.timeout(27000)});
       if(!r.ok){
         if(endpoint.startsWith('/api/')){
           const j=await r.json().catch(()=>null);
           const reason=/^(origin|model_not_configured|model_unavailable|empty_answer|gateway_unavailable|upstream_timeout|capacity)$/.test(j?.error||'')?' '+j.error:'';
           const upstream=Number.isInteger(j?.upstreamStatus)?' / upstream '+j.upstreamStatus:'';
           root.dataset.gatewayDiagnostic='HTTP '+r.status+reason+upstream;
         }
         throw Error('gateway unavailable');
       }
       delete root.dataset.gatewayDiagnostic;
       const j=await r.json();
       if(typeof j.answer!=='string'||!j.answer.trim())throw Error();
       bubble(j.answer,'site',(Array.isArray(j.sourceIds)?j.sourceIds:[]).slice(0,4).map(lookup).filter(Boolean));
     }else{
       bubble(results.length?(zh()?'找到的公开资料：':'Matching public notes:'):(zh()?'没有找到匹配的项目。试试「Flow-Image」「MRQLab」或「药物」。':'No project matched. Try Flow-Image, MRQLab, or drug design.'),'site',results);
     }
   }catch{if(endpoint.startsWith('/api/')&&!root.dataset.gatewayDiagnostic)root.dataset.gatewayDiagnostic='No usable HTTP response';bubble(zh()?'模型暂时不可用。这里是浏览器找到的公开资料：':'The model is unavailable. Here are matching local public notes:','site',results)}
   finally{busy=false;form.querySelector('button').disabled=false}
 }
 form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();if(!busy&&q){input.value='';reply(q)}});
 root.querySelectorAll('[data-prompt]').forEach(el=>el.addEventListener('click',()=>reply(el.textContent.trim(),el.dataset.prompt)));
}
