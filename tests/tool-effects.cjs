const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('tool bursts, spray cans and touch painting survive quick switches, mute and reduced motion',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(15000);
    await page.addInitScript(()=>{
      const start=OscillatorNode.prototype.start;
      window.notes=0;
      OscillatorNode.prototype.start=function(...args){window.notes++;return start.apply(this,args)};
    });
    await page.goto('http://127.0.0.1:8769/?pet=shiba');
    await page.waitForSelector('#photo:enabled');
    const dock=page.locator('#tools button');
    const cans=page.locator('.swatches button');
    const bursts=()=>page.evaluate(()=>document.querySelector('.poof').getAnimations({subtree:true}).length);
    await dock.nth(4).tap();
    assert.equal(await page.locator('.swatches .can-body').count(),9);
    assert.ok(await bursts()>0);
    assert.ok(await page.locator('#palette').evaluate(el=>el.getAnimations().length>0));
    await cans.nth(4).tap();
    assert.equal(await cans.nth(4).getAttribute('aria-pressed'),'true');
    const paint=()=>page.locator('#cursor').evaluate(el=>el.style.getPropertyValue('--paint'));
    assert.equal(await paint(),'rgb(60,175,255)');
    await page.touchscreen.tap(195,412);
    await page.waitForSelector('#undo-dye:enabled');
    await page.click('#undo-dye');
    await page.click('[data-mode=erase]');
    await cans.nth(7).tap();
    assert.equal(await page.getAttribute('[data-mode=coat]','aria-pressed'),'true');
    await page.locator('.swatches input').fill('#ac39fe');
    assert.equal(await paint(),'rgb(172,57,254)');
    assert.equal(await page.locator('.swatches label.chosen').count(),1);
    await page.evaluate(()=>{
      const tools=document.querySelectorAll('#tools button');
      for(const n of [0,4,2,3,1,5,4])tools[n].click();
    });
    const notes=await page.evaluate(()=>window.notes);
    assert.ok(notes>=16);
    assert.equal(await dock.nth(4).getAttribute('aria-pressed'),'true');
    assert.equal(await paint(),'rgb(172,57,254)');
    await page.waitForFunction(()=>!document.querySelector('.poof').getAnimations({subtree:true}).length);
    await page.click('#sound');
    await page.emulateMedia({reducedMotion:'reduce'});
    await dock.nth(2).tap();await dock.nth(4).tap();
    assert.equal(await page.evaluate(()=>window.notes),notes);
    assert.equal(await bursts(),0);
    assert.equal(await page.locator('#palette').evaluate(el=>el.getAnimations().length),0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
