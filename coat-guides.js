import {photoPets} from './photo-pets.js?v=clay1';
import {faceGroom} from './face.js?v=clay1';
import {cutLimit,onGuide} from './guides.js?v=clay1';
import * as T from './vendor/three.module.min.js';

// Area-weighted trilinear normal field. Coherent directions across UV
// seams keep the long coat in locks instead of following each GLB crease.
function coatNormals(points,normal,weights){
  const cells=new Map(),out=new Float32Array(points.length);
  const v=new T.Vector3(),sum=new T.Vector3();
  for(let pass=0;pass<2;pass++){
    for(let i=0;i<weights.length;i++){
      const j=i*3,x=points[j]*10+32,y=points[j+1]*10+32,z=points[j+2]*10+32;
      v.fromBufferAttribute(normal,i);sum.set(0,0,0);
      for(let b=0;b<8;b++){
        const u=Math.floor(x)+(b&1),a=Math.floor(y)+((b>>1)&1),c=Math.floor(z)+(b>>2);
        const factor=(1-Math.abs(x-u))*(1-Math.abs(y-a))*(1-Math.abs(z-c));
        const key=u+a*128+c*16384;
        let cell=cells.get(key);
        if(!cell){cell=new T.Vector3();cells.set(key,cell)}
        if(!pass)cell.addScaledVector(v,factor*weights[i]);
        else sum.addScaledVector(cell,factor);
      }
      if(pass){
        sum.normalize();
        // A spike can have a face that points into the coat. Never
        // replace the whole neighbourhood normal with that one face.
        if(sum.lengthSq()<1e-8)sum.copy(v);
        sum.lerp(v,.15*Math.max(0,v.dot(sum))).normalize().toArray(out,j);
      }
    }
  }
  return out;
}

