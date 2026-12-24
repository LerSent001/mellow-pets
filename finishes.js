import * as T from './vendor/three.module.min.js';

// The room has a broad window on the left and warm cabinetry below.
// Use the same two light sources for the catalogue and the live fitting.
// All opaque finishes share one program and one draw per accessory.
export const SATIN=0, LINING=1, HEM=2, BAND=3, GOLD=4, PEARL=5, STONE=6, RESIN=7, STREAMER=8;
const vertexShader=`
  attribute float finishId;
  varying float surface;
  varying vec2 st;
  varying vec3 base, N, eye, local;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    local=position;
    N=normalMatrix*normal;
    eye=-p.xyz;
    st=uv;
    surface=finishId;
    base=color;
    gl_Position=projectionMatrix*p;
  }`;
const common=`
  varying float surface;
  varying vec2 st;
  varying vec3 base, N, eye, local;
  const vec3 key=vec3(-.512,.665,.543);
  const vec3 cream=vec3(1.,.91,.77);
  const vec3 sky=vec3(.66,.86,1.);
  float sat(float x){return clamp(x,0.,1.);}
  float glint(vec3 r,vec3 light,float power){
    return pow(sat(dot(r,light)),power);
  }
  float band(float x,float w,float feather){
    return 1.-smoothstep(w,w+feather,abs(x));
  }
  float windowLight(vec3 r){
    vec2 p=vec2(r.x+.56-.22*r.y,r.y-.46+.14*r.x);
    return band(p.x,.19,.095)*band(p.y,.39,.08)*smoothstep(.005,.036,abs(p.x+.035));
  }
  vec3 normalToEye(vec3 v){
    vec3 n=normalize(N);
    return dot(n,v)<0.?-n:n;
  }
`;
const opaque=common+`
  uniform float pattern;
  uniform vec3 thread;

  // Filter the weave and the embroidery separately. At play distance only
  // the broad folds and the main print should remain.
  vec3 cloth(vec3 n,vec3 v,float edge){
    bool knot=abs(surface-3.)<.5;
    bool face=surface<.5||surface>7.5;
    bool hem=abs(surface-2.)<.5;
    vec3 c=base;
    vec2 uv=st*vec2(2.35,surface>7.5?.84:1.55);
    vec2 size=fwidth(uv);
    vec2 p=fract(uv);
    float hemDist=min(st.y,1.-st.y);
    float aa=max(.001,size.y*.45);
    if(face){
      float ink=0.;
      if(pattern==1.){
        float d=min(length(p-.25),length(p-.75));
        ink=1.-smoothstep(.12-aa,.12+aa,d);
      }else if(pattern==2.){
        float x=fract(uv.x+uv.y);
        ink=band(x-.4,.079,aa)+band(x-.56,.018,aa);
      }else if(pattern>=3.){
        vec2 grid=abs(p-.5);
        vec2 plaid=1.-smoothstep(vec2(.235-aa),vec2(.235+aa),grid);
        float line=band(grid.x-.34,.018,aa)+band(grid.y-.34,.018,aa);
        ink=pattern==3.?.29*(plaid.x+plaid.y)+.18*line:.14*(plaid.x+plaid.y)+.59*line;
      }
      ink*=1.-smoothstep(.11,.45,max(size.x,size.y));
      float stitch=band(hemDist-.053,.006,aa)*band(fract(uv.x*5.)-.5,.26,.1);
      c=mix(c,thread,sat(ink*.85+stitch*.81*(1.-smoothstep(.04,.14,size.x))));
      c*=.79+.21*smoothstep(.01,.094,hemDist);
      c*=.51+.49*smoothstep(.035,.35,st.x);
    }
    vec2 yarn=uv*vec2(122.,144.);
    float weave=sin(yarn.x+yarn.y*.36)*.62+cos(yarn.y)*.38;
    c*=1.+.095*weave*(1.-smoothstep(1.,3.1,max(size.x*122.,size.y*144.)));
    float sun=sat(dot(n,key));
    float shine=sat(dot(n,normalize(v+key)));
    float rim=pow(edge,2.);
    float silk=.195*pow(shine,14.)+.18*pow(shine,54.)+.15*rim;
    float bounce=sat(dot(n,vec3(.72,-.44,.53)));
    float visibility=knot||hem?1.:.54+.46*smoothstep(.11,.37,abs(local.x));
    if(abs(surface-1.)<.5)visibility*=.72;
    if(surface>7.5)visibility*=.64+.36*smoothstep(.27,.56,-local.y);
    if(knot)visibility*=.72+.28*band(local.y,.17,.1);
    vec3 diffuse=c*(vec3(.33,.285,.32)+.92*sun*cream+.24*bounce*vec3(1.,.67,.58));
    vec3 sheen=(sqrt(c)*.75+vec3(.25))*silk*cream;
    return visibility*(diffuse+sheen*(hem?1.55:1.)+sky*(.085*rim+.015*bounce));
  }

  void main(){
    vec3 v=normalize(eye),n=normalToEye(v),r=reflect(-v,n);
    float edge=1.-sat(dot(n,v));
    float sun=sat(dot(n,key));
    // Average narrow metal highlights when a bevel is subpixel.
    float blur=smoothstep(.25,1.24,length(fwidth(n)));
    float pane=windowLight(r);
    float spark=glint(r,key,76.);
    float strip=band(r.y+.32-.16*r.x,.048,.074);
    vec3 c;
    if(surface<3.5||surface>7.5){
      c=cloth(n,v,edge);
    }else if(surface<4.5){
      // Polished hardware. The darker horizon defines the curved bevel.
      float horizon=smoothstep(-.13,.25,r.y);
      float floorLight=band(r.y+.61,.1,.32);
      c=base*(.19+.88*horizon+floorLight*.68+strip*1.43+pane*1.72);
      c+=cream*(spark*.94+pane*.43+.24*strip)+sky*.32*pow(edge,3.);
      c=mix(c,base*.89+cream*.082,blur*.82);
    }else if(surface<5.5){
      float rim=pow(edge,1.5);
      c=base*(vec3(.21,.13,.11)+.56*sun*cream+.16*n.z);
      c+=mix(vec3(.35,.145,.12),vec3(.12,.3,.48),.5+.5*n.x)*(.23+rim);
      c+=cream*(spark*.84+pane*.37+.085*strip)+sky*rim*.56;
    }else if(surface<6.5){
      float cut=band(r.x-.3*r.y,.14,.11);
      c=base*(.28+sun*.74+cut*.97+1.12*edge)+sky*.25*cut;
      c+=cream*(.46*pane+.3*strip+spark)+.15*sky*edge;
      c*=.51+.56*smoothstep(-.2,.45,n.x+n.y);
    }else{
      // Translucent acetate with a clear lacquer over the coloured core.
      float fibre=sin(local.x*16.+sin(21.*local.y))*sin(local.y*38.-local.z*12.);
      c=base*(.33+.89*sun+.13*fibre+.23*(1.-n.y));
      c+=cream*(.23*pane+.28*spark+.075*strip)+sky*(.027+.17*pow(edge,3.));
    }
    c+=vec3(.009,.004,.003);
    // Compress bright reflections without clipping the coloured highlights.
    vec3 high=max(c-.72,vec3(0.));
    gl_FragColor=vec4(min(c,vec3(.72))+.28*high/(high+.28),1.);
    #include <colorspace_fragment>
  }`;

