import {createBrush} from './brush.js?v=salon6';
import * as T from './vendor/three.module.min.js';
import {createClipper} from './clipper.js?v=comb1';
import {createScissors} from './scissors.js?v=salon6';

// Off-axis perspective keeps the tool pivot on the pointer. The depth
// range is identical to the pet pass, so foreground geometry can occlude it.
export function instruments(){
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera();
  const groupOrigin=new T.Vector3(0,.8,0),instance=new T.Matrix4(),world=new T.Matrix4();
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
  // Perspective about the pointer makes a tool vertex project to the
  // same pixel at any pivot depth D. Its depth is D*(1-z*radius/lens).
  // Solve the closest allowed D for the whole rigid tool in one pass.
  // Use the real geometry, including the moving blades and finger loops.
  function fit(mesh,matrix,skinAt,x,y,radius,lens,depth){
    const a=mesh.geometry.attributes.position.array,m=matrix.elements,ratio=radius/lens;
    for(let i=0;i<a.length;i+=3){
      const u=a[i],v=a[i+1],w=a[i+2];
      const div=1-ratio*(m[2]*u+m[6]*v+m[10]*w+m[14]);
      const px=x+radius*(m[0]*u+m[4]*v+m[8]*w+m[12])/div;
      const py=y-radius*(m[1]*u+m[5]*v+m[9]*w+m[13])/div;
      const d=skinAt(px,py);
      if(depth*div>d-.025)depth=(d-.025)/div;
    }
    return depth;
  }
  function draw(renderer,ms,active,view,coat){
    if(!pose)return;
    const {x,y,ux,uy,angle,roll,scissors:snip,width=1,height=0}=pose;
    // The cutting test already includes the selected width. Size the grip
    // once; only the actual head and its clip-on guide follow that setting.
    const radius=snip||pose.brush?pose.radius:pose.radius/width;
    const w=innerWidth,h=innerHeight;
    camera.projectionMatrix.copy(view.projectionMatrix);
    const m=camera.projectionMatrix.elements;
    m[8]=1-2*x/w;m[9]=2*y/h-1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const lens=h*.5*m[5];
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
      clipper.userData.configure(width,height);
      clipper.userData.run(active?ms/1000:null);
    }
    let depth=coat.toolDepth(x,y,view);
    if(!Number.isFinite(depth))depth=view.position.distanceTo(groupOrigin);
    depth-=.035;
    group.position.setScalar(0);group.scale.setScalar(1);
    group.updateMatrixWorld(true);
    group.traverseVisible(o=>{
      if(!o.isMesh)return;
      if(o.isInstancedMesh){
        for(let i=0;i<o.count;i++){
          o.getMatrixAt(i,instance);
          world.multiplyMatrices(o.matrixWorld,instance);
          depth=fit(o,world,coat.skinAt,x,y,radius,lens,depth);
        }
      }else depth=fit(o,o.matrixWorld,coat.skinAt,x,y,radius,lens,depth);
    });
    group.position.set(0,0,-depth);group.scale.setScalar(radius*depth/lens);
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    renderer.render(scene,camera);
    renderer.autoClear=auto;
  }
  return {aim,close,hide,draw,get visible(){return !!pose},get animating(){return busy}};
}
