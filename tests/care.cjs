const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('shear pose and wash tools follow the coat without altering the haircut',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:860}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('pet=current;',`pet=current;
        window.sampleCoat=()=>{
          const totals=[0,0,0,0],data=pet.mesh.geometry.attributes.care.array;
          for(let i=0;i<data.length;i++)totals[i%4]+=data[i];
          return totals;
        };
        window.bladeProbe=()=>({
          ...pet.coat.shearPose(645,406,direction,camera),
          ratio:projectedBlade(645,406)/guideRadius()
        });`);
      await route.fulfill({response,body});
    });
    await page.goto('http://127.0.0.1:8769/?pet=shiba');
    await page.waitForSelector('#photo:enabled');
    const press=name=>page.getByText(name,{exact:true}).click();
    const coat=()=>page.evaluate(()=>window.sampleCoat());
    await press('直剪');
    const flat=await page.evaluate(()=>window.bladeProbe());
    for(let i=0;i<11;i++)await page.keyboard.press('e');
    const tilted=await page.evaluate(()=>window.bladeProbe());
    assert.notEqual(flat.bank,tilted.bank);
    assert.notEqual(flat.yaw,tilted.yaw);
    assert.ok(Math.abs(tilted.ratio-Math.cos(tilted.yaw))<1e-6);
    await page.mouse.click(645,406);
    await page.waitForFunction(()=>window.sampleCoat()[2]>0);
    const clean=await coat();
    await press('冲洗');
    const dirty=await coat();
    assert.ok(dirty[0]>0&&dirty[1]===0);
    await press('泡泡');
    await page.mouse.move(520,390);await page.mouse.down();
    await page.mouse.move(785,417,{steps:10});await page.mouse.up();
    await page.waitForFunction(()=>window.sampleCoat()[1]>1);
    const covered=await coat();
    assert.equal(covered[0],dirty[0]);
    await press('冲洗');
    assert.ok((await coat())[1]>=covered[1]);
    await page.mouse.move(630,393);await page.mouse.down();
    await page.waitForFunction(([mud,foam])=>{
      const now=window.sampleCoat();
      return now[0]<mud&&now[1]<foam;
    },await coat());
    await page.mouse.up();
    const partial=await coat();
    assert.ok(partial[0]>0&&partial[1]>0);
    await press('泡泡');
    assert.ok((await coat())[0]<=partial[0]);
    await press('修剪');
    assert.deepEqual(await coat(),clean);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
