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
  <g fill="#ff7aaa"><circle cx="12" cy="7" r="2.8"/><circle cx="6" cy="18" r="2.1"/><circle cx="20" cy="12" r="2"/><circle cx="15" cy="20" r="1.4"/></g>
  <g transform="rotate(12 36 31)">
    <rect x="28" y="6" width="14" height="11" rx="3" fill="#a69cad"/>
    <path d="M22 24Q22 20 30 15H40Q48 20 48 24Z" fill="#a69cad"/>
    <rect x="21" y="21" width="28" height="38" rx="6" fill="#ef6193"/>
    <rect x="21" y="54" width="28" height="5" rx="2.5" fill="#a69cad"/>
    <rect x="21" y="21" width="28" height="3" rx="1.5" fill="#a69cad"/>
    <path fill="#fff4dc" d="M35 46C13 32 33 27 35 35C39 27 56 32 35 46"/>
  </g></svg>`;

export function colourPanel(root,undo){
  const tray=root.querySelector('.swatches'),custom=root.querySelector('input[type=color]');
  const modes=root.querySelectorAll('[data-mode]'),size=root.querySelector('input[type=range]');
  const back=root.querySelector('#undo-dye'),cursor=document.querySelector('#cursor');
  let mode='coat',selected=0,rgb=parse(colours[0][1]),phase=0;
  function update(){
    for(const b of modes)b.setAttribute('aria-pressed',b.dataset.mode===mode);
    [...tray.children].forEach((b,i)=>b.setAttribute('aria-pressed',selected===i));
    cursor.classList.toggle('stamping',mode==='heart');
    cursor.style.setProperty('--paint',mode==='erase'?'white':'rgb('+rgb.join(',')+')');
  }
  function choose(i,hex){
    if(mode==='erase')mode='coat';
    selected=i;rgb=parse(hex);
    if(i===colours.length)custom.parentElement.style.background=hex;
    if(i===7)phase=0;
    update();
  }
  colours.forEach(([label,hex],i)=>{
    const b=document.createElement('button');
    b.title=label;b.setAttribute('aria-label',label);
    b.style.setProperty('--paint',hex);if(i===7)b.className='spectrum';
    b.onclick=()=>choose(i,hex);tray.insertBefore(b,custom.parentElement);
  });
  custom.oninput=()=>choose(colours.length,custom.value);
  custom.onchange=custom.oninput;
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
