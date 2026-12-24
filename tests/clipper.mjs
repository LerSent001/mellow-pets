// Run with node --test tests/clipper.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {bladeField,cutLimit} from '../guides.js';
import {createClipper} from '../clipper.js';
import {skinDepth} from '../cut-depth.js';

test('a protruding lock can be trimmed back to an occluding ear',()=>{
  const skin=skinDepth([0,1,2,1,3,2]);
  // Ear fills y >= 44. A hair behind it emerges between guide knots.
  skin.project([0,44,5,0,120,5,120,44,5,120,120,5],120,120,100);
  assert.equal(skin.at(60,50),5);
  assert.equal(skin.at(60,42),Infinity);
  const values=new Float32Array(4*4);
  const field=bladeField(4,values);
  field.begin(120,120,100,skin.at);
  // A second strand is entirely hidden, a third outside the stroke.
  // The last one is on the near side of the ear.
  for(const [id,x,y,d] of [[0,60,63,6],[1,60,77,6],[2,115,63,6],[3,60,48,5]]){
    for(let i=0;i<4;i++){
      const h=y-i*10;
      field.point(id,i,x,h,Math.min(.14,skin.at(x,h)+.044-d),d,.1*i);
    }
  }
  const pass=serial=>field.touch(45,48,75,48,18,{serial,depth:.18},(i,v)=>values[4*i+2]=v);
  pass(1);
  const first=values[2];
  assert.ok(first>0&&first<=.181);
  pass(1);
  assert.equal(values[2],first);
  for(let i=2;i<11;i++)pass(i);
  const tip=63-30*(1-values[2]);
  assert.ok(Math.abs(tip-44)<1.5,'tip at '+tip);
  assert.equal(values[6],0);
  assert.equal(values[10],0);
  assert.equal(values[14],1);
  assert.equal(pass(11),0);
});

test('the shortest setting leaves real, brushable fibre and stops creating clippings',()=>{
  const values=new Float32Array(4);
  const limits=new Float32Array([cutLimit([.3,0,0],[0,0,0],0,1,0,.5)]);
  const field=bladeField(1,values,limits);
  field.begin(120,120,100,()=>5);
  for(let p=0;p<=3;p++)field.point(0,p,60,60-10*p,.04,5,p*.1);
  const keep=(id,fraction,at)=>{
    assert.ok(Math.abs(3*(1-fraction)-at)<1e-6);
    values[2]=fraction;
  };
  const cut=(serial,depth,guard=0)=>field.touch(42,60,78,60,22,{serial,depth,guard},keep);
  assert.equal(cut(1,1.2),1);
  assert.ok(Math.abs(.3*(1-values[2])-.055)<1e-6);
  assert.equal(cut(2,1.2),0);
  assert.equal(field.snip(60,58,16,0,keep),0);
  assert.ok(field.touch(42,60,78,60,22,null,()=>{})>0);
  values.fill(0);
  for(let i=3;i<12;i++)cut(i,.17);
  assert.equal(values[2],limits[0]);
  values.fill(0);
  assert.equal(field.snip(60,58,16,0,keep),1);
  assert.equal(values[2],limits[0]);
  values.fill(0);
  cut(12,1.2,.0095);
  assert.ok(Math.abs(.3*(1-values[2])-.0645)<1e-6);
});

test('the cap adapts to face, ear and tail length',()=>{
  const left=(speed,y,face)=>speed*(1-cutLimit([0,speed,0],[0,0,0],0,y,face,.5));
  assert.ok(left(.18,1.58,1)<left(.18,1.58,0));
  assert.ok(left(.028,1.87,0)>.008 && left(.028,1.87,0)<.010);
  assert.ok(Math.abs(left(1.5,.15,0)-.055)<1e-6);
});

function sampleLane(points){
  const values=new Float32Array(points.length*4);
  const limits=new Float32Array(points.length).fill(.8);
  const field=bladeField(points.length,values,limits);
  field.begin(160,160,100,()=>5);
  // These fibres point at the camera, isolating the length profile from
  // the angle of each lock and from the appearance of the rendered fur.
  points.forEach(([x,y],id)=>{
    for(let p=0;p<4;p++)field.point(id,p,x,y,.04,5-p*.05,p*.05);
  });
  return (serial,depth,ax=35,ay=60,bx=95,by=60)=>{
    field.touch(ax,ay,bx,by,20,{serial,depth},(i,v)=>values[4*i+2]=v);
    return points.map((_,i)=>values[4*i+2]);
  };
}

