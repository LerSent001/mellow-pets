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
// Original label artwork for three curved bottles. The atlas is drawn once.
function packaging(){
  const atlas=document.createElement('canvas');atlas.width=1536;atlas.height=512;
  const g=atlas.getContext('2d');
  function ellipse(x,y,w,h,shade,angle=0){
    g.fillStyle=shade;g.beginPath();g.ellipse(x,y,w,h,angle,0,pi*2);g.fill();
  }
  for(let i=0;i<3;i++){
    const ink=['#177567','#9d4b4e','#8d5c26'][i],color=['#86dac5','#ffb9b7','#ffd486'][i];
    g.save();g.translate(i*512,0);g.fillStyle='#fff5da';g.fillRect(0,0,512,512);
    g.fillStyle=color;g.beginPath();g.moveTo(0,0);g.lineTo(0,125);g.bezierCurveTo(153,9,357,104,512,42);g.lineTo(512,0);g.fill();
    g.fillRect(0,460,512,52);
    for(const j of [-1,1]){
      for(let k=0;k<5;k++){
        const u=256+j*(143+29*Math.sin(k*2.89)),v=110+k*66+(j===1?36:0);
        ellipse(u,v,11+k,11+k,color);ellipse(u-4,v-5,5,5,'white');
      }
    }
    g.translate(256,218);g.save();g.scale(.68,1);
    for(const j of [-1,1]){
      if(i===1){
        g.fillStyle='#de8a3c';g.beginPath();g.moveTo(j*77,-110);g.lineTo(j*93,-14);g.lineTo(j*13,-54);g.fill();
      }else if(i===2)ellipse(44*j,-72,28,74,'#f1ce98',j*.26);
      else ellipse(83*j,-4,38,75,'#af6038',-j*.33);
    }
    ellipse(0,0,92,80,i===1?'#f3a850':'#edbd80');
    ellipse(0,25,74,51,'#fff7de');
    for(const j of [-1,1]){
      ellipse(40*j,-7,11,14,'#563a30');ellipse(40*j-3,-12,4,4,'white');
      ellipse(60*j,16,12,7,'#ffac95');
    }
    ellipse(0,13,13,10,'#593726');
    g.beginPath();g.moveTo(-18,32);g.quadraticCurveTo(-7,44,0,24);g.quadraticCurveTo(7,44,18,32);
    g.strokeStyle='#593726';g.lineWidth=6;g.lineCap='round';g.stroke();
    g.restore();g.scale(.85,1);g.textAlign='center';g.fillStyle=ink;g.font='900 76px Georgia';g.fillText('Mellow',0,162);
    g.font='bold 28px Arial';g.fillText(['SHAMPOO','CONDITIONER','MILK BATH'][i],0,207);
    g.restore();
  }
  const texture=new T.CanvasTexture(atlas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const m=new T.MeshStandardMaterial({map:texture,roughness:.59});
  m.userData.uv=true;return m;
}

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
        a.setY(i,h+.19*t*t*T.MathUtils.smoothstep(h,-.14,.035)*T.MathUtils.smoothstep(Math.hypot(a.getX(i),a.getZ(i)),1.102,1.15));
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
  function block(c,x,y,z,w,h,d,r=.03,rx=0,ry=0,rz=0){
    if(!r)return add(new T.BoxGeometry(w,h,d),c,x,y,z,1,1,1,rx,ry,rz);
    const bevel=Math.min(.035,r*.36,d*.33,w*.22,h*.22);
    const a=w*.5-bevel,b=h*.5-bevel;
    r=Math.min(a,b,r-bevel);
    const s=new T.Shape();
    s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);
    s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);
    s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
    const g=new T.ExtrudeGeometry(s,{depth:d-2*bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:5});
    g.translate(0,0,bevel-d*.5);
    add(g,c,x,y,z,1,1,1,rx,ry,rz);
  }
  function paw(c,x,y,z,r){
    orb(c,x,y-.18*r,z,.54*r,.43*r,.112*r);
    for(const k of [-1.5,-.5,.5,1.5]){
      orb(c,x+k*.405*r,y+(.77-.25*Math.abs(k))*r,z,.172*r,.245*r,.101*r,-k*.25);
    }
  }
  function pump(x,y,z,s,c,pump=true){
    const front=z> -2;
    use('glaze');
    turn(c,x,y,z,[[0,0],[.096,0],[.12,.006],[.131,.018],[.134,.047],[.134,.289],[.133,.316],[.128,.34],[.113,.368],[.083,.387],[.056,.395],[.052,.41],[.052,.434],[0,.434]].map(([a,b])=>[a*s,b*s]));
    if(front){
      const style=pump?(s>1.5?0:1):2;
      const label=new T.CylinderGeometry(.135,.135,.229,40,1,true,-1.49,2.98);
      const uv=label.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setX(i,(style+.008+.984*uv.getX(i))/3);
      use('pack');add(label,0xffffff,x,y+.187*s,z,s,s,s,0,.34-style*.043);
    }else{
      cyl(cream,x,y+.183*s,z,.135*s,.209*s);
      use('brass');paw(gold,x,y+.19*s,z+.136*s,.056*s);
    }
    use('brass');
    for(const h of [.073,.301])turn(gold,x,y+h*s,z,[[.134*s,-.003*s],[.136*s,-.002*s],[.136*s,.002*s],[.134*s,.003*s]],64);
    cyl(gold,x,y+.434*s,z,.067*s,.052*s);
    if(front){
      use('glaze');
      cyl(cream,x,y+.438*s,z,.068*s,.033*s);
      for(let j=0;j<36;j++){
        const a=pi*2*j/36;
        add(new T.CylinderGeometry(.0024,.0024,.028,5,1,true),0xf1cea0,x+.068*s*Math.sin(a),y+.437*s,z+.068*s*Math.cos(a),s,s,s);
      }
    }
    if(pump){
      use('brass');cyl(gold,x,y+.483*s,z,.023*s,.059*s);
      use('glaze');cyl(ivory,x,y+.526*s,z,.045*s,.047*s);
      const j=s>1.5?-1:1;
      pipe(ivory,.021*s,[[x,y+.541*s,z],[x+.076*s*j,y+.543*s,z],[x+.142*s*j,y+.531*s,z+.012*s],[x+.149*s*j,y+.5*s,z+.012*s]]);
      use('brass');cyl(gold,x+.149*s*j,y+.5*s,z+.012*s,.0215*s,.011*s);
    }else{
      use('glaze');orb(cream,x,y+.47*s,z,.066*s,.039*s,.066*s);
    }
  }
  // Rounded layers with separate cloth folds, gently uneven hems and woven borders.
  function towels(x,y,z,w,colors){
    use('linen');
    colors.forEach((c,i)=>{
      const h=w*.18,theta=[-.06,.043,-.095][i];
      const u=x+Math.sin(i*4)*.029;
      for(let layer=0;layer<2;layer++){
        const sx=w*(.5-layer*.014),sy=h*.27,sz=w*(.32-layer*.009);
        const g=new T.BoxGeometry(2*sx,2*sy,2*sz,z> -2?32:12,4,14);
        const {position:p,normal:n,uv}=g.attributes;
        const core=new T.Vector3(),v=new T.Vector3(),axis=new T.Vector3();
        const r=sy*.92;
        for(let k=0;k<p.count;k++){
          v.fromBufferAttribute(p,k);
          core.set(T.MathUtils.clamp(v.x,r-sx,sx-r),T.MathUtils.clamp(v.y,r-sy,sy-r),T.MathUtils.clamp(v.z,r-sz,sz-r));
          axis.copy(v).sub(core).normalize();v.copy(core).addScaledVector(axis,r);
          const a=v.x/sx,b=v.z/sz;
          const crease=.0036*Math.sin(11*a+4*b+i)+.005*Math.cos(4*a-b+layer);
          const loft=.92+.085*Math.cos(2.7*a)+.025*Math.sin(13*b+a*4);
          uv.setXY(k,(a+1)*.5,v.y/sy);
          p.setXYZ(k,v.x+w*.008*Math.sin(b*6+i),v.y*loft+w*crease,v.z+w*(.011*Math.sin(5*a+i)+.005*Math.sin(13*a)));
          n.setXYZ(k,axis.x,axis.y,axis.z);
        }
        add(g,c,u+layer*.01,y+h*(i+.255+layer*.476),z+Math.sin(i*2)*.022,1,1,1,0,theta);
      }
    });
  }
  function finish(){for(const p of Object.values(pool))p.finish()}
  return {use,block,orb,cyl,turn,pipe,paw,pump,towels,finish};
}

