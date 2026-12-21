import * as T from './vendor/three.module.min.js';

const smooth=T.MathUtils.smoothstep;
const load=[.137,.404,.73];
const softness=[.365,.825,1];

// Resolve a static hanging curve when a guide changes. A stroke leaves two
// direction samples in pet space, so styling the ends can preserve the part.
// Temporary comb/clipper motion is superimposed later by the strand solver.
export function drape(kind,full,extent,normals,face){
  const natural=full.slice();
  const root=new T.Vector3(),normal=new T.Vector3(),position=new T.Vector3();
  const segment=new T.Vector3(),previous=new T.Vector3(),sweep=new T.Vector3();
  const preferred=new T.Vector3(),end=new T.Vector3(),out=new T.Vector3();
  let comb;
  function stroke(id,direction,travel,station){
    comb??=new Float32Array(extent.length*6);
    const base=id*6;
    for(let i=0;i<2;i++){
      const weight=i?.45+.55*station:1-.85*station*station;
      const w=1-Math.exp(-travel*weight*23);
      preferred.fromArray(comb,base+i*3).lerp(direction,w).toArray(comb,base+i*3);
    }
  }
  function shape(id,remaining){
    const b=id*12,m=extent[id];
    const extra=Math.max(0,m*remaining-1);
    const styled=comb&&(comb[id*6]||comb[id*6+1]||comb[id*6+2]||comb[id*6+3]||comb[id*6+4]||comb[id*6+5]);
    if(!extra&&!styled){
      for(let j=3;j<12;j++)full[b+j]=natural[b+j];
      return;
    }
    root.fromArray(natural,b);
    normal.fromArray(normals,id*3);
    position.copy(root);
    sweep.fromArray(natural,b+9).sub(root);
    const span=sweep.length();
    const grain=(id*20157%65521)/65521-.5;
    const crown=smooth(root.y,1.65,1.88)*smooth(sweep.y/Math.max(.001,span),.32,.83);
    // Grow the crown into a fan instead of rotating every tip into the
    // same plane. Neighbouring roots share a wave, with fine local variation.
    const wave=Math.sin(29*root.x+17*root.z+8*root.y);
    const hang=(1-Math.exp(-extra*extra*1.32))*(.62+.48*smooth(span,.07,.32))*(1+.05*wave+.065*grain);
    if(crown){
      sweep.x+=crown*(1.14*root.x+.025*wave+.025*grain);
      sweep.z+=crown*(.64*(root.z-(kind==='cat'?.37:.24))+.049);
    }
    sweep.y=0;
    if(sweep.lengthSq()<1e-8)sweep.x=1;
    sweep.normalize();
    if(styled)end.fromArray(comb,id*6+3);
    for(let p=0;p<3;p++){
      const k=b+3*(p+1);
      segment.fromArray(natural,k).sub(previous.fromArray(natural,k-3));
      const len=segment.length();
      if(len<1e-7){position.toArray(full,k);continue}
      // Bend in angle space: adding a downward vector to a vertical lock
      // would simply shorten it, then flip its direction at the threshold.
      const polar=Math.atan2(Math.sqrt(segment.x**2+segment.z**2),segment.y);
      const bend=load[p]*hang;
      let angle=polar+(Math.PI-polar)*bend;
      segment.y=0;
      segment.normalize().lerp(sweep,Math.min(1,hang*(.56+crown*.78)));
      if(styled){
        preferred.fromArray(comb,id*6).lerp(end,p*.5);
        const strength=preferred.length();
        if(strength>.001){
          preferred.multiplyScalar(1/strength);
          const inward=Math.min(0,normal.dot(preferred));
          preferred.addScaledVector(normal,-inward*(p===0?.94:.72)).normalize();
          const aim=Math.acos(T.MathUtils.clamp(preferred.y,-1,1));
          const w=strength*softness[p]*(1-.39*face[id]);
          // A comb can lift the roots, but a heavy end still sags.
          angle+=w*(aim+(Math.PI-aim)*bend*.84-angle);
          preferred.y=0;
          const side=Math.min(1,preferred.length()*3);
          segment.lerp(preferred.normalize(),Math.min(1,strength*(.86+.14*p)*side));
        }
      }
      if(segment.lengthSq()<1e-9)segment.copy(sweep);
      segment.setLength(Math.sin(angle));
      segment.y=Math.cos(angle);
      // Keep each link inextensible. Deflect inward motion along a
      // rounded support at the root and let paw tips trail on the floor.
      out.subVectors(position,root).multiplyScalar(m).addScaledVector(normal,.43);
      const limit=(.43*.43-out.lengthSq()-(len*m)**2)/(2*len*m);
      const dot=out.dot(segment);
      if(dot<limit){
        const c=T.MathUtils.clamp(limit/out.length(),-.999,.999);
        out.normalize();
        segment.addScaledVector(out,-segment.dot(out));
        if(segment.lengthSq()<1e-8)segment.copy(sweep);
        segment.setLength(Math.sqrt(1-c*c)).addScaledVector(out,c);
      }
      const floor=(.029-root.y-(position.y-root.y)*m)/(len*m);
      if(segment.y<floor){
        const y=Math.min(.999,floor);
        segment.y=0;
        if(segment.lengthSq()<1e-8)segment.copy(sweep);
        segment.setLength(Math.sqrt(1-y*y));segment.y=y;
      }
      position.addScaledVector(segment,len).toArray(full,k);
    }
  }
  return {stroke,shape,get directions(){return comb},restore(data){comb=data},reset(){comb?.fill(0);full.set(natural)}};
}
