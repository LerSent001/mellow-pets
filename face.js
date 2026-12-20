// Landmark coordinates are in the game's 2.02-unit, +Z forward pet space.
// Ellipses use absolute X, centre Y, half-width and half-height. The GLBs
// have different eye lines and muzzle depths even after normalisation.
const landmarks={
  cat:{
    eye:[.13,1.588,.104,.079],nose:[0,1.458,.125,.091],mouth:[0,1.383,.149,.089],
    cheek:[0,1.515,.351,.282],back:.39,front:.595
  },
  snow:{
    eye:[.147,1.498,.087,.074],nose:[0,1.395,.091,.076],mouth:[0,1.298,.164,.154],
    cheek:[0,1.479,.331,.293],back:.22,front:.436
  },
  apricot:{
    eye:[.147,1.541,.100,.078],nose:[0,1.386,.088,.074],mouth:[0,1.283,.144,.099],
    cheek:[0,1.477,.256,.273],back:.27,front:.464
  }
};
function smooth(x,lo,hi){
  const a=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));
  return a*a*(3-2*a);
}
function distance(x,y,ellipse){
  return Math.hypot((x-ellipse[0])/ellipse[2],(y-ellipse[1])/ellipse[3]);
}

export function faceGroom(kind,x,y,z){
  const a=landmarks[kind];
  if(y<1.01||z<=a.back)return {mask:1,face:0};
  x=Math.abs(x+(kind==='cat'?.047:0));
  const front=smooth(z,a.back,a.front);
  const face=front*(1-smooth(distance(x,y,a.cheek),.87,1.39));
  const edge=Math.min(distance(x,y,a.eye),distance(x,y,a.nose),distance(x,y,a.mouth));
  const softLip=kind==='cat'?.18:kind==='snow'?.133:.151;
  const lip=(1-smooth(x,softLip,softLip+.074))*smooth(z,a.front+.109,a.front+.175)*smooth(y,1.16,1.26)*(1-smooth(y,1.414,1.494));
  const chin=kind==='cat'?(1-smooth(x,.152,.229))*smooth(z,.63,.74)*smooth(y,1.07,1.21):0;
  const mask=(1-front*(1-smooth(edge,.85,1.49)))*(1-lip)*(1-chin*(1-smooth(y,1.35,1.43)));
  return {mask,face};
}
