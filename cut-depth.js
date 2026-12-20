// The depth of the actual, static undercoat at the teeth. Projected hair
// roots leave holes in large triangles and dilate the ear silhouette when
// min-filtered. Neither is a reliable depth test for a protruding tip.
export function skinDepth(index){
  let grid=new Float32Array(0),cols,rows,inv;
  function project(points,w,h,unit){
    inv=1/Math.max(1.4,unit*.005);
    cols=Math.ceil(w*inv);rows=Math.ceil(h*inv);
    const count=cols*rows;
    if(grid.length<count)grid=new Float32Array(count);
    grid.fill(Infinity,0,count);
    for(let i=0;i<index.length;i+=3){
      const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
      const x=points[a]*inv-.5,y=points[a+1]*inv-.5;
      const bx=points[b]*inv-.5,by=points[b+1]*inv-.5;
      const cx=points[c]*inv-.5,cy=points[c+1]*inv-.5;
      const ux=bx-x,uy=by-y,vx=cx-x,vy=cy-y;
      const det=uy*vx-ux*vy;
      if(det<1e-7)continue;
      const left=Math.max(0,Math.ceil(Math.min(x,bx,cx)));
      const right=Math.min(cols-1,Math.floor(Math.max(x,bx,cx)));
      if(left>right)continue;
      const top=Math.max(0,Math.ceil(Math.min(y,by,cy)));
      const bottom=Math.min(rows-1,Math.floor(Math.max(y,by,cy)));
      if(top>bottom)continue;
      const z=1/points[a+2],dzB=(1/points[b+2]-z)/det,dzC=(1/points[c+2]-z)/det;
      for(let r=top;r<=bottom;r++){
        let s=(r-y)*vx-(left-x)*vy,t=(left-x)*uy-(r-y)*ux;
        for(let j=left,k=r*cols+left;j<=right;j++,k++,s-=vy,t+=uy){
          if(s<0||t<0||s+t>det)continue;
          const d=1/(z+s*dzB+t*dzC);
          if(d<grid[k])grid[k]=d;
        }
      }
    }
  }
  function at(x,y){
    const col=Math.floor(x*inv),row=Math.floor(y*inv);
    return col>=0&&row>=0&&col<cols&&row<rows?grid[col+row*cols]:Infinity;
  }
  return {project,at};
}
