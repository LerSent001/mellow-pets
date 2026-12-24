import * as T from './vendor/three.module.min.js';

// Seconds, jump height and direction. No local joints are animated:
// muzzle, whiskers, groomed coat and clips travel in the same rigid frame.
const greetings={
  cat:     [1.28,.184, 1],
  shaded:  [1.30,.172,-1],
  snow:    [1.16,.210,-1],
  apricot: [1.21,.205, 1],
  shiba:   [1.19,.195, 1],
  lop:     [1.23,.274,-1]
};
const smooth=T.MathUtils.smoothstep;
function beat(t,start,peak,end){
  return smooth(t,start,peak)*(1-smooth(t,peak,end));
}
function hop(t,start,end){
  const u=T.MathUtils.clamp((t-start)/(end-start),0,1);
  return 4*u*(1-u);
}

// Ease the angular velocity up and down with a short cruise in between.
// This keeps the back view legible even when the frame rate is low.
function spin(t){
  const u=Math.min(1,t/.845),r=.25;
  if(u<r)return u*u/(2*r*(1-r));
  if(u>1-r)return 1-(1-u)**2/(2*r*(1-r));
  return (u-.5*r)/(1-r);
}

function greet({kind,model,shadow}){
  const [duration,lift,sign]=greetings[kind];
  const opacity=shadow.material.opacity;
  function sample(t){
    const flight=hop(t,0,.745);
    const bounce=hop(t,.745,.915);
    const yaw=sign*(Math.PI*2*spin(t)+.13*beat(t,.66,.845,1));
    // One continuous, uniform rise from the basin. Peak on touchdown
    // and settle gently without squashing the face or moving the clips.
    const size=.12+.88*smooth(t,0,.69)+.043*beat(t,.54,.745,.986);
    model.scale.setScalar(size);
    shadow.scale.setScalar(size);
    // Bank in the air, keeping all paws level at both contacts.
    const lean=flight*flight;
    model.rotation.set(-.068*lean+.036*bounce*bounce,yaw,
      sign*.108*lean*Math.cos(t*Math.PI/.745),'YXZ');
    model.position.y=lift*(flight+.156*bounce);
    // The footprint follows the turn on the floor, never the jump or bank.
    shadow.rotation.y=yaw;
    shadow.material.opacity=opacity*size*(1-.78*flight-.24*bounce);
  }
  function reset(){
    model.scale.setScalar(1);shadow.scale.setScalar(1);
    model.position.y=0;
    model.rotation.set(0,0,0,'XYZ');
    shadow.rotation.y=0;
    shadow.material.opacity=opacity;
    // Pointer-down can hit-test synchronously, before the next render.
    model.updateWorldMatrix(true,true);
  }
  return {duration,sample,reset};
}

