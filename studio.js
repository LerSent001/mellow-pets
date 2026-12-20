import * as T from './vendor/three.module.min.js';

// Project the studio plate onto two perpendicular surfaces. The seam is
// the back edge of the limestone slab, 464 pixels from the top of the plate.
export function studio(scene,renderer,floorY,invalidate){
  const wallZ=-3.04;
  const plate=new T.TextureLoader().load('art/studio.png',invalidate);
  plate.colorSpace=T.SRGBColorSpace;
  plate.wrapS=T.MirroredRepeatWrapping;
  plate.anisotropy=4;
  const uniforms={plate:{value:plate},extent:{value:new T.Vector2()},height:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D plate;
      uniform vec2 extent;
      uniform float height;
      varying vec3 world;
      void main(){
        const float line=1.-464./941.;
        float y=world.y-(${floorY.toFixed(4)});
        float depth=world.z-(${wallZ.toFixed(4)});
        float u=.5+world.x/extent.x;
        vec3 c;
        if(y>.0001){
          // Compensate the viewing angle used for the original plate so the
          // cabinet uprights stay vertical in the starting view.
          float k=.038;
          u=.5+(u-.5)/max(.46,1.-y*k);
          float v=line+.493*y/height*(1.-height*k)/max(.46,1.-y*k);
          // A little lens softness on the distant shelves only.
          c=texture2D(plate,vec2(u,min(.998,v)),1.48).rgb;
        }else{
          float distanceScale=1./max(.36,1.-.079*depth);
          float v=depth*distanceScale/extent.y;
          // Extend only stone below the camera, never the dressing on the wall.
          if(v>.502)v=.502-abs(mod(v-.502+.44,.88)-.44);
          c=texture2D(plate,vec2(.5+(u-.5)*distanceScale,line-v)).rgb;
          float r=length(world.xz);
          float ao=.75*(1.-smoothstep(1.15,1.312,r))+.23*(1.-smoothstep(1.19,1.69,r));
          c*=1.-ao;
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const wall=new T.Mesh(new T.PlaneGeometry(70,30),material);
  wall.position.set(0,floorY+15,wallZ);
  const slab=new T.Mesh(new T.PlaneGeometry(70,24),material);
  slab.rotation.x=-Math.PI/2;slab.position.set(0,floorY,wallZ+12);
  scene.add(slab,wall);

  const sky=new T.HemisphereLight(0xfff8ee,0xf8dfc5,1.25);
  const sunlight=new T.DirectionalLight(0xffeaca,2.68);
  sunlight.position.set(-4.2,5.1,-1.95);
  const fill=new T.DirectionalLight(0xe1f5ff,.88);
  fill.position.set(1.3,2.1,4.4);
  scene.add(sunlight,sky,fill);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  sunlight.castShadow=true;
  const shadow=sunlight.shadow;
  shadow.mapSize.set(512,512);
  Object.assign(shadow.camera,{left:-2.45,right:2.45,top:2.75,bottom:-1.95,near:2,far:11});
  shadow.camera.updateProjectionMatrix();
  shadow.radius=4;shadow.bias=-.00055;shadow.normalBias=.013;
  const catcher=new T.Mesh(new T.PlaneGeometry(8,7),new T.ShadowMaterial({
    color:0x33293a,opacity:.47,depthWrite:false
  }));
  catcher.rotation.x=-Math.PI/2;catcher.position.y=floorY+.002;catcher.receiveShadow=true;
  scene.add(catcher);
  let lastTurn=NaN,lastPet;
  return {
    fit(span,aspect,centerY,pitch){
      const sin=Math.sin(pitch),cos=Math.cos(pitch);
      const half=span*.5/7.36;
      const wallDistance=7.36*cos-wallZ;
      // Cover the top ray, including low and portrait angles.
      const high=centerY-floorY+7.36*sin+wallDistance*(cos*half-sin)/(cos+half*sin);
      const width=2*aspect*half*(7.36-cos*wallZ+(centerY-floorY)*sin);
      uniforms.extent.value.set(Math.max(10.4,width*1.035),Math.max(16.3,span*3.35));
      uniforms.height.value=Math.max(2.56,high*1.012);
    },
    shadows(pet,turn){
      if(pet!==lastPet||Math.abs(turn-lastTurn)>.022||!Number.isFinite(lastTurn)){
        lastPet=pet;lastTurn=turn;renderer.shadowMap.needsUpdate=true;
      }
    }
  };
}

// Give the exported ceramic a glazed finish and reflected window strips.
export function porcelain(mesh){
  const m=mesh.material;
  m.metalness=0;m.roughness=.29;
  mesh.castShadow=mesh.receiveShadow=true;
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float pane=smoothstep(.31,.64,-r.x)*smoothstep(-.22,.38,r.y);
      float glazing=.23+.77*smoothstep(.0,.065,abs(r.z+.3));
      outgoingLight+=vec3(1.,.9,.72)*pane*glazing*.39;
      outgoingLight+=vec3(.13,.16,.15)*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
      vec3 pos=(vec4(-vViewPosition,1.)*viewMatrix).xyz+cameraPosition;
      float baseAO=1.-smoothstep(.35,.98,length(pos.xz));
      outgoingLight*=1.-baseAO*.38;
      #include <opaque_fragment>
    `);
  };
}
