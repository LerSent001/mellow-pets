const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

test('outfits follow the greeting, rapid switches, early grooming and reduced motion restore rest',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(9000);
    await p.route('**/game.js*',async route=>{
      const res=await route.fetch();
      const src=(await res.text()).replace('pet=current;',`pet=current;
        window.greeting=()=>{
          const item=pet.model.getObjectByName('Wear-head');
          return {kind:pet.kind,pose:pet.coat.rig.uniforms.posing.value,playing:arrival.active,
            point:item&&pet.model.worldToLocal(item.getWorldPosition(new T.Vector3())).toArray(),
            world:item&&item.getWorldPosition(new T.Vector3()).toArray(),
            turn:pet.model.rotation.y,height:pet.model.position.y,fx:scene.getObjectByName('Arrival')?.visible};
        };`);
      await route.fulfill({response:res,body:src});
    });
    await p.goto('http://127.0.0.1:8769/?dress');
    await p.waitForSelector('#photo:enabled');
    const tap=i=>p.locator('#pets button').nth(i).tap();
    const choose=async i=>{await tap(i);await p.waitForSelector('#photo:enabled')};
    const state=()=>p.evaluate(()=>greeting());
    await p.tap('.kinds button:nth-child(2)');await p.tap('.styles button:first-child');
    await p.waitForTimeout(520);
    const before=await state();
    assert.ok(before.point&&!before.playing);
    await choose(1);await choose(0);
    await p.waitForFunction(()=>greeting().height>.07&&greeting().fx);
    const greeting=await state();
    assert.ok(!greeting.pose&&greeting.playing);
    assert.notDeepEqual(greeting.world,before.world);
    // The bow moves in world space without sliding relative to the face.
    assert.ok(greeting.point.every((v,i)=>Math.abs(v-before.point[i])<.00001));
    await p.tap('#tools button:nth-child(4)');
    let restored=await state();
    assert.ok(!restored.pose&&!restored.playing&&restored.turn===0&&!restored.fx);
    assert.ok(restored.point.every((v,i)=>Math.abs(v-before.point[i])<.001));
    await tap(2);await tap(3);await choose(5);
    await p.waitForFunction(()=>greeting().height>.04);
    await p.touchscreen.tap(195,398);
    restored=await state();
    assert.ok(!restored.pose&&!restored.playing&&restored.height===0&&restored.turn===0&&!restored.fx);
    await p.waitForSelector('#undo:enabled');
    await p.emulateMedia({reducedMotion:'reduce'});
    await choose(1);
    assert.ok(!(await state()).playing);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
