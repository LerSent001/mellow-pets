import {createBrush} from './brush.js?v=salon6';
import * as T from './vendor/three.module.min.js';
import {createClipper} from './clipper.js?v=salon6';
import {createScissors} from './scissors.js?v=salon6';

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
  const brush=createBrush();
  group.add(clipper,scissors,brush);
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
    brush.visible=!!pose.brush;clipper.visible=!snip&&!brush.visible;scissors.visible=!!snip;
    if(brush.visible){
      group.rotation.set(-.42,.34,angle,'ZYX');
    }else if(snip){
      const dt=Math.max(0,ms-closedAt);
      const open=dt<64?1-dt/64:dt<100?0:Math.min(1,(dt-100)/118);
      busy=dt<218;
      scissors.userData.open(open);
      // Project local X onto the chosen direction. Only yaw shortens
      // the closed edge, by the same cosine used by the cutting test.
      group.rotation.set(pose.surface.bank,pose.surface.yaw,-angle,'ZYX');
    }else{
      group.rotation.set(-.26,-roll,Math.atan2(-ux,-uy),'ZYX');
      clipper.userData.run(active?ms/1000:null);
    }
    renderer.autoClear=false;
    renderer.clearDepth();renderer.render(scene,camera);
    renderer.autoClear=true;
  }
  return {aim,close,hide,draw,get visible(){return !!pose},get animating(){return busy}};
}
