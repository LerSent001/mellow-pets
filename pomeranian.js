import * as T from './vendor/three.module.min.js';

// Tripo decimated the broad back much more than the face. Split only large
// facets around their centre. Existing edges, UV seams and silhouette stay
// exactly in place. Each new root participates in clipping, soap and scoring.
export function fillBack(g){
  const pos=g.attributes.position.array,norm=g.attributes.normal.array,uv=g.attributes.uv.array;
  const triangles=g.index.array;
  const split=[],out=[];
  const u=new T.Vector3(),v=new T.Vector3(),p=new T.Vector3();
  let n=pos.length/3;
  function divide(a,b,c,area){
    if(area<.00028){out.push(a,b,c);return}
    const i=n++;
    split.push(a,b,c);
    divide(a,b,i,area/3);divide(b,c,i,area/3);divide(c,a,i,area/3);
  }
  for(let t=0;t<triangles.length;t+=3){
    const a=triangles[t],b=triangles[t+1],c=triangles[t+2];
    p.fromArray(pos,a*3);u.fromArray(pos,b*3);v.fromArray(pos,c*3);
    if(p.z+u.z+v.z>.15||p.y+u.y+v.y<.79){out.push(a,b,c);continue}
    divide(a,b,c,u.sub(p).cross(v.sub(p)).length()*.5);
  }
  for(const [key,arr,d] of [['position',pos,3],['normal',norm,3],['uv',uv,2]]){
    const data=new Float32Array(n*d);
    data.set(arr);
    let at=arr.length;
    for(let i=0;i<split.length;i+=3){
      const a=split[i]*d,b=split[i+1]*d,c=split[i+2]*d;
      for(let k=0;k<d;k++)data[at++]=(data[a+k]+data[b+k]+data[c+k])/3;
    }
    g.setAttribute(key,new T.BufferAttribute(data,d));
  }
  g.setIndex(out);
}
