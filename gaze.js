import * as T from './vendor/three.module.min.js';

// These Tripo meshes have no eyeball joints. Register the cornea on each
// original socket in model space. The cat's face sits left of its bounds.
// Values are centre x, centre y, horizontal radius and vertical radius.
const sockets={
  cat:[[-.177,1.588,.050,.046],[.082,1.589,.049,.046],.754,0x5e85b0],
  snow:[[-.147,1.497,.043,.042],[.148,1.497,.043,.042],.584,0x503e36],
  apricot:[[-.149,1.54,.041,.042],[.15,1.54,.041,.042],.564,0x6c3920]
};
export function eyes(kind){
  const [left,right,depth,color]=sockets[kind];
  const gaze=new T.Vector2(),focus=new T.Vector3(),world=new T.Vector3();
  const mid=new T.Vector3((left[0]+right[0])/2,left[1],depth);
  const uniforms={
    sockets:{value:[new T.Vector4(...left),new T.Vector4(...right)]},
    irisTint:{value:new T.Color(color)},eyeDepth:{value:depth},gaze:{value:gaze}
  };
  // Map a live target to a normalized lookX/lookY pair. Ease out at the
  // sides and stop tracking behind the pet. Never rotate the head.
  function follow(mesh,camera,pointer,dt){
    let x=0,y=0;
    if(pointer){
      mesh.updateWorldMatrix(true,false);
      world.copy(mid).applyMatrix4(mesh.matrixWorld);
      focus.copy(world).project(camera);
      const e=mesh.matrixWorld.elements;
      const front=world.sub(camera.position).normalize();
      const visible=T.MathUtils.smoothstep(-(front.x*e[8]+front.y*e[9]+front.z*e[10]),.08,.63);
      const extent=Math.max(85,innerHeight*camera.projectionMatrix.elements[5]*.049);
      x=(pointer.x-(1+focus.x)*innerWidth*.5)/extent;
      y=((1-focus.y)*innerHeight*.5-pointer.y)/extent;
      const gain=visible/Math.sqrt(1+x*x+y*y);
      x*=gain;y*=gain;
    }
    if(gaze.x===x&&gaze.y===y)return false;
    const response=1-Math.exp(-(pointer?17:8)*dt);
    gaze.x+=(x-gaze.x)*response;gaze.y+=(y-gaze.y)*response;
    if(Math.abs(gaze.x-x)+Math.abs(gaze.y-y)<.002)gaze.set(x,y);
    return true;
  }
  return {uniforms,follow};
}

export const eyeShader=`
uniform vec4 sockets[2];
uniform vec3 irisTint;
uniform float eyeDepth;
uniform vec2 gaze;
vec3 lookAtTool(vec3 original,vec3 p){
  if(abs(p.z-eyeDepth)>.056||abs(p.y-sockets[0].y)>.064)return original;
  vec4 eye=p.x<0.?sockets[0]:sockets[1];
  vec2 q=(p.xy-eye.xy)/eye.zw;
  float aperture=length(q);
  if(aperture>1.03)return original;
  float cat=step(.7,eyeDepth);
  // Slide the iris under the fixed lid. Keep the reflection of the window
  // near the top of the cornea instead of painting it onto the pupil.
  vec2 offset=gaze*vec2(.398,.297);
  vec2 axis=q-offset;
  float r=length(axis);
  float angle=atan(axis.y,axis.x+.00001);
  float fibres=.83+.07*sin(53.*angle+sin(25.*angle)*3.)+.055*cos(96.*angle+r*4.);
  float shade=.32+.76*(1.-smoothstep(-.66,.66,q.y));
  float limit=mix(.94,1.1,cat);
  vec3 iris=irisTint*shade*fibres*(.4+.6*smoothstep(.26,.68,r));
  iris=mix(iris,vec3(.009,.006,.009),smoothstep(limit-.21,limit,r));
  iris=mix(iris,vec3(.114,.083,.074),smoothstep(limit,limit+.24,r)*.85);
  float pupil=length(axis*vec2(1.+.11*cat,1.));
  float edge=mix(.625,.51,cat);
  iris=mix(vec3(.004,.0035,.008),iris,smoothstep(edge-.047,edge+.035,pupil));
  iris*=1.-smoothstep(.76,1.,aperture)*.67;
  vec2 h=q-offset*.52;
  float sky=exp(-9.*dot(h-vec2(-.08,.32),h-vec2(-.08,.32)));
  float gleam=1.-smoothstep(.087,.228,length(h-vec2(-.22,.275)));
  float second=1.-smoothstep(.05,.136,length(h-vec2(.072,.33)));
  iris+=vec3(.87,.936,1.)*(gleam*.81+second*.5+sky*.16);
  return mix(original,iris,1.-smoothstep(.81,1.03,aperture));
}
`;
