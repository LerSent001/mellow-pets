import {skinDepth} from './cut-depth.js?v=shear';
import {fiberAtlas,shortCoat} from './fibers.js?v=ruff';
import {petRig,skinSource,whiskers} from './rig.js?v=fibers';
import {eyes,eyeShader} from './gaze.js?v=gaze';
import {lather} from './lather.js?v=fibers';
import {styleLocks} from './locks.js?v=ruff';
import {styleRating} from './rating.js?v=salon';
import {ribbons} from './ribbons.js?v=blend';
import {faceGroom} from './face.js?v=fibers';
import {stub,cutLimit} from './guides.js?v=blend';
import {petGroom} from './groom.js?v=blend';
import * as T from './vendor/three.module.min.js';

const deform=`uniform vec2 mood;
vec3 pose(vec3 p,vec3 rootPos){
  float head=smoothstep(.93,1.52,rootPos.y);
  float ear=smoothstep(1.66,2.,rootPos.y);
  float muzzle=smoothstep(.32,.63,rootPos.z)*smoothstep(.99,1.2,rootPos.y)*(1.-smoothstep(1.27,1.47,rootPos.y));
  p.z+=head*mood.x*.083;
  p.y+=head*mood.x*(rootPos.z*.11-.04)-ear*mood.y*.097-muzzle*max(0.,mood.x)*.047;
  p.x*=1.+ear*.12*mood.y;
  return p;
}
uniform float growth;
uniform vec4 pressure;
uniform float snow;
`;

