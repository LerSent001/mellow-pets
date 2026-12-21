import * as T from './vendor/three.module.min.js';

// Camera on +Z, the animal is below the cushion on -Z.
export function createBrush(){
  const brush=new T.Group();
  const mint=new T.MeshStandardMaterial({color:0x77c7a0,roughness:.38});
  const jade=new T.MeshStandardMaterial({color:0x287665,roughness:.53});
  const gold=new T.MeshStandardMaterial({color:0xe5ac5c,metalness:.26,roughness:.31});
  const cream=new T.MeshStandardMaterial({color:0xffefc7,roughness:.44});
  const ball=new T.SphereGeometry(1,24,16);
  function part(m,x,y,z,w,h,d){
    const o=new T.Mesh(ball,m);o.scale.set(w,h,d);o.position.set(x,y,z);brush.add(o);
  }
  part(mint,0,-1.46,.51,.237,1.12,.208);
  part(gold,0,-.91,.485,.27,.12,.21);
  part(jade,0,0,.245,.78,.99,.19);
  part(gold,0,0,.394,.825,1.025,.205);
  part(mint,0,0,.478,.815,1.02,.292);
  part(cream,0,-.097,.76,.22,.165,.035);
  for(let i=0;i<4;i++)part(cream,(i-1.5)*.163,.203-Math.abs(i-1.5)*.08,.749,.068,.09,.034);
  const pins=[];
  for(let i=-4;i<=4;i++)for(let j=-5;j<=5;j++){
    if((i/4.25)**2+(j/5.3)**2<1)pins.push([i*.163,j*.166]);
  }
  const teeth=new T.InstancedMesh(new T.CylinderGeometry(.027,.039,.38,6),cream,pins.length);
  pins.forEach(([x,y],i)=>teeth.setMatrixAt(i,new T.Matrix4().makeRotationX(Math.PI/2).setPosition(x,y,.007)));
  brush.add(teeth);
  return brush;
}