test('repeated low passes keep a graduated edge and leave untouched locks intact',()=>{
  const row=Array.from({length:23},(_,i)=>[65,60+2*(i-11)]);
  const high=sampleLane(row)(1,1.2);
  const low=sampleLane(row);
  const first=low(1,.18);
  assert.deepEqual(low(1,.18),first);
  assert.ok(first[11]<low(2,.18)[11]);
  for(let i=3;i<=12;i++)low(i,.18);
  const last=low(13,.18);
  assert.deepEqual(last,high);
  assert.equal(last[11],Math.fround(.8));
  for(let i=1;i<=11;i++){
    assert.equal(last[11+i],last[11-i]);
    if(i>=4&&i<=10)assert.ok(last[11+i]<last[10+i]);
  }
  assert.equal(last[21],0);
  assert.equal(last[22],0);
  assert.ok(last[18]>.24&&last[18]<.52);
  assert.ok(last[20]>0&&last[20]<.12);
  // The feather belongs to this path. A new path can still take its
  // centre down to the selected length.
  assert.equal(low(14,1.2,35,74,95,74)[18],last[11]);
});

test('start and finish taper symmetrically, including a diagonal stroke',()=>{
  const offsets=[0,8,10,12,14,16,20];
  const points=offsets.flatMap(d=>[[40-.6*d,40-.8*d],[88+.6*d,104+.8*d]]);
  const pass=sampleLane(points);
  const cuts=pass(1,1.2,40,40,88,104);
  for(let i=0;i<cuts.length;i+=2){
    assert.ok(Math.abs(cuts[i]-cuts[i+1])<1e-5);
    if(i)assert.ok(cuts[i-2]>cuts[i]);
  }
  assert.equal(cuts.at(-1),0);
});

test('a segmented drag has no seams and overlapping lanes blend at their midpoint',()=>{
  const points=[25,35,50,65,80,95,105].flatMap(x=>[[x,60],[x,70],[x,80]]);
  const pass=sampleLane(points);
  let result;
  for(let x=35;x<95;x+=5)result=pass(1,1.2,x,60,x+5,60);
  assert.deepEqual(result,sampleLane(points)(1,1.2));
  const paired=pass(2,1.2,35,80,95,80);
  assert.equal(paired[9],paired[11]);
  assert.ok(paired[10]>.90*paired[9]&&paired[10]<paired[9]);
});

test('a narrow foreground ridge blocks the middle of an otherwise exposed strand',()=>{
  const values=new Float32Array(4),field=bladeField(1,values);
  const depth=x=>x>47&&x<53?4:5;
  field.begin(120,120,100,depth);
  for(let i=0;i<4;i++)field.point(0,i,35+10*i,50,.04,5,i*.05);
  const never=()=>assert.fail('hit hidden hair');
  assert.equal(field.snip(50,50,6,Math.PI/2,never),0);
  assert.equal(field.touch(50,50,50,50,2,null,never),0);
  assert.equal(field.touch(50,50,50,50,2,{serial:1,depth:1},never),0);
  assert.equal(field.fringeDepth(50,50,2),Infinity);
  assert.equal(field.fringeDepth(45,50,2),5);
});

test('all five guards trim fresh coat, leave increasing lengths and stop on repeat passes',()=>{
  for(const length of [.07,.15,.36,.53]){
    let previous=1;
    for(const guard of [0,.0285,.0665,.114,.19]){
      const values=new Float32Array(4);
      const field=bladeField(1,values,new Float32Array([.75]));
      field.begin(120,120,100,()=>5);
      for(let p=0;p<4;p++)field.point(0,p,60,60,.04,5,p*length/3);
      const stroke=serial=>field.touch(40,60,80,60,5,
        {serial,depth:1.2,guard,roll:5*Math.PI/180},(id,frac)=>values[2]=frac);
      assert.equal(stroke(1),1);
      assert.ok(values[2]>0&&values[2]<previous,'length '+length+' guard '+guard);
      previous=values[2];
      assert.equal(stroke(2),0);
      assert.equal(values[2],previous);
    }
  }
});

test('the guide clips below the fixed blade, extends forward and leaves the grip alone',()=>{
  const tool=createClipper(),guide=tool.getObjectByName('Snap-on guide');
  const shell=tool.getObjectByName('Lilac shell').geometry.attributes.position;
  const plate=tool.getObjectByName('Comb'),p=guide.geometry.attributes.position;
  const grip=()=>Array.from(shell.array).filter((_,i)=>i%3===0&&shell.getY(i/3)<-2);
  const original=grip();
  for(const width of [.35,1,1.6]){
    let reach=0,depth=0;
    for(const height of [.15,.35,.6,1]){
      tool.userData.configure(width,height);
      assert.ok(guide.visible);
      assert.equal(guide.scale.x,width);
      assert.equal(plate.scale.x,width);
      assert.deepEqual(grip(),original);
      guide.geometry.computeBoundingBox();
      const {min,max}=guide.geometry.boundingBox;
      assert.ok(min.y<-.65&&max.y>reach&&min.z<depth&&max.z>.25);
      reach=max.y;depth=min.z;
      const version=p.version;
      tool.userData.configure(width,height);
      assert.equal(p.version,version);
    }
    tool.userData.configure(width,0);
    assert.equal(guide.visible,false);
  }
});
