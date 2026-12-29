import {createSpectralSampler,makeObservationSwitch} from './spectrum-fan.mjs?v=fan1';
// Visualizations share ray geometry: phase fronts and discrete detector events are
// complementary teaching models, not simultaneous measurements of one photon.
export function installLightLab({stage, ports, wavelengths, quiet, say, select, highlight}){
 const $=(s,root=document)=>root.querySelector(s);
 const make=(tag,cn)=>{const node=document.createElement(tag);node.className=cn;return node};
 const sampling=make('canvas','light-samples');sampling.setAttribute('aria-hidden','true');stage.append(sampling);
 const caption=$('.lens-caption',stage);
 const hint=$('.lens-caption>span',stage);
 hint.dataset.en='Drag crystal · tap spectrum';hint.dataset.zh='拖动棱镜 · 点击光谱';
 const scale=$('.lens-scale',stage);
 scale.dataset.en='Dispersion enlarged · illustrative phase and detections';
 scale.dataset.zh='色散角放大 · 相位与探测事件为示意';
 const observation=makeObservationSwitch(caption,()=>sync());
 const sampler=createSpectralSampler(sampling,{stage,wavelengths,quiet,mode:()=>observation.mode});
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
 let pending=false;
 function update(model){
  sampler.update(model);
  const first=model.targets[0],last=model.targets.at(-1);if(!first||!last)return;
  detector.style.setProperty('--detect-x',first[0]-26+'px');
  detector.style.setProperty('--detect-y',((first[1]+last[1])/2)+'px');
  detector.style.setProperty('--detect-h',Math.max(46,38)+'px');
 }
 function dismiss(){pending=false;loupe.hidden=true;detector.setAttribute('aria-expanded','false')}
 function sync(){
  const chinese=document.documentElement.lang.startsWith('zh');
  stage.dataset.lightMode=observation.mode;
  observation.localize(chinese);
  hint.textContent=chinese?hint.dataset.zh:hint.dataset.en;
  scale.textContent=chinese?scale.dataset.zh:scale.dataset.en;
  detector.setAttribute('aria-label',say('Choose a wavelength at the detector','在探测屏选择波长'));
  tab.setAttribute('aria-label',say('Magnified spectrum','放大光谱'));
  $$('.option-name',loupe).forEach(n=>{n.textContent=chinese?n.dataset.zh:n.dataset.en});
  sampler.sync();
 }
 const $$=(s,root=document)=>[...root.querySelectorAll(s)];
 detector.addEventListener('click',()=>{if(pending){dismiss();return}pending=true;loupe.hidden=false;detector.setAttribute('aria-expanded','true')});
 stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&pending){dismiss();detector.focus()}});
 sync();
 return {update,sync,dismiss};
}
