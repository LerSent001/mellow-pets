import test from 'node:test';
import assert from 'node:assert/strict';
import {InstancedBufferGeometry} from '../vendor/three.module.min.js';
import {ribbons} from '../ribbons.js';

test('sparse motion updates include the sign bit and the final partial block',()=>{
  const n=161,geo=new InstancedBufferGeometry(),array=d=>new Float32Array(n*d);
  const values=array(4),draw=array(16),flow=array(3);
  for(let i=0;i<n;i++)flow[3*i+2]=1;
  const batch=ribbons(geo,array(3),array(2),flow,array(3),array(3),array(2).fill(1),
    values,array(4),array(1),array(1));
  batch.orient(0,0);
  batch.upload(draw,false);
  assert.equal(geo.instanceCount,n);
  const pose=geo.attributes.state.data;
  pose.clearUpdateRanges();
  const marked=new Set([0,31,32,63,160]);
  values.fill(.5);draw.fill(.25);
  for(const i of marked)batch.mark(i);
  batch.upload(draw,false);
  for(let i=0;i<n;i++){
    assert.equal(pose.array[16*i],marked.has(i)?.5:0);
    assert.equal(pose.array[16*i+15],marked.has(i)?.25:0);
  }
  assert.deepEqual(pose.updateRanges,[{start:0,count:64*16},{start:160*16,count:16}]);
  const version=pose.version;
  batch.upload(draw,false);
  assert.equal(pose.version,version);
  batch.orient(Math.PI,0);
  batch.upload(draw,false);
  assert.equal(geo.instanceCount,0);
  batch.orient(0,0);
  batch.upload(draw,false);
  assert.equal(pose.array[70*16],.5);
});
