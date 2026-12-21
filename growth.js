// A stationary nozzle holds the same exposed locks. Only travel requires a
// fresh spatial query. Step distance and dose separately so a fast sweep
// doesn't deposit one full frame of growth at every interpolation point.
export function growthSpray(touch,extend){
  const ids=[],falloff=[];
  let x,y,r;
  function collect(id,impact){
    if(impact<.01)return;
    ids.push(id);falloff.push(impact);
  }
  function sample(a,b,radius,seconds){
    if(x!==a||y!==b||r!==radius){
      x=a;y=b;r=radius;
      ids.length=falloff.length=0;
      touch(x,y,x,y,r,null,collect);
    }
    for(let i=0;i<ids.length;i++)extend(ids[i],falloff[i]*seconds*.78);
  }
  function spray(a,b,radius,seconds){
    if(!(seconds>0))return;
    if(x===undefined||x===a&&y===b)return sample(a,b,radius,seconds);
    const px=x,py=y,dx=a-px,dy=b-py;
    const n=Math.min(24,Math.max(1,Math.ceil(Math.hypot(dx,dy)/(.45*radius))));
    for(let i=1;i<=n;i++)sample(px+dx*i/n,py+dy*i/n,radius,seconds/n);
  }
  return {spray,end(){x=undefined;ids.length=falloff.length=0}};
}
