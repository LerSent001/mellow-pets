import * as T from './vendor/three.module.min.js';

// Sample by area so the broad back gets as much lather as the dense ear mesh.
// Root ids and the small polar collision field are baked once per pet.
export function lather(mesh,weight,face,values,flow,uniforms,deform,mark,rig,skinSource,draw){
  const vertices=mesh.geometry.attributes.position.array;
  const profile=new Float32Array(48*52);
  // Surface bins let a jet or a descending rivulet visit just the nearby
  // hair roots. Distances below are in pet space, independent of the camera.
  const first=new Int32Array(32**3).fill(-1),link=new Int32Array(weight.length);
  const surface=new Float32Array(vertices.length);
  const cell=n=>Math.min(31,Math.max(0,Math.floor(n)));
  const bin=(x,y,z)=>cell(16+8*x)+32*cell(4+8*y)+1024*cell(16+8*z);
  let area=0;
  for(let i=0;i<weight.length;i++){
    area+=weight[i];
    const j=i*3,x=vertices[j],z=vertices[j+2];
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
  // Dust lives on the same surface samples as the ribbons. Bake it once,
  // with soft smears, smaller spatters and more mud around the paws.
  let pattern;
  const dirt=new Float32Array(weight.length);
  function prepare(on){
    if(on&&!pattern){
      pattern=new Float32Array(weight.length);
      const {sin,cos}=Math,fade=T.MathUtils.smoothstep;
      for(let i=0;i<weight.length;i++){
        if(!weight[i])continue;
        const j=3*i,x=vertices[j],y=vertices[j+1],z=vertices[j+2];
        const a=sin(13*x+4*y+9*z+.66*cos(21*y-8*z));
        const b=cos(18*y-7*x+4*z+sin(15*z+7*x));
        const grit=sin(47*x+36*z)*cos(62*y-13*z)+.4*sin(103*z-73*x+41*y);
        const paws=1-fade(y,.05,.34);
        const stain=fade(a+.87*b+.82*grit+.86*paws,.22,1.74);
        const dots=fade(grit,.79,1.32);
        pattern[i]=Math.min(1,.94*stain+.74*dots+.36*paws)*(1-.76*face[i]);
      }
    }
    // Geometry and hit tests share one wash surface, rebuilt only when
    // entering wash mode after changing the cut or combing a lock.
    first.fill(-1);
    for(let i=0;i<weight.length;i++){
      if(on){
        const j=3*i,tip=i*16+12;
        for(let k=0;k<3;k++)surface[j+k]=weight[i]?.16*vertices[j+k]+.84*draw[tip+k]:vertices[j+k];
        if(weight[i]){
          const bucket=bin(surface[j],surface[j+1],surface[j+2]);
          link[i]=first[bucket];first[bucket]=i;
        }
      }
      values[i*4]=on?pattern[i]:0;
      values[i*4+1]=0;
    }
  }
  function set(i,amount,soil=dirt[i]){
    if(amount===goal[i]&&soil===dirt[i])return;
    dirt[i]=soil;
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
        const j=i*3,dx=surface[j]-x,dy=surface[j+1]-y,dz=surface[j+2]-z;
        const d2=dx*dx+dy*dy+dz*dz;
        if(d2>=r2||(!goal[i]&&!dirt[i]&&!scrub)||visible&&!visible(i))continue;
        const edge=1-T.MathUtils.smoothstep(d2/r2,.09,1);
        if(scrub)set(i,Math.max(goal[i],edge*(1-.36*face[i])));
        else{
          const amount=goal[i]*edge*power;
          // Only direct contact with the jet lifts mud. Runoff pops suds.
          const removed=visible?dirt[i]*edge*power:0;
          if(amount+removed<.0005)continue;
          const bubbles=goal[i]-amount,soil=dirt[i]-removed;
          set(i,bubbles<.034?0:bubbles,soil<.025?0:soil);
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
      const d=(surface[j]-point.x)**2+(surface[j+1]-point.y)**2+(surface[j+2]-point.z)**2;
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
      const lift=.006+size[b]*.35+.011*Math.sin(surface[j]*21+surface[j+1]*15)-slip*.42;
      const tool=uniforms.pressure.value;
      // Rest on the outer lock, including grown, combed and clipped hair.
      dummy.position.set(surface[j]+flow[j]*lift+slip*(surface[j]-tool.x)*1.8,
        surface[j+1]+flow[j+1]*lift-slip,
        surface[j+2]+flow[j+2]*lift+slip*(surface[j+2]-tool.z)*1.8);
      const squeeze=1-Math.min(.42,slip*6);
      dummy.scale.set(size[b]*1.15/Math.sqrt(squeeze),size[b]*squeeze*.95,size[b]*1.12);
      for(let k=0;k<4;k++)binding.array[n*4+k]=rig.binding[i*4+k];
      dummy.updateMatrix();foam.setMatrixAt(n++,dummy.matrix);
    }
    foam.count=n;binding.needsUpdate=true;
    if(n){foam.instanceMatrix.clearUpdateRanges();foam.instanceMatrix.addUpdateRange(0,n*16);foam.instanceMatrix.needsUpdate=true}
  }
  function reset(){
    for(let i=0;i<goal.length;i++){goal[i]=values[4*i+1];dirt[i]=values[4*i]}
    queued.fill(0);speed.fill(0);offset.fill(0);pending=settle=0;
    rebuild(0);
  }
  function tick(dt,body){
    if(!pending&&!settle)return false;
    if(pending)body.needsUpdate=true;
    for(let a=pending-1;a>=0;a--){
      const i=changing[a],k=i*4;
      const target=goal[i],level=values[k+1];
      // Suds lose height before bursting. Soil fades independently.
      const rate=target<level?12+(i%11):17;
      values[k+1]+=(target-level)*(1-Math.exp(-rate*dt));
      values[k]+=(dirt[i]-values[k])*(1-Math.exp(-16*dt));
      if(Math.abs(target-values[k+1])<.013&&Math.abs(dirt[i]-values[k])<.008){
        values[k]=dirt[i];
        values[k+1]=target;
        queued[i]=0;changing[a]=changing[--pending];
      }
      mark(i);
    }
    settle=Math.max(0,settle-dt);
    rebuild(dt);
    return true;
  }
  function save(){
    // A pet switched out mid-rinse resumes at the target of the last stroke.
    for(let j=0;j<pending;j++){
      const i=changing[j];
      values[i*4]=dirt[i];values[i*4+1]=goal[i];
    }
  }
  return {ids,foam,surface,prepare,save,touch,reset,tick,disturb,radiusAt};
}
