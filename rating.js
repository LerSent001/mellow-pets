// Judge transitions in the editable coat in pet space. Wetness, brushing,
// camera angle, symmetry and the percentage of fur removed do not enter it.
export function styleRating(geometry,weight,values,kind){
  const {array:points}=geometry.attributes.position,triangles=geometry.index.array;
  const count=weight.length;
  // The normalised pet is 2.02 units tall. Cells of side 1/13 put about
  // three cells across a clipper. Rejoin UV seams before counting islands.
  const side=32,volume=side**3;
  const cell=new Uint16Array(count),area=new Float32Array(volume);
  const clipped=new Float32Array(volume),seen=new Uint8Array(volume);
  const stack=new Uint16Array(volume),neighbours=[];
  for(let z=-1;z<=1;z++)for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){
    if(x||y||z)neighbours.push(x+y*side+z*side*side);
  }
  let ready=false;
  function prepare(){
    for(let i=0;i<count;i++){
      if(!weight[i])continue;
      const j=i*3,x=16+Math.floor(points[j]*13),y=1+Math.floor(points[j+1]*13),z=16+Math.floor(points[j+2]*13);
      cell[i]=x+side*(y+side*z);
      area[cell[i]]+=weight[i];
    }
    ready=true;
  }
  const clamp=x=>Math.min(1,Math.max(0,x));
  return function evaluate(){
    if(!ready)prepare();
    clipped.fill(0);seen.fill(0);
    let edited=false;
    for(let i=0;i<count;i++){
      const d=values[4*i+2];
      if(!weight[i]||d<=0)continue;
      edited=true;clipped[cell[i]]+=weight[i]*d;
    }
    if(!edited)return null;

    // Use only edges bordering actual edits. A tiny well-blended accent
    // and a large blended panel get the same opportunity to score well.
    let total=0,rough=0,fade=0;
    for(let i=0;i<triangles.length;i++){
      const a=triangles[i],b=triangles[i%3===2?i-2:i+1];
      if(!weight[a]||!weight[b])continue;
      const x=values[a*4+2],y=values[b*4+2];
      if(!x&&!y)continue;
      const diff=Math.abs(x-y),w=weight[a]+weight[b];
      total+=w*Math.min(1,4*Math.max(x,y));
      rough+=w*diff*diff;
      fade+=w*diff*Math.max(0,1-diff*4);
    }

    // A single strong accent or a pair of tufts is fine. Several small
    // isolated depressions are different from one flowing contour.
    let holes=0,small=0,deep=0;
    for(let start=0;start<volume;start++){
      if(seen[start]||!area[start]||clipped[start]<.56*area[start])continue;
      let size=1,patch=0,peak=0;
      stack[0]=start;seen[start]=1;
      while(size){
        const b=stack[--size];
        patch+=area[b];peak=Math.max(peak,clipped[b]/area[b]);
        for(let j=0;j<neighbours.length;j++){
          const k=b+neighbours[j];
          if(!seen[k]&&area[k]&&clipped[k]>=.56*area[k]){
            seen[k]=1;stack[size++]=k;
          }
        }
      }
      if(patch<.007||peak<.64)continue;
      deep+=patch;
      if(patch<.17){holes++;small+=patch}
    }
    // Allow extra local variation over the poodle's tightly curled surface.
    const jagged=rough/(total||1)/(kind==='apricot'?1.23:1);
    const slope=fade/(total||1);
    const blend=clamp(slope/.025)*clamp((.062-slope)/.03);
    const fragments=holes<3 ? .11*holes : 1+.07*Math.min(3,holes-3);
    const scattered=fragments*clamp(small/Math.max(.001,.45*deep));
    const deduction=139*jagged+48*clamp((jagged-.098)/.10)+44*scattered;
    const score=Math.round(100*clamp((92+8*blend-deduction)/100));
    const comment=score<60
      ?scattered>.5?'短毛区有点散，试试连起来':'落差有点大，轻扫边缘吧'
      :score<78?'轻轻带一带边缘会更顺'
      :score<90?'层次鲜明，轮廓很有个性'
      :blend>.5?'长短过渡得很自然':'毛面平顺，轮廓很利落';
    return {score,comment};
  };
}
