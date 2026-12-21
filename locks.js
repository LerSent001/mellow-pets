// Additional editable guide shapes in the 2.02-unit Tripo model space.
// All controls share the original root, UV, physics and clipper state.
function ease(v,a,b){
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)));
  return t*t*(3-2*t);
}
function blend(a,b,t){return a+(b-a)*t}

export function styleLocks(kind,points,j,flow,lead,bend,tufts,face,mask,tucked){
  if(tucked||mask<.035)return false;
  const cat=kind==='cat',pom=kind==='snow';
  const x=points[j],y=points[j+1],z=points[j+2],side=Math.abs(x);
  const nx=flow[j],ny=flow[j+1],nz=flow[j+2];
  const s=j/3*2+1,grain=(j*6719%65521)/65521-.5;
  let a=lead[j],b=lead[j+1],c=lead[j+2],d=bend[j],e=bend[j+1],f=bend[j+2],width=tufts[s];

  if(y>1.0){
    // Keep the parting at the brow. Sweep the cheeks away from the eyes.
    const cheek=face*ease(mask,.27,.95);
    const nearEar=ease(side,cat?.28:pom?.29:.32,cat?.404:pom?.4:.475)*
      ease(y,1.05,1.34)*(1-ease(y,1.84,2.01));
    const puff=1+cheek*(cat?.38:pom?.32:.35)+nearEar*.24;
    a*=puff;b*=puff;c*=puff;d*=puff;e*=puff;f*=puff;
    d+=cheek*Math.tanh(x*11)*.017;
    width*=1+(puff-1)*.67;

    // Taper the short fringe on pointed ear rims. Keep each wisp on
    // its own editable guide, with a little variation along the edge.
    if((pom||cat)&&y>1.67){
      const rim=cat?ease(z,.255,.54):1;
      const edge=ease(side,.127,.22)*ease(y,1.67,1.91)*rim;
      const taper=1-edge*(.62+.37*grain);
      a*=taper;b*=taper;c*=taper;
      d=d*taper+edge*grain*.013;
      e=e*taper-edge*.005;f*=taper;
      width*=1+edge*.24;
    }

    if(cat){
      // Lay the short neck hairs along the ruff. Soften the transition
      // to the crest without moving the roots or the ear pattern.
      const ruff=ease(y,1.32,1.71)*(1-ease(z,.36,.58));
      const wind=ruff*(1-ease(y,1.86,1.98));
      c-=wind*.026;
      b+=wind*(grain*.022-.009);
      e-=wind*.013;
      f+=wind*(.009+.018*grain);
    }

    // A little crest between the ears, narrower at its swept tip. Body
    // shape and ear height differ considerably between the three meshes.
    if(y>1.77&&side<.27){
      const u=x/(cat?.205:pom?.193:.23);
      const v=(z-(cat?.44:pom?.335:.295))/(cat?.238:pom?.196:.246);
      const rr=u*u+v*v;
      const crest=(1-ease(rr,.12,1.18))*ease(y,cat?1.775:pom?1.797:1.825,cat?1.89:pom?1.87:1.96);
      const flick=Math.sin(x*48+z*13)*.025+grain*.047;
      const sweep=cat?1:pom?-1:.8;
      a=blend(a,-.050*u-.022*sweep,crest);
      b=blend(b,(cat?.307:pom?.286:.313)+flick-.045*rr,crest);
      c=blend(c,-.032-.051*v,crest);
      d=blend(d,.112*sweep+flick*.56,crest);
      e=blend(e,-.046+.014*u*sweep,crest);
      f=blend(f,.093+flick*.38,crest);
      width=blend(width,cat?1.06:pom?.91:1.02,crest);
    }
  }
  if(y<.75){
    // Round the paw cuff above the short fur on the toes.
    const paw=ease(z,.045,.32)*(1-ease(y,.24,.58))*ease(y,.006,.142);
    if(paw>0){
      const tuft=(cat?.084:pom?.100:.11)*(1+.23*grain);
      a+=paw*tuft*nx;b+=paw*tuft*(ny*.56+.145);c+=paw*tuft*nz;
      e-=paw*.015;width+=paw*.34;
    }
    if(cat){
      // The dark tail wraps along the pet's right side into the forepaws.
      // Fit the outside of the original arc. No second tail or extra mesh.
      const arc=1-((x+.008)/.616)**2-((z+.207)/.69)**2;
      const tail=(1-ease(arc,.18,.54))*ease(x,-.196,.033)*
        (1-ease(z,.32,.427))*(1-ease(y,.298,.418))*ease(y,.035,.156);
      // Overlap the dense, raised tail seam with the longer guard
      // hairs of the much sparser haunch. Use the same editable guides.
      const skirt=ease(y,.337,.425)*(1-ease(y,.44,.649))*
        ease(x,-.241,.042)*(1-ease(z,-.045,.184))*ease(1-arc,.48,.87);
      if(skirt>0){
        const radial=Math.max(.2,Math.hypot(x+.008,z+.207));
        const reach=.233+grain*.079+.026*Math.sin(27*x+16*z);
        a=blend(a,(x+.008)*reach/radial,skirt);
        c=blend(c,(z+.207)*reach/radial,skirt);
        b=blend(b,.009+.043*grain,skirt);
        // Stagger the tips so the drape does not end at a single height.
        e=blend(e,-.163+.077*grain+.022*Math.sin(18*x-23*z),skirt);
        width=blend(width,.91,skirt);
      }
      if(tail>0){
        const fluff=.187+grain*.043+.012*Math.sin(z*23+y*20);
        const tangentX=-(z+.207)/.69,tangentZ=(x+.008)/.616;
        a=blend(a,fluff*nx+.047*tangentX,tail);
        b=blend(b,fluff*ny*.81+.042,tail);
        c=blend(c,fluff*nz+.047*tangentZ,tail);
        d=blend(d,.039*tangentX,tail);e=blend(e,-.043,tail);f=blend(f,.041*tangentZ,tail);
        width=blend(width,.68,tail);
      }
    }else if(z<-.49){
      // The Pomeranian has a short tuft at the floor, while the poodle's
      // rump is almost flush. Fan their existing roots into a curved plume
      // and a shorter round pompon. Both trim back to the original GLB.
      const u=x/(pom?.24:.227),v=(y-(pom?.128:.344))/(pom?.123:.221);
      const rr=u*u+v*v;
      const tail=(1-ease(rr,.74,1.18))*ease(-z,pom?.61:.535,pom?.68:.61)*
        ease(y,.021,.066)*ease(-nz,.035,.395);
      const border=ease(-z,.49,.67)*(1-ease(rr,1.12,4.6));
      const trim=1-(pom?.24:.62)*border;
      a*=trim;b*=trim;c*=trim;d*=trim;e*=trim;f*=trim;
      width*=1-(pom?.16:.42)*border;
      if(tail>0){
        const wave=(pom?.073:.028)*grain+(pom?.034:.012)*Math.sin(x*37+y*46);
        // Project the root disk onto a rounded dome. Wrap the outer
        // fibres past its equator to avoid the sliced end of a cylinder.
        const radius=Math.sqrt(rr);
        const angle=(pom?1.95:2.32)*radius;
        const arc=Math.sin(angle)/Math.max(.001,radius);
        const lateral=u*arc,height=v*arc,depth=Math.cos(angle);
        if(pom){
          // Vary the arc and length from the root, so the plume has a
          // fuzzy underside and short outer guard hairs along the whole curl.
          const part=Math.sin(x*56+y*47+Math.sin(z*55));
          const cross=Math.cos(x*65-y*42);
          const layer=(j*27647%65521)/65521;
          const reach=.42+.58*Math.sqrt(layer);
          const spread=.11*part+.085*grain;
          const tx=.30+.255*lateral+.065*height+spread;
          const ty=.88+.27*height-.09*lateral+wave*1.6+.052*cross;
          const tz=-.90-.19*depth+.11*height+.063*cross+wave;
          const hx=.32-.18*u+.13*v+.14*part;
          const hy=.51+.11*v+.15*cross+wave;
          const hz=-.90+.15*u-.22*v+.23*part-.24*grain;
          a=blend(a,hx*reach,tail);
          b=blend(b,hy*reach,tail);
          c=blend(c,hz*reach,tail);
          d=blend(d,(tx-x-hx)*reach*reach,tail);
          e=blend(e,(ty-y-hy)*reach*reach,tail);
          f=blend(f,(tz-z-hz)*reach*reach,tail);
        }else{
          // Gather the stems, then splay them radially into a pompon.
          const tx=.071+.249*lateral+wave;
          const ty=.541+.247*height+wave;
          const tz=-.977-.217*depth+wave;
          a=blend(a,.106-.393*u,tail);
          b=blend(b,.253-.386*v,tail);
          c=blend(c,-.509-.026*depth+wave,tail);
          d=blend(d,tx-x-a,tail);e=blend(e,ty-y-b,tail);f=blend(f,tz-z-c,tail);
        }
        // Light each lock by the curved plume rather than the nearly
        // planar normal at its root. Keep a rearward bias for culling.
        const sx=blend(nx,lateral+(pom?.29*height:0),tail);
        const sy=blend(ny,height-(pom?.3*lateral:0)-.08,tail);
        const sz=blend(nz,-Math.max(.19,depth*.93),tail);
        const inv=1/Math.hypot(sx,sy,sz);
        flow[j]=sx*inv;flow[j+1]=sy*inv;flow[j+2]=sz*inv;
        width=blend(width,(pom?.87:1.32)+wave,tail);
      }
    }
    // Stay above the basin at the lowest edge, including uncut fringes.
    if(b+e<.018-y)e=.018-y-b;
  }
  lead[j]=a;lead[j+1]=b;lead[j+2]=c;
  bend[j]=d;bend[j+1]=e;bend[j+2]=f;
  tufts[s]=width;
  return y<.75&&width>.07;
}
