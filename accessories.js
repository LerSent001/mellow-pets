import * as T from './vendor/three.module.min.js';

import {finishMaterial,SATIN,LINING,HEM,BAND,GOLD,PEARL,STONE,RESIN,STREAMER} from './finishes.js?v=clay1';

// Frame outline, acetate, hardware, lens, opacity, rim gauge and ornament.
const frames=[
  ['round',0x452939,0xf6bd5c,0xbbf3ff,.09,.095,'stud'],
  ['heart',0xee3869,0xffdbc5,0xff699c,.32,.106,'pearl'],
  ['pilot',0xe9a841,0xffdd96,0x2c3e54,.77,.052,'bar'],
  ['cat',0x1f9497,0xf9da85,0x74e1db,.15,.114,'star'],
  ['flower',0xffb42f,0xfff6de,0xff9130,.32,.103,'stud'],
  ['square',0x263450,0xb0ecff,0x435bce,.57,.134,'stud'],
  ['octagon',0x9861d4,0xedbefc,0xe2b4ff,.25,.072,'chain'],
  ['star',0xff8460,0xffe587,0xffc856,.38,.099,'stud'],
  ['oval',0xde312e,0xffbb71,0x602c37,.7,.115,'stud'],
  ['round',0xedac4c,0xffedbe,0xfdf2cb,.1,.053,'ears'],
  ['cloud',0xf7f1ff,0x50c4ee,0x63c6fa,.45,.099,'star'],
  ['pilot',0x24332f,0xe7b96c,0x337e76,.48,.088,'bar'],
  ['cat',0xab285a,0xffb7ac,0xffb6ca,.14,.083,'pearl'],
  ['hex',0x4476b0,0xffcc71,0xc3ddff,.11,.068,'bar'],
  ['round',0x20212c,0xe7ae5b,0x1e2133,.84,.116,'chain']
];
// Fabric, lining, piping, flare, lift, streamers, fold, pattern, jewel.
const bows=[
  [0xf44873,0xaf1647,0xffb3b2,.55,.17,.82,0,0,1],
  [0x9782ed,0x6943c3,0xffecbd,.51,.28,1.03,1,2,4],
  [0xffc338,0xf18121,0xfff3be,.49,.23,.56,2,3,2],
  [0x49c5aa,0x167781,0xcefff0,.58,.1,.87,0,1,3],
  [0xcc2334,0x82102a,0xffe7bf,.48,.16,.67,1,1,0],
  [0x5aaaea,0x3552b7,0xfffded,.43,.31,1.09,2,4,4],
  [0xfd855f,0xc94133,0xffec96,.65,.12,.49,0,0,2],
  [0x252e60,0x17112f,0xeeb254,.49,.18,.99,1,0,5],
  [0xff9cc1,0xdb487a,0xfff8db,.56,.23,.7,2,3,3],
  [0x46add4,0x185c99,0xe2feff,.42,.09,.81,0,2,0],
  [0x873849,0x481127,0xf0b765,.64,.25,.79,1,4,1],
  [0xffedd0,0xe58870,0xc33643,.54,.21,.96,2,1,3],
  [0x8ebc47,0x2b7251,0xffea8b,.45,.29,.72,0,3,2],
  [0xdb72ea,0x7134b3,0xffc6ed,.59,.2,1.08,2,2,5],
  [0x33cce1,0x244690,0xffe3a8,.57,.16,.84,1,0,4]
];
const ties=[
  [0xbb1931,0x760d25,0xffc270,.48,.01,0,3,0,0],
  [0x262332,0x100f19,0xffdd8b,.41,.02,0,4,0,1],
  [0x2970a5,0x142551,0xe6f4ff,.48,.03,0,3,2,0],
  [0x1b9872,0x12444d,0xffce72,.51,.0,0,5,0,5],
  [0xf8ac26,0xc65910,0xffefa0,.4,.02,0,4,1,3],
  [0x8641a6,0x451d61,0xfeb875,.49,.04,0,3,4,4],
  [0xe24f2f,0x99233a,0xffddb0,.44,.0,0,5,3,0],
  [0x5d3350,0x351d31,0xe8c399,.36,.01,0,4,2,5],
  [0x42afbc,0x18527f,0xffecbb,.5,.0,0,3,1,1],
  [0xfce1bc,0x8a4828,0x70392d,.41,.05,0,5,4,0],
  [0xbe2863,0x691331,0xffb2aa,.38,.02,0,4,0,3],
  [0x213e76,0x17182c,0xfcc56a,.51,.02,0,5,2,4],
  [0x779c3b,0x2a593a,0xffde74,.42,.01,0,3,3,2],
  [0xd98650,0x822f23,0xffeb96,.43,.06,0,4,4,1],
  [0x494aae,0x201448,0xfedeb1,.53,.0,0,3,0,5]
];
export const collections=[frames,bows,ties];
const V=T.Vector3,pi=Math.PI,cos=Math.cos,sin=Math.sin;