// Pure rest-space data. The worker and main-thread fallback use the same math.
export function buildGuides({kind,points,normals,idx}){
  const ref=photoPets[kind],count=points.length/3;
  const position=new T.BufferAttribute(points,3),normal=new T.BufferAttribute(normals,3);
  const tufts=new Float32Array(count*2),lead=new Float32Array(count*3),bend=new Float32Array(count*3);
  const weight=new Float32Array(count),limits=new Float32Array(count);
  const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3();
  // UV seams and curls have many more vertices than flat patches. Score by area.
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j],b=idx[j+1],c=idx[j+2];
    v0.fromBufferAttribute(position,a);
    v1.fromBufferAttribute(position,b).sub(v0);
    v2.fromBufferAttribute(position,c).sub(v0);
    const area=v1.cross(v2).length()/6;
    weight[a]+=area;weight[b]+=area;weight[c]+=area;
  }
  const flow=coatNormals(points,normal,weight),facial=new Float32Array(count);
  let eligible=0;
  const smooth=T.MathUtils.smoothstep;
  const rabbit=kind==='lop';
  const trimLength=ref.trimLength??ref.length;
  for(let i=0;i<count;i++){
    const j=i*3,x=points[j],y=points[j+1],z=points[j+2];
    const cat=kind==='cat', dog=kind==='snow';
    const {mask,face}=faceGroom(kind,x,y,z);
    facial[i]=face;
    if(dog){
      // Bridge the Pom's sculpted folds with a continuous field. The chest
      // and raised tail blend into the torso before the coat bends down.
      const skull=smooth(y,.93,1.46)*smooth(z,-.29,.36);
      const plume=smooth(y,.83,1.33)*(1-smooth(z,-.64,-.12));
      const middle=.79+skull*.55+plume*.49;
      v1.set(x,(y-middle)*.83,(z-.396*skull+.628*plume)*(.44+.46*plume+.43*skull)).normalize();
      const blend=(1-face)*smooth(y,.19,.52);
      v2.fromArray(flow,j).lerp(v1,blend*.931).normalize().toArray(flow,j);
    }
    // Ignore inward normals on the sculpted tufts below the chin.
    const bib=(1-smooth(Math.abs(x),.252,.41))*smooth(z,.35,.52)*smooth(y,.5,.8)*(1-smooth(y,1.20,1.38));
    if(bib>0){
      v1.set(x*.64,-.22,1).normalize();
      v2.fromArray(flow,j).lerp(v1,bib*.94).normalize().toArray(flow,j);
    }
    // Short, dense toe fur blends into the hocks. Only the contact patch
    // underneath a paw is bare. Rabbits have much lower ankles.
    const legY=rabbit?y*1.44:y;
    const pad=smooth(y,.009,.044)*smooth(normal.array[j+1],-.96,-.44);
    if(dog&&y<.45){
      // On the Pom the leg folds turn back into the mesh. Round the
      // lighting and hair flow around each ankle, preserving the toes.
      v1.set(x-Math.sign(x)*(z>0?.253:.301),-.035,z-(z>0?.34:-.629)).normalize();
      const round=.84*smooth(y,.04,.16)*(1-smooth(y,.25,.45));
      v2.fromArray(flow,j).lerp(v1,round).normalize().toArray(flow,j);
    }
    const ankle=smooth(legY,.074,.295);
    const leg=smooth(legY,.17,.54);
    const body=mask*T.MathUtils.lerp(pad*(.235+.20*ankle),1,leg);
    const head=smooth(y,1.04,1.52);
    const paw=.89+.11*leg;
    const outer=paw*(1-head*.43)*(dog?1.08:1)*(kind==='apricot'?1:1-.65*smooth(y,1.76,1.97));
    const size=body*T.MathUtils.lerp(outer,cat?.29:dog?.32:.31,face);
    const wave=Math.sin(x*21+y*11+Math.sin(z*15))*.63+Math.sin(y*18-z*19)*.37;
    const random=(i*16807%65521)/65521;
    const curl=kind==='apricot'?1:.63;
    tufts[2*i]=wave*3.34+random*.94;
    tufts[2*i+1]=size;
    // Part the forehead outward. Lower strands sweep down the cheeks,
    // leaving eyes, muzzle and whisker pads visible.
    const brow=smooth(y,ref.eyes[0][1],ref.eyes[0][1]+.128);
    const len=size*(.258+.051*random+.024*wave);
    bend[j]=size*(.025*wave*curl-.022*Math.tanh(4*x)+face*.084*Math.tanh(12*x));
    bend[j+1]=size*(-(cat?.135:dog?.11:.107)*(1-.69*smooth(y,1.4,2.))*(1-face*.77)+.013*wave+face*(brow*.066-.031));
    bend[j+2]=size*(.014*Math.sin(x*19-y*12)-.045*Math.tanh(z*4));
    const [cx,cy,cz]=ref.head;
    const muzzle=smooth(z,cz+.018,cz+.206)*smooth(y,cy-.505,cy-.217)*(1-smooth(y,cy-.083,cy+.048));
    if(muzzle>0){
      v1.set(x-cx,(y-cy+.1)*.68,z-cz).normalize();
      v0.fromArray(flow,j).lerp(v1,muzzle*.91).normalize().toArray(flow,j);
    }
    const ear=kind==='lop'?smooth(Math.abs(x),.36,.57)*smooth(z,.15,.38):smooth(y,cy+.168,cy+.37)*smooth(Math.abs(x-cx),.09,.28);
    // Extra loft is concentrated on the trunk, away from eyes and ear edges.
    const length=T.MathUtils.lerp(ref.length,trimLength,(1-.71*face)*(1-.62*ear)*(.78+.22*leg))*(1-.57*ear)*(1+.14*face);
    v0.fromArray(flow,j);
    v0.y-=.18*(1-face)+.30*(1-leg);
    v0.z+=.24*(1-leg)*smooth(z,-.6,.15);
    v0.z-=.16*(1-face);
    v0.x+=.34*face*Math.tanh((x-cx)*9);
    v0.normalize().multiplyScalar(len*length).toArray(lead,j);
    bend[j]*=length*.48;bend[j+1]*=length*.44;bend[j+2]*=length*.49;
    // Retain enough ribbon width on short guides to hide the smooth skin.
    tufts[2*i+1]=size*.84+(1-leg)*pad*.255;
    if(y<.34){
      const drop=-lead[j+1]-bend[j+1];
      const clearance=Math.max(0,y-.019);
      if(drop>clearance){
        const ratio=clearance/drop;
        lead[j+1]*=ratio;bend[j+1]*=ratio;
      }
    }
    // Collapsed triangles on the former solid whiskers are not new roots.
    if(weight[i]<.000003&&muzzle>.18)weight[i]=0;
    if(body<.075||tufts[2*i+1]<.025||weight[i]<=0){
      weight[i]=0;tufts[2*i+1]=0;
    }
    limits[i]=cutLimit(lead,bend,j,y,face,random);
    eligible+=weight[i];
  }

  return {tufts,lead,bend,weight,limits,flow,facial,eligible,...guideShape(points,lead,bend,facial)};
}

export function guideShape(points,lead,bend,face){
  const count=points.length/3;
  const full=new Float32Array(count*12),ceilings=new Float32Array(count);
  const v=new T.Vector3(),tip=new T.Vector3();
  for(let i=0;i<count;i++){
    for(let p=0;p<4;p++)onGuide(v,points,lead,bend,i*3,p/3).toArray(full,i*12+p*3);
    // Leave a ragged, soft edge even after a long hold. The unusually
    // long tail plumes have a separate reach limit in model space.
    const grain=(i*20157%65521)/65521;
    const span=v.sub(tip.fromArray(full,i*12)).length();
    ceilings[i]=Math.min(2.5-.95*face[i],1+.57/Math.max(.001,span))*(1-.056*grain);
  }
  return {full,ceilings};
}
