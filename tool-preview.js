import {maxGuard} from './guides.js?v=comb1';
import * as T from './vendor/three.module.min.js';
import {createClipper} from './clipper.js?v=comb1';
import {createScissors} from './scissors.js?v=salon6';

// Render the same catalogue models with a fixed orthographic lens. Draw
// only when a setting changes, just before the main pass clears the canvas.
// No second WebGL context, readPixels or continuously running preview loop.
export function toolPreview(canvas){
  const ctx=canvas.getContext('2d'),scene=new T.Scene();
  const camera=new T.OrthographicCamera(0,180,100,0,.1,600);
  camera.position.z=300;
  const key=new T.DirectionalLight(0xfff6ec,2.35),fill=new T.DirectionalLight(0xe0f4ff,.95);
  key.position.set(-3,5,4);fill.position.set(3,1,2);
  const clip=createClipper(),shears=createScissors();
  scene.add(new T.HemisphereLight(0xfffbf7,0xffe5f5,1.55),key,fill,clip,shears);
  clip.userData.run(0);
  shears.userData.open(.66);

  // The teeth and the cutting edges change size. The grip and pivot stay
  // the same so a new length can be judged against a fixed reference.
  const original=new Map();
  shears.traverse(o=>{
    if(o.isMesh)original.set(o,o.geometry.attributes.position.array.slice());
  });
  function resizeEdges(width){
    for(const [part,base] of original){
      const p=part.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=base[3*i];
        if(x<-.18)p.setX(i,-.18+(x+.18)*width);
      }
      p.needsUpdate=true;
      part.geometry.computeBoundingSphere();
    }
  }

  const bounds=new T.Box3(),center=new T.Vector3();
  function clippers(width,roll,guard){
    // A three-quarter side view shows both the front tines and the clips.
    const a=.72,b=Math.sqrt(1-a*a),rise=.26,depth=Math.sqrt(1-rise*rise);
    const basis=new T.Matrix4().makeBasis(
      new T.Vector3(-a,0,-b),new T.Vector3(-b*depth,-rise,a*depth),new T.Vector3(-b*rise,depth,a*rise));
    clip.quaternion.setFromRotationMatrix(basis);
    clip.rotateY(-roll);
    clip.userData.configure(width,guard/maxGuard);
    clip.position.setScalar(0);clip.scale.setScalar(1);
    clip.updateMatrixWorld(true);
    bounds.makeEmpty();
    clip.traverseVisible(o=>{if(o.isMesh)bounds.expandByObject(o,true)});
    bounds.getCenter(center);
    const size=Math.min(38,84/(bounds.max.y-bounds.min.y),154/(bounds.max.x-bounds.min.x));
    clip.scale.setScalar(size);
    clip.position.set(90-center.x*size,50-center.y*size,0);
    ctx.translate(180,0);ctx.scale(-1,1);
  }
  function scissors(width,angle){
    // Fit against the longest possible blade at this angle, never the
    // selected blade. The hinge remains a consistent visual anchor.
    const c=Math.cos(angle),s=Math.sin(angle);
    const size=Math.min(31,88/(4.95*Math.abs(s)+2.18*Math.abs(c)));
    shears.rotation.z=-angle;
    shears.scale.setScalar(size);
    shears.position.set(90-.34*size*c,50+.34*size*s,0);
  }
  let previous='',lastWidth;
  return (renderer,snip,width,roll,guard,direction)=>{
    const settings=snip?`s/${width}/${direction}`:`c/${width}/${roll}/${guard}`;
    if(previous===settings)return;
    previous=settings;
    if(snip&&width!==lastWidth){resizeEdges(width);lastWidth=width}
    clip.visible=!snip;shears.visible=snip;
    ctx.save();ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,180,100);
    if(snip)scissors(width,direction);else clippers(width,roll,guard);
    const source=renderer.domElement,dpr=renderer.getPixelRatio();
    const w=Math.min(360,source.width),h=Math.round(w/1.8);
    const viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4());
    const pending=renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate=false;
    renderer.setViewport(0,0,w/dpr,h/dpr);
    renderer.setScissor(0,0,w/dpr,h/dpr);
    renderer.setScissorTest(true);
    try{
      renderer.render(scene,camera);
      ctx.shadowColor='#62351f55';ctx.shadowBlur=6;ctx.shadowOffsetY=4;
      ctx.drawImage(source,0,source.height-h,w,h,0,0,180,100);
    }finally{
      renderer.setScissorTest(false);
      renderer.setViewport(viewport);renderer.setScissor(scissor);
      renderer.shadowMap.needsUpdate=pending;
      ctx.restore();
    }
  };
}