const vertex = `
#ifdef PILE
uniform vec4 sockets[2];
uniform float frameHeight;
uniform float flyaways;
varying vec4 strandUV;
varying vec3 hairColor;
varying vec3 coverage;
uniform float eyeDepth;
uniform sampler2D coat;
attribute vec4 state;
attribute vec3 root;
attribute vec3 lead;
attribute vec3 bend;
attribute vec4 p1,p2,p3;
attribute vec3 direction;
attribute vec2 sourceUV;
attribute vec4 tuft;
float random(float n){ return fract(sin(n)*43758.54); }
#else
attribute vec4 care;
attribute vec3 coatNormal;
varying vec3 restNormal;
#endif

varying vec4 groom;
varying vec2 st;
varying vec3 N;
varying float factor;
varying vec4 base;
varying vec3 worldNormal;
uniform float curls;
uniform vec4 tailZone;
${deform}
${skinSource}
void main(){
  #ifdef PILE
    vec4 care=state;
    vec3 origin=root;
    vec3 n=normalize(direction);
  #else
    vec3 origin=position;
    vec3 n=normalize(mix(normal,coatNormal,.73*(1.-smoothstep(.25,.46,position.z)*smoothstep(1.06,1.29,position.y))));
  #endif
  float wet=care.x;
  float extra=growth*(1.-care.z)*(1.-wet);
  vec3 p=origin;
  groom=care;
  #ifdef PILE
    // Even at the stop, p1..p3 are the live, shortened strand.
    float napAmount=smoothstep(.10,1.,care.z/tuft.w);
    st=sourceUV;
    float seed=tuft.x+position.z*13.35;
    float u=position.y;
    float rnd=random(seed);
    float spread=tuft.y;
    vec3 lateral=normalize(cross(n,vec3(.002,1.,.001)));
    vec3 vertical=cross(n,lateral);
    float t=u*mix(${stub.toFixed(3)},1.,extra)*(1.-.72*wet);
    // Each guide carries a main ribbon and shorter flyaways. Evaluate
    // only the preserved interval so grazing a lock really trims its tip.
    t*=1.-.105*position.z*random(seed+1.);
    vec3 axis=lead+2.*t*bend;
    float wave=sin(9.*t+tuft.x)-sin(tuft.x);
    float curl=(.25+.75*curls)*wave*.010;
    vec3 scatter=lateral*(rnd-.5)+vertical*(random(seed+3.)-.5);
    float loose=1.-care.w*.57;
    // Control points are sampled from Mesh2Hair's live groom buffers.
    // The original short coat remains under the editable outer layer.
    int point=int(u*3.+.5);
    vec4 control=point==3?p3:point==2?p2:point==1?p1:vec4(origin,0.);
    float f=1.-.105*position.z*random(seed+1.);
    float shortT=u*.11*f*(1.-.72*wet)*(1.-care.z);
    vec3 shortHair=shortT*(lead+shortT*bend);
    vec3 longHair=(control.xyz-origin)*f;
    float contact=control.w;
    p+=mix(shortHair,longHair,(u>0.?1.:0.)*growth*(1.-wet));
    // Wet locks hang under their own weight, even after the suds are gone.
    p.y-=min(max(0.,p.y-.026),wet*spread*u*u*.063*(1.-care.z));
    if(pressure.w>0.){
      vec3 delta=origin-pressure.xyz;
      float force=(1.-smoothstep(.003,.072,dot(delta,delta)))*pressure.w*u;
      p=mix(p,origin,.68*force);
      p+=force*vec3(delta.x*.25,-.026,delta.z*.25)*spread;
    }
    // Keep the main strand on its pickable path. Flyaways diverge only
    // towards the tips and never remain suspended above a clipped root.
    p+=spread*(lateral*curl*.52+scatter*t*(.009+.023*position.z)*loose);
    // Bend the brow and bridge fringe around each socket, including
    // during a comb stroke. Keep roots and the original lash line fixed.
    if(p.z>eyeDepth-.049&&abs(p.y-sockets[0].y)<.11){
      vec4 lid=p.x<0.?sockets[0]:sockets[1];
      vec2 q=(p.xy-lid.xy)/lid.zw;
      vec2 away=(origin.xy-lid.xy)/lid.zw;
      float d=length(q);
      float bendOut=(1.-smoothstep(.84,1.68,d))*u*(1.-care.z);
      p.xy+=lid.zw*normalize(away+.001)*bendOut*min(1.35,max(0.,1.5-d));
    }
    vec3 tangent=point<=1?p1.xyz-origin:point==2?p2.xyz-p1.xyz:p3.xyz-p2.xyz;
    if(dot(tangent,tangent)>.000001)axis=mix(axis,normalize(tangent)*length(axis),max(contact,care.w));
    vec3 width=normalize(cross(normalMatrix*axis,vec3(.001,.002,1.)));
    vec4 rest=vec4(pose(p,origin),1.);
    if(posing){
      mat4 blend=skin();
      vec4 posed=blend*rest;
      // For the dogs the outer tail is formed by long editable guides.
      if(tailZone.z>0.&&origin.z<-.49&&origin.y<.72){
        float fan=1.-smoothstep(.78,1.19,length((origin.xy-tailZone.xy)/tailZone.zw));
        float distal=smoothstep(.025,.27,length(p-origin))*fan;
        posed=mix(posed,mix(joints[8]*rest,joints[9]*rest,smoothstep(.48,1.,u)),distal);
      }
      rest=posed;n=mat3(blend)*n;
    }
    vec4 eye=modelViewMatrix*rest;
    float taper=(.7+.3*smoothstep(0.,.3,u))*(1.-smoothstep(.35+.21*rnd,1.04,u)*.96);
    float radius=(.0021+extra*.0042)*spread*taper*(.76+.38*rnd)*(1.-.36*position.z);
    float density=napAmount*(1.-wet)*(1.-position.z);
    float loft=clamp(tuft.z*.61,.0038,.0125)*smoothstep(.07,.34,spread);
    radius=mix(radius,loft*(.85+.24*rnd)*(1.-.74*smoothstep(.30,1.,u)),density);
    float px=-.5*frameHeight*projectionMatrix[1][1]/eye.z;
    // At grazing angles a guide must cover its own patch of the skin.
    // The extra width belongs only to the inner part of the live guide.
    float grazing=1.-smoothstep(.16,.58,abs(dot(normalMatrix*n,normalize(eye.xyz))));
    float fill=grazing*(1.-position.z)*smoothstep(.05,.36,spread)*max(smoothstep(.0,.42,extra),density);
    float down=fill*(1.-smoothstep(.11,.88,u));
    vec3 tipVector=normalMatrix*(p3.xyz-origin);
    float reach=length(tipVector.xy);
    float profile=smoothstep(.12,.82,reach/max(.00001,length(tipVector)));
    float cover=min(min(.014,tuft.z*.74),reach*(.106+.29*density));
    float target=max(radius,down*cover)*px;
    float cap=mix(4.35,2.65,position.z)+down*8.+density*3.;
    float hw=target*inversesqrt(1.+(target/cap)*(target/cap));
    eye.xyz+=width*position.x*max(.61,hw)/px;
    strandUV=vec4(.5+.5*position.x,(floor(random(seed*1.61)*8.)+.025+.95*u)*.125,hw,u);
    float root=mix(.90,.125,smoothstep(.09,.58,abs((normalMatrix*n).z)));
    // When looking down a short strand, edges of its broad root
    // should merge into the nap rather than read as dark dots.
    float softRoot=napAmount*(1.-grazing);
    root=mix(root,.05,softRoot);
    coverage=vec3(mix(root,1.,smoothstep(0.,.32,u))*mix(1.,flyaways,position.z),
        smoothstep(2.8,9.,hw)*(1.-smoothstep(.05,.64,u)),smoothstep(3.,6.,hw));
    coverage.x*=mix(1.,(.19+.79*profile)*smoothstep(.0,.52,u),softRoot);
    // A broad low-energy tangent highlight and a softer rim. Shade
    // at the guide knots, keeping the per-fragment work inexpensive.
    vec3 fibre=normalize(mat3(modelMatrix)*axis+vec3(.00001));
    float dotH=dot(fibre,normalize(vec3(-.61,.51,.58)));
    float anisotropy=max(0.,1.-dotH*dotH);
    float sheen=anisotropy*anisotropy*anisotropy*(.032+.046*rnd)*u;
    gl_Position=projectionMatrix*eye;
    float lockTone=.977+.046*cos(tuft.x*1.27);
    factor=(.843+.196*rnd+.083*u+extra*(.141*u-.087))*(1.-.28*contact)*mix(1.,lockTone,snow);
    factor*=1.+napAmount*(.215*u-.105+.04*(rnd-.5));
    factor=mix(factor,(.929+.132*u+.10*(rnd-.5))*(1.-.24*contact),softRoot);
  #else
    restNormal=n;st=uv;factor=1.;
    vec4 spot=vec4(pose(p,origin),1.);
    if(posing){mat4 m=skin();spot=m*spot;n=mat3(m)*n;}
    gl_Position=projectionMatrix*modelViewMatrix*spot;
  #endif
  base=vec4(origin,p.y);
  worldNormal=mat3(modelMatrix)*n;
  if(origin.z<-.49 && tailZone.z>0. && snow<.5){
    float radius=length((origin.xy-tailZone.xy)/tailZone.zw);
    float shadow=(1.-smoothstep(.73,1.56,radius))*smoothstep(.52,.68,-origin.z);
    #ifdef PILE
      shadow*=1.-smoothstep(.18,.82,u);
    #endif
    factor*=1.-.39*shadow*(1.-wet);
  }
  N=normalMatrix*n;
  #ifdef PILE
    // Each ribbon keeps its root UV. Lighting changes over four knots,
    // never across its width, so only coverage needs pixel shading.
    vec3 dye=textureLod(coat,sourceUV,1.).rgb;
    float plume=snow*smoothstep(.50,.69,-base.z)*(1.-smoothstep(.26,.44,base.y));
    if(snow>.5){
      float lum=dot(dye,vec3(.28,.57,.15));
      float detail=clamp(lum-(.32+.19*smoothstep(.05,1.,base.y)),-.125,.125);
      vec3 ivory=vec3(.702,.624,.556)*(.99+detail*.48);
      float crown=smoothstep(1.46,1.74,base.y)*(1.-smoothstep(1.8,2.02,base.y));
      ivory*=mix(vec3(1.),vec3(1.,.91,.81),crown);
      float features=smoothstep(.18,.44,base.z)*smoothstep(1.08,1.25,base.y);
      // The source UV includes baked shadow on the inside of each ear.
      // Preserve the face pigmentation without colouring the outer coat.
      features*=1.-smoothstep(.14,.30,abs(base.x));
      features*=1.-smoothstep(1.58,1.74,base.y);
      dye=mix(ivory,dye,features*mix(1.,.32,smoothstep(.11,.42,lum)));
    }
    vec3 norm=normalize(worldNormal);
    norm=normalize(mix(norm,normalize(vec3(norm.x*.7,.24,norm.z)),plume*.67));
    float lit=dot(norm,vec3(-.751,.577,-.32));
    float window=smoothstep(-.42,.91,lit);
    float rim=pow(max(0.,1.-abs(N.z)),2.7);
    vec3 light=mix(vec3(.36,.31,.29),vec3(.81,.86,.88),.5+.5*norm.y);
    light+=window*vec3(.79,.68,.54)+vec3(.25,.213,.174)*max(0.,norm.z);
    light*=mix(.71,1.,smoothstep(.025,.32,p.y));
    light=mix(light,vec3(1.025,.985,.945),.47*plume);
    light*=.92+.11*smoothstep(.87,1.57,p.y-.26*origin.x);
    vec3 col=dye*light*mix(factor,1.,plume*.31);
    float bounce=smoothstep(.035,.6,dot(col,vec3(.28,.57,.15)));
    col+=vec3(1.,.86,.63)*rim*window*.26*bounce;
    col=mix(col,dye*light,.52*down);
    float peak=max(max(col.r,col.g),col.b),high=max(0.,peak-.68);
    col*=1.-high*high/((high+.32)*max(.001,peak));
    col*=1.-wet*.38;
    col=mix(col,vec3(.76,.9,.95),groom.y*.39);
    col+=vec3(1.,.935,.87)*sheen*(.19+.51*bounce);
    col+=.013*groom.w*smoothstep(.28,.94,lit);
    hairColor=max(vec3(0.),1.055*pow(max(col,vec3(0.)),vec3(.416667))-.055);
  #endif
}`;