// A small, shared billboard atlas. The puffs track the basin and the glints
// sit alongside the face, independent of screen size and pixel density.
function flourish(scene){
  const atlas=document.createElement('canvas');atlas.width=384;atlas.height=128;
  const c=atlas.getContext('2d');
  const puff=c.createRadialGradient(64,54,22,64,64,62);
  puff.addColorStop(0,'#fffef6');puff.addColorStop(.73,'#fff3e2');
  puff.addColorStop(.9,'#ffe6cfb0');puff.addColorStop(1,'#ffdec200');
  c.fillStyle=puff;c.fillRect(0,0,128,128);
  c.lineJoin='round';c.lineWidth=8;c.strokeStyle='#fffcf0';
  c.translate(192,64);
  c.beginPath();c.moveTo(0,-58);
  for(let j=0;j<4;j++){c.quadraticCurveTo(6,-7,53,0);c.rotate(Math.PI/2)}
  c.closePath();c.stroke();c.fillStyle='#ffca55';c.fill();
  c.translate(128,0);
  c.beginPath();c.moveTo(0,51);c.bezierCurveTo(-89,-9,-43,-71,0,-32);
  c.bezierCurveTo(43,-71,89,-9,0,51);c.stroke();c.fillStyle='#ff8196';c.fill();
  const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace;
  const count=22;
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  g.instanceCount=count;
  const settings=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
  const centres=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  g.setAttribute('settings',settings);g.setAttribute('centre',centres);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,uniforms:{atlas:{value:map}},
    vertexShader:`attribute vec4 centre;attribute vec3 settings;
      varying vec2 v;varying float opacity;
      void main(){
        float c=cos(settings.x),s=sin(settings.x);
        vec4 p=modelViewMatrix*vec4(centre.xyz,1.);
        p.xy+=mat2(c,s,-s,c)*position.xy*centre.w;
        gl_Position=projectionMatrix*p;
        v=vec2((.02+uv.x*.96+settings.y)/3.,uv.y);
        opacity=settings.z;
      }`,
    fragmentShader:`uniform sampler2D atlas;varying vec2 v;varying float opacity;
      void main(){
        gl_FragColor=texture2D(atlas,v);
        gl_FragColor.a*=opacity;
        #include <colorspace_fragment>
      }`
  });
  const fx=new T.Mesh(g,mat);
  fx.name='Arrival';fx.frustumCulled=false;fx.renderOrder=7;fx.visible=false;
  scene.add(fx);
  function animate(t,pet,leaving=false){
    const bunny=pet.kind==='lop';
    fx.visible=true;
    // A small puff on release and a second ring on landing.
    const land=t>=.735;
    const u=leaving?0:T.MathUtils.clamp(land?(t-.735)/.265:t/.37,0,1);
    const show=leaving?beat(t,0,.4,1):land?smooth(u,0,.12):1;
    for(let i=0;i<14;i++){
      const a=Math.floor(i/2)*2.4,sign=i%2?1:-1;
      const r=(land||leaving?.67:.09)+.32*(1-(1-u)**2);
      const height=.17+.07*Math.cos(a)+(.25+.16*Math.sin(a))*u;
      centres.setXYZW(i,sign*(r+.151*Math.sin(a)),height,.56,
        (.33+.115*Math.sin(a*3))*(1-u*u)*show*(land?.71:1));
      settings.setXYZ(i,0,0,.72*show*(1-smooth(u,.14,.95)));
    }
    // Glints follow the spin outside the silhouette. A heart pops as
    // the pet faces forward again instead of covering its eyes mid-turn.
    const side=greetings[pet.kind][2];
    for(let i=14;i<count;i++){
      const j=i-14,heart=j===7;
      const u=T.MathUtils.clamp((t-(heart?.68:.09+.069*j))/(heart?.32:.275),0,1);
      const k=leaving?0:beat(u,0,.31,1);
      const x=side*(j%2?1:-1)*(heart?.71+.19*u:1.04+.15*Math.sin(j*4)+.24*u);
      const y=(bunny?.89:1.2)+(heart?.32:.215*(j%4)-.52)+.37*u;
      centres.setXYZW(i,x,y,.68,(heart?.244:j%3?.12:.175)*Math.sqrt(k));
      settings.setXYZ(i,heart?-.2*side:side*(1.26*u-.58),heart?2:1,Math.min(1,2*k));
    }
    centres.needsUpdate=settings.needsUpdate=true;
  }
  return {animate,hide(){fx.visible=false}};
}

export function petArrival(scene,renderer){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let current,fx;
  function finish(){
    if(!current)return false;
    current.motion?.reset();
    current=null;
    fx.hide();
    renderer.shadowMap.needsUpdate=true;
    return true;
  }
  // The pet waiting for a download stays in its original pose.
  function depart(pet){
    if(!pet||reduced.matches||document.hidden)return;
    fx??=flourish(scene);
    current={pet,duration:.48,start:null};
  }
  function start(pet){
    finish();
    if(reduced.matches||document.hidden)return;
    fx??=flourish(scene);
    const motion=greet(pet);
    motion.sample(0);
    current={pet,motion,duration:motion.duration,start:null};
  }
  function tick(ms){
    if(!current)return false;
    current.start??=ms;
    const {pet,motion,start}=current;
    const t=(ms-start)/(current.duration*1000);
    if(t>=1||reduced.matches||document.hidden)return finish();
    motion?.sample(t);
    fx.animate(t,pet,!motion);
    if(motion)renderer.shadowMap.needsUpdate=true;
    return true;
  }
  return {depart,start,tick,finish,get active(){return !!current}};
}
