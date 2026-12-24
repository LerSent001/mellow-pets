import {dyeStride} from './dye.js?v=salon6';
import * as T from './vendor/three.module.min.js';

// Repack only when turning past a sector boundary. Keep a margin around
// the outline, including side-facing locks, and discard hidden back fibres.
export function ribbons(geometry,points,uv,flow,lead,bend,tuft,values,binding,area,limits,ink){
  const n=points.length/3;
  const ids=new Uint32Array(n),slot=new Int32Array(n).fill(-1);
  const fixed=new T.InstancedInterleavedBuffer(new Float32Array(n*18),18).setUsage(T.DynamicDrawUsage);
  const pose=new T.InstancedInterleavedBuffer(new Float32Array(n*16),16).setUsage(T.DynamicDrawUsage);
  const rig=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('binding',rig);
  // One attribute slot for the colours, stamp coverage and physical tip
  // length. Float32 represents every integer up through 0xffffff exactly.
  const colour=new T.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('packedDye',colour);
  const dyedBlocks=new Uint8Array(Math.ceil(n/128));
  // A clean coat uses the initial zero buffer for every view. Keep track
  // of paint on hidden locks too, so it reappears on the next turn.
  let dyed=false,painted=false,rigView=NaN;
  function recolour(id){
    painted=true;
    if(slot[id]>=0){dyedBlocks[slot[id]>>7]=1;dyed=true}
  }
  function uploadColour(){
    if(!dyed)return;
    for(let b=0;b*128<geometry.instanceCount;b++){
      if(!dyedBlocks[b])continue;
      const start=b*128;
      while(dyedBlocks[b+1])b++;
      const end=Math.min(geometry.instanceCount,b*128+128);
      for(let i=start;i<end;i++){
        const j=ids[i]*dyeStride;
        colour.array[i*4]=ink[j]*65536+ink[j+1]*256+ink[j+2];
        colour.array[i*4+1]=ink[j+4]*65536+ink[j+5]*256+ink[j+6];
        colour.array[i*4+2]=ink[j+3]*65536+ink[j+7]*256+ink[j+8];
        colour.array[i*4+3]=ink[j+9]+64*ink[j+10]+4096*ink[j+11]+262144*ink[j+12];
      }
      colour.addUpdateRange(start*4,(end-start)*4);
    }
    dyedBlocks.fill(0);dyed=false;colour.needsUpdate=true;
  }
  const field=(name,data,offset,size)=>geometry.setAttribute(name,new T.InterleavedBufferAttribute(data,size,offset));
  field('root',fixed,0,3);field('direction',fixed,3,3);
  field('lead',fixed,6,3);field('bend',fixed,9,3);
  field('sourceUV',fixed,12,2);field('tuft',fixed,14,4);
  field('state',pose,0,4);field('p1',pose,4,4);field('p2',pose,8,4);field('p3',pose,12,4);
  // Sort in small spatial blocks. This limits buffer updates during
  // clipping to the current stroke and the shoulders still springing back.
  const byCell=new Int32Array(32768).fill(-1),next=new Int32Array(n);
  const order=new Uint32Array(n);
  let size=0;
  for(let id=0;id<n;id++){
    if(tuft[id*2+1]<.025)continue;
    const i=id*3;
    const h=((points[i]*11+16)|0)+32*((points[i+2]*11+16)|0)+1024*((points[i+1]*12)|0);
    next[id]=byCell[h];byCell[h]=id;
  }
  for(let h=0;h<byCell.length;h++)for(let i=byCell[h];i>=0;i=next[i])order[size++]=i;
  // Coarse back-to-front buckets preserve the spatial order within a
  // layer. The work is linear and only runs at sector changes.
  const buckets=new Int32Array(128),depthNext=new Int32Array(n);
  // Keep writes sparse inside each upload range. A single moving tuft can
  // touch dozens of depth buckets, each with many stationary neighbours.
  const blocks=new Uint32Array(Math.ceil(n/32));
  let view=NaN,dirty=false;
  function mark(id){
    const at=slot[id];
    if(at>=0){blocks[at>>5]|=1<<(at&31);dirty=true}
  }
  function all(){blocks.fill(0xffffffff);dirty=true}
  function orient(angle,pitch=.411){
    const step=Math.PI/12,sector=Math.round(angle/step);
    const tilt=Math.round(pitch/step),key=sector*16+tilt;
    if(view===key)return;
    view=key;
    const c=Math.cos(tilt*step),y=Math.sin(tilt*step);
    const x=-Math.sin(step*sector)*c,z=Math.cos(step*sector)*c;
    let cursor=0;
    slot.fill(-1);buckets.fill(-1);
    const a=fixed.array;
    for(let k=0;k<size;k++){
      const id=order[k],j=id*3;
      if(flow[j]*x+flow[j+1]*y+flow[j+2]*z<-.43)continue;
      const depth=(points[j]+lead[j]*.54)*x+(points[j+1]+lead[j+1]*.54)*y+(points[j+2]+lead[j+2]*.54)*z;
      const bin=Math.max(0,Math.min(127,Math.floor(51+depth*31)));
      depthNext[id]=buckets[bin];buckets[bin]=id;
    }
    for(let bin=0;bin<128;bin++)for(let id=buckets[bin];id>=0;id=depthNext[id]){
      const j=id*3,at=cursor*18;
      ids[cursor]=id;slot[id]=cursor++;
      for(let d=0;d<3;d++){
        a[at+d]=points[j+d];a[at+3+d]=flow[j+d];
        a[at+6+d]=lead[j+d];a[at+9+d]=bend[j+d];
      }
      a[at+12]=uv[id*2];a[at+13]=uv[id*2+1];
      a[at+14]=tuft[id*2];a[at+15]=tuft[id*2+1];a[at+16]=Math.sqrt(area[id]);a[at+17]=limits[id];
    }
    geometry.instanceCount=cursor;
    if(painted){dyedBlocks.fill(1);dyed=true}
    rigView=NaN;
    fixed.clearUpdateRanges();fixed.addUpdateRange(0,cursor*18);fixed.needsUpdate=true;
    all();
  }
  function upload(draw,posing=true){
    // Entry animation turns the entire pet. Only skeletal deformation
    // reads binding, so defer the reordered palette until a pose needs it.
    if(posing&&view!==rigView){
      const length=geometry.instanceCount;
      for(let i=0;i<length;i++){
        const j=ids[i]*4;
        for(let d=0;d<4;d++)rig.array[i*4+d]=binding[j+d];
      }
      rig.clearUpdateRanges();rig.addUpdateRange(0,length*4);rig.needsUpdate=true;
      rigView=view;
    }
    uploadColour();
    if(!dirty)return;
    const a=pose.array;
    const length=geometry.instanceCount;
    let start=-1,end=0;
    for(let b=0;b*32<length;b++){
      let mask=blocks[b];
      if(!mask)continue;
      const first=b*32;
      // Batch gaps smaller than a few kilobytes into a single GPU call.
      if(start<0)start=first;
      else if(first-end>64){
        pose.addUpdateRange(start*16,(end-start)*16);
        start=first;
      }
      end=Math.min(length,first+32);
      while(mask){
        const i=first+31-Math.clz32(mask&-mask);
        if(i>=end)break;
        mask&=mask-1;
        const id=ids[i],at=i*16,j=id*16;
        for(let d=0;d<4;d++)a[at+d]=values[id*4+d];
        for(let d=4;d<16;d++)a[at+d]=draw[j+d];
      }
    }
    if(start>=0)pose.addUpdateRange(start*16,(end-start)*16);
    dirty=false;blocks.fill(0);pose.needsUpdate=true;
  }
  function resetColour(hasPaint){
    if(hasPaint){painted=dyed=true;dyedBlocks.fill(1)}
    else if(painted){
      painted=dyed=false;dyedBlocks.fill(0);
      colour.array.fill(0);colour.clearUpdateRanges();colour.needsUpdate=true;
    }
  }
  return {orient,mark,all,upload,recolour,resetColour};
}
