import {photoPets} from './photo-pets.js?v=salon6';
function smooth(x,lo,hi){
  const a=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));
  return a*a*(3-2*a);
}
function distance(x,y,ellipse){
  return Math.hypot((x-ellipse[0])/ellipse[2],(y-ellipse[1])/ellipse[3]);
}

export function faceGroom(kind,x,y,z){
  const ref=photoPets[kind];
  const [l,r,depth]=ref.eyes;
  const front=smooth(z,depth-.28,depth-.101);
  const [cx,cy,,rx,ry]=ref.head;
  const face=front*(1-smooth(Math.hypot((x-cx)/rx,(y-cy)/ry),.77,1.29));
  const eyelid=kind==='lop'?2.16:1.85;
  const edge=Math.min(distance(x,y,l)/eyelid,distance(x,y,r)/eyelid,distance(x,y,ref.nose),distance(x,y,ref.mouth));
  const mask=1-front*(1-smooth(edge,.85,1.55));
  return {mask,face};
}
