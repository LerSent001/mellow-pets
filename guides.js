// CPU picking and the GPU ribbons evaluate the same curved guides.
// Parametrise the full strand, preserving the root when shortening a tip.
export const stub=0;
// Nominal model-space clearance of the longest shoe on very long hair.
export const maxGuard=.19;
// Numerical allowance at triangle edges, in the same units as the model.
const tolerance=.012;
export function onGuide(out,pos,lead,bend,j,u){
  const t=stub+(1-stub)*u;
  return out.set(pos[j]+t*(lead[j]+bend[j]*t),
    pos[j+1]+t*(lead[j+1]+bend[j+1]*t),
    pos[j+2]+t*(lead[j+2]+bend[j+2]*t));
}

// Keep the tip within the proximal third of the original path at the
// shortest setting. That segment is linear in the four-point guide, so
// this cap leaves the same local length across zoom levels and tools.
export function cutLimit(lead,bend,j,y,face,seed){
  const speed=Math.hypot(lead[j]+bend[j]/3,lead[j+1]+bend[j+1]/3,lead[j+2]+bend[j+2]/3);
  const head=Math.max(0,Math.min(1,(y-1.12)*2));
  const length=(.055-.014*head)*(1-.51*face)*(.86+.28*seed);
  return Math.fround(1-Math.min(.32,length/Math.max(.001,speed)));
}

