import * as T from './vendor/three.module.min.js';
import {ChaosHairSimulator} from './mesh-2-hair/ChaosHairSimulator.js?v=salon';

// Breed-specific collision volumes in normalised pet coordinates (+Z forward).
// Each ellipsoid is [cx,cy,cz, rx,ry,rz]. The pet is still while grooming.
const rigs={
  cat:{head:[0,1.56,.398,.406,.364,.365],body:[0,.846,.084,.474,.666,.511],
    rump:[0,.49,-.33,.531,.461,.50],leg:[.177,.376,.352,.128,.36,.139],unit:.60,stiff:.34},
  snow:{head:[0,1.50,.191,.445,.411,.398],body:[0,.875,.054,.532,.634,.489],
    rump:[0,.478,-.26,.551,.433,.44],leg:[.199,.394,.277,.131,.36,.138],unit:.57,stiff:.38},
  apricot:{head:[0,1.536,.218,.387,.405,.358],body:[0,.84,.066,.438,.65,.408],
    rump:[0,.495,-.297,.474,.455,.48],leg:[.19,.405,.251,.124,.379,.127],unit:.54,stiff:.415}
};
function anatomy(kind,guideBudget){
  const {head,body,rump,leg,unit}=rigs[kind];
  return {guideBudget,semantics:{faceUnit:unit,noseTip:[0,head[1]-.13,head[2]+head[5]],
    craniumCenter:head.slice(0,3),craniumRadii:head.slice(3),chinY:head[1]-head[4],mouthCleftY:head[1]-.21},
    furColliders:[['head',...head,1],['chest',...body,0],['rump',...rump,0],
      ['frontR',...leg,0],['frontL',-leg[0],...leg.slice(1),0]]};
}

// Keep thousands of real four-point locks instead of binding the solver to
// duplicate UV vertices. Use finer sampling across the eyes and cheeks.
function sampleLocks(full,weight,face,workCloud){
  const buckets=new Map(),cells=new Uint32Array(weight.length);
  const lengths=new Float32Array(weight.length);
  for(let i=0;i<weight.length;i++){
    if(!weight[i])continue;
    const j=i*12,fine=face[i]>.31,q=fine?22:11;
    const x=full[j]*q,y=full[j+1]*q,z=full[j+2]*q;
    const key=(fine?1<<24:0)+((Math.floor(x)+64)<<16)+((Math.floor(y)+64)<<8)+Math.floor(z)+64;
    let cell=buckets.get(key);
    if(!cell){cell={id:buckets.size,score:Infinity,rep:i};buckets.set(key,cell)}
    cells[i]=cell.id;
    for(let p=j+3;p<j+12;p+=3){
      const a=full[p]-full[p-3],b=full[p+1]-full[p-2],c=full[p+2]-full[p-1];
      lengths[i]+=Math.sqrt(a*a+b*b+c*c);
    }
    const score=(x-Math.floor(x)-.5)**2+(y-Math.floor(y)-.5)**2+(z-Math.floor(z)-.5)**2;
    if(score<cell.score){cell.rep=i;cell.score=score}
  }
  const cloud=workCloud(buckets.size),roots=new Uint32Array(buckets.size);
  cloud.strandCount=buckets.size;
  for(const {id,rep} of buckets.values()){
    roots[id]=rep;
    cloud.positions.set(full.subarray(rep*12,rep*12+12),id*12);
  }
  return {cloud,roots,cells,lengths};
}

