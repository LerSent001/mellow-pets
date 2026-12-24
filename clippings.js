import {dyeStride} from './dye.js?v=salon6';
import * as T from './vendor/three.module.min.js';

// A small lock of fur, built out of curved ribbons sharing a bend at the root.
// The wisps at the edge are longer and finer than the dense undercoat.
function makeLock(curly){
  const verts=[],colors=[],fibre=[],indices=[];
  let seed=3421;
  const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
  for(let i=0;i<48;i++){
    const phase=rand()*Math.PI*2, radial=Math.sqrt(rand()), wispy=i>29;
    const len=(.096+.072*rand())*(wispy?1.47:1);
    const width=wispy?.00225:.0056+.0065*rand();
    const tilt=rand()*6.28,twist=(rand()-.5)*1.9;
    const start=verts.length/3;
    const value=.6+.58*rand(),shift=(rand()-.5)*.05;
    const wobble=rand()*6.28;
    for(let j=0;j<=4;j++){
      const t=j/4,bow=Math.sin(Math.PI*t),spread=(.32+.48*bow+.36*t)*(wispy?1.52:1);
      const x=len*(t-.5)+shift;
      const y=.022*bow+Math.cos(phase+twist*t)*radial*.047*spread;
      const z=.015*Math.sin(t*5)+Math.sin(phase+twist*t)*radial*.065*spread;
      const curl=curly?.013*Math.sin(t*9+wobble):.004*Math.sin(t*5+wobble);
      const w=width*(.46+.66*bow)*(j===4?.04:1);
      const shade=value*(.69+.21*bow+.16*t+4*y);
      for(const side of [-1,1]){
        verts.push(x,y+curl+side*w*Math.cos(tilt),z+side*w*Math.sin(tilt));
        colors.push(shade,shade,shade);
        fibre.push(t,Math.sin(phase)*radial*(wispy?1.5:1));
      }
      if(j){
        const a=start+j*2;
        indices.push(a-2,a-1,a,a,a-1,a+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('fibre',new T.Float32BufferAttribute(fibre,2));
  geometry.setIndex(indices);
  return geometry;
}

// The spring opens from the cut end to the tips. All locks share a draw
// call, with individual bend, splay and roll as the packed fibres unwind.
const material=new T.ShaderMaterial({
  vertexColors:true,side:T.DoubleSide,
  vertexShader:`attribute vec2 fibre;
    attribute vec4 shape;
    varying vec3 shade;
    void main(){
      float t=fibre.x;
      float open=smoothstep(.0,.72,shape.x-t*.28);
      vec3 p=position;
      p.x*=.56+.44*open;
      p.yz*=.22+.78*open;
      p.y+=shape.y*t*(1.-t)*4.*open;
      p.z+=t*t*(fibre.y*shape.z*open+shape.w);
      shade=color*instanceColor;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
    }`,
  fragmentShader:`varying vec3 shade;
    void main(){
      gl_FragColor=vec4(shade,1.);
      #include <colorspace_fragment>
    }`
});
const shade=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`varying vec2 st;
    void main(){
      st=uv;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`varying vec2 st;
    void main(){
      float a=max(0.,1.-4.*dot(st-.5,st-.5));
      gl_FragColor=vec4(.19,.105,.06,.31*a*a);
    }`
});
const shadowPlane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
const dummy=new T.Object3D(),sample=new T.Color();
const capacity=320;
const random=Math.random;
const clamp=T.MathUtils.clamp;
const floorAt=r=>clamp(.019-.045*r,-.032,.014);

// Reduce the 58–74k textured vertices to one representative root per
// 0.04-unit cell once per pet. This affects tuft collisions only, never cuts.
function collisionSamples(points){
  const used=new Uint8Array(64*64*64),samples=[];
  for(let j=0;j<points.length;j+=3){
    const x=(points[j]*25+32)|0,y=(points[j+1]*25)|0,z=(points[j+2]*25+32)|0;
    const index=x+64*(y+64*z);
    if(!used[index]){used[index]=1;samples.push(j/3)}
  }
  return Uint32Array.from(samples);
}

// A snapshot stays with the locks it supported, even if the pet turns.
// The compressed coat and bare skin share one conservative depth grid.
const cols=94,rows=94,density=35;
function profile(mesh,curves,samples){
  const grid=new Float32Array(cols*rows).fill(-2);
  const {position}=mesh.geometry.attributes;
  const points=position.array,m=mesh.matrixWorld.elements;
  function mark(x,y,z){
    const col=Math.round((m[0]*x+m[4]*y+m[8]*z+m[12])*density)+cols/2;
    const row=Math.round((m[1]*x+m[5]*y+m[9]*z+m[13])*density)+3;
    const depth=m[2]*x+m[6]*y+m[10]*z+m[14];
    const k=row*cols+col;
    if(depth>grid[k])grid[k]=depth;
  }
  for(let s=0;s<samples.length;s++){
    const i=samples[s],j=i*3,x=points[j],y=points[j+1],z=points[j+2];
    mark(x,y,z);
    if(!curves)continue;
    // Sample the actual grown and combed lock between its inner knots.
    const {draw}=curves,k=i*16+4;
    mark(.56*draw[k]+.44*draw[k+4],
         .56*draw[k+1]+.44*draw[k+5],
         .56*draw[k+2]+.44*draw[k+6]);
  }
  return grid;
}
function surface(grid,x,y){
  // Query the neighbours only where a lock is actually falling.
  const k=(Math.round(y*density)+3)*cols+Math.round(x*density)+cols/2;
  let z=-2;
  for(let a=k-cols;a<=k+cols;a+=cols)z=Math.max(z,grid[a-1],grid[a],grid[a+1]);
  return z;
}

// Keep texture conversion out of the per-strand hot path.
const linear=Float32Array.from({length:256},(_,i)=>new T.Color().setRGB(i/255,0,0,T.SRGBColorSpace).r);
const binCount=16;
function bin(x,z){
  return ((x*5+8)|0)+binCount*((z*5+8)|0);
}

export function createClippings(mesh,kind,rgb){
  const curly=kind==='apricot'?1:0;
  const group=new T.Group();
  const lock=makeLock(curly);
  const shapes=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage);
  lock.setAttribute('shape',shapes);
  const fur=new T.InstancedMesh(lock,material,capacity);
  fur.setColorAt(0,sample);
  const contacts=new T.InstancedMesh(shadowPlane,shade,capacity);
  for(const m of [fur,contacts]){
    m.frustumCulled=false;m.count=0;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(m);
  }
  const res=512;
  const baseTint=new T.Color({apricot:0xe4a875,snow:0xfff6e7,cat:0xe0d6d0,shiba:0xe7a565,shaded:0xf6c589,lop:0xf7ebe1}[kind]);
  const uv=mesh.geometry.attributes.uv.array,roots=mesh.geometry.attributes.position.array;
  const pieces=[],pose=new T.Matrix4();
  const samples=collisionSamples(mesh.geometry.attributes.position.array);
  const bins=Array.from({length:binCount*binCount},()=>[]);
  let removed=0;
  function refreshProfile(){
    pose.copy(mesh.matrixWorld);front=profile(mesh,curves,samples);removed=0;
  }
  let credit=.94,issued=0,moving=false,front=null,settle=false;
  // Blend the severed fibres in a small neighbourhood. Sampling a single
  // texel near a UV seam used to give an entire white lock a dark streak.
  const tintSum=new T.Color(0,0,0),lastSpot=new T.Vector3(),axis=new T.Vector3();
  let mass=0,curves,burst=0,cutGap=0;
  function release(root,length,tip,index,stroke,fragments){
    if(pieces.length>=capacity)return;
    const tint=tintSum.clone().multiplyScalar(1/mass);
    if(kind==='snow'){
      const detail=T.MathUtils.clamp(tint.g-.47,-.125,.125);
      tint.setRGB(.702,.624,.556).multiplyScalar(.99+detail*.48);
    }
    tint.lerp(baseTint,curly?.22:.12).multiplyScalar(.91+random()*.13);
    const p=root.clone().applyMatrix4(mesh.matrixWorld);
    // Align with the detached length and release straight at the cut.
    axis.subVectors(tip,root).transformDirection(mesh.matrixWorld);
    const tilt=Math.asin(clamp(axis.y,-1,1));
    const turn=Math.atan2(-axis.z,axis.x);
    if(!front||!pose.equals(mesh.matrixWorld)||removed>.025)refreshProfile();
    const scale=curves?.face?1-.38*curves.face[index]:1;
    const depth=mesh.geometry.attributes.care.array[index*4+2];
    const ink=curves?.ink,k=index*dyeStride;
    if(ink){
      // Depth still describes the pre-cut lock during release.
      const at=(1-depth-.32*length)*255/Math.max(1,ink[k+8]);
      const mask=ink[k+9]||ink[k+10]||ink[k+11]||ink[k+12];
      const tip=(mask?ink[k+9+clamp(Math.round(at*3),0,3)]/63:T.MathUtils.smoothstep(at,.32,.8))*ink[k+7]/255;
      for(const offset of [0,4]){
        const strength=offset?tip:ink[k+3]/255;
        if(!strength)continue;
        const j=k+offset;
        sample.setRGB(ink[j]**2,ink[j+1]**2,ink[j+2]**2).multiplyScalar(.74/65025);
        tint.lerp(sample,strength);
      }
    }
    const size=(.79+.32*random())*(.53+.49*Math.sqrt(length))*(1-.31*depth)*scale/Math.pow(fragments,.115);
    const span=clamp(.68+root.distanceTo(tip)*1.65,.68,1.18);
    const phase=random()*6.28;
    // Within one input frame the teeth separate each successive lock a
    // little later. The first starts at once and all open within 115 ms.
    const delay=(burst++%6)*.009;
    // The only initial drift is a small unbiased flutter from the cutter.
    const v=new T.Vector3((random()-.5)*.124,-.04-random()*.14,(random()-.5)*.082);
    pieces.push({stroke,p,v,front,tint,size,phase,turn,span,spin:(random()-.5)*6.6,
      bend:(random()-.5)*.052,splay:random()*.034,roll:(random()-.5)*4.6,
      tilt,depth:.60+random()*.56,age:-delay,rest:false,wash:0,base:0,slot:-1});
    moving=true;issued++;
  }
  function cut(root,index,ratio,length,tip,stroke,fragments=1){
    if(!ratio||pieces.length>=capacity)return;
    // The first fine pass gets a small visible lock sooner. Only newly
    // severed material can trigger emission, never pressing in place.
    if(!moving||cutGap>.16)credit=Math.max(.94,credit);
    cutGap=0;
    removed+=ratio;
    if(lastSpot.distanceToSquared(root)>.0256||!mass){
      tintSum.setRGB(0,0,0);mass=0;
    }
    const coord=4*(clamp(Math.floor(uv[2*index+1]*res),0,res-1)*res+clamp(Math.floor(uv[2*index]*res),0,res-1));
    // Sample at the original root, not the bent tip. Keep the cat's baked
    // tail streak out of loose tufts as well. Player pigment is applied in release().
    const j=index*3;
    if(kind==='cat'&&Math.abs(roots[j])<.055&&Math.abs(roots[j+1]-1.44)<.11&&
      Math.abs(roots[j+2]+.5)<.07&&rgb[coord]<175){
      tintSum.r+=.516*ratio;tintSum.g+=.42*ratio;tintSum.b+=.358*ratio;
    }else{
      tintSum.r+=linear[rgb[coord]]*ratio;
      tintSum.g+=linear[rgb[coord+1]]*ratio;
      tintSum.b+=linear[rgb[coord+2]]*ratio;
    }
    mass+=ratio;
    lastSpot.copy(root);
    // Removed length, not time with the button held, determines the mass.
    credit+=ratio*250*fragments*(1+1.5*(curves?.face?.[index]||0));
    if(credit>=1){
      while(credit>=1){credit--;release(root,length,tip,index,stroke,fragments)}
      mass=0;
    }
  }
  function landHeight(b){
    let support=0;
    // Each lock is smaller than one bin. Ignore distant heaps entirely.
    const k=bin(b.p.x,b.p.z);
    for(let row=k-binCount;row<=k+binCount;row+=binCount){
      for(let j=row-1;j<=row+1;j++){
        const near=bins[j];
        for(let i=0;i<near.length;i++){
          const a=near[i];
          if(a===b)continue;
          const r=.069*(a.size+b.size),d2=(a.p.x-b.p.x)**2+(a.p.z-b.p.z)**2;
          if(d2<r*r)support+=.031*a.size*(1-d2/(r*r))**2;
        }
      }
    }
    return floorAt(Math.hypot(b.p.x,b.p.z))+.020*b.size+.159*(1-Math.exp(-support/.16));
  }
  function drop(b,dt){
    const {p,v,size}=b;
    b.age+=dt;
    if(b.age<=0)return;
    dt=Math.min(dt,b.age);
    const sway=Math.sin(b.age*9+b.phase);
    v.y+=(-6.75-1.65*v.y+.29*sway)*dt;
    v.x+=(.45*sway-2.4*v.x)*dt;
    v.z+=(.37*Math.cos(b.age*8+b.phase)-2.6*v.z)*dt;
    p.addScaledVector(v,dt);
    b.tilt+=(b.spin+1.35*sway)*dt;
    b.turn+=dt*(b.roll+1.4*sway);
    const contact=surface(b.front,p.x,p.y)+size*.065;
    if(p.z<contact){
      p.z+=Math.min(contact-p.z,dt*2.5);
      v.z=Math.max(v.z,0);
      v.y*=Math.exp(-dt*2.6);
    }
    const r=Math.hypot(p.x,p.z),bound=1.133-.071*size;
    if(r>bound&&p.y<.25){
      p.x*=bound/r;p.z*=bound/r;
      v.x*=.35;v.z*=.35;
    }
    if(p.y>.204)return;
    const support=landHeight(b);
    if(p.y<=support){
      b.rest=true;b.base=support;b.front=null;
      bins[bin(p.x,p.z)].push(b);
      b.tilt=Math.asin(Math.sin(b.tilt));
      p.y=support;v.set(0,Math.min(.48,-v.y*.13),0);
    }
  }
  // Hit-test the pile itself in screen space. The rim, floor and the top
  // of a pile can be tens of pixels apart under a shallow camera angle.
  const probe=new T.Vector3();
  function spray(x,y,prev,camera,skinAt){
    const ax=prev?.x??x,ay=prev?.y??y,dx=x-ax,dy=y-ay;
    const radius=Math.max(29,innerHeight*.5*camera.projectionMatrix.elements[5]*.195/camera.position.length());
    let nearest=Infinity,point=null;
    for(const b of pieces){
      if(!b.rest||b.wash)continue;
      probe.copy(b.p).project(camera);
      const px=(probe.x+1)*innerWidth*.5,py=(1-probe.y)*innerHeight*.5;
      const t=clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1),0,1);
      const d2=(px-ax-t*dx)**2+(py-ay-t*dy)**2;
      if(d2>radius**2)continue;
      if(skinAt&&-probe.copy(b.p).applyMatrix4(camera.matrixWorldInverse).z>skinAt(px,py)+.016)continue;
      const near=bins[bin(b.p.x,b.p.z)];
      near.splice(near.indexOf(b),1);
      b.wash=.001;
      moving=settle=true;
      if(d2<nearest){point=b.p.clone();nearest=d2}
    }
    return point;
  }
  function flow(b,dt){
    const {p,v}=b;
    b.wash+=dt;
    const r=Math.max(.001,Math.hypot(p.x,p.z));
    // Water carries wetted fibres in a shallow spiral to the GLB's centre
    // drain. Dry neighbours retain their original contact points.
    const speed=Math.min(1.6,.18+b.wash*2.8),spin=.58*Math.min(1,b.wash*6);
    const response=1-Math.exp(-14*dt);
    v.x+=((-p.x*speed+p.z*spin)/r-v.x)*response;
    v.z+=((-p.z*speed-p.x*spin)/r-v.z)*response;
    p.x+=v.x*dt;p.z+=v.z*dt;
    p.y=T.MathUtils.damp(p.y,.037+.008*Math.sin(15*b.wash+b.phase),11,dt);
    b.tilt*=Math.exp(-dt*10);b.turn+=dt*(2+spin);
    return r<.132;
  }
  function draw(b,id){
    const {p,rest}=b,r=Math.hypot(p.x,p.z),wet=clamp(b.wash*5,0,1);
    const size=b.size*(1-.24*wet)*(b.wash?clamp((r-.132)/.21,0,1):1);
    dummy.position.copy(p);
    dummy.rotation.set(.19*Math.cos(b.phase),b.turn,b.tilt,'YXZ');
    const air=rest?0:.11*Math.sin(12*b.age+b.phase);
    const open=rest?1:clamp(b.age/.07,0,1);
    shapes.setXYZW(id,open,b.bend,b.splay*(1-wet),air*.16*open);
    const compress=rest?Math.max(0,b.v.y)*.34:0;
    dummy.scale.set(size*b.span*(1+air+compress),size*(rest?.78-.33*wet-compress:1-air),size*b.depth*(1-air));
    dummy.updateMatrix();fur.setMatrixAt(id,dummy.matrix);
    fur.setColorAt(id,sample.copy(b.tint).multiplyScalar(1-.38*wet));
    const floor=floorAt(r),w=.269*size*clamp(1-(p.y-floor)*1.65,0,1);
    dummy.position.set(p.x,floor+.005,p.z);
    dummy.rotation.set(0,b.turn,0);dummy.scale.set(w,1,w*.74);
    dummy.updateMatrix();contacts.setMatrixAt(id,dummy.matrix);
  }
  function animate(dt){
    if(!moving)return;
    moving=false;burst=0;cutGap+=dt;
    if(settle){
      // Losing support only lowers the clumps that were resting on it.
      for(const b of pieces)if(b.rest&&!b.wash)b.base=Math.min(b.base,landHeight(b));
      settle=false;
    }
    const n=Math.ceil(dt*100)||1;
    let first=capacity,last=-1;
    for(let i=pieces.length-1;i>=0;i--){
      const b=pieces[i];
      if(b.wash){
        if(flow(b,dt)){
          const tail=pieces.pop();
          if(tail!==b){
            pieces[i]=tail;
            draw(tail,i);tail.slot=i;
            first=i;last=Math.max(i,last);
          }
          continue;
        }
        moving=true;
      }else if(!b.rest){
        for(let j=0;j<n&&!b.rest;j++)drop(b,dt/n);
        moving=true;
      }else if(b.v.y||b.tilt||b.p.y!==b.base){
        b.v.y-=dt*5;
        b.p.y=Math.max(b.base,b.p.y+b.v.y*dt);
        if(b.p.y===b.base)b.v.y=0;
        b.tilt*=Math.exp(-22*dt);
        if(Math.abs(b.tilt)<.003)b.tilt=0;
        moving=true;
      }else if(b.slot===i)continue;
      draw(b,i);b.slot=i;
      first=i;last=Math.max(last,i);
    }
    fur.count=contacts.count=pieces.length;
    if(last>=first){
      // Stationary heaps typically form an unchanged prefix of the buffer.
      for(const a of [shapes,fur.instanceMatrix,contacts.instanceMatrix,fur.instanceColor]){
        a.clearUpdateRanges();
        a.addUpdateRange(first*a.itemSize,(last-first+1)*a.itemSize);
        a.needsUpdate=true;
      }
    }
  }
  function undo(stroke){
    for(const near of bins)near.length=0;
    for(let i=pieces.length-1;i>=0;i--){
      const b=pieces[i];
      if(b.stroke===stroke){pieces.splice(i,1);issued--;continue}
      if(b.rest&&!b.wash)bins[bin(b.p.x,b.p.z)].push(b);
      b.slot=-1;
    }
    mass=removed=0;front=null;credit=.94;settle=moving=true;
  }
  function reset(){
    pieces.length=fur.count=contacts.count=issued=0;
    for(const near of bins)near.length=0;
    credit=.94;removed=mass=burst=cutGap=0;moving=settle=false;front=null;
  }
  function bindGuides(draw,face,ink){
    curves={draw,face,ink};
    refreshProfile();
  }
  function save(){
    // The contact plane and shader materials are shared by every pet.
    fur.dispose();contacts.dispose();lock.dispose();
    return {pieces,issued};
  }
  function restore(state){
    issued=state.issued;
    for(const b of state.pieces){
      pieces.push(b);b.slot=-1;
      if(b.rest&&!b.wash)bins[bin(b.p.x,b.p.z)].push(b);
    }
    moving=pieces.length>0;
  }
  return {save,restore,group,cut,undo,spray,animate,reset,bindGuides,get moving(){return moving},
    get remaining(){return pieces.length},get total(){return issued}};
}