const fragment=`
#ifndef PILE
${eyeShader}
uniform sampler2D nap;
varying vec3 restNormal;
#else
uniform sampler2D fibres;
varying vec4 strandUV;
varying vec3 hairColor;
varying vec3 coverage;
#endif
uniform sampler2D coat;
uniform float snow;
uniform float growth;
varying vec4 groom;
varying vec2 st;
varying vec3 N;
varying float factor;
varying vec4 base;
varying vec3 worldNormal;
void main(){
  float opacity=1.;
  #ifdef PILE
    // Select a mip level across the width, independently of the long
    // dimension. Keep the tiny tips from bleeding into adjacent rows.
    float hw=strandUV.z;
    float lod=clamp(log2(29./max(hw,.4)),0.,4.);
    vec2 uv=strandUV.xy;
    // Vary the frequency continuously. A hard change of mip or tile
    // count leaves a transverse line when the camera moves.
    float repeats=1.+1.5*smoothstep(3.5,10.,hw);
    uv.x=fract((uv.x-.5)*repeats+.5);
    lod=min(4.,lod+.97*(repeats-1.));
    vec2 texel=textureLod(fibres,uv,lod).rg;
    float fine=smoothstep(.55,1.78,hw);
    float fall=1.-smoothstep(.64,.99,strandUV.w);
    float edge=1.-smoothstep(.6,1.,abs(strandUV.x*2.-1.));
    opacity=mix((.79+.16*edge)*fall,clamp(texel.r*1.21,0.,1.),fine)*min(1.,hw*1.93);
    // A transparent root at a grazing angle exposes the background
    // between the ear and ruff. Keep that part of the same strand dense.
    opacity=mix(opacity,.82,coverage.y)*mix(1.,.08+.92*edge,coverage.z)*coverage.x;
    gl_FragColor=vec4(hairColor*(1.+fine*.42*(texel.g-.5*texel.r)),opacity);
  #else
  vec3 normal=normalize(N);
  vec3 n=normalize(worldNormal);
  vec3 color=texture2D(coat,st).rgb;
  if(snow>.5){
    // One ivory albedo around the whole torso. Separate the source map's
    // cool baked shadows from its small-scale fur detail before relighting.
    float lum=dot(color,vec3(.28,.57,.15));
    float features=smoothstep(.18,.44,base.z)*smoothstep(1.08,1.25,base.y);
    float detail=clamp(lum-(.32+.19*smoothstep(.05,1.,base.y)),-.125,.125);
    vec3 ivory=vec3(.702,.624,.556)*(.99+detail*.48);
    float crown=smoothstep(1.46,1.74,base.y)*(1.-smoothstep(1.8,2.02,base.y));
    ivory*=mix(vec3(1.),vec3(1.,.91,.81),crown);
    float preserve=features*mix(1.,.32,smoothstep(.11,.42,lum));
    color=mix(ivory,color,preserve);
  }
  // Light stays fixed at the studio window when the pet orbits.
  // Soft scattering in the undercoat keeps the long upward plume from
  // inheriting downward-facing normals and the shadow at its roots.
  float plume=snow*smoothstep(.50,.69,-base.z)*(1.-smoothstep(.26,.44,base.y));
  n=normalize(mix(n,normalize(vec3(n.x*.7,.24,n.z)),plume*.67));
  float lit=dot(n,normalize(vec3(-.82,.63,-.35)));
  float window=smoothstep(-.42,.91,lit);
  float rim=pow(max(0.,1.-abs(normal.z)),2.7);
  float wrap=.5+.5*n.y;
  vec3 light=mix(vec3(.36,.31,.29),vec3(.81,.86,.88),wrap);
  light+=window*vec3(.79,.68,.54);
  light+=vec3(.25,.213,.174)*max(0.,n.z);
  light*=mix(.71,1.,smoothstep(.025,.32,base.w));
  light=mix(light,vec3(1.025,.985,.945),.47*plume);
  // The window casts a broad diagonal patch across the upper coat.
  float sunBand=smoothstep(.87,1.57,base.w-.26*base.x);
  light*=.92+.11*sunBand;
  color*=light*mix(factor,1.,plume*.31);
  float scatter=smoothstep(.035,.6,dot(color,vec3(.28,.57,.15)));
  color+=vec3(1.,.86,.63)*rim*window*.314*scatter;
  color+=vec3(.62,.84,1.)*rim*max(0.,n.x)*.038*scatter;
  // Roll off the bright side of the white coats without flattening detail.
  float peak=max(max(color.r,color.g),color.b);
  float high=max(0.,peak-.68);
  color*=1.-high*high/((high+.32)*max(.001,peak));
  // Surface detail under a close cut, with no extra geometry to clip.
  if(groom.z>.02){
    vec3 w=restNormal*restNormal;
    w*=w;w/=max(.0001,w.x+w.y+w.z);
    vec3 q=base.xyz*2.78;
    q.xz+=.035*sin(5.*q.zx+2.*q.y)+.033*cos(q.yy*5.+q.zx*2.5);
    vec3 pile=vec3(texture2D(nap,q.zy).r,texture2D(nap,q.xz).r,texture2D(nap,q.xy).r);
    color*=1.+(.51*dot(w,pile)-.275)*smoothstep(.08,.74,groom.z);
  }
  float wet=groom.x;
  color*=1.-wet*.38;
  color+=wet*.13*pow(max(0.,dot(normal,normalize(vec3(-.4,.45,1.)))),23.);
  color=mix(color,vec3(.76,.9,.95),groom.y*.39);
  color=lookAtTool(color,base.xyz);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
  #endif
}`;

