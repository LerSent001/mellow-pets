const colours=[
  ['樱花粉','#ff589b'],['蜜桃橙','#ff8450'],['柠檬黄','#ffd349'],['薄荷绿','#26d3ad'],
  ['晴空蓝','#3cafff'],['葡萄紫','#945aff'],['可可棕','#794433'],['彩虹','#ff589b']
];
const rainbow=['#ff438c','#ff8a31','#ffe545','#34db96','#24c7ff','#7256ff','#de4bfb'].map(parse);
function parse(hex){return hex.slice(1).match(/../g).map(x=>parseInt(x,16))}
function spectrum(phase){
  const x=phase%rainbow.length,a=Math.floor(x),b=(a+1)%rainbow.length;
  return rainbow[a].map((v,i)=>Math.round(v+(rainbow[b][i]-v)*(x-a)));
}

export const sprayIcon=`<svg class="tool bottle" viewBox="0 0 64 64" aria-hidden="true">
  <defs><linearGradient id="spectrum-ink" x1="10%" y1="0%" x2="90%" y2="100%">
    ${rainbow.map((rgb,i)=>'<stop offset="'+i/(rainbow.length-1)+'" stop-color="rgb('+rgb.join(',')+')"/>').join('')}
  </linearGradient></defs>
  <g fill="var(--ink-colour,#ff7aaa)"><circle cx="12" cy="7" r="2.8"/><circle cx="6" cy="18" r="2.1"/><circle cx="20" cy="12" r="2"/><circle cx="15" cy="20" r="1.4"/></g>
  <g transform="rotate(12 36 31)">
    <rect x="28" y="6" width="14" height="11" rx="3" fill="#a69cad"/>
    <path d="M22 24Q22 20 30 15H40Q48 20 48 24Z" fill="#a69cad"/>
    <rect x="21" y="21" width="28" height="38" rx="6" fill="var(--bottle-ink,var(--ink-colour,#ef6193))"/>
    <rect x="21" y="54" width="28" height="5" rx="2.5" fill="#a69cad"/>
    <rect x="21" y="21" width="28" height="3" rx="1.5" fill="#a69cad"/>
    <path fill="#fff4dc" d="M35 46C13 32 33 27 35 35C39 27 56 32 35 46"/>
  </g></svg>`;

function paintCan(kind){
  const custom=kind==='custom',multi=kind==='spectrum';
  const fill=multi?'url(#spectrum-ink)':'var(--paint)';
  return `<span class="can-body">
    <svg viewBox="0 0 44 64" aria-hidden="true">
      <g class="nozzle">
        <rect x="15" y="3" width="14" height="12" rx="3" fill="#66566b"/>
        <rect x="16" y="3" width="11" height="9" rx="2.5" fill="#95899a"/>
        <circle cx="19" cy="7" r="2.2" fill="#493d54"/>
      </g>
      <path d="M8 22Q8 14 17 12H27Q36 14 36 22" fill="#d3c9d0" stroke="#806675" stroke-width="1.7"/>
      <rect x="5" y="19" width="34" height="42" rx="7" fill="${fill}" stroke="#72464f" stroke-opacity=".6" stroke-width="1.8"/>
      <path d="M33 22V49Q33 55 26 55H6Q6 61 13 61H31Q39 61 39 54V22Z" fill="#621835" opacity=".14"/>
      <path d="M6 21H38M8 59H36" stroke="#806675" stroke-width="6"/>
      <path d="M6 20.5H38M8 58.5H36" stroke="#e8dfe2" stroke-width="3"/>
      ${custom?`<circle cx="22" cy="40" r="10" fill="#fff8e6"/><path d="M17 40H27M22 35V45" stroke="#86604c" stroke-width="3.3"/>`:
        `<path d="M22 49C19 47 11 42 11 36C11 30 18 28 22 34C26 28 33 30 33 36C33 42 25 47 22 49Z" fill="#fff9ee" stroke="#80433930" stroke-width="1.5"/>`}
    </svg>
    <i class="paint-drops"></i>
  </span>`;
}

export function colourPanel(root,undo,onPick){
  const tray=root.querySelector('.swatches'),custom=root.querySelector('input[type=color]');
  const modes=root.querySelectorAll('[data-mode]'),size=root.querySelector('input[type=range]');
  const back=root.querySelector('#undo-dye'),cursor=document.querySelector('#cursor');
  const customSlot=custom.parentElement;
  customSlot.style.setProperty('--paint','#d6c6bc');
  customSlot.insertAdjacentHTML('afterbegin',paintCan('custom'));
  let mode='coat',selected=0,rgb=parse(colours[0][1]),phase=0;
  function update(){
    for(const b of modes)b.setAttribute('aria-pressed',b.dataset.mode===mode);
    [...tray.children].forEach((b,i)=>{
      b.classList.toggle('chosen',selected===i);
      if(b!==customSlot)b.setAttribute('aria-pressed',selected===i);
    });
    const dock=document.querySelector('#tools');
    if(selected===7)dock.style.setProperty('--bottle-ink','url(#spectrum-ink)');
    else dock.style.removeProperty('--bottle-ink');
    dock.style.setProperty('--ink-colour',selected===7?'#bf78ed':selected===colours.length?custom.value:colours[selected][1]);
    cursor.classList.toggle('stamping',mode==='heart');
    cursor.style.setProperty('--paint',mode==='erase'?'white':'rgb('+rgb.join(',')+')');
  }
  function choose(i,hex){
    if(mode==='erase')mode='coat';
    selected=i;rgb=parse(hex);
    if(i===colours.length)customSlot.style.setProperty('--paint',hex);
    if(i===7)phase=0;
    update();
  }
  colours.forEach(([label,hex],i)=>{
    const b=document.createElement('button');
    b.title=label;b.setAttribute('aria-label',label);
    b.style.setProperty('--paint',hex);if(i===7)b.className='spectrum';
    b.innerHTML=paintCan(b.className);
    b.onclick=()=>{
      choose(i,hex);onPick(i);
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const drops=b.querySelector('.paint-drops');
        for(const a of drops.getAnimations())a.cancel();
        drops.animate([{opacity:0,transform:'scale(.1)'},{opacity:1,offset:.32},
          {opacity:0,transform:'translate(-12px,-6px) scale(1.25)'}],380);
      }
    };
    tray.insertBefore(b,customSlot);
  });
  custom.oninput=()=>choose(colours.length,custom.value);
  custom.onchange=()=>{choose(colours.length,custom.value);onPick(colours.length)};
  for(const b of modes)b.onclick=()=>{mode=b.dataset.mode;update()};
  back.onclick=undo;
  update();
  function radius(scale){return Math.max(9,scale*Number(size.value)*.01)}
  function aim(scale){
    cursor.style.width=radius(scale)*2+'px';
  }
  function brush(scale,travel){
    const r=radius(scale);
    if(selected===7&&mode!=='erase'){
      phase+=mode==='heart'?.95:travel/Math.max(10,.25*scale);
      rgb=spectrum(phase);
      cursor.style.setProperty('--paint','rgb('+rgb.join(',')+')');
    }
    return {rgb,radius:r,mode};
  }
  function segments(scale,travel){
    if(mode==='heart'||mode==='erase'||selected!==7)return 1;
    return Math.max(1,Math.min(12,Math.ceil(travel/Math.max(5,scale*.04))));
  }
  return {brush,aim,segments,show(active,dye){
    root.hidden=!active;
    cursor.classList.toggle('spraying',active);
    back.disabled=!dye.canUndo;
  }};
}
