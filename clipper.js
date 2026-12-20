import * as T from './vendor/three.module.min.js';

// Four draw calls: shell, comb, oscillating cutter and status light.
// The front of the stationary teeth spans x=[-1,1] with its edge at y=z=0.
export function createClipper(){
  const tool=new T.Group();
  tool.name='Clipper';
  function part(name,roughness,metalness){
    const positions=[],colors=[],triangles=[];
    const rgb=new T.Color();
    // Horizontal sections from nose to heel. An exponent below 1 flattens
    // the flanks without the hard corners of a box.
    function loft(rows,exp=.85,n=24,cx=0,shell=false){
      const start=positions.length/3;
      for(let j=0;j<rows.length;j++){
        const [y,w,h,z,tint]=rows[j];
        for(let i=0;i<n;i++){
          const t=i*2*Math.PI/n,c=Math.cos(t),s=Math.sin(t);
          const u=Math.sign(c)*Math.abs(c)**exp,v=Math.sign(s)*Math.abs(s)**exp;
          positions.push(cx+w*u,y,z+h*v);
          rgb.setHex(tint);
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
    return {loft,finish};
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
  body.finish();steel.finish();
  const slider=blade.finish();
  const led=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:0x80649f}));
  led.scale.set(.122,.041,.031);led.position.set(0,-3.53,1.011);
  tool.add(led);
  tool.userData.run=seconds=>{
    const on=Number.isFinite(seconds);
    slider.position.x=on?.048*Math.sin(seconds*111):0;
    led.material.color.setHex(on?0x9affdc:0x80649f);
  };
  return tool;
}