// Bake all hardware, piping, fabric and stones of an item into one indexed
// draw. Only translucent lenses need a separate pass.
function assembly(){
  const ids=[],uvs=[],positions=[],normals=[],colours=[],indices=[];
  function add(g,colour,finishId=GOLD){
    const {position:p,normal:n,color:c}=g.attributes,b=positions.length/3;
    const rgb=new T.Color(colour);
    for(let j=0;j<p.count;j++){
      ids.push(finishId);
      uvs.push(g.attributes.uv?.getX(j)??0,g.attributes.uv?.getY(j)??0);
      positions.push(p.getX(j),p.getY(j),p.getZ(j));
      normals.push(n.getX(j),n.getY(j),n.getZ(j));
      if(c)colours.push(c.getX(j),c.getY(j),c.getZ(j));
      else colours.push(rgb.r,rgb.g,rgb.b);
    }
    for(let j=0;j<(g.index?.count??p.count);j++)indices.push(b+(g.index?g.index.getX(j):j));
  }
  function bead(x,y,z,w,h,d,c,roll=0,id=GOLD){
    const g=new T.SphereGeometry(1,20,14);
    add(g.scale(w,h,d).rotateZ(roll).translate(x,y,z),c,id);
  }
  function cord(points,r,c,closed=false,id=GOLD){
    add(new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),Math.max(12,points.length*2),r,r>.05?14:8,closed),c,id);
  }
  function finish(options){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('finishId',new T.Float32BufferAttribute(ids,1));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
    g.setIndex(indices);
    return new T.Mesh(g,finishMaterial(options));
  }
  return {add,bead,cord,finish};
}

function star(a,x,y,z,r,c){
  // Raised ridges, so the five points catch light independently.
  const rim=[],faces=[];
  for(let i=0;i<10;i++){
    const t=i*pi/5,d=r*(i%2?.53:1);
    rim.push(new V(x+d*sin(t),y+d*cos(t),z+r*.09));
  }
  for(let i=0;i<10;i++){
    const p=rim[i],q=rim[(i+1)%10];
    faces.push(x,y,z+r*.43,q.x,q.y,q.z,p.x,p.y,p.z,x,y,z-r*.4,p.x,p.y,p.z,q.x,q.y,q.z);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(faces,3));
  g.computeVertexNormals();
  a.add(g,c);
  a.cord(rim,r*.047,0xffedaa,true);
}