function vanity(b,floor){
  const {use,block,orb,cyl,turn,pipe,paw,pump,towels}=b;
  use('stone');block(0xecd9be,0,floor-.106,2.6,32,.212,8.8,.08);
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
  // A wall-side swan-neck mixer and two cross handles.
  const x=-1.116,z=-.461;
  cyl(gold,x,.182,z,.099,.103,.119);
  cyl(gold,x,.251,z,.072,.082,.079);
  pipe(gold,.046,[[x,.24,z],[x,.624,z],[x+.021,.762,z+.015],[x+.100,.817,z+.095],[x+.182,.789,z+.177],[x+.197,.701,z+.239],[x+.197,.641,z+.239]]);
  cyl(gold,x+.197,.632,z+.239,.055,.088,.072);
  cyl(dark,x+.197,.585,z+.239,.058,.013);
  for(const j of [-1,1]){
    const cx=x+j*.091,cz=z-j*.22;
    cyl(gold,cx,.19,cz,.058,.15,.08);cyl(gold,cx,.302,cz,.027,.104);
    cyl(gold,cx,.345,cz,.078,.035);
    use('glaze');orb(j===1?pink:teal,cx,.366,cz,.048,.019,.048);use('brass');
    for(let k=0;k<4;k++){
      const a=pi*k*.5+.33,px=cx+Math.cos(a)*.102,pz=cz+Math.sin(a)*.102;
      pipe(gold,.014,[[cx,.341,cz],[px,.341,pz]]);orb(gold,px,.341,pz,.022);
    }
  }
  use('oak');block(oak,-2.08,floor+.039,-.35,1.13,.078,.63,.075);
  use('oak');block(0xba764c,-2.08,floor+.081,-.35,1.09,.019,.6,.019);
  pump(-2.37,floor+.09,-.41,1.64,0x55bfbd);
  pump(-1.93,floor+.09,-.47,1.27,0xe98577);
  pump(-1.73,floor+.09,-.23,.87,0xffc966,false);
  towels(2.15,floor,-.24,1.03,[0xef9389,0xffc0a6,ivory]);
  use('glaze');block(0xffb8ac,2.22,floor+.613,-.23,.375,.117,.239,.066,0,-.14);
  use('brass');paw(gold,2.203,floor+.611,-.11,.046);
  use('glaze');
  orb(0xe88380,2.22,floor+.672,-.22,.036,.004,.027);
  for(const k of [-1.5,-.5,.5,1.5])
    orb(0xe88380,2.22+.028*k,floor+.672,-.28+.016*Math.abs(k),.012,.004,.015);

}

