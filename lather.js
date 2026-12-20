import * as T from './vendor/three.module.min.js';

// Sample by area so the broad back gets as much lather as the dense ear mesh.
// Root ids and the small polar collision field are baked once per pet.
export function lather(mesh,weight,face,values,flow,uniforms,deform,mark,rig,skinSource){
  const vertices=mesh.geometry.attributes.position.array;
  const profile=new Float32Array(48*52);
  // Surface bins let a jet or a descending rivulet visit just the nearby
  // hair roots. Distances below are in pet space, independent of the camera.
  const first=new Int32Array(32**3).fill(-1),link=new Int32Array(weight.length);
  const bin=(x,y,z)=>Math.floor(16+8*x)+32*Math.floor(4+8*y)+1024*Math.floor(16+8*z);
  let area=0;
  for(let i=0;i<weight.length;i++){
    area+=weight[i];
    const j=i*3,x=vertices[j],z=vertices[j+2];
    if(weight[i]){
      const bucket=bin(x,vertices[j+1],z);
      link[i]=first[bucket];first[bucket]=i;
    }
    const row=Math.floor(vertices[j+1]*25);
    const col=Math.floor(Math.atan2(x,z)*48/(2*Math.PI)+48)%48;
    for(let y=Math.max(0,row-1);y<=row+1;y++)for(let a=-1;a<=1;a++){
      const k=y*48+(col+a+48)%48;
      profile[k]=Math.max(profile[k],Math.hypot(x,z));
    }
  }
  function radiusAt(y,theta){
    const col=Math.floor(theta*48/(2*Math.PI)+48)%48;
    return profile[Math.floor(y*25)*48+col]||0;
  }
  const count=2600,ids=new Uint32Array(count);
  for(let n=0,i=0,sum=0;i<weight.length;i++){
    sum+=weight[i];
    while(n<count&&sum>(n+.5)*area/count)ids[n++]=i;
  }
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:`varying vec3 N; varying float ambient;
    ${deform}
    ${skinSource}
    void main(){
      N=normalMatrix*normal;
      vec3 loc=instanceMatrix[3].xyz;
      vec3 radial=normalMatrix*normalize(vec3(loc.x,loc.y*.58-.44,loc.z));
      ambient=.78+.2*dot(radial,vec3(-.41,.76,.52));
      vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
      vec4 spot=vec4(pose(p,loc),1.);
      if(posing)spot=skin()*spot;
      gl_Position=projectionMatrix*modelViewMatrix*spot;
    }`,
    fragmentShader:`varying vec3 N; varying float ambient;
    void main(){
      vec3 n=normalize(N);
      float fresnel=pow(1.-abs(n.z),1.6);
      float light=dot(n,vec3(-.36,.82,.31));
      float spec=pow(max(0.,dot(n,normalize(vec3(-.42,.59,.78)))),55.);
      vec3 c=mix(vec3(.52,.71,.81),vec3(.99,.99,.985),smoothstep(-.63,.91,light));
      c=c*ambient+vec3(.37,.29,.31)*fresnel+.64*spec;
      float film=smoothstep(.35,.98,abs(n.z));
      c-=vec3(.12,.095,.035)*film;
      c+=.28*pow(max(0.,dot(n,normalize(vec3(.3,-.48,.67)))),14.);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  });
  const foam=new T.InstancedMesh(new T.SphereGeometry(1,7,5),material,count);
  const binding=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  foam.geometry.setAttribute('binding',binding);
  foam.instanceMatrix.setUsage(T.DynamicDrawUsage);
  foam.frustumCulled=false;foam.count=0;mesh.add(foam);
  const dummy=new T.Object3D(),offset=new Float32Array(count),speed=new Float32Array(count);
  const size=new Float32Array(count);
  const goal=new Float32Array(weight.length),queued=new Uint8Array(weight.length);
  const changing=new Uint32Array(weight.length);
  let pending=0,settle=0;
  function set(i,amount){
    if(amount===goal[i])return;
    goal[i]=amount;
    if(!queued[i]){queued[i]=1;changing[pending++]=i}
  }
  function touch(x,y,z,radius,power,scrub,visible){
    const min=bin(x-radius,y-radius,z-radius);
    const limit=bin(x+radius,y+radius,z+radius);
    const r2=radius*radius;
    let freed=0;
    for(let a=min>>10;a<=limit>>10;a++)
    for(let b=(min>>5)&31;b<=((limit>>5)&31);b++)
    for(let c=min&31;c<=(limit&31);c++){
      for(let i=first[(a<<10)+(b<<5)+c];i>=0;i=link[i]){
        const j=i*3,dx=vertices[j]-x,dy=vertices[j+1]-y,dz=vertices[j+2]-z;
        const d2=dx*dx+dy*dy+dz*dz;
        if(d2>=r2||(!goal[i]&&!scrub)||visible&&!visible(i))continue;
        const edge=1-T.MathUtils.smoothstep(d2/r2,.09,1);
        if(scrub)set(i,Math.max(goal[i],edge*(1-.36*face[i])));
        else{
          const amount=goal[i]*edge*power;
          if(amount<.0005)continue;
          set(i,goal[i]-amount<.034?0:goal[i]-amount);
          freed+=amount;
        }
      }
    }
    return freed;
  }
  function disturb(point,wash){
    for(let b=0;b<count;b++){
      const i=ids[b],j=3*i;
      if(values[4*i+1]<.03)continue;
      const d=(vertices[j]-point.x)**2+(vertices[j+1]-point.y)**2+(vertices[j+2]-point.z)**2;
      if(d>.16)continue;
      speed[b]=Math.min(1.2,speed[b]+(1-d/.16)*(wash?.42:.86));
    }
    settle=.54;
  }
  function rebuild(dt){
    let n=0;
    for(let b=0;b<count;b++){
      const i=ids[b],j=i*3;
      const amount=values[i*4+1]*(1-.38*face[i]);
      if(amount<.05){offset[b]=speed[b]=0;continue}
      const grain=(b*17431%65521)/65521;
      const r=(.028+.045*grain*grain)*Math.sqrt(amount);
      const f=dt?1-Math.exp(-18*dt):1;
      size[b]+=(r-size[b])*f;
      // Damped normal spring with a downward slip along the bubble mound.
      speed[b]-=(offset[b]*183+speed[b]*19)*dt;
      offset[b]+=speed[b]*dt;
      const slip=offset[b];
      const lift=.008+size[b]*.33+.011*Math.sin(vertices[j]*21+vertices[j+1]*15)-slip*.42;
      const tool=uniforms.pressure.value;
      dummy.position.set(vertices[j]+flow[j]*lift+slip*(vertices[j]-tool.x)*1.8,
        vertices[j+1]+flow[j+1]*lift-slip,vertices[j+2]+flow[j+2]*lift+slip*(vertices[j+2]-tool.z)*1.8);
      const squeeze=1-Math.min(.42,slip*6);
      dummy.scale.set(size[b]*1.15/Math.sqrt(squeeze),size[b]*squeeze*.95,size[b]*1.12);
      for(let k=0;k<4;k++)binding.array[n*4+k]=rig.binding[i*4+k];
      dummy.updateMatrix();foam.setMatrixAt(n++,dummy.matrix);
    }
    foam.count=n;binding.needsUpdate=true;
    if(n){foam.instanceMatrix.clearUpdateRanges();foam.instanceMatrix.addUpdateRange(0,n*16);foam.instanceMatrix.needsUpdate=true}
  }
  function reset(){
    for(let i=0;i<goal.length;i++)goal[i]=values[4*i+1];
    queued.fill(0);speed.fill(0);offset.fill(0);pending=settle=0;
    rebuild(0);
  }
  function tick(dt,body){
    if(!pending&&!settle)return false;
    if(pending)body.needsUpdate=true;
    for(let a=pending-1;a>=0;a--){
      const i=changing[a],k=i*4;
      const target=goal[i],level=values[k+1];
      // Suds lose height before bursting. Water remains in the coat.
      const rate=target<level?12+(i%11):17;
      values[k+1]+=(target-level)*(1-Math.exp(-rate*dt));
      values[k]+=((.64+.21*target)-values[k])*(1-Math.exp(-16*dt));
      if(Math.abs(target-values[k+1])<.013){
        values[k+1]=target;
        queued[i]=0;changing[a]=changing[--pending];
      }
      mark(i);
    }
    settle=Math.max(0,settle-dt);
    rebuild(dt);
    return true;
  }
  return {ids,foam,touch,reset,tick,disturb,radiusAt};
}
