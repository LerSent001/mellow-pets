import * as T from './vendor/three.module.min.js';

// One shared mipmapped strip atlas. R integrates the individual fibres
// across a texel. G is fibre-to-fibre variation in reflected light.
// No sorting, generated images, or separate draw call per lock.
let atlas;
export function fiberAtlas(){
  if(atlas)return atlas;
  const width=64,rows=128,types=8;
  const data=new Uint8Array(width*rows*types*2);
  const smooth=T.MathUtils.smoothstep;
  for(let k=0;k<types;k++)for(let y=0;y<rows;y++){
    const t=(y+.5)/rows;
    const count=k%3+4;
    for(let j=0;j<count;j++){
      const seed=k*7.15+j*5.64;
      const pos=(j+.5+Math.sin(t*4+seed)*.19+Math.sin(seed*17+t*7)*.096)/count;
      const tip=.775+.224*(.5+.5*Math.sin(seed*11));
      const radius=(.31+.105*Math.sin(seed*4.93))*(1-smooth(t,tip-.44,tip))/count;
      const light=.5+.28*Math.sin(seed*16.4)+.055*Math.sin(8*t+seed);
      for(let x=0;x<width;x++){
        const dx=(x+.5)/width-pos;
        // Fractional edge integration adapted from Humanoit render.js
        // (MIT, vendor/Humanoit-LICENSE.txt).
        const a=smooth((dx+radius)*width,-.88,.88)-smooth((dx-radius)*width,-.88,.88);
        const q=((k*rows+y)*width+x)*2;
        data[q]=Math.min(255,data[q]+Math.round(a*255));
        data[q+1]=Math.min(255,data[q+1]+Math.round(a*light*255));
      }
    }
  }
  atlas=new T.DataTexture(data,width,rows*types,T.RGFormat);
  atlas.generateMipmaps=true;atlas.minFilter=T.LinearMipmapLinearFilter;
  atlas.magFilter=T.LinearFilter;atlas.needsUpdate=true;
  return atlas;
}

// Mipmapped nap of the short coat. The tile is sampled in pet space, so
// neither a UV seam nor a turn of the camera can slide the fibres around.
let nap;
export function shortCoat(){
  if(nap)return nap;
  const side=256,data=new Uint8Array(side*side);
  let seed=113796;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const field=new Float32Array(side*side);
  for(let i=0;i<22800;i++){
    const x=rand()*side,y=rand()*side,dx=(rand()-.5)*.37;
    const length=4+rand()*11,light=(rand()-.52)*146;
    for(let j=0;j<length;j++){
      const col=x+dx*j+.45*Math.sin(j*.24+x);
      const k=((Math.floor(y)+j)&255)*side;
      const l=Math.floor(col),f=col-l;
      const strength=light*Math.sin(Math.PI*j/length);
      field[k+(l&255)]+=strength*(1-f);
      field[k+((l+1)&255)]+=strength*f;
    }
  }
  for(let i=0;i<data.length;i++)data[i]=Math.max(0,Math.min(255,134+field[i]));
  nap=new T.DataTexture(data,side,side,T.RedFormat);
  nap.wrapS=nap.wrapT=T.RepeatWrapping;
  nap.generateMipmaps=true;nap.minFilter=T.LinearMipmapLinearFilter;
  nap.magFilter=T.LinearFilter;nap.needsUpdate=true;
  return nap;
}
