import * as T from './vendor/three.module.min.js';
import {createClipper} from './clipper.js?v=salon';
import {createScissors} from './scissors.js?v=salon';

// Orthographic display keeps the tooth span and the scissors' cutting line
// exactly aligned with the hair intersections at any zoom or camera angle.
export function instruments(){
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,1800);
  camera.position.z=900;
  const group=new T.Group(),clipper=createClipper(),scissors=createScissors();
  const key=new T.DirectionalLight(0xfff8ee,1.95),rim=new T.DirectionalLight(0xe3f4ff,1);
  key.position.set(-3,4,5);rim.position.set(3,1,-1);
  scene.add(new T.HemisphereLight(0xfffbf7,0xffe5f5,1.7),key,rim,group);
  group.add(clipper,scissors);
  const marks=new T.Group();
  group.add(marks);
  // A fine broken line shows where the two open blades will meet.
  for(const [color,thickness,z] of [[0x215344,.087,.32],[0xf5fff2,.039,.34]]){
    const material=new T.MeshBasicMaterial({color});
    const dashes=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,13);
    for(let j=0;j<13;j++){
      const cap=j===0||j===12;
      dashes.setMatrixAt(j,new T.Matrix4().makeScale(cap?thickness:.107,cap?.25:thickness,1).setPosition((j-6)/6,0,z));
    }
    dashes.frustumCulled=false;marks.add(dashes);
  }
  let pose,closedAt=-Infinity,busy=false;
  function aim(p){pose=p}
  function close(ms){closedAt=ms;busy=true}
  function hide(){pose=null;busy=false;closedAt=-Infinity}
  function draw(renderer,ms,active){
    if(!pose)return;
    const {x,y,ux,uy,angle,roll,radius,scissors:snip}=pose;
    const w=innerWidth,h=innerHeight;
    camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;
    camera.updateProjectionMatrix();
    group.position.set(x-w/2,h/2-y,0);group.scale.setScalar(radius);
    clipper.visible=!snip;scissors.visible=snip;
    if(snip){
      const dt=Math.max(0,ms-closedAt);
      const open=dt<64?1-dt/64:dt<100?0:Math.min(1,(dt-100)/118);
      busy=dt<218;
      scissors.userData.open(open);
      group.rotation.set(0,0,-angle,'ZYX');
      marks.visible=open>.52;
    }else{
      group.rotation.set(-.26,-roll,Math.atan2(-ux,-uy),'ZYX');
      marks.visible=false;
      clipper.userData.run(active?ms/1000:null);
    }
    renderer.autoClear=false;
    renderer.clearDepth();renderer.render(scene,camera);
    renderer.autoClear=true;
  }
  return {aim,close,hide,draw,get visible(){return !!pose},get animating(){return busy}};
}
