import * as T from './vendor/three.module.min.js';

// A shallow, circular finite-difference tank. The mask implements a closed
// (zero normal velocity) wall so waves return from the rim, even after release.
export function basin(scene,uniforms){
  const R=1.138, N=89, dx=2*R/(N-1), size=N*N;
  const h=new Float32Array(size),v=new Float32Array(size);
  const inside=new Uint8Array(size),indices=[],cells=[],neighbours=[];
  const geometry=new T.PlaneGeometry(2*R,2*R,N-1,N-1);
  geometry.rotateX(-Math.PI/2);
  const position=geometry.attributes.position;
  position.setUsage(T.DynamicDrawUsage);
  for(let i=0;i<size;i++){
    if(Math.hypot(position.getX(i),position.getZ(i))<R-dx*.6){
      inside[i]=1;cells.push(i);
    }
  }
  for(const i of cells){
    for(const j of [i-1,i+1,i-N,i+N])neighbours.push(inside[j]?j:i);
  }
  const grid=geometry.index.array;
  for(let i=0;i<grid.length;i+=3){
    const a=grid[i],b=grid[i+1],c=grid[i+2];
    if(inside[a]||inside[b]||inside[c])indices.push(a,b,c);
  }
  geometry.setIndex(indices);
  const ids=new Uint16Array(cells),adj=new Uint16Array(neighbours);
  const slope=new T.BufferAttribute(new Float32Array(size*2),2).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('slope',slope);
  const surface=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec2 slope;
      varying vec3 pos;
      varying vec2 gradient;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        pos=world.xyz;
        gradient=slope;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      varying vec3 pos;
      varying vec2 gradient;
      uniform float level;
      void main(){
        vec2 p=pos.xz;
        float r=length(p);
        if(r>1.125)discard;
        float rim=smoothstep(1.064,1.128,r);
        vec2 g=gradient*1.75+.17*rim*p;
        vec3 n=normalize(vec3(-g.x,1.,-g.y));
        vec3 view=normalize(cameraPosition-pos);
        vec3 ray=reflect(-view,n);
        float fresnel=pow(1.-clamp(dot(view,n),0.,1.),3.);
        // Reflected panes from the left window and broad overhead light.
        vec2 q=p+.98*ray.xz/max(.34,ray.y);
        float sky=smoothstep(.07,.47,-q.x)*smoothstep(-3.4,-2.6,q.y);
        float bar=smoothstep(.02,.12,abs(q.x+.69))*smoothstep(.03,.12,abs(q.y+1.55));
        float shine=pow(max(0.,dot(ray,normalize(vec3(-.25,.52,-.84)))),45.);
        float spark=pow(max(0.,dot(ray,normalize(vec3(.18,.64,-.75)))),115.);
        vec3 c=mix(vec3(.028,.28,.375),vec3(.18,.62,.74),smoothstep(.4,1.08,r));
        float crest=smoothstep(.026,.18,length(g));
        c+=.88*(pos.y-.038)+.28*dot(g,vec2(.8,.55));
        c+=vec3(.61,.74,.79)*sky*(.12+.35*bar);
        float light=.94*shine+1.4*spark+.55*rim+.52*fresnel+.13*crest;
        c=mix(c,vec3(1.),min(1.,light));
        gl_FragColor=vec4(c,level*clamp(.43+.16*sky*bar+.20*crest+.65*light,.26,.93)*(1.-smoothstep(1.109,1.125,r)));
        #include <colorspace_fragment>
      }`
  }));
  surface.visible=false;surface.renderOrder=1;scene.add(surface);
  let rest=0,carry=0;
  const gridIndex=x=>Math.round((x+R)/dx);
  function kick(x,z,power){
    const col=gridIndex(x),row=gridIndex(z);
    // A depression surrounded by a raised ring conserves displaced volume.
    for(let j=Math.max(1,row-4);j<=Math.min(N-2,row+4);j++){
      for(let k=Math.max(1,col-4);k<=Math.min(N-2,col+4);k++){
        const i=j*N+k;
        if(!inside[i])continue;
        const d=((k*dx-R-x)**2+(j*dx-R-z)**2)/.0022;
        v[i]+=(d-1)*Math.exp(-d)*power;
      }
    }
    rest=2.65;
  }
  function step(){
    for(let k=0;k<ids.length;k++){
      const i=ids[k],a=4*k;
      const lap=h[adj[a]]+h[adj[a+1]]+h[adj[a+2]]+h[adj[a+3]]-4*h[i];
      v[i]=(v[i]+.34*lap-.001*h[i])*.958;
    }
    for(let k=0;k<ids.length;k++){
      const i=ids[k];h[i]=T.MathUtils.clamp(h[i]+v[i],-.026,.037);
    }
  }
  function animate(dt,wet){
    const level=uniforms.level.value=T.MathUtils.damp(uniforms.level.value,wet?1:0,6,dt);
    surface.visible=level>.02;
    surface.position.y=.006+.032*level;
    if(!rest)return;
    rest=Math.max(0,rest-dt);
    if(!rest){h.fill(0);v.fill(0)}
    carry+=dt;
    while(carry>=1/70){step();carry-=1/70}
    for(let k=0;k<ids.length;k++){
      const i=ids[k],a=4*k;
      position.array[3*i+1]=h[i];
      slope.setXY(i,(h[adj[a+1]]-h[adj[a]])/(2*dx),(h[adj[a+3]]-h[adj[a+2]])/(2*dx));
    }
    position.needsUpdate=slope.needsUpdate=true;
  }
  return {kick,animate,height(x,z){
    return surface.position.y+(h[gridIndex(x)+N*gridIndex(z)]||0);
  },get active(){return rest>0||surface.visible&&uniforms.level.value<.999}};
}
