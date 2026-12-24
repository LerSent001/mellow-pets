import {drape} from './drape.js?v=salon6';
import {growthSpray} from './growth.js?v=salon6';
import {petPhysics} from './physics.js?v=comb1';
import * as T from './vendor/three.module.min.js';
import {
  trimStrandAtSegment
} from './mesh-2-hair/StrandSculptEngine.js?v=salon';
import {guideShape} from './coat-guides.js?v=clay1';
import {bladeField,maxGuard} from './guides.js?v=comb1';

// Mesh2Hair's four control points start just above the permanent short coat.
// Keep the editable rest pose separate from temporary tooth deflections.
function workCloud(capacity){
  const floats=()=>new Float32Array(capacity*12);
  return {
    strandCount:0,pointsPerStrand:4,resolvedGenerationMethod:'flowField',
    positions:floats(),colors:floats(),pointMeta:floats(),proxyNormals:floats(),
    sideVectors:floats(),tangents:floats(),fiberNormals:floats(),
    strandGroupIds:new Uint8Array(capacity),strandGuideFlags:new Uint8Array(capacity).fill(1),
    strandActive:new Uint8Array(capacity).fill(1),
  };
}
export function petGroom(mesh,lead,bend,values,weight,clippings,kind,face,normals,mark,limits,prepared){
  const {position}=mesh.geometry.attributes,count=position.count;
  const {full,ceilings}=prepared??guideShape(position.array,lead,bend,face);
  const rest=new Float32Array(count*12);
  const draw=new Float32Array(count*16);
  const v=new T.Vector3(),tip=new T.Vector3(),contactPoint=new T.Vector3();
  // Keep the comb template in native units. Extent scales the guide about
  // its root, while the cut fraction still addresses the surviving interval.
  const extent=new Float32Array(count).fill(1),stops=limits.slice();
  const longLocks=new Uint8Array(count);
  let longCount=0;
  const box=new Float32Array(count*4),field=bladeField(count,values,stops,box);
  function setExtent(id,size){
    extent[id]=size;
    stops[id]=1-(1-limits[id])/extent[id];
  }
  function scalePoint(point,id){
    if(extent[id]!==1){
      tip.fromArray(full,id*12);
      point.sub(tip).multiplyScalar(extent[id]).add(tip);
    }
  }
  const direction=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3();
  const inverse=new T.Matrix4(),ctx={mvpMatrix:new T.Matrix4()};
  const cloud=workCloud(1);
  cloud.strandCount=1;
  cloud.guard={cumLen:new Float32Array(4)};
  for(const key of ['srcPos','srcCol','srcPnorm','srcMeta'])cloud.guard[key]=new Float32Array(12);
  function redraw(i){
    for(let j=0;j<4;j++){
      const dest=i*16+j*4,src=i*12+j*3;
      draw[dest]=rest[src];draw[dest+1]=rest[src+1];draw[dest+2]=rest[src+2];draw[dest+3]=0;
    }
    mark?.(i);
  }
  const physics=petPhysics(kind,full,weight,face,normals,workCloud,extent);
  const history=[];
  const nozzle=growthSpray(field.touch,extend);
  let growthStroke;
  function remember(edit){
    history.push(edit);
    if(history.length>10)history.shift();
    return edit;
  }
  function endGrowth(){nozzle.end();growthStroke=null}
  function extend(id,dose){
    const prior=values[id*4+2],size=extent[id],base=id*12;
    // Keep the paws above the floor and grow finer, shorter facial hair.
    const drop=full[base+1]-full[base+10];
    const floor=drop>0?Math.max(1,(full[base+1]-.032)/drop):Infinity;
    const cap=Math.fround(Math.min(ceilings[id],floor));
    const current=(1-prior)*size,next=Math.min(cap,current+dose*(.94+.12*((id*20157%65521)/65521)));
    if(next<=current)return;
    growthStroke??=remember({growing:true,edits:new Map()});
    if(!growthStroke.edits.has(id))growthStroke.edits.set(id,[prior,size]);
    style??=drape(kind,full,extent,normals,face);
    if(next>=size){
      setExtent(id,next);
      resample(id,0);
    }else resample(id,1-next/size);
  }
  let style,inverseLens,reshapeOnCut=false;
  function reset(){
    endGrowth();reshapeOnCut=false;longCount=0;longLocks.fill(0);history.length=0;extent.fill(1);stops.set(limits);
    style?.reset();
    physics.reset(redraw);rest.set(full);
    for(let i=0;i<count;i++)redraw(i);
    field.reset();
  }
  reset();
  function project(camera,modelView,width,height,clearance,depthAt){
    ctx.width=width;ctx.height=height;
    inverse.copy(mesh.matrixWorld).invert();
    ctx.mvpMatrix.multiplyMatrices(camera.projectionMatrix,modelView);
    right.setFromMatrixColumn(camera.matrixWorld,0).transformDirection(inverse);
    up.setFromMatrixColumn(camera.matrixWorld,1).transformDirection(inverse);
    const lens=height*.5*camera.projectionMatrix.elements[5];
    inverseLens=1/lens;
    field.begin(width,height,lens/(-modelView.elements[14]),depthAt);
    for(let i=0;i<count;i++){
      const k=i*4;
      box[k]=Infinity;
      if(!weight[i])continue;
      let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity,visible=false;
      for(let p=0;p<4;p++){
        v.fromArray(full,i*12+p*3);
        if(p)scalePoint(v,i);
        v.applyMatrix4(modelView);
        const x=width*.5-v.x*lens/v.z,y=height*.5+v.y*lens/v.z;
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
        const gap=clearance(x,y,-v.z);
        const a=i*12,pointBase=a+p*3,j=i*3;
        const elevation=(full[pointBase]-full[a])*normals[j]+(full[pointBase+1]-full[a+1])*normals[j+1]+(full[pointBase+2]-full[a+2])*normals[j+2];
        field.point(i,p,x,y,gap,-v.z,Math.max(0,elevation*extent[i]));
        if(gap>=0)visible=true;
      }
      if(visible){box[k]=l;box[k+1]=r;box[k+2]=t;box[k+3]=b}
    }
  }

  function hitFur(x,y,growth){
    // Narrow phase for the visible, remaining fibres outside the base GLB.
    // Never use the full untrimmed bounding rectangle as a hit test.
    const tolerance=Math.min(7,Math.max(2.6, .009/inverseLens/7));
    for(let i=0;i<count;i++){
      const k=i*4;
      if(box[k]>x+tolerance||box[k+1]<x-tolerance||box[k+2]>y+tolerance||box[k+3]<y-tolerance)continue;
      const show=growth;
      if(show<.08||values[k+2]>=1)continue;
      let a,b;
      for(let p=0;p<=3;p++){
        v.fromArray(draw,i*16+p*4);
        if(show<.99)v.lerp(tip.fromBufferAttribute(position,i),1-show);
        v.applyMatrix4(ctx.mvpMatrix);
        const u=(1+v.x)*ctx.width*.5,w=(1-v.y)*ctx.height*.5;
        if(p>0){
          const dx=u-a,dy=w-b;
          const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
          if((a+t*dx-x)**2+(b+t*dy-y)**2<=tolerance*tolerance)return true;
        }
        a=u;b=w;
      }
    }
    return false;
  }

  // Project once per camera pose. The comb and the shorter cutting edge
  // query the same cells. There is no temporary copy of a brush-sized cloud.
  let push=1;
  function compress(id,amount){
    const f=amount*push;
    if(f>.01)physics.touch(id,Math.min(1,f));
  }
  function press(x,y,dx,dy,r,prev,strength=.5,blade){
    const ox=dx*r*.49,oy=dy*r*.49;
    direction.copy(right).multiplyScalar(dx).addScaledVector(up,-dy).normalize();
    push=.97+strength*.51;
    const touched=field.touch((prev?.x??x)+ox,(prev?.y??y)+oy,x+ox,y+oy,r*1.94,null,compress,blade);
    if(touched)physics.force(direction);
    return touched;
  }
  function resample(id,length){
    const base=id*12,remaining=1-length;
    // A clipped lock retains its full growth capacity for undo. Only
    // the visible length should keep the high-detail draw range active.
    const long=extent[id]*remaining>1.12?1:0;
    longCount+=long-longLocks[id];longLocks[id]=long;
    style?.shape(id,remaining);
    if(length===0){
      for(let j=0;j<12;j++)rest[base+j]=full[base+j];
    }else if(remaining>0){
      const p=remaining*3,seg=Math.min(2,Math.floor(p));
      for(let j=0;j<12;j++)cloud.positions[j]=full[base+j];
      cloud.strandActive[0]=1;
      trimStrandAtSegment(cloud,0,seg,p-seg,cloud.strandActive);
      if(cloud.strandActive[0]){
        for(let j=0;j<12;j++)rest[base+j]=cloud.positions[j];
      }else{
        // Mesh2Hair reports a vanishing subsegment as deleted without
        // writing the scratch cloud. Never put the uncut guide back.
        for(let j=0;j<12;j++)rest[base+j]=full[base+j%3];
      }
    }else{
      for(let p=0;p<4;p++)v.fromBufferAttribute(position,id).lerp(tip.fromArray(full,base),p/3).toArray(rest,base+p*3);
    }
    if(extent[id]!==1){
      for(let j=3;j<12;j++){
        const root=full[base+j%3];
        rest[base+j]=root+(rest[base+j]-root)*extent[id];
      }
    }
    values[id*4+2]=length;
    redraw(id);physics.sever(id,remaining);
  }
  // First visit to Trim unfolds the uncut stock. Never overwrite a DIY
  // spray, comb stroke, cut, or undo entry when changing tools again.
  function stockLength(from,to){
    // Add the same difference to prior growth records so Undo restores the
    // longer starting coat, without erasing the player's sprayed length.
    const resize=(id,size)=>{
      if(size===from)return to;
      const b=id*12,drop=full[b+1]-full[b+10];
      const floor=drop>0?Math.max(1,(full[b+1]-.032)/drop):Infinity;
      return Math.max(size,Math.min(size+to-from,ceilings[id],floor));
    };
    for(let id=0;id<count;id++){
      if(!weight[id])continue;
      setExtent(id,resize(id,extent[id]));
      resample(id,0);
    }
    for(const edit of history)if(edit.growing){
      for(const [id,entry] of edit.edits)entry[1]=resize(id,entry[1]);
    }
  }
  let removed,area,stroke,fragments,counter=0;
  function shorten(id,target,where){
    const base=id*12,k=id*4+2,prior=values[k];
    const length=Math.fround(Math.min(1,target)),delta=length-prior;
    if(delta<=0)return;
    let last=history[history.length-1];
    if(!last||last.stroke!==stroke){
      last=remember({stroke,edits:new Map()});
    }
    if(!last.edits.has(id))last.edits.set(id,prior);
    if(extent[id]>1)reshapeOnCut=true;
    const amount=weight[id]*delta*extent[id];
    removed+=amount;
    const n=Math.min(2,Math.floor(where)),at=base+n*3;
    contactPoint.fromArray(full,at).lerp(v.fromArray(full,at+3),where-n);
    scalePoint(contactPoint,id);
    tip.fromArray(draw,id*16+12);
    clippings.cut(contactPoint,id,amount/area,delta,tip,stroke,fragments);
    resample(id,length);
  }
  function shear(ax,ay,bx,by,r,trimArea,pass){
    removed=0;area=trimArea;stroke=pass?.stroke??pass?.serial??--counter;
    // Narrow combs gather shorter, smaller clumps. Count only material
    // from a real cut; the physical removal and undo records stay intact.
    const narrow=Math.max(0,1-(pass?.width??1));
    fragments=pass?.scissors?1:(1+3*narrow)*(1+2*(pass?.guard??0)/maxGuard);
    if(pass?.scissors)field.snip(bx,by,r,pass.angle,shorten);
    else {
      // Bound the distance between depth samples when input events are
      // sparse. Keep all subdivisions on the same motor pass.
      const dx=bx-ax,dy=by-ay,span=Math.hypot(dx,dy);
      const parts=Math.min(48,Math.max(1,Math.ceil(span/Math.max(4,r*.47))));
      if(parts===1)field.touch(ax,ay,bx,by,r,pass||{},shorten);
      else{
        const step={...pass,serial:pass?.serial??--counter};
        for(let i=1;i<=parts;i++){
          step.travel=(pass?.travel??span)-span*(1-i/parts);
          field.touch(ax+dx*(i-1)/parts,ay+dy*(i-1)/parts,
            ax+dx*i/parts,ay+dy*i/parts,r,step,shorten);
        }
      }
    }
    return {removed};
  }
  function undo(){
    const last=history.pop();
    if(!last)return;
    physics.reset(redraw);
    if(last.growing){
      for(const [id,[prior,size]] of last.edits){
        setExtent(id,size);resample(id,prior);
      }
    }else{
      for(const [id,length] of last.edits)resample(id,length);
      clippings.undo?.(last.stroke);
    }
    field.reset();
  }

  let pixelStep;
  function align(id,amount,station,depth){
    if(amount<.025)return;
    const k=id*4,travel=Math.min(.18,pixelStep*depth*inverseLens);
    const pull=amount*(1-.42*face[id]);
    style.stroke(id,direction,travel*pull,station);
    values[k+3]=Math.max(values[k+3],amount);
    resample(id,values[k+2]);
    // Only the extra pressure springs back. Preserve the newly combed rest pose.
    physics.touch(id,pull*.55);
  }
  function brush(x,y,prev,r){
    if(!prev)return 0;
    const dx=x-prev.x,dy=y-prev.y,span=Math.hypot(dx,dy);
    if(span<.05)return 0;
    style??=drape(kind,full,extent,normals,face);
    direction.copy(right).multiplyScalar(dx).addScaledVector(up,-dy).normalize();
    const steps=Math.min(24,Math.ceil(span/(r*.45)));
    pixelStep=span/steps;
    let touched=0;
    for(let j=0;j<steps;j++){
      touched+=field.touch(prev.x+dx*j/steps,prev.y+dy*j/steps,
        prev.x+dx*(j+1)/steps,prev.y+dy*(j+1)/steps,r,null,align,null,true);
    }
    if(touched)physics.force(direction);
    return touched;
  }
  function endTrim(){
    const changed=reshapeOnCut;
    reshapeOnCut=false;
    return changed;
  }
  function settle(){physics.reset(redraw)}
  function animate(dt){return physics.animate(dt,draw,rest,values,redraw,mark)}
  // Persist inputs only. Rebuild resting and rendered curves from the same
  // immutable guide IDs on return, without keeping the physics solver alive.
  function save(){
    return {extent,comb:style?.directions,history};
  }
  function restore(state){
    history.push(...state.history);
    if(state.comb||state.extent.some(n=>n!==1)){
      style=drape(kind,full,extent,normals,face);
      style.restore(state.comb);
    }
    for(let i=0;i<count;i++){
      const size=state.extent[i],cut=values[i*4+2];
      if(size===1&&!cut&&!values[i*4+3])continue;
      setExtent(i,size);resample(i,cut);
    }
  }
  return {save,restore,stockLength,fringeDepth:field.fringeDepth,draw,full,endTrim,get long(){return longCount>0},grow:nozzle.spray,endGrowth,spray:field.touch,canSnip:field.snip,undo,brush,settle,get canUndo(){return !!history.length},reset,project,hitFur,press,shear,animate};
}