const glass=common+`
  uniform float tintOpacity;
  void main(){
    vec3 v=normalize(eye),n=normalToEye(v),r=reflect(-v,n);
    float grazing=pow(1.-sat(dot(n,v)),2.);
    float top=smoothstep(-.68,.87,st.y);
    float x=st.x-.6*st.y+.43+.76*r.x;
    float streak=(band(x,.125,.065)+.64*band(x+.27,.026,.045))*top;
    float shine=.29*streak+.17*windowLight(r)*top+.28*grazing;
    float dye=tintOpacity*(.53+.57*top);
    float alpha=dye+(1.-dye)*shine;
    vec3 lens=base*(1.08-.52*top)+sky*.035*top;
    vec3 c=mix(lens,vec3(.92,.965,1.),shine/max(.001,alpha));
    gl_FragColor=vec4(c,alpha);
    #include <colorspace_fragment>
  }`;

export function finishMaterial({pattern=0,trim=0xffffff,opacity=0}={}){
  const transparent=opacity>0;
  return new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,transparent,depthWrite:!transparent,
    forceSinglePass:true,vertexShader,fragmentShader:transparent?glass:opaque,
    uniforms:{pattern:{value:pattern},thread:{value:new T.Color(trim)},tintOpacity:{value:opacity}}
  });
}
