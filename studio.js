import * as T from './vendor/three.module.min.js';
import {dressingRoom} from './salon.js?v=salon6';

function finish(kind){
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='glaze'?.32:.69});
  if(kind==='linen')m.defines={USE_UV:''};
  m.customProgramCacheKey=()=>kind;
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 salonPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      salonPos=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    s.fragmentShader=`varying vec3 salonPos;
      float chips(vec2 ij){vec3 a=fract(ij.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
      float cloud(vec2 p){
        vec2 i=floor(p),t=smoothstep(0.,1.,fract(p));
        return mix(mix(chips(i),chips(i+vec2(1,0)),t.x),mix(chips(i+vec2(0,1)),chips(i+1.),t.x),t.y);
      }
      `+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=salonPos;
      vec2 q=vec2(.71*p.x+.92*p.y-.86*p.z,.64*p.x+.65*p.y+.83*p.z);
      float f=cloud(q*3.4)*.65+cloud(q*8.5)*.35;
      float sun=smoothstep(-3.8,-3.45,q.x)*(1.-smoothstep(1.7,2.,q.x));
      sun*=smoothstep(.012,.12,abs(mod(q.x+.65,1.73)-.865))*smoothstep(.018,.135,abs(q.y-.26));
      sun*=.28+.72*smoothstep(.22,.57,f);
      float room=1.-smoothstep(-2.65,-2.22,p.z);
      vec3 hue=mix(vec3(.78,.83,.92),vec3(.67,.72,.81),room);
      hue+=sun*vec3(.39,.306,.137);
      float ao=1.;
      if(p.z< -2.2){
        float wall=1.-smoothstep(-3.57,-3.0,p.z);
        float shelves=smoothstep(1.4,1.72,p.x)*(1.-smoothstep(3.7,4.3,p.x));
        float strip=abs(mod(p.y-.007,.94)-.47);
        ao*=1.-.41*shelves*smoothstep(.29,.48,strip)*wall*(1.-smoothstep(1.9,2.15,p.y));
        ao*=.63+.37*smoothstep(.05,.44,p.y);
        ao*=1.-.23*wall*smoothstep(1.13,1.41,p.x)*(1.-smoothstep(1.55,1.82,p.x));
        ao*=1.-.24*wall*(1.-smoothstep(0.,.44,p.x+.36));
      }
      if(p.y<.03&&p.z> -1.8){
        ao*=.71+.29*smoothstep(-.26,-.125,p.y);
      }
      float glow=room*exp(-1.2*length(p.xy-vec2(2.45,1.95)));
      hue+=glow*vec3(1.,.64,.33);
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float rim=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
      float panes=smoothstep(.1,.17,-r.x)*(1.-smoothstep(.76,.9,-r.x))*smoothstep(-.23,-.04,r.y);
      panes*=.24+.76*smoothstep(.01,.05,abs(r.x+.51))*smoothstep(.01,.06,abs(r.y-.34));
      ${kind==='stone'?`
        vec2 uv=p.xz;
        ao=1.-.37*smoothstep(.5,3.7,p.z);
        ao*=.19+.81*smoothstep(1.,1.53,length(uv));
        ao*=.44+.56*smoothstep(.0,.19,length(max(abs(uv-vec2(-2.08,-.35))-vec2(.54,.26),vec2(0.))));
        ao*=.49+.51*smoothstep(.0,.2,length(max(abs(uv-vec2(2.15,-.24))-vec2(.48,.3),vec2(0.))));
        ao*=.76+.24*smoothstep(-2.,-.85,p.z);
        float grain=cloud(uv*5.)*.09+cloud(uv*48.)*.045+chips(floor(uv*410.))*.055;
        outgoingLight*=.71+grain;
        for(int i=0;i<2;i++){
          vec2 cell=uv*(i==0?9.:27.);
          float id=chips(floor(cell));
          vec2 k=fract(cell)-.23-.54*vec2(chips(floor(cell)+9.),chips(floor(cell)+71.));
          float d=max(length(k),abs(k.x*.89-k.y*1.42));
          float speck=1.-smoothstep(.05,.15,d*(.78+id*3.));
          outgoingLight*=mix(vec3(1.),mix(vec3(.63,.71,.77),vec3(.93,.67,.54),step(.15,id)),speck);
        }
        outgoingLight+=.06*rim+.05*panes;
      `:kind==='oak'?`
        vec2 a=vec2(p.x+p.z,p.y+p.z*.3);
        float grain=cloud(vec2(a.x*2.,a.y*90.+sin(a.x*4.)*1.6));
        outgoingLight*=.82+.35*grain;
      `:kind==='linen'?`
        vec2 cloth=vec2(p.x+p.z*.48,p.y+p.z*.87);
        float loop=cloud(cloth*149.)*.54+cloud(cloth*298.)*.27+chips(floor(cloth*440.))*.19;
        float border=abs(vUv.x-.145);
        float folded=1.-smoothstep(.78,1.,abs(vUv.y));
        float stripes=1.-smoothstep(.023,.029,border);
        stripes+=1.-smoothstep(.003,.009,abs(border-.046));
        outgoingLight=mix(outgoingLight,vec3(.86,.65,.39),stripes*.62*step(-2.,p.z));
        outgoingLight*=.59+.72*loop;
        float hem=sin(620.*cloth.y);
        outgoingLight*=1.+.12*hem*stripes;
        outgoingLight*=mix(.64+.36*folded,1.,smoothstep(.15,.85,abs(inverseTransformDirection(normal,viewMatrix).y)));
        outgoingLight+=.094*rim;
      `:kind==='brass'?`
        float gleam=pow(abs(sin(r.x*5.+r.y*2.)),10.);
        vec3 metal=mix(vec3(.24,.083,.025),vec3(1.,.65,.28),smoothstep(-.13,.42,r.y));
        metal+=vec3(.64,.39,.18)*smoothstep(.35,.9,-r.y);
        outgoingLight=metal*(.57+.23*gleam)+.29*outgoingLight;
        outgoingLight+=vec3(1.,.89,.62)*(panes*.88+gleam*.34+rim*.3+.42*pow(max(0.,r.y),17.));
      `:kind==='glaze'?`
        if(p.y<.03 && p.z> -1.4 && length(p.xz)<1.13){
          outgoingLight*=.88-.34*smoothstep(.86,1.137,length(p.xz));
        }
        outgoingLight+=vec3(.83,.92,1.)*(.19*panes+.11*rim+.095*pow(abs(r.y),9.));
        outgoingLight*=.73+.27*smoothstep(-.24,.04,p.y);
      `:''}
      outgoingLight*=hue*ao;
      outgoingLight=mix(outgoingLight,vec3(.78)+.22*(1.-exp(-max(vec3(0.),outgoingLight-.78)*4.54)),step(.78,outgoingLight));
      outgoingLight+=room*vec3(.084,.055,.023)*smoothstep(.2,2.3,-p.x);
      outgoingLight+=glow*vec3(.24,.119,.033);
      #include <opaque_fragment>
    `);
  };
  return m;
}

export function studio(scene,renderer,floorY){
  const materials={light:new T.MeshBasicMaterial({vertexColors:true})};
  for(const k of ['stone','oak','linen','glaze','brass','matte'])materials[k]=finish(k);
  const room=dressingRoom(scene,materials,floorY);
  const sky=new T.HemisphereLight(0xfffbf5,0xf6c9ce,1.64);
  const sunlight=new T.DirectionalLight(0xffebcb,2.42);
  sunlight.position.set(-5,6,2.1);
  const fill=new T.DirectionalLight(0xcaecff,.86);
  fill.position.set(2.6,2.1,3.5);
  scene.add(sunlight,sky,fill);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  sunlight.castShadow=true;
  const shadow=sunlight.shadow;
  shadow.mapSize.set(1024,1024);
  Object.assign(shadow.camera,{left:-5.65,right:4.65,top:5.1,bottom:-3.6,near:.2,far:16});
  shadow.camera.updateProjectionMatrix();
  shadow.radius=3.7;shadow.bias=-.00036;shadow.normalBias=.012;
  // The salon is a second, real 3D scene rendered by the same perspective
  // camera. Cache its softer focus between camera changes. Brushing only
  // requires a fresh draw of the foreground, pet and bath.
  const interior=new T.Scene();
  interior.background=new T.Color(0x87bdb6);
  const backKey=sunlight.clone();
  backKey.shadow.mapSize.set(768,768);
  interior.add(room,backKey,sky.clone(),fill.clone());
  const far=new T.WebGLRenderTarget(2,2);
  const soft=new T.WebGLRenderTarget(2,2,{depthBuffer:false});
  const lens=new T.Scene(),quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const pixel=new T.Vector2();
  lens.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{image:{value:far.texture},pixel:{value:pixel}},
    vertexShader:`varying vec2 at;
      void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`uniform sampler2D image;
      uniform vec2 pixel;
      varying vec2 at;
      void main(){
        vec3 c=vec3(0.);
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec2 offset=vec2(float(i),float(j));
          c+=texture2D(image,at+offset*pixel).rgb*(i==0?.5:.25)*(j==0?.5:.25);
        }
        float edge=smoothstep(.29,.76,length(at-vec2(.48,.54)));
        c=mix(c,vec3(.41,.31,.20),.068);
        c*=mix(vec3(.82,.83,.87),vec3(.52,.53,.62),edge);
        c+=vec3(.105,.068,.038)*exp(-7.*length(at-vec2(.26,.76)));
        gl_FragColor=vec4(c,1.);
      }`
  })));
  scene.background=soft.texture;
  const view=new T.Matrix4(),projection=new T.Matrix4();
  let lastTurn=NaN,lastPet,wallScale=0;
  function focus(camera){
    const ratio=Math.min(.86,1344/Math.max(innerWidth,innerHeight));
    const w=Math.max(2,Math.round(innerWidth*ratio)),h=Math.max(2,Math.round(innerHeight*ratio));
    if(view.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix)&&
       w===far.width&&h===far.height&&wallScale===room.scale.x)return;
    view.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix);
    far.setSize(w,h);soft.setSize(w,h);pixel.set(1.72/w,1.72/h);
    const pending=renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate=wallScale!==room.scale.x;
    wallScale=room.scale.x;
    renderer.setRenderTarget(far);
    renderer.render(interior,camera);
    renderer.setRenderTarget(soft);renderer.render(lens,quadCamera);
    renderer.setRenderTarget(null);
    renderer.shadowMap.needsUpdate=pending;
  }
  return {
    focus,
    fit(span,aspect){
      const field=span*aspect;
      const width=T.MathUtils.clamp(field/5.33,.84,1.12);
      if(room.scale.x!==width){room.scale.x=width;renderer.shadowMap.needsUpdate=true}
    },
    shadows(pet,turn){
      if(pet!==lastPet||Math.abs(turn-lastTurn)>.022||!Number.isFinite(lastTurn)){
        lastPet=pet;lastTurn=turn;renderer.shadowMap.needsUpdate=true;
      }
    }
  };
}
