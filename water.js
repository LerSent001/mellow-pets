import {basin} from './basin.js?v=salon6';
import * as T from './vendor/three.module.min.js';

// All strips are static. Their local x is the side, y the travel time, z the nozzle
// or droplet index. The GPU animates each sheet without per-frame mesh uploads.
function strips(count,steps,uniforms,vertexShader,fragmentShader){
  const vertices=[],indices=[];
  for(let i=0;i<count;i++){
    for(let j=0;j<=steps;j++){
      const k=vertices.length/3;
      vertices.push(-1,j/steps,i,1,j/steps,i);
      if(j)indices.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms,vertexShader,fragmentShader,
    side:T.DoubleSide,forceSinglePass:true,
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  return mesh;
}

function shower(uniforms){
  const head=new T.Group();
  // Increasing spacing between samples accelerates the glints along the arc.
  const jets=strips(13,18,uniforms,`
    uniform float clock;
    uniform vec3 source;
    varying vec3 st;
    void main(){
      float i=position.z,t=position.y;
      float a=i*2.39996,r=sqrt(i/12.);

      vec3 side=normalize(vec3(source.y,-source.x,0.));
      vec3 up=normalize(cross(side,source));
      vec3 radial=r*(cos(a)*side+sin(a)*up);
      float s=t*(.72+.28*t);
      float phase=t-clock*(3.85+.9*fract(i*.75488))+i*.3757;
      vec3 p=mix(source,vec3(0.),s)+radial*mix(.061,.134,s);
      p.y+=.084*s*(1.-s);
      p+=side*(.0027*s*sin(phase*16.));
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vec3 tangent=-source+.065*radial+vec3(0.,.084*(1.-2.*s),0.);
      vec2 path=(modelViewMatrix*vec4(tangent,0.)).xy;
      float width=(.0064+.0032*fract(i*.413+ .31))*(1.-.16*s+.14*sin(phase*21.));
      mv.xy+=position.x*width*normalize(vec2(-path.y,path.x));
      gl_Position=projectionMatrix*mv;
      st=vec3(position.x,phase,t);
    }`,`
    varying vec3 st;
    void main(){
      float crest=smoothstep(.18,.92,sin(st.y*15.)+.38*sin(st.y*26.));
      float edge=1.-smoothstep(.53,1.,abs(st.x));
      float light=1.-smoothstep(.09,.74,abs(st.x+.26));
      vec3 c=mix(vec3(.065,.37,.55),vec3(.92,1.,1.),.12+.57*light+.25*crest);
      float fade=1.-smoothstep(.9,1.,st.z);
      gl_FragColor=vec4(c,edge*fade*(.63+.24*crest+.21*light));
      #include <colorspace_fragment>
    }`);
  jets.renderOrder=3;
  // Small translucent beads stay at the impact. The remaining drops rebound.
  const spray=strips(30,1,uniforms,`
    uniform float clock;
    varying vec2 uvDrop;
    varying float alpha;
    void main(){
      float i=position.z;
      float seed=fract(i*.618034+.071),speed=fract(i*.414214+.24);
      float age=fract(clock*(1.9+speed*1.7)+seed);
      float bubble=1.-step(10.,i);
      float a=i*2.4+.26*sin(clock*4.+i);
      vec3 dir=vec3(cos(a),0.,sin(a));
      vec3 p=dir*(.035+seed*.055+age*mix(.12,.026,bubble));
      p.y=.012+mix((.16+.24*speed)*age*(1.-age),.014*age,bubble);
      p.z+=.024;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      uvDrop=vec2(position.x,position.y*2.-1.);
      float radius=mix(.006+.006*seed,.012+.012*speed,bubble);
      vec2 drift=vec2(dir.x,.85-1.7*age);
      vec2 along=normalize(drift+vec2(.001));
      vec2 across=vec2(-along.y,along.x);
      mv.xy+=radius*(across*uvDrop.x+along*uvDrop.y*(1.+(1.-bubble)*.55));
      gl_Position=projectionMatrix*mv;
      alpha=smoothstep(0.,.13,age)*(1.-smoothstep(.53,1.,age));
    }`,`
    varying vec2 uvDrop;
    varying float alpha;
    void main(){
      float r=length(uvDrop);
      float rim=smoothstep(.42,.8,r);
      float shine=1.-smoothstep(.03,.42,length(uvDrop-vec2(-.27,.36)));
      float opacity=(.27+.49*rim+.56*shine)*(1.-smoothstep(.74,1.,r));
      vec3 c=mix(vec3(.34,.66,.72),vec3(1.),min(1.,.74*rim+shine));
      gl_FragColor=vec4(c,opacity*alpha);
      #include <colorspace_fragment>
    }`);
  spray.renderOrder=4;
  head.add(jets,spray);
  head.visible=false;
  return head;
}


function fitting(){
  const hub=new T.Group();
  const mint=new T.MeshStandardMaterial({color:0x68d1b5,roughness:.25,metalness:.18});
  const rim=new T.MeshStandardMaterial({color:0xf7ffff,roughness:.19,metalness:.37});
  const face=new T.MeshStandardMaterial({color:0x456765,roughness:.34});
  function part(geometry,mat,x,y,z){
    const piece=new T.Mesh(geometry,mat);
    piece.position.set(x,y,z);hub.add(piece);return piece;
  }
  // The local Y axis points out of the spray cone.
  part(new T.CylinderGeometry(.079,.088,.065,24),mint,0,.044,0);
  part(new T.SphereGeometry(.079,20,10),mint,0,.072,0).scale.y=.62;
  part(new T.CylinderGeometry(.089,.09,.017,24),rim,0,.008,0);
  part(new T.CylinderGeometry(.08,.08,.01,24),face,0,-.004,0);
  part(new T.CylinderGeometry(.032,.04,.246,16),mint,.14,.054,0).rotation.z=Math.PI*.55;
  part(new T.CylinderGeometry(.034,.034,.04,16),rim,.26,.036,0).rotation.z=Math.PI*.55;
  part(new T.CylinderGeometry(.053,.053,.01,20),rim,0,.11,0);
  part(new T.SphereGeometry(.045,16,8),mint,0,.109,0).scale.y=.34;

  return hub;
}

// Keep a bounded set of independent drops in world space. A moving nozzle
// never carries previously emitted water along with it.
export function createWater(scene){
  const source=new T.Vector3(.20,.34,.32);
  const uniforms={clock:{value:0},level:{value:0},source:{value:source}};
  const pool=basin(scene,uniforms),spray=shower(uniforms);
  const hub=fitting(),axis=new T.Vector3(),side=new T.Vector3(),back=new T.Vector3();
  const basis=new T.Matrix4(),eye=new T.Vector3();
  // Bake local nozzle and handle vertices once. The depth pass below
  // checks the actual metal rim even when it overhangs a paw or ear.
  const hull=[];
  for(const piece of hub.children){
    piece.updateMatrix();
    const vertices=piece.geometry.attributes.position;
    for(let i=0;i<vertices.count;i++)hull.push(new T.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(piece.matrix));
  }
  const vertex=new T.Vector3();
  spray.add(hub);
  function placeShower(point,camera){
    // Work in view space, including overhead views. Raise the rigid head
    // and the start of every jet together when the handle crosses a ridge.
    spray.quaternion.copy(camera.quaternion);
    eye.copy(point).applyMatrix4(camera.matrixWorldInverse);
    const lens=innerHeight*.5*camera.projectionMatrix.elements[5];
    const depth=-eye.z;
    // Probe along the spray cone before solving the solid head.
    let lift=.32;
    for(let k=1;k<=8;k++){
      const t=k/8,scale=lens/(depth-t*lift);
      const u=innerWidth*.5+(eye.x+source.x*t)*scale;
      const v=innerHeight*.5-(eye.y+source.y*t)*scale;
      for(let j=-1;j<=1;j++){
        const d=coat.skinAt(u+j*scale*.065,v+j*scale*.038);
        lift=Math.max(lift,(depth-d+.045)/t);
      }
    }
    for(let pass=0;pass<5;pass++){
      source.z=Math.min(2.4,lift);
      hub.position.copy(source);
      axis.copy(source);axis.y-=.084;axis.normalize();
      side.set(axis.y,-axis.x,0).normalize();
      back.crossVectors(side,axis);
      hub.quaternion.setFromRotationMatrix(basis.makeBasis(side,axis,back));
      if(pass===4||lift>=2.4)break;
      for(const point of hull){
        vertex.copy(point).applyMatrix4(basis);
        const scale=lens/(depth-source.z-vertex.z);
        const u=innerWidth*.5+(eye.x+source.x+vertex.x)*scale;
        const v=innerHeight*.5-(eye.y+source.y+vertex.y)*scale;
        lift=Math.max(lift,depth-coat.skinAt(u,v)-vertex.z+.04);
      }
      if(lift===source.z)break;
    }
  }
  const limit=180;
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 N;
      varying float soap;
      void main(){
        N=normalMatrix*normal;
        soap=instanceColor.r;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 N;
      varying float soap;
      void main(){
        vec3 n=normalize(N);
        float shine=pow(max(0.,dot(n,normalize(vec3(-.4,.48,.85)))),26.);
        float rim=pow(1.-abs(n.z),1.3);
        vec3 c=mix(vec3(.035,.34,.61),vec3(.68,.87,1.),soap);
        c+=shine+rim*.63+max(0.,n.y)*.24;
        gl_FragColor=vec4(c,min(1.,.45+soap*.39+rim+.7*shine));
        #include <colorspace_fragment>
      }`
  }),limit);
  drops.setColorAt(0,new T.Color());
  drops.frustumCulled=false;drops.renderOrder=5;drops.count=0;scene.add(drops);
  const bead=new T.Object3D(),shade=new T.Color();
  const store=Array.from({length:limit},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}));
  let slot=0,next=0,soapy=0,body=false,coat,turn=0,filling=false;
  function emit(point,foam,scrub=false){
    const b=store[slot++%limit],a=Math.random()*6.283;
    const speed=.19+Math.random()*(body?.51:.84);
    const x=Math.sin(a),z=Math.cos(a);
    b.p.copy(point);b.p.x+=x*.066;b.p.z+=z*.066;b.p.y+=.02;
    b.v.set(x*speed-.084,(scrub?.52:body?-.19:.58)+Math.random()*.62,z*speed+(body?.15:0));
    b.soap=foam;b.rest=false;b.flow=0;b.travel=0;b.follow=body&&!scrub&&Math.random()<.69;
    b.size=foam?.018+.03*Math.random():.007+.011*Math.random();
    b.life=foam?1.1+Math.random()*.88:.98;
  }
  function burst(){
    const p=spray.position;
    if(!body)pool.kick(p.x,p.z,.019);
    for(let i=0;i<5;i++)emit(p,i<2&&soapy>0);
  }
  return {
    get active(){return pool.active||spray.visible||drops.count>0},
    aim(point,onPet,soap,camera){
      if(!point){spray.visible=false;return}
      const moved=!spray.visible||point.distanceToSquared(spray.position)>.026;
      body=onPet;
      if(soap)soapy=.18;
      placeShower(point,camera);
      spray.position.copy(point);spray.visible=true;
      if(moved&&next<.02)next=0;
    },
    contact(point){
      body=true;
      for(let j=0;j<4;j++)emit(point,true,true);
    },
    reset(petCoat){
      coat=petCoat;next=soapy=0;filling=false;
      for(const b of store)b.life=0;
      drops.count=0;spray.visible=false;
    },
    animate(time,dt,wet,angle,pitch){
      if(wet&&!filling){
        pool.kick(-.81,.52,.013);
        pool.kick(.74,-.42,.011);
      }else if(wet&&Math.abs(angle-turn)>.004){
        // Water displaced by the paws as the animal turns in the bath.
        const strength=Math.min(.005,Math.abs(angle-turn)*.05);
        pool.kick(.59*Math.sin(angle+.42),.59*Math.cos(angle+.42),strength);
        pool.kick(.59*Math.sin(angle-.42),.59*Math.cos(angle-.42),-strength);
      }
      filling=wet;
      turn=angle;

      uniforms.clock.value=time;
      if(spray.visible){
        next-=dt;
        if(next<=0){burst();next=.042}
      }else next=0;
      soapy-=dt;
      pool.animate(dt,wet);
      let i=0;
      for(const b of store){
        if(b.life<=0)continue;
        const {p,v,soap}=b;
        b.life-=dt;
        if(!b.rest)v.y-=dt*(soap?3.9:6.2);
        p.addScaledVector(v,dt);
        let r=Math.hypot(p.x,p.z)||.001;
        if(b.follow&&!b.rest&&r<.98){
          const surface=coat.radiusAt(p.y,Math.atan2(p.x,p.z)-turn)+b.size+.052;
          b.flow-=dt;b.travel+=dt;
          if(r<surface+.022&&b.flow<=0&&b.travel<.53&&soap){
            const a=Math.atan2(p.x,p.z)-turn;
            coat.runoff(Math.sin(a)*(surface-.074),p.y,Math.cos(a)*(surface-.074));
            b.flow=.06;
          }
          if(r<surface){
            p.x*=surface/r;p.z*=surface/r;r=surface;
            v.x*=.74;v.z*=.74;v.y=Math.max(-1.32,v.y);
          }
        }
        if(r>1.09){
          p.x*=1.09/r;p.z*=1.09/r;
          v.x*=-.25;v.z*=-.25;
        }
        const edge=pool.height(p.x,p.z)+b.size*.28;
        if(b.rest||p.y<=edge){
          if(!b.rest){
            pool.kick(p.x,p.z,Math.min(.009,.003-.002*v.y));
            if(!soap){b.life=0;continue}
            b.rest=true;v.y=0;
          }
          p.y=edge;
          if(spray.visible&&!body){
            const x=p.x-spray.position.x,z=p.z-spray.position.z;
            const f=dt*27*Math.max(0,1-(x*x+z*z)*8);
            v.x+=x*f;v.z+=z*f;
            if(f>.01)b.life-=dt*3;
          }
          const friction=Math.exp(-3*dt);
          v.x=v.x*friction+.26*dt*p.z;v.z=v.z*friction-.26*dt*p.x;
        }
        const scale=b.size*T.MathUtils.clamp(b.life*5,0,1);
        bead.position.copy(p);
        bead.scale.set(scale,scale*(b.rest?.69:soap?1:1+Math.abs(v.y)*1.25),scale);
        bead.updateMatrix();drops.setMatrixAt(i,bead.matrix);
        drops.setColorAt(i++,shade.setRGB(soap?1:0,0,0));
      }
      drops.count=i;
      if(i){drops.instanceColor.needsUpdate=drops.instanceMatrix.needsUpdate=true}
    }
  };
}
