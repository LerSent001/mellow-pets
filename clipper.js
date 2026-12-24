import * as T from './vendor/three.module.min.js';

// Four draw calls for the clipper, plus one for the optional guide.
// The front of the stationary teeth spans x=[-1,1] with its edge at y=z=0.
export function createClipper(){
  const tool=new T.Group();
  tool.name='Clipper';
  function part(name,roughness,metalness){
    const positions=[],colors=[],triangles=[];
    const rgb=new T.Color();
    // Horizontal sections from nose to heel. An exponent below 1 flattens
    // the flanks without the hard corners of a box.
    function loft(rows,exp=.85,n=24,cx=0,shell=false,tine=false){
      const start=positions.length/3;
      for(let j=0;j<rows.length;j++){
        const [y,w,h,z,tint]=rows[j];
        for(let i=0;i<n;i++){
          const t=i*2*Math.PI/n,c=Math.cos(t),s=Math.sin(t);
          const u=Math.sign(c)*Math.abs(c)**exp,v=Math.sign(s)*Math.abs(s)**exp;
          positions.push(cx+w*u,y,z+h*v);
          rgb.setHex(tint);
          // Shade the recessed inner walls while keeping both outside
          // cheeks and the top edge exposed to the room light.
          if(tine&&Math.abs(cx+u*.1)<1)
            rgb.multiplyScalar(.28+.72*Math.abs(v)**3);
          if(shell){
            const seam=.04+.36*Math.sin((y+2.64)*1.67);
            if(v<seam)rgb.lerp(underside,.78);
            rgb.multiplyScalar((.87+.13*Math.max(v,0))*(1-.24*Math.exp(-100*(v-seam)**2)));
          }
          colors.push(rgb.r,rgb.g,rgb.b);
          if(j===0)continue;
          const a=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n;
          triangles.push(a,b,a+n,b,b+n,a+n);
        }
      }
      const last=start+(rows.length-1)*n;
      for(let i=1;i<n-1;i++){
        triangles.push(start,start+i+1,start+i,last,last+i,last+i+1);
      }
    }
    function finish(){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.setIndex(triangles);
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness,metalness}));
      mesh.name=name;tool.add(mesh);return mesh;
    }
    return {loft,finish,positions};
  }
  const underside=new T.Color(0xe6ccfa);
  const body=part('Lilac shell',.31,.04),steel=part('Comb',.29,.26),blade=part('Cutter',.32,.26);
  body.loft([
    [-.52,.78,.12,.26,0x6d528b],[-.58,.92,.23,.29,0x8862b1],
    [-.65,1,.31,.334,0xd9b9fa],[-.75,1.025,.37,.38,0xe3cbff],
    [-.89,1.025,.40,.42,0xd5b3fb],[-1.18,.98,.42,.46,0xc6a2f0],
    [-1.54,.87,.432,.48,0xc29bed],[-1.96,.762,.444,.50,0xb78ce7],
    [-2.39,.717,.45,.519,0xb487e0],[-2.76,.715,.45,.54,0xb78ce4],
    [-3.18,.74,.453,.552,0xc298ee],[-3.58,.762,.45,.56,0xc79ef1],
    [-3.92,.751,.43,.565,0xc69bf3],[-4.12,.714,.401,.565,0xbf94ec],
    [-4.33,.612,.358,.56,0xb485df],[-4.51,.471,.28,.556,0xa97ad1],
    [-4.63,.296,.19,.55,0x956abc],[-4.689,.154,.104,.546,0x8259a0],
    [-4.71,.016,.012,.542,0x7f58a0]
  ],.79,32,0,true);
  // Recessed slot and rounded ivory thumb switch follow the curved handle.
  function rocker(width,rise,base,offset,[rim,mid,top]){
    body.loft([[.99,.115,rim],[.912,.568,mid],[.76,.862,top],[.56,.994,top],[.33,1,mid],
        [-.33,1,mid],[-.56,.994,mid],[-.76,.862,mid],[-.912,.568,rim],[-.99,.115,rim]]
        .map(([p,q,col])=>[-2.411+p*offset,width*q,rise*q,.969-p*offset*.055+base,col]),.68,20);
  }
  rocker(.386,.073,-.005,.704,[0xead3ff,0x7f56a5,0x735198]);
  rocker(.314,.145,.038,.600,[0xc88e5a,0xffe5ba,0xfff5d5]);
  for(const y of [-2.29,-2.52]){
    const z=1.153-(y+2.411)*.055;
    body.loft([[y+.049,.157,.027,z,0xfff5db],[y+.026,.192,.045,z,0xffffec],
      [y-.022,.192,.044,z,0xffe4b7],[y-.066,.158,.024,z-.009,0xd5945d]],.75,12);
  }
  // Low bevel on the fixed steel plate leaves the cutting edge exposed.
  steel.loft([[-.309,.939,.054,.082,0x635572],[-.332,.994,.08,.088,0xbcc2d5],
    [-.414,1,.126,.13,0xeaf1ff],[-.606,.98,.205,.21,0xd4d8e2],
    [-.685,.938,.227,.24,0xffffff],[-.723,.90,.197,.226,0x81758e]],.27,24);
  const pitch=1.875/9;
  for(let j=0;j<10;j++){
    steel.loft([[0,.034,.019,.018,0xf4f8ff],[-.022,.050,.035,.034,0xfffffd],
      [-.075,.055,.048,.048,0xd8e0ef],[-.30,.0625,.073,.074,0xb1bacd],
      [-.397,.0625,.097,.097,0x808498]],.51,12,(j-4.5)*pitch);
  }
  blade.loft([[-.283,.89,.024,.192,0x796e8c],[-.318,.916,.058,.225,0xf9fcff],
    [-.415,.895,.082,.279,0xd1d5de],[-.547,.876,.088,.354,0x7a798e]],.33,20);
  for(let j=0;j<9;j++){
    blade.loft([[-.123,.021,.012,.118,0xfffbfd],[-.166,.043,.023,.147,0xe2ecff],
      [-.293,.069,.046,.208,0xabb3c7],[-.344,.076,.055,.229,0x666981]],.44,10,(j-4)*pitch);
  }
  const shell=body.finish(),plate=steel.finish(),slider=blade.finish();

  // The fixed plate is at z=0. A single moulding clips around its two
  // shoulders. Only the runners below the teeth get longer between stops.
  function mould(extension){
    const guard=part('Snap-on guide',.42,.025);
    const deep=0x218478,mint=0x49cbb0,light=0x9ef0d3;
    const drop=.095+extension*.62,reach=.32+extension*.78;
    guard.loft([[-.335,1.015,.036,-.036,deep],[-.395,1.066,.058,-.047,mint],
      [-.658,1.065,.062,-.046,mint],[-.746,1.01,.048,-.044,deep]],.24,16);
    for(const side of [-1,1]){
      // Side clips hug the stationary blade, clear of the oscillating teeth.
      guard.loft([[-.22,.034,.051,.043,light],[-.34,.061,.165,.094,mint],
        [-.46,.07,.20,.117,mint],[-.62,.067,.18,.105,deep],
        [-.706,.052,.091,.01,deep]],.44,10,side*1.027);
      guard.loft([[-.34,.035,.017,.251,light],[-.438,.082,.036,.279,mint],
        [-.53,.067,.03,.306,deep]],.48,10,side*.993);
    }
    // One tapered tine per stationary tooth. The arch follows the underside
    // of the steel, leaving open channels to feed hair between the teeth.
    for(let i=0;i<10;i++){
      const cx=(i-4.5)*pitch;
      const row=(y,w,top,bottom,c)=>[y,w,(top-bottom)/2,(top+bottom)/2,c];
      guard.loft([
        row(reach,.016,-drop+.065,-drop+.032,light),
        row(reach-.039,.034,-drop+.112,-drop+.006,light),
        row(reach*.77,.043,-drop*.57,-drop,mint),
        row(reach*.34,.047,-drop*.14,-drop,mint),
        row(.046,.049,.021,-drop,mint),
        row(-.15,.055,.003,-drop,0x41baa6),
        row(-.41,.058,.003,-drop*.83-.022,0x37af99),
        row(-.58,.057,-.019,-drop*.56-.039,deep),
        row(-.72,.041,-.037,-.099,deep)
      ],.54,8,cx,false,true);
    }
    return guard;
  }
  const base=mould(0),guide=base.finish(),tall=mould(1).positions;
  const shellX=shell.geometry.attributes.position;
  const normalWidth=shellX.array.filter((_,i)=>i%3===0);
  let bladeWidth=1,lastHeight=-1;
  guide.visible=false;
  tool.userData.configure=(width,height)=>{
    if(width!==bladeWidth){
      bladeWidth=width;
      plate.scale.x=slider.scale.x=guide.scale.x=width;
      for(let i=0;i<shellX.count;i++){
        const blend=1-T.MathUtils.smoothstep(-shellX.getY(i),.58,1.63);
        shellX.setX(i,normalWidth[i]*(1+(width-1)*blend));
      }
      shellX.needsUpdate=true;
      shell.geometry.computeVertexNormals();
      shell.geometry.computeBoundingSphere();
    }
    guide.visible=height>0;
    if(guide.visible&&height!==lastHeight){
      const p=guide.geometry.attributes.position;
      for(let i=0;i<p.array.length;i++)p.array[i]=base.positions[i]+height*(tall[i]-base.positions[i]);
      p.needsUpdate=true;
      guide.geometry.computeVertexNormals();
      guide.geometry.computeBoundingSphere();
      lastHeight=height;
    }
  };
  const led=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:0x80649f}));
  led.scale.set(.122,.041,.031);led.position.set(0,-3.53,1.011);
  tool.add(led);
  tool.userData.run=seconds=>{
    const on=Number.isFinite(seconds);
    slider.position.x=on?.048*bladeWidth*Math.sin(seconds*111):0;
    led.material.color.setHex(on?0x9affdc:0x80649f);
  };
  return tool;
}
