import * as T from './vendor/three.module.min.js';

// Each moving half is rigid. Blade coordinates in the closed pose are
// [-1, 1] on X, with the cutting edges meeting at y = z = 0.
export function createScissors(){
  const tool=new T.Group();
  tool.name='Straight grooming shears';
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.265,metalness:.24,side:T.DoubleSide});
  const grip=new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.02,side:T.DoubleSide});
  const tau=Math.PI*2;
  const halves=[];

  // Batch coloured facets by material. Baked light and dark bands keep
  // the polish readable even in a small orthographic overlay.
  function batch(parent,material){
    const pts=[],rgb=[],idx=[];
    const color=new T.Color();
    function surface(cols,rows,sample,flip=false){
      const first=pts.length/3;
      for(let row=0;row<=rows;row++){
        for(let col=0;col<=cols;col++){
          const [x,y,z,tint]=sample(col/cols,row/rows,col,row);
          pts.push(x-1,y,z);
          color.setHex(tint);
          rgb.push(color.r,color.g,color.b);
          if(!col||!row)continue;
          const d=first+row*(cols+1)+col,b=d-cols-1,a=b-1,c=d-1;
          if(flip)idx.push(a,c,b,b,c,d);
          else idx.push(a,b,c,b,d,c);
        }
      }
    }
    function finish(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.setIndex(idx);g.computeVertexNormals();
      parent.add(new T.Mesh(g,material));
    }
    return {surface,finish};
  }

  for(const side of [1,-1]){
    const pivot=new T.Group();
    pivot.position.x=1;tool.add(pivot);halves.push(pivot);
    const steel=batch(pivot,metal),mint=batch(pivot,grip);
    // X, lower edge of the round nose, spine, thickness.
    const cuts=[[-1,.038,.044,.004],[-.995,.019,.062,.018],[-.98,.005,.078,.03],
      [-.96,0,.085,.044],[-.79,0,.10,.052],[-.25,0,.136,.062],
      [.48,0,.165,.078],[.82,0,.174,.091],[.98,0,.144,.098],[1,0,.115,.098]];
    const top=side===1;
    const facets=[
      [0,0,0x354656],[.075,.33,0xffffff],[.20,.69,0xf9ffff],
      [.25,.74,top?0x8195a6:0x455665],[.57,1,top?0xd5e0e6:0x8294a3],
      [.81,.92,top?0xf7ffff:0xcbd7e4],[.91,.79,0xffffff],
      [1,.49,0x637587],[1,.1,0x283d50],[.94,.018,0x304453],[0,0,0x506375]
    ];
    steel.surface(cuts.length-1,facets.length-1,(_u,_v,i,j)=>{
      const [x,lo,hi,h]=cuts[i],[w,f,tint]=facets[j];
      return [x,side*(lo+(hi-lo)*w),side*h*f,tint];
    },!top);

    // The shanks cross at the pivot and flow into opposite finger bows.
    const stem=new T.CubicBezierCurve3(
      new T.Vector3(.92,.085*side,.051*side),new T.Vector3(1.24,-.052*side,.06*side),
      new T.Vector3(1.60,-.376*side,.049*side),new T.Vector3(1.94,-.40*side,.035*side));
    const bands=[0x5c7280,0xd5e3e9,0xffffff,0xcad6e0,0x889eae,0x647883,
      0x394852,0x5e707d,0x607987,0x788696,0x51606e,0x354352,0x5c7280];
    steel.surface(18,12,(t,v,i,j)=>{
      const pt=stem.getPoint(t),d=stem.getTangent(t),r=.057+.049*(2*t-1)**2;
      return [pt.x-Math.cos(v*tau)*r*d.y,pt.y+Math.cos(v*tau)*r*d.x,
        pt.z+.68*r*Math.sin(v*tau),bands[j]];
    },true);
    const bow=(part,rx,ry,r,z,colors)=>{
      part.surface(36,colors.length-1,(u,v,i,j)=>{
        const a=u*tau,b=v*tau,tube=r*Math.cos(b);
        return [2.218+(rx+tube)*Math.cos(a),-side*.414+(ry+tube)*Math.sin(a),
          z+r*Math.sin(b),colors[j]];
      });
    };
    bow(steel,.358,.325,.064,.034*side,bands);
    bow(mint,.286,.253,.067,.042*side,
      [0x326e67,0x64b8a6,0xbaf9df,0x99e4d0,0x72d0b6,0x41a397,
        0x25665e,0x338174,0x4ca994,0x75cbb0,0x60afa1,0x3c9181,0x326e67]);
    steel.finish();mint.finish();
  }

  const bolt=new T.Group();
  bolt.position.x=1;tool.add(bolt);
  const brass=batch(bolt,metal);
  const head=[[.001,-.125,0x68402a],[.165,-.11,0x593c2e],[.178,.081,0x564030],
    [.172,.108,0xd3993d],[.146,.128,0xffec9c],[.113,.136,0xfcd775],
    [.106,.136,0x986129],[.094,.149,0xffcf56],[.062,.157,0xffeda9],[0,.159,0xffde80]];
  brass.surface(32,head.length-1,(u,v,i,j)=>{
    const [r,z,tint]=head[j];
    return [1+r*Math.cos(u*tau),r*Math.sin(u*tau),z,tint];
  });
  brass.surface(1,1,(u,v)=>[1+(u-.5)*.134-(v-.5)*.022,(u-.5)*.08+(v-.5)*.038,.162,0x805126]);
  brass.finish();
  tool.userData.open=value=>{
    const a=T.MathUtils.clamp(value,0,1)*14*Math.PI/180;
    halves[0].rotation.z=-a;halves[1].rotation.z=a;
  };
  tool.userData.open(0);
  return tool;
}