// Area-weighted trilinear normal field. Coherent directions across UV
// seams keep the long coat in locks instead of following each GLB crease.
function coatNormals(points,normal,weights){
  const cells=new Map(),out=new Float32Array(points.length);
  const v=new T.Vector3(),sum=new T.Vector3();
  for(let pass=0;pass<2;pass++){
    for(let i=0;i<weights.length;i++){
      const j=i*3,x=points[j]*10+32,y=points[j+1]*10+32,z=points[j+2]*10+32;
      v.fromBufferAttribute(normal,i);sum.set(0,0,0);
      for(let b=0;b<8;b++){
        const u=Math.floor(x)+(b&1),a=Math.floor(y)+((b>>1)&1),c=Math.floor(z)+(b>>2);
        const factor=(1-Math.abs(x-u))*(1-Math.abs(y-a))*(1-Math.abs(z-c));
        const key=u+a*128+c*16384;
        let cell=cells.get(key);
        if(!cell){cell=new T.Vector3();cells.set(key,cell)}
        if(!pass)cell.addScaledVector(v,factor*weights[i]);
        else sum.addScaledVector(cell,factor);
      }
      if(pass){
        sum.normalize();
        // A spike can have a face that points into the coat. Never
        // replace the whole neighbourhood normal with that one face.
        if(sum.lengthSq()<1e-8)sum.copy(v);
        sum.lerp(v,.15*Math.max(0,v.dot(sum))).normalize().toArray(out,j);
      }
    }
  }
  return out;
}