function interior(b){
  const {use,block,orb,cyl,turn,pipe,paw,pump,towels}=b;
  use('matte');
  block(0xffdec3,5.56,3,-3.69,12,7,.16);
  block(0xffdec3,-9,3,-3.69,6,7,.16);
  block(cream,0,-.42,-3.65,24,1.66,.15);
  block(cream,0,5.38,-3.65,24,2,.15);
  // Deep timber reveal, French casements and painted sill.
  use('oak');
  for(const x of [-6,-.44]){
    block(oak,x,2.37,-3.51,.21,4.2,.38);
    block(cream,x,2.37,-3.27,.31,4.23,.13);
    block(ivory,x,2.37,-3.19,.18,4.23,.061);
  }
  for(const y of [.42,4.35])block(cream,-3.22,y,-3.4,5.69,.21,.28);
  for(const x of [-4.65,-3.22,-1.79])block(ivory,x,2.37,-3.46,.098,3.9,.15);
  for(const y of [1.28,3.12])block(ivory,-3.22,y,-3.46,5.58,.09,.13);
  block(0xdd9653,-3.22,.381,-3.16,5.95,.134,.82,.04);
  block(cream,-3.22,.278,-3.19,5.76,.087,.48);
  // Scalloped canvas valance.
  for(let i=0;i<22;i++){
    use('linen');
    const x=-5.88+i*.253,c=i%2?0xffdfb1:0xf9ae80;
    block(c,x,4.07,-3.25,.259,1.42,.073,.017,-.22);
    orb(c,x,3.39,-3.09,.131,.142,.043);
  }
  use('glaze');
  block(0xf2e5cf,5.73,.78,-3.573,12.19,1.55,.06,0);
  for(let k=0;k<3;k++)for(let i=0;i<48;i++){
    const c=[0x87b7ab,0x65a99e,0xa4ceba,0x79b5ac,0x94c6b8][(i*7+k*i+2*k)%5];
    block(c,-.225+i*.254,k*.511+.28,-3.53,.242,.499,.092,.026);
  }
  block(0x53978d,5.66,1.595,-3.49,12,.096,.18);
  use('oak');block(0xe2a364,0,.0,-2.89,28,.17,1.28,.056);
  block(0x8c5234,0,-.7,-2.93,28,1.29,1.07);
  for(let i=-6;i<7;i++){
    block(0xf2b269,i*1.27,-.48,-2.37,1.259,.77,.12);
    block(0xffc68a,i*1.27,-.48,-2.295,1.09,.615,.045);
    use('brass');orb(gold,i*1.27,-.326,-2.203,.065);use('oak');
  }
  // Arched oak cabinet, backlit shelves, rolled towels with spiral seams.
  const x=2.84,r=1.22;
  use('oak');
  block(0xa6633f,x,1.05,-3.29,2*r,1.995,.25);
  cyl(0xa6633f,x,2.04,-3.29,r,.25,r,pi/2);
  block(0xdf9f68,x,1.04,-3.13,2*r-.2,1.94,.11);
  cyl(0xdf9f68,x,2,-3.13,r-.1,.11,r-.1,pi/2);
  const braid=[[x-r,.09,-2.89],[x-r,1.92,-2.89]];
  for(let i=0;i<=36;i++)braid.push([x-r*Math.cos(i*pi/36),2.04+r*Math.sin(i*pi/36),-2.89]);
  braid.push([x+r,1.92,-2.89],[x+r,.09,-2.89]);
  pipe(0xffc27e,.094,braid);
  for(const a of [-1,1])block(0xe9a969,x+a*r,1.04,-3.1,.17,1.98,.479);
  use('light');pipe(0xffde8e,.023,braid.map(([u,v,z])=>[x+(u-x)*.916,v>2?2+(v-2)*.92:v,z-.064]));
  for(const y of [.92,1.86]){
    use('oak');block(0xf2b475,x,y,-2.946,2.48,.107,.68);
    use('light');block(0xffedaf,x,y-.061,-2.841,2.25,.035,.091);
  }
  for(let i=0;i<5;i++)pump(x-.808+i*.397,.09,-2.883,1.04+i%2*.23,[teal,cream,pink,cream,teal][i],i%2);
  towels(x-.51,.98,-2.93,1.04,[0x92c9be,ivory,pink]);
  for(let i=0;i<3;i++){
    const u=x+.332+i*.414-(i===2?.635:0),v=i===2?1.553:1.186;
    use('linen');cyl([peach,pink,ivory][i],u,v,-2.91,.204,.53,.204,pi/2);
    pipe(0xbf8263,.009,Array.from({length:48},(_,j)=>{
      const a=j*.314;return [u+j*.0038*Math.cos(a),v+j*.0038*Math.sin(a),-2.644];
    }));
  }
  pump(x-.52,1.92,-2.85,1.36,teal);pump(x-.142,1.92,-2.85,1.03,pink,false);
  towels(-2.85,.089,-2.69,1.32,[ivory,pink]);
  // Opaline pendants with fluted ceramic shades.
  for(const [px,py] of [[-2.66,2.05],[4.73,2.03]]){
    use('brass');cyl(gold,px,py+2.25,-2.62,.019,3.94);
    cyl(gold,px,py+.37,-2.62,.088,.194);
    use('light');orb(0xfff6ca,px,py,-2.62,.229,.218,.229);
    use('glaze');
    turn(0xf18864,px,py,-2.62,[[.376,.003],[.408,-.019],[.422,.023],[.351,.108],[.269,.26],[.18,.323],[0,.34]]);
    use('brass');turn(gold,px,py,-2.62,[[.377,-.02],[.423,-.019],[.424,.017],[.399,.03]]);
  }
  // A gilded paw crest on the backsplash.
  use('brass');cyl(gold,.64,2.52,-3.46,.397,.123,.403,pi/2);
  use('glaze');cyl(0x297b72,.64,2.52,-3.39,.368,.049,.372,pi/2);
  use('brass');paw(gold,.64,2.491,-3.36,.317);
}

