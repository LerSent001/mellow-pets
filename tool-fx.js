// One burst for the whole dock. Effects never intercept input or enter the WebGL snapshot.
export function toolEffects(dock){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const burst=document.createElement('div');
  burst.className='poof';
  burst.setAttribute('aria-hidden','true');
  const colours=['#ffcd64','#82dcff','#85e3c2','#c7a3ff','#ff91ba','#77ecaf','#f795a5'];
  const motes=[[-1,-.1],[-.67,-.82],[-.08,-1.1],[.68,-.86],[1,-.14],[.57,.48],[-.6,.4]];
  const sparks=[[-1.14,-.62],[.34,-1.27],[1.1,-.6],[-.3,.8],[.89,.55]];
  for(const [i,[x,y]] of [...motes,...sparks].entries()){
    const star=i>=motes.length;
    const part=document.createElement('i');
    part.className=star?'twinkle':'puff';
    part.style.cssText='--x:'+x+';--y:'+y+';--size:'+
      (star?[.46,.34,.54,.32,.27][i-motes.length]:[.74,.88,.68,.8,.92,.65,.7][i])+
      ';--lag:'+(star?50+i*6:i%3*12)+'ms';
    burst.append(part);
  }
  document.body.append(burst);

  const active=[];
  function play(el,frames,duration,delay=0){
    active.push(el.animate(frames,{duration,delay,fill:'backwards',easing:'ease-out'}));
  }
  function reveal(panel,delay){
    play(panel,[
      {translate:'0 28px',scale:'.84',opacity:0},
      {translate:'0 -5px',scale:'1.025',opacity:1,offset:.58},
      {translate:'0 2px',scale:'.99',offset:.82},
      {translate:'0 0',scale:'1'}
    ],310,delay);
  }
  return function switchTool(button,i){
    for(const a of active)a.cancel();
    active.length=0;
    for(const a of burst.getAnimations({subtree:true}))a.cancel();
    burst.classList.remove('bursting');
    if(reduced.matches)return;
    const icon=button.querySelector('.tool');
    const box=button.getBoundingClientRect();
    burst.style.left=box.left+box.width/2+'px';
    burst.style.top=box.top+box.height*.39+'px';
    burst.style.setProperty('--tint',i===4?dock.style.getPropertyValue('--ink-colour'):colours[i]);
    burst.classList.add('bursting');
    play(icon,[
      {transform:'scale(1)'},{transform:'scale(.45) translateY(6px)',offset:.17},
      {transform:'translateY(-10px) rotate(-12deg) scale(1.24)',offset:.49},
      {transform:'translateY(1px) rotate(6deg) scale(.96)',offset:.79},
      {transform:'none'}
    ],420);
    // Only delay the reveal. An immediate pointer stroke already uses the new tool.
    let delay=76;
    for(const panel of document.querySelectorAll('footer > :not(nav):not(template)')){
      if(panel.hidden||panel.matches(':empty'))continue;
      reveal(panel,delay);delay+=32;
    }
    if(i===4)document.querySelectorAll('.swatches > *').forEach((item,j)=>{
      play(item,[
        {translate:'0 16px',opacity:0},{translate:'0 -5px',opacity:1,offset:.6},
        {translate:'0 0'}
      ],255,112+17*j);
    });
  };
}
