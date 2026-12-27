(()=>{const fig=document.querySelector('.life-map');if(!fig)return;const choices=[...fig.querySelectorAll('[data-city]')];const select=(target)=>{
 for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.city===target));
 for(const dot of fig.querySelectorAll('[data-city-dot]'))dot.toggleAttribute('data-selected',dot.dataset.cityDot===target);
 for(const note of fig.querySelectorAll('[data-city-note]'))note.hidden=note.dataset.cityNote!==target;
};for(const b of choices)b.addEventListener('click',()=>select(b.dataset.city));select('5')})();