export function petPhysics(kind,full,weight,face,normals,workCloud){
  const {cloud,roots,cells,lengths}=sampleLocks(full,weight,face,workCloud);
  const sim=new ChaosHairSimulator(),count=cloud.strandCount;
  sim.bind(cloud,anatomy(kind,count));
  if(sim.guideCount!==count)throw Error('Incomplete pet guide binding');
  const inverse=new Uint32Array(count);
  for(let g=0;g<count;g++)inverse[sim.guideStrandIndices[g]]=g;
  for(let i=0;i<cells.length;i++)cells[i]=inverse[cells[i]];
  // Read stepGpu's RGBA32F data without uploading another full texture.
  // Expand only active locks into the visible ribbon buffer, so
  // the cutting edge and the renderer can see exactly the same tips.
  const handles={uPhysicsActive:{value:0},uHeadPivot:{value:new T.Vector3()},
    uHeadTrans:{value:new T.Vector3()},uHeadQuat:{value:new T.Vector4()},
    uGuideDispTexNode:{value:null},uGuideDispTexSize:{value:new T.Vector2()}};
  const material={userData:{_hairTslUniforms:handles}};
  const hold=new Float32Array(count),pressure=new Float32Array(count);
  // Dense active lists avoid Set churn when thousands of fibres
  // enter and leave the teeth each second. slot is 1-based (0 = idle).
  const targets=new Float32Array(count*12),live=new Uint32Array(count);
  const active=new Uint32Array(weight.length),slot=new Uint32Array(weight.length);
  const gain=new Float32Array(weight.length),influence=new Float32Array(weight.length);
  const hot=new Uint32Array(count),peak=new Float32Array(count);
  let hotCount=0,activeCount=0;
  const n=new T.Vector3(),tangent=new T.Vector3(),dir=new T.Vector3(),delta=new T.Vector3();
  const config={
    petLive:live,petLiveCount:0,
    enabled:true,headMotion:'manualDrag',motionIntensity:1,windStrength:0,windTurbulence:0,windAngleDeg:0,
    simulateHeadHair:true,simulateMustache:true,simulateBeard:true,gravity:.62,collisionFriction:.24,
    damping:.40,bendStiffness:rigs[kind].stiff,rootCanalStiffness:.35,
    petContact(g,base,pos,rigid,firstFree,dt){
      if(hold[g]<=0)return;
      const strength=(1-Math.exp(-130*dt))*Math.min(1,hold[g]*37);
      for(let j=base+3*firstFree;j<base+12;j++)pos[j]+=(rigid[j]+targets[j]-pos[j])*strength;
    }
  };
  function touch(i,amount){
    const g=cells[i];
    if(amount<=0)return;
    if(!peak[g])hot[hotCount++]=g;
    if(peak[g]<amount)peak[g]=amount;
    influence[i]=Math.max(influence[i],amount);
    if(!slot[i]){active[activeCount]=i;slot[i]=++activeCount}
  }
  function force(direction){
    for(let at=0;at<hotCount;at++){
      const g=hot[at];
      const intensity=peak[g];peak[g]=0;
      if(intensity<pressure[g]*.65&&hold[g]>.064)continue;
      if(!pressure[g])live[config.petLiveCount++]=g;
      hold[g]=.107;pressure[g]=intensity;
      const i=roots[sim.guideStrandIndices[g]],base=g*12;
      n.fromArray(normals,i*3).normalize();
      tangent.copy(direction).addScaledVector(n,-n.dot(direction));
      if(tangent.lengthSq()<.0001)tangent.copy(direction);
      tangent.normalize();
      // Progressively tip each segment towards the moving guard. Keep the
      // first segment lifted and let the tip lie almost against the coat.
      delta.set(0,0,0);
      for(let p=1;p<=3;p++){
        const j=base+3*p,k=i*12+3*p;
        dir.fromArray(full,k).sub(n0.fromArray(full,k-3));
        const len=dir.length(),mix=intensity*(.53+p*.15);
        dir.normalize().multiplyScalar(1-mix).addScaledVector(tangent,mix).addScaledVector(n,mix*(.215-p*.095));
        delta.add(dir.setLength(len));
        for(let d=0;d<3;d++)targets[j+d]=delta.getComponent(d)-(full[k+d]-full[i*12+d]);
      }
    }
    hotCount=0;
  }
  const n0=new T.Vector3();
  for(let i=0;i<cells.length;i++)gain[i]=Math.min(1.55,lengths[i]/sim.guideArcLengths[cells[i]]);
  function reset(redraw){
    sim.resetState();
    while(activeCount){
      const id=active[--activeCount];
      slot[id]=influence[id]=0;redraw(id);
    }
    config.petLiveCount=hotCount=0;
    peak.fill(0);pressure.fill(0);hold.fill(0);
  }
  function animate(dt,draw,rest,values,redraw,mark){
    if(!config.petLiveCount)return false;
    sim.stepGpu(dt,config,material);
    const data=handles.uGuideDispTexNode.value.image.data;
    // A long drag must not keep distant locks live. Sleep per lock after
    // recoil, including the few fibres caught against a collider at rest.
    for(let at=config.petLiveCount-1;at>=0;at--){
      const g=live[at];
      hold[g]-=dt;
      if(hold[g]>-.34)continue;
      let motion=0;
      for(let k=g*12+3;k<g*12+12;k++)motion+=sim.guideVel[k]*sim.guideVel[k];
      if(motion<.00034){
        live[at]=live[--config.petLiveCount];
        pressure[g]=0;
        for(let k=g*12+3;k<g*12+12;k++){
          sim.guidePos[k]=sim.guideRestLocal[k];
          sim.guideVel[k]=sim.prevGuideDisp[k]=sim.currGuideDisp[k]=0;
        }
      }
    }
    for(let at=activeCount-1;at>=0;at--){
      const id=active[at],g=cells[id],remaining=1-values[id*4+2];
      if(!pressure[g]){redraw(id);sever(id);continue}
      if(mark)mark(id);
      const scale=gain[id]*remaining*remaining*Math.min(1,influence[id]/Math.max(.01,pressure[g]));
      for(let p=1;p<=3;p++){
        const j=id*16+p*4,k=g*16+p*4,b=id*12+3*p;
        // Project each follower back to its own segment length. Different
        // curl radii in the same lock must not stretch the short fibres.
        const x=rest[b]+scale*data[k]-draw[j-4],y=rest[b+1]+scale*data[k+1]-draw[j-3],
          z=rest[b+2]+scale*data[k+2]-draw[j-2];
        const rest2=(rest[b]-rest[b-3])**2+(rest[b+1]-rest[b-2])**2+(rest[b+2]-rest[b-1])**2;
        const lengthScale=Math.sqrt(rest2/Math.max(1e-14,x*x+y*y+z*z));
        draw[j]=draw[j-4]+x*lengthScale;
        draw[j+1]=draw[j-3]+y*lengthScale;
        draw[j+2]=draw[j-2]+z*lengthScale;
        const offset=(draw[j]-rest[b])**2+(draw[j+1]-rest[b+1])**2+(draw[j+2]-rest[b+2])**2;
        draw[j+3]=Math.min(1,Math.sqrt(offset)*1.73/Math.max(.028,lengths[id]));

      }
    }
    if(!activeCount&&config.petLiveCount)reset(redraw);
    return true;
  }
  // A shorter surviving segment follows the same moving guide, with
  // reduced bending leverage. Detach only when the fibre is fully cut.
  function sever(i,remaining=0){
    if(remaining>0||!slot[i])return;
    const at=slot[i]-1,last=active[--activeCount];
    active[at]=last;slot[last]=at+1;
    slot[i]=influence[i]=0;
  }
  return {touch,force,animate,sever,reset};
}
