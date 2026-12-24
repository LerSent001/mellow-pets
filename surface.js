import * as T from './vendor/three.module.min.js';

// Tileable linear texture shared by the counter, clay, timber and metal.
// Precompute the broad mineral clouds, pores and fine grain once. Mips
// filter the inclusions at grazing angles instead of sparkling on a turn.
export function surfaceMap(){
  const size=256,bytes=new Uint8Array(size*size*4);
  let seed=742867;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
  const field=new Float32Array(size*size);
  for(let cells=4;cells<=128;cells*=2){
    const lattice=Float32Array.from({length:cells*cells},random);
    const step=size/cells;
    for(let y=0;y<size;y++){
      const row=(y/step|0)*cells,next=(row+cells)%lattice.length;
      let v=(y%step)/step;v*=v*(3-2*v);
      for(let x=0;x<size;x++){
        const i=x/step|0,j=(i+1)%cells;
        let u=(x%step)/step;u*=u*(3-2*u);
        const a=lattice[row+i]*(1-u)+lattice[row+j]*u;
        const b=lattice[next+i]*(1-u)+lattice[next+j]*u;
        field[y*size+x]+=((a*(1-v)+b*v)-.5)*Math.pow(4/cells,.42);
      }
    }
  }
  for(let i=0;i<field.length;i++){
    bytes[4*i]=Math.max(0,Math.min(255,128+field[i]*142));
    bytes[4*i+1]=random()*256;
    bytes[4*i+2]=random()<.037?random()*255:0;
    bytes[4*i+3]=255;
  }
  const map=new T.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
