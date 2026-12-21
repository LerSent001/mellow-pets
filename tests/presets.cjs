const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('five stops control the actual cut height and blade span by touch, drag and keys',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true});
    page.setDefaultTimeout(10000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('pet=current;',`pet=current;
        window.measureTool=()=>({guard,bladeWidth,radius:guideRadius(),direction,roll});`);
      await route.fulfill({response,body});
    });
    await page.goto(process.argv[2]||'http://127.0.0.1:8769/');
    await page.waitForSelector('#photo:enabled');
    const tool=()=>page.evaluate(()=>window.measureTool());
    const height=page.locator('#length input'),width=page.locator('#guard input');
    const tap=async(control,i)=>{
      const box=await control.boundingBox();
      await page.touchscreen.tap(box.x+box.width*(i-.5)/5,box.y+box.height/2);
      assert.equal(await control.inputValue(),String(i));
      assert.equal(await control.locator('..').locator('.chosen').textContent(),String(i));
    };
    const heights=[0,15,35,60,100],scales=[.35,.65,1,1.3,1.6];
    for(const [w,h] of [[1280,720],[390,844],[320,568],[844,390]]){
      await page.setViewportSize({width:w,height:h});
      // Wait for the resize event to update the projection and brush scale.
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const base=await tool();
      assert.equal(base.guard,0);
      assert.equal(base.bladeWidth,1);
      for(let i=1;i<=5;i++){
        await tap(height,i);await tap(width,i);
        const current=await tool();
        assert.equal(current.guard,heights[i-1]*.0019);
        assert.equal(current.radius,base.radius*scales[i-1]);
      }
      const box=await width.boundingBox();
      await page.mouse.move(box.x+.9*box.width,box.y+box.height/2);
      await page.mouse.down();await page.mouse.move(box.x+box.width*.1,box.y+box.height/2,{steps:7});
      await page.mouse.up();
      assert.equal((await tool()).bladeWidth,.35);
      await width.press('ArrowRight');assert.equal((await tool()).bladeWidth,.65);
      await page.getByRole('button',{name:'直剪',exact:true}).click();
      assert.equal(await height.isVisible(),false);
      assert.equal(await page.locator('#guard > span').first().textContent(),'刃长');
      const shear=(await tool()).radius/.65;
      for(let i=1;i<=5;i++){
        await tap(width,i);
        assert.ok(Math.abs((await tool()).radius-shear*scales[i-1])<1e-6);
      }
      await page.keyboard.press('e');
      assert.equal(await page.locator('#direction input').inputValue(),'5');
      await page.click('#flip');
      assert.equal(await page.locator('#direction input').inputValue(),'-175');
      await page.click('#neutral');
      assert.equal((await tool()).bladeWidth,1);
      assert.equal((await tool()).direction,0);
      await page.getByRole('button',{name:'推子',exact:true}).click();
      assert.equal(await height.inputValue(),'5');
      await page.keyboard.press('q');assert.ok((await tool()).roll<0);
      await page.click('#neutral');assert.deepEqual(await tool(),base);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
