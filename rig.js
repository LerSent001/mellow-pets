import * as T from './vendor/three.module.min.js';

// Skin in pet space, independently of the turntable. Body, guides and
// foam reference the same palette. No evaluation on idle frames.
export const skinSource=`
uniform mat4 joints[22];
uniform bool posing;
#ifdef USE_SKINNING
mat4 skin(){
  ivec4 i=ivec4(skinIndex);
  return joints[i.x]*skinWeight.x+joints[i.y]*skinWeight.y+
         joints[i.z]*skinWeight.z+joints[i.w]*skinWeight.w;
}
#else
attribute vec4 binding;
mat4 skin(){
  ivec4 i=ivec4(binding);
  vec4 w=fract(binding)*2.;
  return joints[i.x]*w.x+joints[i.y]*w.y+joints[i.z]*w.z+joints[i.w]*w.w;
}
#endif
`;

export function petRig(mesh,kind){
  const {bones,boneInverses}=mesh.skeleton;
  if(bones.length!==22||bones[5].name!=='Head')throw Error('Unexpected pet skeleton');
  const palette=bones.map(()=>new T.Matrix4());
  const uniforms={joints:{value:palette},posing:{value:false}};
  const {skinIndex,skinWeight}=mesh.geometry.attributes;
  const binding=new Float32Array(skinIndex.array.length);
  for(let k=0;k<binding.length;k++)binding[k]=skinIndex.array[k]+skinWeight.array[k]*.5;
  const inverse=new T.Matrix4();
  const byName=Object.fromEntries(bones.map(b=>[b.name,b]));
  // Call after setting local bone rotations, before drawing the pose.
  function update(active=true){
    uniforms.posing.value=active;
    mesh.updateWorldMatrix(true,false);
    bones[0].updateWorldMatrix(true,true);
    if(!active)return;
    inverse.copy(mesh.matrixWorld).invert();
    for(let i=0;i<bones.length;i++){
      palette[i].multiplyMatrices(inverse,bones[i].matrixWorld).multiply(boneInverses[i]);
    }
  }
  function react(amount,hiss){
    byName.Neck.rotation.x=amount*.072;
    byName.Head.rotation.x=-amount*.12;
    byName.Tail1.rotation.y=amount*(kind==='cat'?.052:.115);
    byName.Tail2.rotation.y=amount*.13;
    byName.Tail3.rotation.z=-amount*.115;
    byName.Tail4.rotation.z=-amount*.09;
    update(!!(amount||hiss));
  }
  return {uniforms,binding,byName,update,react};
}

// Fine vibrissae have independent tapered silhouettes. Their roots are
// inside the muzzle. They don't receive hair guides or clipper hits.
export function whiskers(mesh,kind,uniforms,deform){
  const cat=kind==='cat',pom=kind==='snow';
  const cx=cat?-.047:0,cy=cat?1.403:pom?1.349:1.342;
  const z=cat?.86:pom?.72:.677;
  const rows=cat?[[.039,.385,.062,.009],[.025,.44,.036,-.044],[.008,.382,.008,-.062],
    [-.005,.403,-.014,-.119],[-.018,.318,-.048,-.147],[-.026,.248,-.059,-.123]]:
    pom?[[.025,.191,.035,.026],[.009,.209,.014,-.025],[-.007,.195,-.012,-.067],[-.016,.149,-.017,-.056]]:
    [[.023,.204,.024,.014],[.009,.217,.01,-.025],[-.012,.196,-.009,-.062]];
  const points=[],axis=[],coords=[],index=[];
  for(const sign of [-1,1])rows.forEach(([dy,len,arc,end],i)=>{
    const start=cat?.063:pom?.043:.083;
    const symmetry=1+.028*sign*Math.cos(i*16);
    const base=z-.017-i*.0015;
    const point=(x,y,d)=>new T.Vector3(cx+sign*(start+x*len*symmetry),cy+dy+y,base+d);
    const curve=new T.CubicBezierCurve3(point(0,0,0),point(.22,arc*.94,.044),
      point(.64,arc*1.42+sign*.008,.022),point(1,end*symmetry,-.046-i*.009));
    for(let j=0;j<=20;j++){
      const t=j/20,v=curve.getPoint(t),n=curve.getTangent(t),at=points.length/3;
      for(const side of [-1,1]){
        points.push(v.x,v.y,v.z);axis.push(n.x,n.y,n.z);coords.push(side,t);
      }
      if(j)index.push(at-2,at-1,at,at,at-1,at+1);
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('axis',new T.Float32BufferAttribute(axis,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  g.setIndex(index);
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`attribute vec3 axis;
      varying vec2 v;
      uniform mat4 joints[22];
      uniform bool posing;
      uniform float frameHeight;
      ${deform}
      void main(){
        vec3 p=pose(position,position);
        if(posing)p=(joints[5]*vec4(p,1.)).xyz;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        vec3 tangent=posing?mat3(joints[5])*axis:axis;
        vec2 across=normalize((normalMatrix*tangent).xy);
        float pixel=-2.*eye.z/(frameHeight*projectionMatrix[1][1]);
        eye.xy+=vec2(across.y,-across.x)*uv.x*max(.89*pixel,${cat?'.00185':'.00135'}*(1.-.83*uv.y));
        gl_Position=projectionMatrix*eye;
        v=uv;
      }`,
    fragmentShader:`varying vec2 v;
      void main(){
        float a=1.-smoothstep(.12,1.,abs(v.x));
        vec3 c=mix(${cat?'vec3(.48,.39,.33)':pom?'vec3(.23,.142,.083)':'vec3(.098,.042,.023)'},vec3(1.,.92,.81),${cat?'.79':pom?'.32':'.15'}*smoothstep(.07,.62,v.y));
        gl_FragColor=vec4(c,a*smoothstep(.02,.16,v.y)*(1.-smoothstep(.27,1.,v.y))*${cat?'.93':'.76'});
        #include <colorspace_fragment>
      }`});
  const hairs=new T.Mesh(g,material);hairs.name='Vibrissae';hairs.renderOrder=3;mesh.add(hairs);
}
