// Run alongside the coat tests, with the local server and Playwright.
const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('six stationary pets track eyes and retain their embedded rig without autoplay',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:860},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('pet=current;',`pet=current;
        window.poseCheck=()=>{
          const {byName,uniforms}=pet.coat.rig;
          const legs=['Fore_L','Fore_R','Hind_L','Hind_R'];
          const feet=legs.map(id=>Object.keys(byName).filter(k=>k.startsWith(id)).sort().at(-1));
          const delta=feet.map(k=>uniforms.joints.value[pet.mesh.skeleton.bones.indexOf(byName[k])].elements[14]);
          return {joints:pet.mesh.skeleton.bones.length,active:uniforms.posing.value,
            origin:feet.map(k=>byName[k].position.toArray()),delta,
            eyes:[byName.leftEye,byName.rightEye].map(b=>[b.rotation.y,b.rotation.x]),
            shift:pet.mesh.material.uniforms.pupilShift.value.map(v=>v.toArray()),
            head:byName.Head.rotation.x,source:pet.mesh.userData.gaze.source};
        };`);
      await route.fulfill({response,body});
    });
    await page.goto(process.argv[2]||'http://127.0.0.1:8769/');
    const read=()=>page.evaluate(()=>window.poseCheck());
    for(let i=0;i<6;i++){
      await page.locator('#pets button').nth(i).click();
      await page.waitForSelector('#photo:enabled');
      const start=await read();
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
