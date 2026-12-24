// Run alongside the coat tests, with the local server and Playwright.
const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('six pets spin once without deforming on switch, return to rest and track the pointer without idle autoplay',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:860},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('arrival.tick(ms)','arrival.tick(window.clock??ms)').replace('pet=current;',`pet=current;
        window.poseCheck=()=>{
          const {byName,uniforms}=pet.coat.rig;
          const legs=['Fore_L','Fore_R','Hind_L','Hind_R'];
          const feet=legs.map(id=>Object.keys(byName).filter(k=>k.startsWith(id)).sort().at(-1));
          const shadow=pet.shadow;
          const floor=shadow.getWorldPosition(new T.Vector3()).y;
          return {joints:pet.mesh.skeleton.bones.length,active:uniforms.posing.value,entering:arrival.active,
            lift:pet.model.position.y,fx:scene.getObjectByName('Arrival')?.visible,
            origin:feet.map(k=>byName[k].position.toArray()),floor,
            yaw:pet.model.rotation.y,scale:pet.model.scale.toArray(),
            tilt:byName.Head.quaternion.toArray(),opacity:shadow.material.opacity,
            eyes:[byName.leftEye,byName.rightEye].map(b=>[b.rotation.y,b.rotation.x]),
            shift:pet.mesh.material.uniforms.pupilShift.value.map(v=>v.toArray()),
            head:byName.Head.rotation.x,source:pet.mesh.userData.gaze.source};
        };`);
      await route.fulfill({response,body});
    });
    await page.goto(process.argv[2]||'http://127.0.0.1:8769/');
    const read=()=>page.evaluate(()=>window.poseCheck());
    const sample=ms=>page.evaluate(async ms=>{
      window.clock=ms;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return window.poseCheck();
    },ms);
    await page.waitForSelector('#photo:enabled');
    const initial=await read();
    assert.ok(!initial.entering&&!initial.fx&&initial.yaw===0);
    for(const i of [1,2,3,4,5,0]){
      await sample(0);
      await page.locator('#pets button').nth(i).click();
      await page.waitForSelector('#photo:enabled');
      await sample(0);
      const wind=await sample(125),air=await sample(520),land=await sample(1000);
      for(const frame of [wind,air,land]){
        assert.ok(frame.entering&&frame.fx&&!frame.active);
        assert.deepEqual(frame.tilt,[0,0,0,1]);
        assert.ok(frame.scale.every(x=>x===frame.scale[0]));
        assert.ok(Math.abs(frame.floor-.022)<1e-6);
      }
      assert.ok(wind.scale[0]<.22&&wind.scale[0]>.1);
      assert.ok(air.scale[0]>.6&&air.scale[0]<.96&&land.scale[0]>1);
      assert.ok(wind.yaw*air.yaw>0);
      assert.ok(Math.abs(air.yaw)>2.4&&Math.abs(air.yaw)<3.8&&air.lift>.14);
      assert.ok(air.yaw*land.yaw>0&&Math.abs(land.yaw)>6.2&&Math.abs(land.yaw)<6.5);
      assert.ok(air.opacity<land.opacity*.35);
      const start=await sample(1400);
      assert.ok(!start.entering&&!start.fx&&start.lift===0&&start.yaw===0);
      assert.equal(start.opacity,initial.opacity);
      assert.deepEqual(start.scale,[1,1,1]);
      assert.match(start.source,/Charakuru 2/);
      assert.ok(start.joints>=19&&!start.active);
      await page.mouse.move(130,165);
      await page.waitForFunction(()=>window.poseCheck().shift.every(([x,y])=>x<-.055&&y>.012));
      const left=await read();
      await page.mouse.move(722,600);
      await page.waitForFunction(()=>window.poseCheck().shift.every(([x,y])=>x>.055&&y<-.012));
      const right=await read();
      assert.ok(left.eyes.every(([x,y])=>x<0&&y<0)&&right.eyes.every(([x,y])=>x>0&&y>0));
      assert.equal(Math.abs(right.head),0);
      assert.deepEqual(right.origin,start.origin);
      assert.equal(await page.locator('#walk,#detail,#judge,#reaction').count(),0);
      const [download]=await Promise.all([page.waitForEvent('download'),page.click('#photo')]);
      const png=require('node:fs').readFileSync(await download.path());
      assert.match(download.suggestedFilename(),/^-?[^-]+-\d+\.png$/);
      assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],
        await page.locator('#game').evaluate(c=>[c.width,c.height]));
      assert.ok(png.length>50000);
      assert.equal(await page.locator('#print').getAttribute('download'),download.suggestedFilename());
      await page.touchscreen.tap(74,415);
      const end=await read();
      assert.ok(end.joints>=19&&!end.active);
      assert.deepEqual(end.origin,start.origin);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
