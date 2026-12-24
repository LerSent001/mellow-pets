const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('pinch and pan leave no marks, touch cancellation and GPU restoration keep controls live',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:3,reducedMotion:'reduce'});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/game.js*',async route=>{
      const res=await route.fetch();
      await route.fulfill({response:res,body:(await res.text()).replace('pet=current;',`pet=current;
        window.inspectView=()=>({zoom:camera.zoom,x:panX,angle,held:!!(drag||pinch),scale:pixelScale});
        window.sampleFrames=(start,n,dt)=>{
          for(let i=0;i<n;i++)frameBudget(start+dt*i);
        };`)});
    });
    await page.goto('http://127.0.0.1:8769/');
    await page.waitForSelector('#photo:enabled');
    const session=await page.context().newCDPSession(page);
    const touch=(type,...points)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:points.map(([x,y],id)=>({x,y,id}))
    });
    const state=()=>page.evaluate(()=>inspectView());
    const tool=i=>page.locator('#tools button').nth(i).tap();
    for(const [index,undo] of [[3,'#undo'],[4,'#undo-dye'],[5,'#undo-growth']]){
      await tool(index);
      await touch('touchStart',[155,367],[235,367]);
      await touch('touchMove',[115,367],[275,367]);
      await page.waitForFunction(()=>Math.abs(inspectView().zoom-2)<.02);const a=await state();
      assert.ok(Math.abs(a.zoom-2)<.02);
      await touch('touchMove',[145,367],[305,367]);
      await page.waitForFunction(x=>inspectView().x<x,a.x);
      await touch('touchMove',[165,367],[225,367]);
      await touch('touchEnd');
      assert.equal((await state()).zoom,1);
      await touch('touchStart',[195,369]);
      await touch('touchCancel');
      await page.waitForTimeout(160);
      assert.ok(await page.isDisabled(undo));
      assert.equal((await state()).held,false);
    }
    await tool(3);
    await touch('touchStart',[16,215]);
    const before=await state();
    await page.evaluate(()=>{
      sampleFrames(10000,32,34);
      window.low=inspectView().scale;
      sampleFrames(12000,235,16);
    });
    assert.ok(await page.evaluate(()=>low<1&&inspectView().scale===1));
    await touch('touchMove',[115,215]);await touch('touchEnd');
    await page.waitForFunction(yaw=>inspectView().angle>yaw+.4,before.angle);
    await page.touchscreen.tap(195,369);
    await page.waitForSelector('#undo:enabled');
    await page.evaluate(()=>new Promise(resolve=>{
      const canvas=document.querySelector('#game');
      const ext=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
      canvas.addEventListener('webglcontextlost',()=>setTimeout(()=>ext.restoreContext(),120),{once:true});
      canvas.addEventListener('webglcontextrestored',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())),{once:true});
      ext.loseContext();
    }));
    await page.tap('#undo');
    await page.waitForSelector('#undo:disabled');
    await page.setViewportSize({width:568,height:320});
    await tool(6);
    await page.locator('.kinds button').nth(1).tap();
    await page.locator('.styles button').first().tap();
    const left=await page.locator('.adjust').boundingBox(),right=await page.locator('#wardrobe').boundingBox();
    assert.ok(left.x+left.width<220&&right.x>348);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