// Paint the distant coast once. The window, sill and light remain in 3D.
function seaside(){
  const canvas=document.createElement('canvas');
  canvas.width=1280;canvas.height=720;
  const g=canvas.getContext('2d');
  function grad(y,h,...colors){
    const paint=g.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>paint.addColorStop(i/(colors.length-1),c));
    return paint;
  }
  function box(c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function path(c,d){g.fillStyle=c;g.fill(new Path2D(d))}
  box(grad(0,426,'#6fbde8','#a7def4','#fff0ce'),0,0,1280,426);
  for(const [x,y,s] of [[292,237,.78],[756,281,.61],[1046,191,1.1],[490,326,.38]]){
    g.save();g.translate(x,y);g.scale(s,s);
    path(grad(-83,96,'#fffdf1','#fff9ecaa'),'M-194 0Q-185 -12 -140 -12Q-138 -41 -94 -38C-74 -113 14 -96 25 -51Q85 -64 94 -22Q147 -24 154 -8L194 0Z');
    g.restore();
  }
  path('#aac8d5','M0 441V334Q134 279 308 373T654 397Q748 365 882 389Q999 403 1110 338L1280 300V450Z');
  path('#7fafbf','M0 426V325Q118 318 194 360T433 418L506 425H812Q995 388 1093 395L1280 330V440Z');
  box(grad(425,295,'#77bdd2','#92dcd8','#5bb2bd'),0,425,1280,295);
  for(let i=0;i<180;i++)box('#fff9d691',(359*i)%1280,428+(i*43)%248,4+i%28,1+i%3);
  for(const [x,y,s] of [[780,512,1.02],[394,469,.5],[571,471,.52]]){
    g.save();g.translate(x,y);g.scale(s,s);
    box('#90746b',-2,-88,3,88);
    path('#fffbed','M-6 -85L-6 -10H-54Q-17 -49 -6 -85M4 -70Q28 -39 33 -10H4Z');
    path('#ff9272','M0 -87L-27 -81L0 -76Z');
    path('#b5634b','M-57 -4H48L35 9H-40Z');
    box('#fffae8aa',-80,8,158,3);g.restore();
  }
  for(const [x,y,w,c] of [[115,469,179,'#f3a077'],[918,514,132,'#f9c37a'],[1070,432,194,'#f89c83'],[266,532,164,'#e98966'],[475,606,142,'#eb966d'],[752,585,208,'#69a6b4']]){
    box(grad(y,190,'#c99579','#ffe3b5','#ffefd9'),x,y,w,230);box('#cf9f85',x+.73*w,y,.27*w,230);
    box('#ffdaa2',x+w*.16,y-65,w*.106,52);
    path(c,`M${x-15} ${y}l${w*.23} -55h${w*.68}l${w*.16+30} 55Z`);
    for(let j=1;j<7;j++)box('#92382830',x-15+j*6,y-j*8,w+30-j*10,3);
    box('#bf775e',x-12,y,w+24,6);
    for(let k=0;k<6;k++){
      const X=x+.08*w+(k%3)*.217*w,Y=y+22+Math.floor(k/3)*64;
      box('#7e9ca9',X,Y,.122*w,36);box('#fffaf0',X-5,Y+36,.122*w+10,6);
    }
  }
  box(grad(240,480,'#fff9e400','#fff2d944','#ffc7959a'),0,240,1280,480);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

export function dressingRoom(scene,materials,floor){
  const room=new T.Group();
  materials.pack=packaging();
  materials.linen.userData.uv=true;
  const front=builders(scene,materials),back=builders(room,materials);
  vanity(front,floor);front.finish();interior(back);back.finish();
  const view=new T.Mesh(new T.PlaneGeometry(8.48,4.78),new T.MeshBasicMaterial({map:seaside()}));
  view.position.set(-3.43,2.42,-4.37);room.add(view);
  return room;
}
