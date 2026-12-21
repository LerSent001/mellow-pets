import assert from 'node:assert/strict';
import test from 'node:test';
import {dyeKit,dyeStride} from '../dye.js';

function make(){
  const values=new Float32Array(8),kit=dyeKit(values,2,()=>{});
  function paint(mode,amount=1){
    kit.begin();kit.paint(0,amount,mode,[245,92,59]);kit.end();
  }
  return {values,kit,paint};
}

test('colour belongs to a guide and repeated events in a stroke use the peak',()=>{
  const {kit}=make();
  kit.begin();
  for(let i=0;i<80;i++)kit.paint(0,.5,'coat',[40,84,170]);
  kit.end();
  assert.deepEqual([...kit.ink.slice(0,4)],[40,84,170,128]);
  assert.ok(kit.ink.slice(dyeStride).every(v=>v===0));
  kit.undo();
  assert.ok(!kit.hasColor()&&!kit.canUndo);
});

test('tips remember their painted length through a trim and undo',()=>{
  const {values,kit,paint}=make();
  values[2]=.5;
  paint('tips');
  assert.ok(kit.hasColor());
  assert.equal(kit.ink[8],128);
  values[2]=.88;
  assert.ok(!kit.hasColor());
  values[2]=.5;
  assert.ok(kit.hasColor());
  paint('coat');
  values[2]=.88;
  assert.ok(kit.hasColor());
});

test('eraser and reset do not change hair length, undo restores both layers',()=>{
  const {values,kit,paint}=make();
  values[2]=.25;paint('coat');paint('tips');
  const before=kit.ink.slice();
  paint('erase');
  assert.ok(!kit.hasColor());
  kit.undo();assert.deepEqual(kit.ink,before);
  kit.reset();assert.ok(!kit.hasColor()&&!kit.canUndo);
  assert.equal(values[2],.25);
});

test('a stamp is anchored to the painted part of the lock and can be trimmed off',()=>{
  const {values,kit}=make();
  kit.begin();
  kit.paint(0,1,'heart',[250,33,110],[0,0,0,63]);
  kit.end();
  assert.ok(kit.hasColor());
  values[2]=.5;
  assert.ok(!kit.hasColor());
  values[2]=0;
  assert.ok(kit.hasColor());
  kit.undo();assert.ok(!kit.hasColor());
});
