import * as T from './vendor/three.module.min.js';

// All scenery is modelled in pet space. Bake transforms and colours
// together once so the little props do not each cost a draw call.
function batch(parent,material,cast=true){
  const uvs=material.userData.uv?[]:null;
  const positions=[],normals=[],colors=[],indices=[];
  const transform=new T.Matrix4(),rot=new T.Quaternion(),normalMatrix=new T.Matrix3();
  const point=new T.Vector3(),normal=new T.Vector3(),tint=new T.Color();
  function add(geometry,c,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    rot.setFromEuler(new T.Euler(rx,ry,rz));
    transform.compose(point.set(x,y,z),rot,normal.set(w,h,d));
    normalMatrix.getNormalMatrix(transform);tint.setHex(c);
    const at=positions.length/3,{position,normal:n}=geometry.attributes;
    for(let j=0;j<position.count;j++){
      point.fromBufferAttribute(position,j).applyMatrix4(transform);
      normal.fromBufferAttribute(n,j).applyNormalMatrix(normalMatrix);
      if(uvs)uvs.push(geometry.attributes.uv.getX(j),geometry.attributes.uv.getY(j));
      const ao=.94+.06*normal.y;
      positions.push(point.x,point.y,point.z);
      normals.push(normal.x,normal.y,normal.z);
      colors.push(tint.r*ao,tint.g*ao,tint.b*ao);
    }
    if(geometry.index)for(const id of geometry.index.array)indices.push(at+id);
    else for(let i=0;i<position.count;i++)indices.push(at+i);
    geometry.dispose();
  }
  function finish(){
    if(!indices.length)return;
    const g=new T.BufferGeometry();
    for(const [name,arr] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
    if(uvs)g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setIndex(indices);
    const obj=new T.Mesh(g,material);
    obj.castShadow=cast;obj.receiveShadow=!material.isMeshBasicMaterial;
    parent.add(obj);
  }
  return {add,finish};
}
const pi=Math.PI,cream=0xffeac7,gold=0xe3a054,oak=0xc77b49,teal=0x58afab,
  pink=0xf69c92,peach=0xffc59c,dark=0x426b72,ivory=0xfff6e5;
function builders(group,materials){
  const pool={};
  function pen(name){
    if(!pool[name])pool[name]=batch(group,materials[name],name!=='light'&&name!=='stone');
    return pool[name].add;
  }
  let add=pen('matte');
  function use(name){add=pen(name)}
  function pipe(c,r,pts,loops=false){
    const path=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),loops);
    add(new T.TubeGeometry(path,Math.max(10,pts.length*4),r,10,loops),c,0,0,0);
  }
  function turn(c,x,y,z,profile,segments=40,rise=false,flutes=0){
    const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),segments);
    if(rise){
      // Lift just the rear of the rolled rim, leaving the paws visible.
      const a=g.attributes.position;
      for(let i=0;i<a.count;i++){
        const h=a.getY(i),t=(1-a.getZ(i)/1.24)*.5;
        if(flutes){
          const r=Math.hypot(a.getX(i),a.getZ(i));
          const wave=.5-.5*Math.cos(2*pi*flutes*Math.floor(i/profile.length)/segments);
          const swell=.016*wave*T.MathUtils.smoothstep(r,1.09,1.23)*(1-T.MathUtils.smoothstep(h,-.032,.021));
          if(r>0){a.setX(i,a.getX(i)*(1+swell/r));a.setZ(i,a.getZ(i)*(1+swell/r))}
        }
        a.setY(i,h+.05*t*t*T.MathUtils.smoothstep(h,-.14,.035)*T.MathUtils.smoothstep(Math.hypot(a.getX(i),a.getZ(i)),1.102,1.15));
      }
      g.computeVertexNormals();
      const n=g.attributes.normal;
      for(let i=0;i<profile.length;i++){
        const j=i+profile.length*segments;
        const v=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,j)).normalize();
        n.setXYZ(i,v.x,v.y,v.z);n.setXYZ(j,v.x,v.y,v.z);
      }
    }
    add(g,c,x,y,z);
  }
  const orb=(c,x,y,z,w,h=w,d=w,rz=0)=>
    add(new T.SphereGeometry(1,18,12),c,x,y,z,w,h,d,0,0,rz);
  const cyl=(c,x,y,z,r,h,b=r,rx=0,rz=0)=>
    add(new T.CylinderGeometry(r,b,h,28),c,x,y,z,1,1,1,rx,0,rz);
  function paw(c,x,y,z,r){
    orb(c,x,y-.18*r,z,.54*r,.43*r,.112*r);
    for(const k of [-1.5,-.5,.5,1.5]){
      orb(c,x+k*.405*r,y+(.77-.25*Math.abs(k))*r,z,.172*r,.245*r,.101*r,-k*.25);
    }
  }
  function finish(){for(const p of Object.values(pool))p.finish()}
  return {use,orb,cyl,turn,pipe,paw,finish};
}