// Build concentric rings so the surface bends with the frame, including
// the centre of each lens. The optical dome provides a moving reflection.
function lensGeometry(outline,side,wrap){
  const xyz=[],uv=[],index=[],cx=side*1.2,n=outline.length;
  const vertex=(x,y,r)=>{
    xyz.push(x,y,.081*(1-r*r)-wrap(x));
    uv.push(x-cx,y);
  };
  vertex(cx,0,0);
  for(let i=1;i<=7;i++){
    const r=i/7;
    for(let j=0;j<n;j++){
      const {x,y}=outline[j],a=1+(i-1)*n+j,b=1+(i-1)*n+(j+1)%n;
      vertex(cx+(x-cx)*r,y*r,r);
      if(i===1)index.push(0,a,b);
      else index.push(a-n,a,b,a-n,b,b-n);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function glasses(spec,bend){
  const [shape,colour,metal,tint,opacity,r,deco]=spec;
  const a=assembly(),lens=assembly();
  // The rabbit has lateral eyes and a long bridge. Keep its lenses
  // smaller and angle the two optical planes independently.
  const lateral=bend>.3;
  const wrap=x=>lateral?Math.max(0,Math.abs(x)-.36)*bend:bend*x*x;
  const point=(x,y,z=0)=>new V(x,y,z-wrap(x));
  const spow=(n,m)=>Math.sign(n)*Math.pow(Math.abs(n),m);
  for(const s of [-1,1]){
    const outline=[];
    for(let j=0;j<64;j++){
      const t=j*pi/32,u=cos(t),v=sin(t);
      let x=u,y=v;
      if(shape==='heart'){x=u**3;y=(13*v+5*cos(2*t)+2*sin(3*t)-cos(4*t)+2)/16}
      if(shape==='pilot'){x=spow(u,.81)+.12*v;y=.87*spow(v,.89)-.12*u*(1-v)}
      if(shape==='cat'){x=1.02*u+.18*v;y=.81*v+.42*Math.max(0,u)**3+.07*u}
      if(shape==='flower'||shape==='cloud'||shape==='star'){
        const f=shape==='star'?.9+.22*sin(5*t):.96+.119*cos((shape==='flower'?8:6)*t);
        x=u*f;y=v*f*(shape==='cloud'?.79:1);
      }
      if(shape==='square'){x=spow(u,.52);y=.81*spow(v,.52)}
      if(shape==='oval'){x=1.06*u;y=.67*v+.12*u}
      if(shape==='octagon'||shape==='hex'){
        const m=pi/(shape==='octagon'?8:6),f=cos(m)/cos(t%(2*m)-m);
        x=f*u;y=f*v;
      }
      outline.push(point(s*(1.2+x*(lateral?.76:1)),y));
    }
    const wire=r<.06;
    a.cord(outline,r,colour,true,wire?GOLD:RESIN);
    const bevel=outline.map(p=>point(p.x+(1.2*s-p.x)*r*.72,p.y*(1-r*.72),r*.73));
    a.cord(bevel,wire?.013:.019,metal,true);
    lens.add(lensGeometry(outline,s,wrap),tint);
    const hinge=outline.reduce((a,b)=>s*a.x>s*b.x?a:b);
    const {x,y,z}=hinge;
    const arm=new V(x*1.1,y,z-.14);
    a.cord([hinge,arm,new V(s*(lateral?2.48:2.72),y+.06,z-1.1),new V(s*(lateral?2.48:2.83),.04,z-2.28),new V(s*(lateral?2.28:2.67),-.18,z-2.85)],.065,colour,false,RESIN);
    a.bead(x+.055*s,y,z+.04,.145,.101,.095,metal);
    a.add(new T.CylinderGeometry(.073,.073,.211,16).translate(arm.x,arm.y,arm.z),metal);
    for(const dx of [0,.099])a.bead(x+s*dx,y,z+.137,.026,.026,.016,0xfff9d4,0,PEARL);
    if(deco==='ears')a.cord([outline[15],point(1.89*s,1.36),outline[6]],.047,colour);
    if(deco==='pearl')for(let i=0;i<5;i++){
      const p=outline[i+3],d=.043+.021*(2-Math.abs(2-i));
      a.bead(p.x,p.y,p.z+r,d,d,d,0xfff3de,0,PEARL);
    }
    if(deco==='chain')for(let i=0;i<7;i++){
      a.add(new T.TorusGeometry(.064,.014,6,12).scale(.77,1.35,1).rotateY(i%2?.97:-.27)
        .translate(x,y-.115-i*.123,z+.04),metal);
    }
    if(deco==='star'||deco==='chain'){
      const p=outline[4];star(a,deco==='chain'?x:p.x,deco==='chain'?y-1.04:p.y,deco==='chain'?z+.04:p.z+r,.184,metal);
    }
    // Anchor the bridge and brow bar to the actual contour, even for a
    // notched heart or a narrow rabbit frame.
    const inside=outline.slice(26,35);
    const end=inside.reduce((a,b)=>s*a.x-.32*a.y<s*b.x-.32*b.y?a:b);
    const mid=point(0,end.y+.124,.096);
    a.cord([end,point(end.x*.62,end.y+.091,.067),mid],.052,metal);
    a.bead(end.x,end.y,end.z+r*.65,.082,.093,.056,metal);
    if(deco==='bar')a.cord([outline[22],point(0,outline[22].y+.045,.045)],.04,metal);
  }
  const frame=a.finish(),glass=lens.finish({opacity});
  glass.renderOrder=5;
  frame.add(glass);
  return frame;
}

function ring(a,r,t,z,c){
  a.add(new T.TorusGeometry(r,t,8,40).translate(0,0,z),c);
}

function brooch(a,gem){
  const gold=0xffc467;
  a.bead(0,0,.35,.182,.182,.046,gold);
  ring(a,.16,.014,.38,0xffdf97);
  if(gem===1){
    a.bead(0,0,.4,.125,.125,.116,0xfff4ec,0,PEARL);
    for(let i=0;i<16;i++){
      const t=i*pi/8;
      a.bead(.15*cos(t),.15*sin(t),.397,.019,.019,.018,0xffe7ae);
    }
  }else if(gem===2){
    for(let i=0;i<8;i++){
      const t=i*pi/4;
      a.bead(.136*sin(t),.136*cos(t),.411,.061,.108,.049,0xfff9df,-t,PEARL);
    }
    a.bead(0,0,.445,.086,.086,.067,0xffa328,0,RESIN);
  }else if(gem===3){
    const heart=new T.Shape();
    heart.moveTo(0,.066);
    heart.bezierCurveTo(-.113,.216,-.249,.036,0,-.132);
    heart.bezierCurveTo(.249,.036,.113,.216,0,.066);
    for(const edge of [true,false]){
      const g=new T.ExtrudeGeometry(heart,{depth:.014,bevelSegments:4,bevelSize:edge?.033:.015,bevelThickness:.026});
      a.add(g.translate(0,0,edge?.39:.418),edge?gold:0xef2750,edge?GOLD:RESIN);
    }
  }else if(gem===4){
    star(a,0,0,.403,.222,0xffe395);
    a.bead(0,0,.488,.057,.057,.042,0xfffff3,0,PEARL);
  }else{
    // Brilliant cut with a small flat table and two staggered facet rings.
    const facets=[];
    const vertex=(i,r,z)=>[r*sin(i*pi/5),r*cos(i*pi/5),z];
    for(let i=0;i<10;i++){
      const p=vertex(i,.15,.397),q=vertex(i+1,.15,.397);
      const t=vertex(i+.5,.076,.466),u=vertex(i+1.5,.076,.466);
      facets.push(...p,...t,...q,...t,...u,...q,...t,0,0,.466,...u);
    }
    const stone=new T.BufferGeometry();
    stone.setAttribute('position',new T.Float32BufferAttribute(facets,3));
    stone.computeVertexNormals();
    a.add(stone,0x20b8aa,STONE);
    for(let i=0;i<4;i++){
      const t=(i+.5)*pi/2;
      a.bead(.131*sin(t),.131*cos(t),.423,.019,.035,.021,gold,-t);
    }
  }
}

function ribbon(spec){
  const [main,lining,trim,flare,lift,length,shape,pattern,gem]=spec;
  const a=assembly();
  function sheet(fn,base,id,edge=false){
    const points=[],index=[],uv=[];
    const nx=32,ny=24;
    for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++){
      const u=i/nx,v=j/ny,k=points.length/3;
      points.push(...fn(u,v).toArray());uv.push(u,v);
      if(i&&j)index.push(k-ny-2,k-1,k,k-ny-2,k,k-ny-1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
    a.add(g,base,id);
    if(edge)for(const v of [0,1]){
      a.cord(Array.from({length:25},(_,i)=>fn(i/24,v)),.011,trim,false,HEM);
    }
  }

  for(const s of [-1,1]){
    // The two puckers taper towards a rounded, lined return. Keep both
    // halves continuous so that the hollow is also visible in profile.
    function loop(t,v){
      const q=2*v-1,u=sin(t*pi),p=sin(2*t*pi);
      const cut=[.16*q*q,.079*q*q,.31*q*q,.052*q*q,.227*q*q,.148*(1-Math.abs(q))+.05*q*q][shape];
      const w=.154+(flare-.154)*Math.pow(u,shape===4?.68:1.32);
      const gather=(.071*cos(2*pi*q+.23*u)-.033*cos(pi*q))*(1-.85*u*u);
      const roll=.219*p+.057*(1-q*q)+.033*u*sin(pi*q);
      return new V(s*(.043+u*(.962-cut)),u*(lift+.064*sin(u*pi))+q*w,
        .084+roll+gather+.011*cos(4*pi*q)*p);
    }
    sheet((u,v)=>loop(u*.5,v),main,SATIN,true);
    sheet((u,v)=>loop(.5+u*.5,v),lining,LINING);
    if([1,4].includes(shape)){
      sheet((u,v)=>{
        const p=loop(u*.5,v);
        return new V(p.x*1.04,p.y*.92-.108,p.z-.137-.057*u);
      },lining,LINING,true);
    }
    if(length){
      const tail=(u,v)=>{
        const q=v*2-1,k=length*(1-.185*(1-Math.abs(q))*u**4);
        return new V(s*(.044+u*(shape===1?.415:.56)+q*(.088+.127*u)+.05*sin(u*5)),
          -u*k+.116*u*q,-.016+.228*u+.025*q+.052*sin(7*u)*u+.042*cos(pi*q)*u);
      };
      sheet(tail,main,STREAMER,true);
    }
  }
  // Folded cinch over the gathered centre, with a turned edge on each side.
  function band(u,v){
    const q=2*v-1,t=2*pi*(u-.5);
    const round=x=>Math.sign(x)*Math.pow(Math.abs(x),.7);
    const ridge=.023*cos(pi*q)+.017*cos(2*pi*q)+.014*sin(t*2+q);
    return new V(q*(.187+.013*cos(t*2))+.012*sin(t),
      (.247+.02*q*q+ridge*.29)*round(sin(t)),.092+(.233+ridge)*round(cos(t)));
  }
  sheet(band,main,BAND);
  for(const v of [.032,.968])a.cord(Array.from({length:36},(_,i)=>band(i/36,v)),.008,trim,true,HEM);
  if(gem)brooch(a,gem);
  a.bead(0,0,-.135,.185,.134,.245,lining,0,LINING);
  return a.finish({pattern,trim});
}
export function accessory(type,index,bend=.136){
  const spec=collections[type][index];
  return type===0?glasses(spec,bend):ribbon(spec);
}

export function release(item){
  const mats=new Set();
  item.traverse(m=>{if(m.isMesh){m.geometry.dispose();mats.add(m.material)}});
  for(const m of mats){m.map?.dispose();m.dispose()}
  item.removeFromParent();
}
