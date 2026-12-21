const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('pet changes retain edits, recover from failed loads and do not leak a reset confirmation',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:860}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('pet=current;',`pet=current;
        window.report=()=>{
          const a=pet.mesh.geometry.attributes.care.array,totals=[0,0,0,0];
          for(let i=0;i<a.length;i++)totals[i%4]+=a[i];
          let paint=0;
          for(const byte of pet.coat.dye.ink)paint+=byte;
          return {id:pet.kind,count:cache.size,totals,paint,clumps:pet.clippings.remaining};
        };`);
      await route.fulfill({response,body});
    });
    await page.goto('http://127.0.0.1:8769/');
    await page.waitForSelector('#photo:enabled');
    const state=()=>page.evaluate(()=>window.report());
    const tap=i=>page.locator('#pets button').nth(i).click();
    const choose=async i=>{
      await tap(i);
      await page.waitForSelector('#photo:enabled');
      assert.ok((await state()).count<=2);
    };
    const tool=name=>page.getByText(name,{exact:true}).click();
    const stroke=async(x,y,u,v)=>{
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(u,v,{steps:7});await page.mouse.up();
    };
    await page.click('#restart');await page.click('#yes');
    await tool('生毛');await page.mouse.move(480,433);await page.mouse.down();
    await page.waitForSelector('#undo-growth:enabled');await page.mouse.up();
    await tool('染色');await stroke(450,438,506,400);
    await tool('梳毛');await stroke(464,403,509,446);
    await tool('修剪');await stroke(438,464,521,431);
    await page.waitForFunction(()=>report().clumps>0);
    await page.click('#restart');await page.keyboard.press('Escape');
    await page.waitForSelector('#confirm',{state:'hidden'});
    await tool('泡泡');await stroke(460,388,528,413);
    await page.waitForFunction(()=>report().totals[1]>1);
    await page.waitForTimeout(600);
    const before=await state();
    assert.ok(before.totals.every(n=>n>0)&&before.paint>0&&before.clumps>0);
    await choose(1);await choose(2);await choose(0);
    assert.deepEqual(await state(),{...before,count:2});
    await tool('修剪');await page.click('#undo');
    assert.equal((await state()).clumps,0);
    assert.ok(await page.isEnabled('#undo'));
    await page.click('#undo');assert.ok(await page.isDisabled('#undo'));
    await tool('染色');await page.click('#undo-dye');
    assert.equal((await state()).paint,0);
    await page.route('**/shiba.glb*',route=>route.fulfill({status:503,body:''}),{times:1});
    await choose(3);
    assert.equal((await state()).id,'cat');
    await choose(3);assert.equal((await state()).id,'shiba');
    await page.route('**/shaded.glb*',async route=>{
      await new Promise(done=>setTimeout(done,350));
      await route.abort().catch(()=>{});
    });
    await tap(4);await choose(5);
    assert.equal((await state()).id,'lop');
    await page.waitForTimeout(400);
    assert.equal((await state()).id,'lop');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
