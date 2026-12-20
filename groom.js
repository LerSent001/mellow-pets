import {petPhysics} from './physics.js?v=salon';
import * as T from './vendor/three.module.min.js';
import {
  trimStrandAtSegment
} from './mesh-2-hair/StrandSculptEngine.js?v=salon';
import {bladeField,onGuide} from './guides.js?v=blend';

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
export function petGroom(mesh,lead,bend,values,weight,clippings,kind,face,normals,mark,limits){
  const {position}=mesh.geometry.attributes,count=position.count;
  const full=new Float32Array(count*12),rest=new Float32Array(count*12);
  const draw=new Float32Array(count*16);
  const v=new T.Vector3(),tip=new T.Vector3(),contactPoint=new T.Vector3();
  const box=new Float32Array(count*4),field=bladeField(count,values,limits);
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
  for(let i=0;i<count;i++){
    for(let p=0;p<4;p++)onGuide(v,position.array,lead,bend,i*3,p/3).toArray(full,i*12+p*3);
  }
  const physics=petPhysics(kind,full,weight,face,normals,workCloud);
  const history=[];
  let template,inverseLens;
  function reset(){
    history.length=0;
    if(template)full.set(template);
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
        v.fromArray(full,i*12+p*3).applyMatrix4(modelView);
        const x=width*.5-v.x*lens/v.z,y=height*.5+v.y*lens/v.z;
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
        const gap=clearance(x,y,-v.z);
        const a=i*12,pointBase=a+p*3,j=i*3;
        const elevation=(full[pointBase]-full[a])*normals[j]+(full[pointBase+1]-full[a+1])*normals[j+1]+(full[pointBase+2]-full[a+2])*normals[j+2];
        field.point(i,p,x,y,gap,-v.z,Math.max(0,elevation));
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
      const show=growth*(1-values[k]);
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
    values[id*4+2]=length;
    redraw(id);physics.sever(id,remaining);
  }
  let removed,area,stroke,counter=0;
  function shorten(id,target,where){
    const base=id*12,k=id*4+2,prior=values[k];
    const length=Math.fround(Math.min(1,target)),delta=length-prior;
    if(delta<=0)return;
    let last=history[history.length-1];
    if(!last||last.stroke!==stroke){
      last={stroke,edits:new Map()};history.push(last);
      if(history.length>10)history.shift();
    }
    if(!last.edits.has(id))last.edits.set(id,prior);
    const amount=weight[id]*delta;
    removed+=amount;
    const n=Math.min(2,Math.floor(where)),at=base+n*3;
    contactPoint.fromArray(full,at).lerp(v.fromArray(full,at+3),where-n);
    tip.fromArray(draw,id*16+12);
    clippings.cut(contactPoint,id,amount/area,delta,tip,stroke);
    resample(id,length);
  }
  function shear(ax,ay,bx,by,r,trimArea,pass){
    removed=0;area=trimArea;stroke=pass?.stroke??pass?.serial??--counter;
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
    for(const [id,length] of last.edits)resample(id,length);
    clippings.undo?.(last.stroke);
    field.reset();
  }

  // Contact falloff adapted from Humanoit, src/hair-studio/curves.js
  // (MIT, vendor/Humanoit-LICENSE.txt). Apply the drag in the tangent
  // plane, then constrain each segment to its uncombed length.
  const axis=new T.Vector3(),old=new T.Vector3(),dir=new T.Vector3();
  const strand=new T.Vector3(),priorPoint=new T.Vector3();
  let pixelStep;
  function align(id,amount,station,depth){
    if(amount<.025)return;
    const base=id*12,k=id*4;
    const travel=Math.min(.18,pixelStep*depth*inverseLens);
    const pull=amount*(1-.42*face[id]);
    axis.fromArray(normals,id*3);
    dir.copy(direction).addScaledVector(axis,-direction.dot(axis));
    if(dir.lengthSq()<.0005)return;
    dir.normalize().addScaledVector(axis,.18).normalize();
    priorPoint.fromArray(full,base);
    for(let p=1;p<=3;p++){
      const i=base+p*3,t=p/3;
      old.fromArray(template,i).sub(v.fromArray(template,i-3));
      const span=old.length();
      strand.fromArray(full,i).sub(priorPoint);
      priorPoint.fromArray(full,i);
      if(span<1e-6)continue;
      const fall=T.MathUtils.smoothstep(t,0,.24)*Math.exp(-((t-station)**2)/.16)*t;
      const w=1-Math.exp(-travel*pull*(7+33*fall));
      const blend=(.26+.21*p)*(1-.32*face[id])*(1-.56*T.MathUtils.smoothstep(span,.11,.27));
      old.normalize().lerp(dir,blend).normalize();
      strand.normalize().lerp(old,w).setLength(span);
      strand.add(v.fromArray(full,i-3)).toArray(full,i);
    }
    values[k+3]=Math.max(values[k+3],amount);
    resample(id,values[k+2]);
    // Only the extra pressure springs back. Preserve the newly combed rest pose.
    physics.touch(id,pull*.55);
  }
  function brush(x,y,prev,r){
    if(!prev)return 0;
    const dx=x-prev.x,dy=y-prev.y,span=Math.hypot(dx,dy);
    if(span<.05)return 0;
    template??=full.slice();
    direction.copy(right).multiplyScalar(dx).addScaledVector(up,-dy).normalize();
    const steps=Math.min(24,Math.ceil(span/(r*.45)));
    pixelStep=span/steps;
    let touched=0;
    for(let j=0;j<steps;j++){
      touched+=field.touch(prev.x+dx*j/steps,prev.y+dy*j/steps,
        prev.x+dx*(j+1)/steps,prev.y+dy*(j+1)/steps,r,null,align);
    }
    if(touched)physics.force(direction);
    return touched;
  }
  function settle(){physics.reset(redraw)}
  function animate(dt){return physics.animate(dt,draw,rest,values,redraw,mark)}
  return {draw,full,canSnip:field.snip,undo,brush,settle,get canUndo(){return !!history.length},reset,project,hitFur,press,shear,animate};
}