// Sweep a round, feathered guard over projected hair segments. A stroke
// contributes at most its deepest contact, independent of pointer frequency.
// Overlapping samples therefore never multiply the pressure.
export function bladeField(count,values,limits,bounds){
  const tags=new Uint32Array(count),startLength=new Float32Array(count);
  const arc=new Float32Array(count);
  const first=new Int32Array(count),next=new Int32Array(count*4);
  const sx=new Float32Array(count*4),sy=new Float32Array(count*4);
  const height=new Float32Array(count*4),lowest=new Float32Array(count*4),sz=new Float32Array(count*4);
  const boundary=new Float32Array(count*4);
  const surface=new Float32Array(1024),extended=new Uint8Array(count);
  let scale=1,readDepth=null,maxSpan=0;
  const visits=new Uint32Array(count),candidates=new Uint32Array(count);
  let cols,rows,cell,stamp=0,grid=first,automatic=0;
  function begin(w,h,unit,depthAt){
    scale=unit;readDepth=depthAt;maxSpan=0;
    cell=Math.max(14,unit*.14);
    cols=Math.ceil(w/cell)+2;rows=Math.ceil(h/cell)+2;
    if(grid.length<cols*rows)grid=new Int32Array(cols*rows);
    grid.fill(-1,0,cols*rows);
  }
  function point(id,p,x,y,clearance,depth=0,elevation=0){
    const k=id*4+p;
    sx[k]=x;sy[k]=y;sz[k]=depth;height[k]=elevation;lowest[k]=clearance;
    if(!p)extended[id]=0;
    else if(sz[id*4]-depth>.27)extended[id]=1;
    if(p>0)maxSpan=Math.max(maxSpan,Math.abs(x-sx[k-1]),Math.abs(y-sy[k-1]));
    // The depth buffer jumps at the silhouette. Interpolating signed
    // gaps there leaves a long uncut end sticking out behind the ear.
    // Cache the first exposed point until the view or comb pose changes.
    if(p>0&&(lowest[k-1]<0)!==(clearance<0)){
      let hidden=clearance<0?1:0,open=1-hidden;
      if(readDepth){
        for(let step=0;step<6;step++){
          const f=(open+hidden)*.5;
          const z=sz[k-1]+f*(depth-sz[k-1]);
          const t=f*depth/z;
          if(z<=readDepth(sx[k-1]+(x-sx[k-1])*t,sy[k-1]+(y-sy[k-1])*t)+tolerance)open=f;
          else hidden=f;
        }
      }else open=lowest[k-1]/(lowest[k-1]-clearance);
      boundary[k-1]=open;
    }
    if(clearance<0)return;
    const a=1+Math.floor(x/cell),b=1+Math.floor(y/cell);
    if(a<0||a>=cols||b<0||b>=rows)return;
    const key=b*cols+a;
    next[k]=grid[key];grid[key]=k;
  }
  function nearby(ax,ay,bx,by,r,cutting,reach=0){
    const xMin=Math.min(ax,bx)-reach,xMax=Math.max(ax,bx)+reach;
    const yMin=Math.min(ay,by)-reach,yMax=Math.max(ay,by)+reach;
    const left=Math.max(0,1+Math.floor((Math.min(ax,bx)-r)/cell));
    const right=Math.min(cols-1,1+Math.floor((Math.max(ax,bx)+r)/cell));
    const top=Math.max(0,1+Math.floor((Math.min(ay,by)-r)/cell));
    const bottom=Math.min(rows-1,1+Math.floor((Math.max(ay,by)+r)/cell));
    let n=0;stamp++;
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      for(let k=grid[y*cols+x];k!==-1;k=next[k]){
        const id=k>>2;
        if(visits[id]===stamp)continue;
        visits[id]=stamp;
        const offset=id*4;
        if(values[offset+1]>.1)continue;
        // The grid cells include a margin for long strands. Reject only
        // full curves whose projected bounds miss the entire swept tool.
        if(bounds&&reach&&(bounds[offset]>xMax||bounds[offset+1]<xMin||
            bounds[offset+2]>yMax||bounds[offset+3]<yMin))continue;
        // A short lock can still be brushed and compressed.
        if(cutting&&values[id*4+2]>=(limits?.[id]??1))continue;
        candidates[n++]=id;
      }
    }
    return n;
  }
  // Pick exposed tips at the silhouette, without falling back to a plane
  // behind the animal. Use surviving intervals, even during a live trim.
  function fringeDepth(x,y,r){
    const n=nearby(x,y,x,y,r+maxSpan,false);
    let front=Infinity;
    for(let j=0;j<n;j++){
      const k=candidates[j]*4,end=3*(1-values[k+2]);
      for(let p=0;p<end&&p<3;p++){
        const b=k+p,dx=sx[b+1]-sx[b],dy=sy[b+1]-sy[b];
        const t=Math.max(0,Math.min(1,end-p,((x-sx[b])*dx+(y-sy[b])*dy)/(dx*dx+dy*dy||1)));
        const u=sx[b]+dx*t,v=sy[b]+dy*t;
        if((u-x)**2+(v-y)**2>r*r)continue;
        const z=sz[b]+(sz[b+1]-sz[b])*t;
        if(z<front&&z<=readDepth(u,v)+tolerance)front=z;
      }
    }
    return front;
  }
  // Each closure is a finite line viewed edge-on. Intersect the surviving
  // polyline, reconstructing the 3D parameter from perspective depths.
  // A second pass keeps the front-most locks along each section of blade.
  const sliceAt=new Float32Array(count),sliceDepth=new Float32Array(count);
  const sliceBin=new Uint8Array(count),front=new Float32Array(32);
  function snip(x,y,r,angle,accept){
    const ux=Math.cos(angle),uy=Math.sin(angle);
    const n=nearby(x,y,x,y,r+maxSpan,true);
    front.fill(Infinity);
    const center=readDepth(x,y);
    let hits=0;
    for(let j=0;j<n;j++){
      const id=candidates[j],k=id*4,end=3*(1-values[k+2]);
      sliceAt[id]=-1;
      let closest=Infinity;
      for(let p=0;p<end&&p<3;p++){
        const b=k+p;
        const aX=sx[b]-x,aY=sy[b]-y,bX=sx[b+1]-x,bY=sy[b+1]-y;
        const side=aY*ux-aX*uy,other=bY*ux-bX*uy;
        if(side*other>0||Math.abs(side-other)<1e-5)continue;
        const t=side/(side-other);
        const u=(aX+(bX-aX)*t)*ux+(aY+(bY-aY)*t)*uy;
        if(Math.abs(u)>r)continue;
        const f=t*sz[b]/(sz[b+1]+t*(sz[b]-sz[b+1]));
        const at=p+f;
        if(at<.025||at>end-.004)continue;
        const d=sz[b]+f*(sz[b+1]-sz[b]);
        if(d>=closest||d>readDepth(x+ux*u,y+uy*u)+tolerance||d>center+.16+Math.abs(u)/scale)continue;
        const bin=Math.min(31,Math.max(0,Math.floor(16*(1+u/r))));
        front[bin]=Math.min(front[bin],d);
        closest=d;sliceAt[id]=at;sliceDepth[id]=d;sliceBin[id]=bin;
      }
    }
    for(let j=0;j<n;j++){
      const id=candidates[j],at=sliceAt[id];
      if(at<0)continue;
      const bin=sliceBin[id];
      const top=Math.min(front[bin],front[Math.max(0,bin-1)],front[Math.min(31,bin+1)]);
      // The free silhouette can be snipped across its thickness. Over the
      // body, only take the exposed layer, leaving hidden hair undisturbed.
      const offset=((bin+.5)/16-1)*r;
      const overSkin=Number.isFinite(readDepth?.(x+ux*offset,y+uy*offset));
      if(sliceDepth[id]>top+(overSkin?.115:.48))continue;
      if(!accept)return true;
      const removed=Math.min(limits?.[id]??1,1-at/3);
      accept(id,removed,3*(1-removed));hits++;
    }
    return hits;
  }

  // Fit the whole set of shoes to each guide's uncut coat. Measuring
  // from the current tip would ratchet the guard down on every pass.
  // Keep the existing physical units for long, spray-grown locks.
  const shoe={level:0,slope:0};
  function fitGuard(k,limit,guard,slope,half){
    const base=height[k+1]*3*(1-limit);
    const peak=Math.max(height[k+1],height[k+2],height[k+3]);
    const stock=Math.max(0,peak-base);
    // Preserve fine clearances on tall locks. Compress only the part
    // of the scale that would otherwise lift the comb above the coat.
    const knee=.08*stock;
    const keep=guard<=knee||.68*stock>=maxGuard?guard:knee+(guard-knee)*(.6*stock)/(maxGuard-knee);
    // At large tilts taper the rise to the available headroom so even
    // a wide blade can still engage on the low side of a short coat.
    const rise=Math.abs(slope)*half;
    const room=Math.max(1e-6,stock-keep);
    const scale=1/Math.sqrt(1+(rise/room)**2);
    shoe.level=base+keep+rise*scale;
    shoe.slope=slope*scale;
    return shoe;
  }
  // Clip each guide against the moving teeth. In the local tangent frame
  // the lowest tooth rests on the guard, the other end rises with roll.
  // Height above the root is measured in model units, independent of zoom.
  function shave(n,ax,ay,dx,dy,span,r,pass,steps,gate,accept){
    const serial=pass.serial||++automatic,travel=pass.travel||0,depth=pass.depth??.29;
    const ux=span?dx/span:pass.ux??0,uy=span?dy/span:pass.uy??-1;
    const roll=pass.roll||0,half=r*Math.cos(roll);
    const tangent=Math.tan(roll)/scale,guard=pass.guard||0;
    const raised=guard>0||roll!==0;
    const pad=Math.max(1.6,r*.95),behindLimit=gate+.038;
    let changed=0;
    for(let j=0;j<n;j++){
      const id=candidates[j],k=id*4,prior=values[k+2];
      // Leave the selected guard height above the short-coat stop,
      // including small settings that would otherwise have no effect.
      const limit=limits?.[id]??1;
      const fit=raised?fitGuard(k,limit,guard,tangent,half):null;
      const plane=fit?.level??0,slope=fit?.slope??0;
      const fresh=tags[id]!==serial||travel-span-arc[id]>r*3.2;
      const baseline=fresh?prior:startLength[id];
      const end=(1-prior)*3;
      let best=prior;
      for(let p=0;p<3&&p<end;p++){
        const b=k+p;
        let lo=0,hi=Math.min(1,end-p);
        if(lowest[b]<0){
          if(lowest[b+1]<0)continue;
          lo=boundary[b];
        }else if(lowest[b+1]<0)hi=Math.min(hi,boundary[b]);
        if(lo>hi)continue;
        const x=sx[b]-ax,y=sy[b]-ay,vx=sx[b+1]-sx[b],vy=sy[b+1]-sy[b];
        const lateral=y*ux-x*uy,vl=vy*ux-vx*uy;
        const along=x*ux+y*uy,va=vx*ux+vy*uy;
        // Segment vs. the moving guard plane, including a grazing cut
        // halfway between two control points. Interpolate only the part
        // of a fibre still above this plane after previous passes.
        if(raised){
          const h0=height[b]-plane-slope*lateral,h1=height[b+1]-plane-slope*(lateral+vl);
          if(h0<0){
            if(h1<0)continue;
            lo=Math.max(lo,h0/(h0-h1));
          }else if(h1<0)hi=Math.min(hi,h0/(h0-h1));
        }
        if(Math.abs(va)>1e-6){
          const t0=(-pad-along)/va,t1=(span+pad-along)/va;
          lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
        }else if(along < -pad || along > span+pad)continue;
        if(lo>hi)continue;
        // Find the closest tooth in the swept strip, including its rounded
        // ends. A slanted fibre can enter and leave a cap between knots.
        let near=Math.abs(vl)<1e-6?lo:Math.max(lo,Math.min(hi,-lateral/vl));
        const reach=along+va*near;
        if(reach<0||reach>span){
          const da=va/pad,dl=vl/half;
          const fromEnd=along-(reach<0?0:span);
          const closest=-(fromEnd/pad*da+lateral/half*dl)/(da*da+dl*dl||1);
          near=Math.max(lo,Math.min(hi,closest));
        }
        for(let test=0;test<4;test++){
          const f=test===0?lo:test===1?near:test===2?hi:(lo+near)*.5;
          if((test===1&&near===lo)||(test===2&&(hi===lo||hi===near))||
             (test===3&&near-lo<.06))continue;
          const a=along+va*f,l=(lateral+vl*f)/half;
          if(Math.abs(l)>=1)continue;
          const edge=Math.max(0,-a,a-span)/pad;
          const z=sz[b]+(sz[b+1]-sz[b])*f;
          const at=span?Math.max(0,Math.min(steps,Math.round(a*steps/span))):0;
          // A tooth can be over open air while the middle of the
          // clipper is on the near ear. Resolve contact at this tooth.
          // Keep the separate depth gate of the long tail plume.
          // Two visible knots can straddle a hidden section. Test the
          // actual contact, not just the ends, against the near triangles.
          const projection=f*sz[b+1]/z;
          const local=readDepth(ax+x+vx*projection,ay+y+vy*projection);
          if(z>local+tolerance)continue;
          let behind=z-surface[at];
          if(behind>.038&&!Number.isFinite(local)){
            // Exposed ends beyond the silhouette can be cut up to its edge.
            const center=readDepth(ax+ux*Math.max(0,Math.min(a,span)),ay+uy*Math.max(0,Math.min(a,span)));
            if(surface[at]>=center-.015)behind=0;
          }
          if(behind>behindLimit)continue;
          const lift=Math.max(0,behind-.038)/gate;
          const q=l*l+edge*edge+lift*lift;
          if(q>=1)continue;
          // The leading and trailing teeth lift earlier than the sides.
          // Round the ends while keeping the overlap between lanes broad.
          const profile=q+.85*edge*edge*(1-q);
          // The middle 30% reaches the guard. Ease away from that flat
          // centre and into untouched hair with zero slope at both ends.
          // Limit both the feed and the final depth. Repeated strokes
          // down the same lane must not flatten its feathered edges.
          const t=Math.max(0,(profile-.09)/.91);
          const u=t*(1+.25*(1-t));
          const fade=1-u*u*u*(10+u*(6*u-15));
          const available=1-(p+f)/3;
          const target=Math.min(available,limit)*fade;
          const amount=Math.min(target,baseline+depth*fade);
          if(amount>best)best=amount;
        }
      }
      best=Math.min(best,limit);
      if(best<=prior+.0012&&best<limit)continue;
      if(fresh){startLength[id]=prior;tags[id]=serial}
      arc[id]=travel;
      accept(id,best,3*(1-best));changed++;
    }
    return changed;
  }

  function toothContact(id,x,y,ux,uy,half,tangent,guard){
    const k=id*4,end=(1-values[k+2])*3;
    const {level:offset,slope}=fitGuard(k,limits?.[id]??1,guard,tangent,half);
    let penetration=-Infinity;
    for(let j=1;j<=3;j++){
      const b=k+j-1,t=Math.min(1,end-j+1);
      const px=sx[b]+t*(sx[b+1]-sx[b])-x,py=sy[b]+t*(sy[b+1]-sy[b])-y;
      const lateral=Math.max(-half,Math.min(half,py*ux-px*uy));
      const exposed=height[b]+t*(height[b+1]-height[b])-offset-slope*lateral;
      penetration=Math.max(penetration,exposed);
      if(t<1)break;
    }
    return Math.min(1,Math.max(0,penetration/.052));
  }
  function touch(ax,ay,bx,by,r,pass,accept,comb,brushing=false){
    const dx=bx-ax,dy=by-ay,inv=1/(dx*dx+dy*dy||1),ir=1/(r*r);
    const span=Math.sqrt(dx*dx+dy*dy);
    // Include both the tapered blade ends and the depth probe on small tips.
    const reach=Math.max(r,1.6,scale*.042)+.001;
    const n=nearby(ax,ay,bx,by,r+Math.min(maxSpan*.62,cell*1.1),pass,reach);
    // The teeth sweep a curved strip in view space. Trace its depth along
    // the stroke, so a cheek, an ear and the flank beneath it are separate.
    const steps=Math.min(1023,Math.max(1,Math.ceil(span/Math.max(4,r*.48))));
    for(let m=0;m<=steps;m++)surface[m]=readDepth?readDepth(ax+dx*m/steps,ay+dy*m/steps):Infinity;
    // An upturned plume can sit well in front of the rump. Move the blade
    // up onto that layer until those tips have actually been removed.
    const contact=Math.max(r*.52,scale*.042),limit=contact*contact;
    for(let j=0;j<n;j++){
      const id=candidates[j];
      // The teeth of a comb go through the loose layers of the same
      // tuft. Skin visibility below still protects the far side of the pet.
      if(brushing||!extended[id])continue;
      const k=id*4,end=(1-values[k+2])*3;
      for(let p=end;p>.01;p-=.5){
        const index=Math.min(2,Math.floor(p)),b=k+index,f=p-index;
        if(lowest[b]+f*(lowest[b+1]-lowest[b])<0)continue;
        const x=sx[b]-ax+f*(sx[b+1]-sx[b]),y=sy[b]-ay+f*(sy[b+1]-sy[b]);
        const t=Math.max(0,Math.min(1,(x*dx+y*dy)*inv));
        const q=(x-t*dx)**2+(y-t*dy)**2;
        if(q>=limit)continue;
        const z=sz[b]+f*(sz[b+1]-sz[b])+.185+.12*q/limit;
        const at=Math.round(t*steps);
        surface[at]=Math.min(surface[at],z);
        if(at>0)surface[at-1]=Math.min(surface[at-1],z+.062);
        if(at<steps)surface[at+1]=Math.min(surface[at+1],z+.062);
        if(!span)surface[1]=surface[0];
      }
    }
    const gate=Math.max(.09,Math.min(.208,1.24*r/scale));
    if(pass)return shave(n,ax,ay,dx,dy,span,r,pass,steps,gate,accept);
    const limitSq=dx*dx+dy*dy;
    const slope=comb?Math.tan(comb.roll)/scale:0;
    const half=comb?comb.radius*Math.cos(comb.roll):0;
    const raised=comb&&(comb.guard||slope);
    let changed=0;
    for(let j=0;j<n;j++){
      const id=candidates[j],k=id*4,prior=values[k+2];
      let best=0,bestQ=1,station=0,contactDepth=0;
      // Test the continuous surviving interval of each curved guide.
      // The cutting volume can intersect only the tips on a silhouette.
      // A lateral or diagonal pass is just as valid as following the grain.
      const end=(1-prior)*3;
      for(let p=0;p<3&&p<end;p++){
        const b=k+p;
        let lo=0,hi=Math.min(1,end-p);
        if(lowest[b]<0){
          if(lowest[b+1]<0)continue;
          lo=boundary[b];
        }else if(lowest[b+1]<0)hi=Math.min(hi,boundary[b]);
        if(hi<lo)continue;
        const x=sx[b]-ax,y=sy[b]-ay,vx=sx[b+1]-sx[b],vy=sy[b+1]-sy[b];
        const v2=vx*vx+vy*vy,proj=dx*vx+dy*vy,along=x*dx+y*dy;
        const div=limitSq*v2-proj*proj;
        const t0=div>1e-7?Math.max(0,Math.min(1,(along*v2-proj*(x*vx+y*vy))/div)):Math.max(0,Math.min(1,along*inv));
        const near=Math.max(lo,Math.min(hi,(t0*proj-x*vx-y*vy)/(v2||1)));
        for(let test=0;test<3;test++){
          const f=test===0?lo:test===1?near:hi;
          if(test===1&&(near===lo||near===hi))continue;
          if(test===2&&hi===1&&p+1<end)continue;
          const t=Math.max(0,Math.min(1,(along+f*proj)*inv));
          const ex=x+f*vx-t*dx,ey=y+f*vy-t*dy;
          let q=(ex*ex+ey*ey)*ir;
          // The depth penalty can only increase q. Avoid another skin
          // lookup when a previous station already has better contact.
          if(q>=bestQ)continue;
          const z=sz[b]+(sz[b+1]-sz[b])*f;
          if(readDepth&&z>readDepth(ax+x+f*vx,ay+y+f*vy)+tolerance)continue;
          const surfaceZ=surface[Math.round(t*steps)];
          if(Number.isFinite(surfaceZ)){
            const behind=z-surfaceZ;
            // The guard reaches the skin at its centre and sits above it
            // towards both shoulders. Reject unrelated further surfaces.
            const lift=Math.max(0,behind-.038);
            q+=(lift/gate)**2;
            if(q>=1)continue;
          }
          const impact=(1-q)*(1-q)*(1+.82*q);
          if(impact>best){bestQ=q;best=impact;station=(p+f)/end;contactDepth=z}
        }
      }
      if(best<=0)continue;
      if(raised)best*=toothContact(id,bx,by,comb.ux,comb.uy,half,slope,comb.guard||0);
      if(best>0)accept(id,best,station,contactDepth);else continue;
      changed++;
    }
    return changed;
  }
  return {begin,point,touch,snip,fringeDepth,reset(){tags.fill(0);arc.fill(0)}};
}