function vanity(b,floor){
  const {use,orb,cyl,turn,pipe,paw}=b;
  // Separate, fixed round plinth. Keep only a narrow lip outside the
  // basin so the room and floor remain visible around the workstation.
  use('stone');
  turn(0xf4e2c7,0,floor,0,[[0,-.11],[1.424,-.11],[1.465,-.095],[1.474,-.066],[1.474,-.034],[1.46,-.011],[1.431,0],[0,0]],112);
  use('brass');
  turn(gold,0,floor,0,[[1.363,-.155],[1.436,-.147],[1.445,-.128],[1.439,-.106],[1.412,-.098]],112);
  use('oak');
  turn(oak,0,floor,0,[[.38,-.41],[.722,-.308],[1.296,-.215],[1.396,-.169],[1.399,-.138]],112);
  use('glaze');
  turn(0x448c80,0,floor,0,[[.38,-4.8],[.38,-.55],[.425,-.433],[.61,-.337],[.63,-.29]],80);
  use('brass');cyl(gold,0,floor-.547,0,.396,.039);
  use('brass');
  turn(gold,0,0,0,[[.95,floor],[1.078,floor],[1.107,-.244],[1.108,-.223],[1.082,-.21],[1.081,-.186],[.95,-.185]],112);
  use('glaze');
  turn(0x61b6a9,0,0,0,[[0,-.205],[1.047,-.205],[1.092,-.20],[1.143,-.184],[1.19,-.151],[1.225,-.10],[1.244,-.032],[1.254,.021],[1.252,.043],[1.152,.04]],432,true,72);
  turn(0xf0e3cd,0,0,0,[[1.245,.005],[1.273,.014],[1.288,.035],[1.286,.058],[1.262,.081],[1.226,.09],[1.183,.084],[1.154,.067],[1.141,.042],[1.129,.003],[1.107,-.024],[1.066,-.029],[.32,.003],[.11,.012],[0,.012]],128,true);
  use('brass');
  turn(gold,0,0,0,[[1.28,.029],[1.292,.033],[1.292,.044],[1.283,.051]],128,true);
  // Enamel maker's badge and beaded trim.
  orb(gold,0,-.059,1.26,.173,.124,.037);
  use('glaze');orb(ivory,0,-.059,1.277,.156,.108,.03);
  use('brass');paw(gold,0,-.066,1.307,.106);
  for(const j of [-1,1]){
    for(let i=0;i<3;i++)orb(gold,j*(.209+.056*i),-.063,1.239-i*.012,.021-i*.004);
    // Curved handles, with an insulated porcelain grip.
    const rail=[[1.18,.067,-.28],[1.32,.14,-.244],[1.36,.155,-.175],[1.36,.154,.175],[1.32,.13,.244],[1.18,.046,.28]].map(([x,y,z])=>[x*j,y,z]);
    pipe(gold,.025,rail);
    for(const p of [rail[0],rail[5]])orb(gold,...p,.055);
    use('glaze');cyl(cream,j*1.36,.155,0,.04,.345,.04,pi/2);use('brass');
  }
  // Low-profile brass controls stay below the paws at rear views.
  for(const j of [-1,1]){
    const a=-1.94+j*.075,x=1.21*Math.sin(a),z=1.21*Math.cos(a);
    cyl(gold,x,.119,z,.058,.038);
    use('glaze');orb(j===1?pink:teal,x,.141,z,.044,.013,.044);
    use('brass');
  }
}
export function dressingRoom(scene,materials,floor){

  materials.linen.userData.uv=true;
  const table=new T.Group();table.name='Grooming station';scene.add(table);
  const front=builders(table,materials);
  vanity(front,floor);front.finish();
}
