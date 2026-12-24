import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.min.js';

// The surrounding architecture is in metres relative to the capture point.
// Keep the 360° Cycles lighting attached to the room, independent of the view.
export function riviera(scene,renderer,redraw){
  const room=new T.Scene(),lens=new T.PerspectiveCamera(32,1,.04,90);
  const frame=new T.WebGLRenderTarget(2,2);
  const view=new T.Matrix4(),projection=new T.Matrix4();
  const phone=matchMedia('(pointer: coarse)').matches;
  let dirty=true,ready=false;
  scene.background=new T.Color(0xe4c1a4);
  const invalidate=()=>{dirty=true;redraw()};
  const textures=new T.TextureLoader();
  const lighting=textures.loadAsync(phone?'models/seaside/orbit-mobile.webp?v=comb1':'models/seaside/orbit.webp?v=tide1');
  const model=new GLTFLoader().loadAsync('models/seaside/orbit.glb?v=tide1');
  function prepare(image,limit){
    image.colorSpace=T.SRGBColorSpace;
    limit=Math.min(limit,renderer.capabilities.maxTextureSize);
    const scale=Math.min(1,limit/Math.max(image.image.width,image.image.height));
    if(scale<1){
      const small=document.createElement('canvas');
      small.width=Math.round(image.image.width*scale);
      small.height=Math.round(image.image.height*scale);
      small.getContext('2d').drawImage(image.image,0,0,small.width,small.height);
      image.image=small;
    }
    return image;
  }
  // Match the two Blender lenses at a fixed depth behind the real window frames.
  // The room panorama remains visible if either exterior texture fails to load.
  function bay(name,url,bearing,focal){
    textures.loadAsync(url).then(image=>{
      prepare(image,phone?768:1536);
      const depth=25,width=depth*36/focal;
      const material=new T.ShaderMaterial({
        uniforms:{plate:{value:image}},
        vertexShader:`varying vec2 st;
          void main(){
            st=uv;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader:`uniform sampler2D plate;
          varying vec2 st;
          void main(){
            vec3 col=texture2D(plate,st).rgb;
            gl_FragColor=vec4(col*.81+vec3(.015,.011,.008),1.);
          }`
      });
      const card=new T.Mesh(new T.PlaneGeometry(width,width*image.image.height/image.image.width),material);
      card.name=name;
      card.rotation.y=T.MathUtils.degToRad(bearing-26);
      card.translateZ(-depth);
      room.add(card);
      invalidate();
    }).catch(error=>console.warn('Bay unavailable',name,error));
  }
  Promise.all([lighting,model.catch(e=>{console.warn('Salon unavailable',e);return null})]).then(([image,asset])=>{
    prepare(image,phone?3072:6144);
    image.wrapS=T.RepeatWrapping;
    const finish=new T.ShaderMaterial({
      uniforms:{bake:{value:image}},side:T.DoubleSide,
      vertexShader:`varying vec3 original;
        void main(){
          original=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`uniform sampler2D bake;
        varying vec3 original;
        void main(){
          vec3 d=normalize(original);
          // Longitude wraps at the entrance. Use continuous gradients at
          // the seam, including when looking down at the tile floor.
          vec2 at=vec2(.5+atan(d.x,-d.z)*.159154943,
                       .666666667+asin(clamp(d.y,-1.,1.))*.424413182);
          vec2 dx=dFdx(at),dy=dFdy(at);
          dx.x-=round(dx.x);dy.x-=round(dy.x);
          vec3 col=textureGrad(bake,at,dx,dy).rgb;
          gl_FragColor=vec4(col*.81+vec3(.015,.011,.008),1.);
        }`
    });
    if(asset){
      const geometry=asset.scene;
      geometry.traverse(o=>{
        if(!o.isMesh)return;
        o.material.dispose();o.material=finish;
      });
      room.add(geometry);
    }
    room.add(new T.Mesh(new T.SphereGeometry(48,32,16),finish));
    bay('Harbour',phone?'models/seaside/harbour-mobile.webp?v=comb1':'models/seaside/harbour.webp?v=tide1',43.6,112.5);
    bay('Beacon',phone?'models/seaside/beacon-mobile.webp?v=comb1':'models/seaside/beacon.webp?v=tide1',100.6,60);
    ready=true;invalidate();
  }).catch(error=>console.warn('Salon unavailable',error));

  function focus(camera){
    if(!ready)return;
    const ratio=Math.min(.95,(phone?960:1600)/Math.max(innerWidth,innerHeight));
    const w=Math.max(2,Math.round(innerWidth*ratio)),h=Math.max(2,Math.round(innerHeight*ratio));
    if(!dirty&&view.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix)&&w===frame.width&&h===frame.height)return;
    dirty=false;
    view.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix);
    frame.setSize(w,h);
    // Exact orbit azimuth, with the room on a shorter boom than the
    // close-up camera to stay inside the light bake at grazing angles.
    lens.quaternion.copy(camera.quaternion);
    lens.position.copy(camera.position).multiplyScalar(.008);
    lens.fov=Math.min(54,camera.fov);
    lens.zoom=camera.zoom;
    lens.aspect=camera.aspect;
    lens.updateProjectionMatrix();
    const target=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(frame);
      renderer.render(room,lens);
      scene.background=frame.texture;
    }finally{renderer.setRenderTarget(target)}
  }
  return {focus,invalidate};
}