export function groomable(mesh,kind,clippings,renderer){
  const g=mesh.geometry;
  const {position,normal,uv}=g.attributes;
  const count=position.count, points=position.array;

  const rig=petRig(mesh,kind);
  const values=new Float32Array(count*4);
  const bodyCare=new T.BufferAttribute(values.subarray(0,count*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute('care',bodyCare);

  const zone=kind==='cat'?[0,0,0,0]:kind==='snow'?[0,.128,.24,.123]:[0,.344,.227,.221];
  const tracking=eyes(kind);
  const uniforms={...rig.uniforms,fibres:{value:fiberAtlas()},nap:{value:shortCoat()},flyaways:{value:0},frameHeight:{value:renderer.domElement.height},...tracking.uniforms,pressure:{value:new T.Vector4(0,0,0,0)},snow:{value:kind==='snow'?1:0},tailZone:{value:new T.Vector4(...zone)},mood:{value:new T.Vector2()},growth:{value:1},coat:{value:mesh.material.map},curls:{value:kind==='apricot'?1:0}};
  whiskers(mesh,kind,uniforms,deform);
  mesh.material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms});
  // Two tapered, curved ribbons share one editable guide. Indexed
  // sections keep the amount of geometry independent of the pet texture.
  const blades=new T.InstancedBufferGeometry();
  const leaf=[],index=[];
  for(let f=0;f<2;f++){
    for(let k=0;k<=3;k++){
      const v=leaf.length/3;
      leaf.push(-1,k/3,f,1,k/3,f);
      if(k)index.push(v-2,v-1,v,v,v-1,v+1);
    }
  }
  blades.setAttribute('position',new T.Float32BufferAttribute(leaf,3));
  blades.setIndex(index);
  blades.instanceCount=count;
  const tufts=new Float32Array(count*2),lead=new Float32Array(count*3),bend=new Float32Array(count*3);
  const weight=new Float32Array(count),limits=new Float32Array(count);
  const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3();
  // UV seams and curls have many more vertices than flat patches. Score by area.
  const idx=g.index.array;
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j],b=idx[j+1],c=idx[j+2];
    v0.fromBufferAttribute(position,a);
    v1.fromBufferAttribute(position,b).sub(v0);
    v2.fromBufferAttribute(position,c).sub(v0);
    const area=v1.cross(v2).length()/6;
    weight[a]+=area;weight[b]+=area;weight[c]+=area;
  }
  const flow=coatNormals(points,normal,weight),facial=new Float32Array(count);
  let eligible=0;
  const smooth=T.MathUtils.smoothstep;
  for(let i=0;i<count;i++){
    const j=i*3,x=points[j],y=points[j+1],z=points[j+2];
    const cat=kind==='cat', dog=kind==='snow';
    const {mask,face}=faceGroom(kind,x,y,z);
    facial[i]=face;
    if(dog&&y>.46){
      // Carry the warm window light around the Pomeranian's rounded
      // shoulders and crown, even across recessed ear folds.
      const skull=smooth(y,1.09,1.64);
      v1.set(x,(y-.96-.54*skull)*.92,z-.17*skull).normalize();
      v2.fromArray(flow,j);
      const fix=1-smooth(v2.dot(v1),.15,.89);
      const blend=smooth(y,.46,.84)*(1-face)*(.42+.56*fix);
      v2.lerp(v1,blend).normalize().toArray(flow,j);
    }
    if(cat&&y>1.17){
      // Treat the ruff as a flowing continuation of the head. Facets
      // near the ear otherwise part the fibres into opposing fans.
      const side=smooth(Math.abs(x+.047),.20,.345);
      const sweep=smooth(y,1.17,1.46)*(1-smooth(y,1.755,1.89))*side*(1-smooth(z,.44,.62));
      v1.set(x+.047,(y-1.53)*.72,z-.37).normalize();
      v2.fromArray(flow,j).lerp(v1,.85*sweep).normalize().toArray(flow,j);
    }
    // Ignore inward normals on the sculpted tufts below the chin.
    const bib=(1-smooth(Math.abs(x),.252,.41))*smooth(z,.35,.52)*smooth(y,.5,.8)*(1-smooth(y,1.20,1.38));
    if(bib>0){
      v1.set(x*.64,-.22,1).normalize();
      v2.fromArray(flow,j).lerp(v1,bib*.94).normalize().toArray(flow,j);
    }
    const body=mask*smooth(y,.095,.53);
    const head=smooth(y,1.04,1.52);
    const paw=1-.43*(1-smooth(y,.3,.62))*(1-smooth(Math.abs(x),.26,.46))*smooth(z,.14,.38);
    const outer=paw*(1-head*.43)*(dog?1.08:1)*(kind==='apricot'?1:1-.65*smooth(y,1.76,1.97));
    const size=body*T.MathUtils.lerp(outer,cat?.29:dog?.32:.31,face);
    const wave=Math.sin(x*21+y*11+Math.sin(z*15))*.63+Math.sin(y*18-z*19)*.37;
    const random=(i*16807%65521)/65521;
    const curl=kind==='apricot'?1:.63;
    tufts[2*i]=wave*3.34+random*.94;
    tufts[2*i+1]=size;
    // Part the forehead outward. Lower strands sweep down the cheeks,
    // leaving eyes, muzzle and whisker pads visible.
    const brow=smooth(y,cat?1.578:dog?1.49:1.53,cat?1.68:dog?1.607:1.662);
    const len=size*(.258+.051*random+.024*wave);
    v0.fromArray(flow,j).multiplyScalar(.61);
    v0.x+=(.48+.33*face)*Math.tanh(x*(4.6+face*5));
    v0.z+=.55*Math.tanh((z-head*.27)*4.1);
    v0.y+=.55*smooth(y,1.56,2.)-.009+face*(brow*.93-.34);
    if(bib>0)v0.lerp(v1.set(x*1.28,-.58,1.),bib*.71);
    v0.normalize().multiplyScalar(len).toArray(lead,j);
    bend[j]=size*(.025*wave*curl-.022*Math.tanh(4*x)+face*.084*Math.tanh(12*x));
    bend[j+1]=size*(-(cat?.135:dog?.11:.107)*(1-.69*smooth(y,1.4,2.))*(1-face*.77)+.013*wave+face*(brow*.066-.031));
    bend[j+2]=size*(.014*Math.sin(x*19-y*12)-.045*Math.tanh(z*4));
    const localLock=styleLocks(kind,points,j,flow,lead,bend,tufts,face,mask,false);
    if((body<.12&&!localLock)||tufts[2*i+1]<.025||weight[i]<=0){
      weight[i]=0;tufts[2*i+1]=0;
    }
    limits[i]=cutLimit(lead,bend,j,y,face,random);
    eligible+=weight[i];
  }

  g.setAttribute('coatNormal',new T.BufferAttribute(flow,3));
  const batch=ribbons(blades,points,uv.array,flow,lead,bend,tufts,values,rig.binding,weight,limits);
  const sculpt=petGroom(mesh,lead,bend,values,weight,clippings,kind,facial,flow,batch.mark,limits);
  clippings.bindGuides?.(lead,bend,facial);
  const touch=matchMedia('(pointer: coarse)');
  function renderCoat(angle,pitch,zoom=1,limited=false){
    uniforms.frameHeight.value=renderer.domElement.height;
    // As the fibres in a single lock resolve, fade out its second
    // ribbon to bound overdraw. Both share the same editable guide.
    const lean=touch.matches||innerWidth<760||limited||count>70000;
    const flyaways=lean?0:smooth(zoom,1.5,1.9)*(1-smooth(zoom,2.52,3.1));
    uniforms.flyaways.value=flyaways;
    blades.setDrawRange(0,flyaways>0?36:18);
    batch.orient(angle,pitch);
    batch.upload(sculpt.draw);
  }
  renderCoat(0);
  const hair=new T.Mesh(blades,new T.ShaderMaterial({transparent:true,forceSinglePass:true,depthWrite:false,
    defines:{PILE:1},vertexShader:vertex,fragmentShader:fragment,uniforms,side:T.DoubleSide}));
  hair.frustumCulled=false;
  mesh.add(hair);

  const suds=lather(mesh,weight,facial,values,flow,uniforms,deform,batch.mark,rig,skinSource);
  function refresh(){
    uniforms.pressure.value.w=0;
    bodyCare.needsUpdate=true;batch.all();suds.reset();
  }
  const evaluate=styleRating(g,weight,values,kind);
  function select(tool){
    sculpt.settle();
    for(let i=0;i<count;i++){
      const k=i*4;
      const soap=tool===1&&weight[i]?1-.36*facial[i]:0;
      values[k]=soap*.82;values[k+1]=soap;
    }
    refresh();
  }

  // Cache a screen-space depth map so a stroke can start in the fluffy outline
  // and never clips straight through the pet to the opposite side.
  const projected=new Float32Array(count*3),modelView=new T.Matrix4(),saved=new T.Matrix4();
  let width,height,gridW,depth,unit,activeTool=-1,cell,projectionScale;
  const skin=skinDepth(idx);
  const nextRoot=new Int32Array(count);
  let headRoot;
  function rasterize(camera,tool){
    const lens=height*.5*camera.projectionMatrix.elements[5];
    unit=lens/(-modelView.elements[14]);
    cell=Math.max(2.5,unit*.026);
    gridW=Math.ceil(width/cell)+2;
    const depthSize=gridW*(Math.ceil(height/cell)+2);
    if(tool<2){
      if(!depth||depth.length<depthSize)depth=new Float32Array(depthSize);
      depth.fill(Infinity);
      if(!headRoot||headRoot.length<depthSize)headRoot=new Int32Array(depthSize);
      headRoot.fill(-1);
    }
    const roots=points,stride=3;
    const m=modelView.elements;
    for(let i=0;i<count;i++){
      const j=i*3,k=i*stride,rx=roots[k],ry=roots[k+1],rz=roots[k+2];
      const d=-(m[2]*rx+m[6]*ry+m[10]*rz+m[14]);
      const x=projected[j]=width*.5+(m[0]*rx+m[4]*ry+m[8]*rz+m[12])*lens/d;
      const y=projected[j+1]=height*.5-(m[1]*rx+m[5]*ry+m[9]*rz+m[13])*lens/d;
      projected[j+2]=d;
      if(tool===3||x<0||y<0||x>=width||y>=height)continue;
      const at=(1+Math.floor(y/cell))*gridW+1+Math.floor(x/cell);
      depth[at]=Math.min(depth[at],d);
      if(tool<2){nextRoot[i]=headRoot[at];headRoot[at]=i}
    }
    if(tool===3)skin.project(projected,width,height,unit);
  }
  function depthAt(x,y){
    if(activeTool===3)return skin.at(x,y);
    if(x<0||y<0||x>=width||y>=height)return Infinity;
    const at=(1+Math.floor(y/cell))*gridW+1+Math.floor(x/cell);
    return Math.min(depth[at],depth[at-1],depth[at+1],depth[at-gridW],depth[at+gridW]);
  }
  function clearance(x,y,d){
    if(activeTool===3)return Math.min(.14,skin.at(x,y)+.044-d);
    return Math.min(.14,depthAt(x,y)+.133-d);
  }
  function visible(i){
    const j=3*i;
    if(projected[j]<0||projected[j]>=width||projected[j+1]<0||projected[j+1]>=height)return false;
    if(activeTool===1){
      // Water reaches around the sides of bubbles into the short recesses
      // under a chin and between whiskers, while the far side stays soapy.
      const at=(1+Math.floor(projected[j+1]/cell))*gridW+1+Math.floor(projected[j]/cell);
      return projected[j+2]<=depth[at]+.292;
    }
    return clearance(projected[j],projected[j+1],projected[j+2])>=0;
  }
  function onSurface(x,y,camera){
    project(camera,3);
    return Number.isFinite(skin.at(x,y));
  }
  function project(camera,tool){
    mesh.updateWorldMatrix(true,false);
    modelView.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);
    if(saved.equals(modelView)&&projectionScale===camera.projectionMatrix.elements[5]&&width===innerWidth&&height===innerHeight&&activeTool===tool)return;
    projectionScale=camera.projectionMatrix.elements[5];
    saved.copy(modelView);activeTool=tool;width=innerWidth;height=innerHeight;
    rasterize(camera,tool);
    if(tool===3)sculpt.project(camera,modelView,width,height,clearance,depthAt);
  }
  function hitFoam(x,y,camera){
    if(!suds.foam.count)return false;
    project(camera,1);
    // A visible bubble projects beyond the skin. Include the bubble radius
    // on pointer-down so a rinse can start at the edge of the lather.
    for(const i of suds.ids){
      const amount=values[4*i+1]*(1-.44*facial[i]);
      if(amount<.1)continue;
      const j=i*3;
      const radius=unit*(.046+.075*amount)*1.13;
      if((projected[j]-x)**2+(projected[j+1]-y)**2<=radius*radius&&visible(i))return true;
    }
    return false;
  }
  function hitFur(x,y,camera){
    project(camera,3);
    return sculpt.hitFur(x,y,uniforms.growth.value);
  }
  function press(x,y,dx,dy,camera,prev,strength,scale=1,blade){
    project(camera,3);
    return sculpt.press(x,y,dx,dy,Math.max(12,unit*.13)*scale,prev,strength,blade);
  }
  function trim(x,y,prev,pass){
    const radius=pass?.radius??Math.max(12,unit*.135)*(pass?.width??1);
    const {removed}=sculpt.shear(prev?.x??x,prev?.y??y,x,y,radius,eligible*.84,pass);
    if(removed>0)bodyCare.needsUpdate=true;
    return {removed,x,y};
  }
  function apply(x,y,tool,prev,camera,pass){
    project(camera,tool===2?3:tool);
    if(tool===2){
      const touched=sculpt.brush(x,y,prev,Math.max(18,unit*.22));
      return {x,y,touched};
    }
    if(tool===3)return trim(x,y,prev,pass);
    // Pick a front-facing root at each sample, then apply a 3D spray volume.
    // Filling gaps only along the stroke avoids cutting through folded surfaces.
    const radius=tool===0?.325:.248;
    const ax=prev?.x??x,ay=prev?.y??y,dx=x-ax,dy=y-ay;
    const steps=Math.min(28,Math.max(1,Math.ceil(Math.hypot(dx,dy)/(unit*.098))));
    const point=new T.Vector3();
    let best=-1,freed=0;
    for(let step=1;step<=steps;step++){
      const px=ax+dx*step/steps,py=ay+dy*step/steps;
      let nearest=(unit*(tool===0?.23:.136))**2;
      best=-1;
      const around=Math.ceil(Math.sqrt(nearest)/cell);
      const cx=Math.floor(px/cell)+1,cy=Math.floor(py/cell)+1;
      for(let row=Math.max(1,cy-around);row<=Math.min(cy+around,Math.ceil(height/cell));row++)
      for(let col=Math.max(1,cx-around);col<=Math.min(cx+around,gridW-2);col++){
        for(let i=headRoot[row*gridW+col];i>=0;i=nextRoot[i]){
          const j=3*i;
          const d=(projected[j]-px)**2+(projected[j+1]-py)**2;
          if(d<nearest&&projected[j+2]<depth[row*gridW+col]+.084){nearest=d;best=i}
        }
      }
      if(best<0)continue;
      point.fromBufferAttribute(position,best);
      freed+=suds.touch(point.x,point.y,point.z,radius,.86,tool===0,visible);
    }
    if(best<0)return null;
    uniforms.pressure.value.set(point.x,point.y,point.z,tool===0?.62:1);
    suds.disturb(point,tool===0);
    return {point,x,y,freed};
  }
  function runoff(x,y,z){
    suds.touch(x,y,z,.138,.23,false,null);
  }
  function reset(){
    values.fill(0);sculpt.reset();activeTool=-1;refresh();
  }
  function sleep(){
    // Retain all edits in CPU arrays. Three will re-upload on reselection.
    mesh.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh)o.dispose()});
    uniforms.coat.value.dispose();
  }
  return {rig,sleep,follow:(camera,pointer,dt)=>tracking.follow(mesh,camera,pointer,dt),react(nod,hiss){rig.react(nod,hiss);uniforms.mood.value.set(nod,hiss)},apply,press,hitFur,hitFoam,onSurface,reset,evaluate,select,renderCoat,
    canSnip(x,y,r,a,camera){project(camera,3);return sculpt.canSnip(x,y,r,a)},
    prepare:camera=>project(camera,3),endBrush(){activeTool=-1},
    undo(){sculpt.undo();bodyCare.needsUpdate=true},get canUndo(){return sculpt.canUndo},radiusAt:suds.radiusAt,runoff,animate(dt){
      const pressure=uniforms.pressure.value;
      const pressed=pressure.w>0;
      if(pressed)pressure.w=pressure.w<.018?0:pressure.w*Math.exp(-7*dt);
      const changing=suds.tick(dt,bodyCare);
      return sculpt.animate(dt)||changing||pressed;
    }};
}
