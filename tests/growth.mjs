import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {growthSpray} from '../growth.js';
import {petGroom} from '../groom.js';
import {drape} from '../drape.js';

function arc(points,stride){
  let total=0;
  for(let i=stride;i<=3*stride;i+=stride){
    total+=Math.hypot(...[0,1,2].map(d=>points[i+d]-points[i-stride+d]));
  }
  return total;
}

test('a stationary spray uses elapsed time, reuses the selection and has soft edges',()=>{
  function hold(steps){
    const doses=[0,0,0];
    let hits=0;
    const s=growthSpray((x,y,a,b,r,pass,visit)=>{
      hits++; visit(0,1);visit(1,.42);
    },(i,dose)=>doses[i]+=dose);
    for(let i=0;i<steps;i++)s.spray(10,20,20,1/steps);
    assert.equal(hits,1);
    s.end();s.spray(10,20,20,.1);
    assert.equal(hits,2);
    assert.ok(doses[0]>doses[1]&&doses[1]>0);
    assert.equal(doses[2],0);
    return doses[0];
  }
  assert.ok(Math.abs(hold(30)-hold(90))<1e-6);
});

test('a fast sweep interpolates between samples without multiplying the dose',()=>{
  const positions=[];
  let total=0;
  const s=growthSpray((x,y,a,b,r,pass,visit)=>{positions.push(x);visit(0,1)},(_,dose)=>total+=dose);
  s.spray(0,0,20,.1);s.spray(92,0,20,.9);
  assert.ok(positions.some(x=>Math.abs(x-46)<5));
  assert.ok(Math.abs(total-.78)<1e-6);
});

test('regrow a cropped lock, extend it, cut its new tip and undo each stroke',()=>{
  const mesh=new T.Mesh();
  mesh.geometry.setAttribute('position',new T.Float32BufferAttribute([0,1,0,.6,1,0,0,1,-1],3));
  const lead=new Float32Array([0,.3,0,0,.3,0,0,.3,0]),values=new Float32Array(12);
  const clippings={cut(){}};
  const groom=petGroom(mesh,lead,new Float32Array(9),values,new Float32Array([1,1,1]),clippings,
    'cat',new Float32Array(3),new Float32Array([0,1,0,0,1,0,0,1,0]),null,new Float32Array([.8,.8,.8]));
  const cam=new T.PerspectiveCamera(2*Math.atan(.2)*180/Math.PI,1,.01,100);
  const view=new T.Matrix4().makeTranslation(0,-1,-5);
  const project=()=>groom.project(cam,view,200,200,(_x,_y,d)=>5.04-d,()=>5);
  const y=()=>groom.draw[13],uncut=y();
  project();
  groom.shear(90,86,110,86,10,1,{stroke:1,serial:1,depth:.38});
  const short=y();
  assert.ok(short<uncut);
  groom.grow(100,96,12,.14);
  assert.ok(y()>short&&y()<uncut);
  groom.grow(100,96,12,2);groom.endGrowth();
  // For a hanging guide, length is measured along the strand, not by
  // the tip's height. The end is now below the second joint.
  const high=groom.draw.slice(0,16),long=arc(high,4);
  assert.ok(long>.55&&high[13]<high[9]);
  assert.equal(groom.long,true);
  assert.equal(groom.draw[29],uncut);
  assert.equal(groom.draw[45],uncut);
  project();
  const x=100+100*high[12],tipY=100-100*(high[13]-1);
  assert.ok(groom.hitFur(x,tipY,1));
  groom.shear(x-10,tipY,x+2,tipY,8,1,{stroke:2,serial:2,depth:.38});
  const cut=arc(groom.draw,4);
  assert.ok(cut<long&&cut>uncut-1);
  groom.undo();assert.deepEqual(groom.draw.slice(0,16),high);
  project();
  groom.shear(90,99,110,99,15,1,{stroke:3,serial:3,depth:1});
  assert.equal(groom.long,false);
  assert.equal(groom.endTrim(),true);
  groom.undo();assert.equal(groom.long,true);
  groom.undo();assert.equal(y(),short);
  assert.equal(groom.long,false);
  groom.undo();assert.equal(y(),uncut);
  assert.equal(groom.canUndo,false);
});

test('long locks sag under their own length, and brushing can reverse the part',()=>{
  const full=Float32Array.of(0,1,0,0,1.1,0,0,1.2,0,0,1.3,0);
  const original=full.slice(),extent=Float32Array.of(1);
  const style=drape('cat',full,extent,Float32Array.of(0,1,0),Float32Array.of(0));
  const length=arc(full,3);
  let last=Infinity;
  for(const m of [1,1.25,1.5,2,2.4]){
    extent[0]=m;style.shape(0,1);
    assert.ok(Math.abs(arc(full,3)-length)<1e-6);
    const slope=full[10]-full[7];
    assert.ok(slope<last);
    last=slope;
  }
  assert.ok(last<0);
  for(const side of [-1,1]){
    style.stroke(0,new T.Vector3(side,0,0),.48,.45);
    style.shape(0,1);
    assert.ok(side*full[9]>.17);
    assert.ok(full[10]<full[7]);
    assert.ok(Math.abs(arc(full,3)-length)<1e-6);
    const settled=full.slice();
    style.shape(0,1);
    assert.deepEqual(full,settled);
  }
  style.reset();assert.deepEqual(full,original);
});

test('a tip-only stroke can turn the ends without reversing the roots',()=>{
  const full=Float32Array.of(0,1,0,0,1.1,0,0,1.2,0,0,1.3,0);
  const style=drape('cat',full,Float32Array.of(2.35),Float32Array.of(0,1,0),Float32Array.of(0));
  style.stroke(0,new T.Vector3(1,0,0),.6,.25);
  style.stroke(0,new T.Vector3(-1,0,0),.105,1);
  style.shape(0,1);
  assert.ok(full[3]>0&&full[9]<full[6]);
});
