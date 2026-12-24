const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('45 wearable models, exclusive glasses, three independent clip positions, cache and snapshot',async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))});
    await page.route('**/game.js*',async route=>{
      const res=await route.fetch();
      await route.fulfill({response:res,body:(await res.text()).replace('pet=current;',`pet=current;
        window.worn=()=>{
          const items=[];
          pet.model.updateMatrixWorld(true);
          pet.model.traverse(o=>{
            if(!o.name.startsWith('Wear-'))return;
            const p=o.getWorldPosition(new T.Vector3());
            if(!Number.isFinite(p.length())||p.length()>2.6||!o.visible)throw Error('Bad mount');
            items.push(o.name.slice(5));
          });
          return items.sort()
        };`)});
    });
    await page.goto('http://127.0.0.1:8769/');
    await page.waitForSelector('#photo:enabled');
    const tool=i=>page.locator('#tools button').nth(i).tap();
    const kind=i=>page.locator('.kinds button').nth(i).tap();
    const slot=i=>page.locator('.locations button').nth(i).tap();
    const pet=async i=>{
      await page.locator('#pets button').nth(i).tap();
      await page.waitForSelector('#photo:enabled');
    };
    const worn=()=>page.evaluate(()=>window.worn());
    await tool(6);
    assert.ok(await page.isHidden('.locations'));
    for(let i=0;i<3;i++){
      await kind(i);
      assert.equal(await page.locator('.styles button').count(),15);
      await page.evaluate(async()=>{
        for(const b of document.querySelectorAll('.styles button')){
          b.click();
          await new Promise(requestAnimationFrame);
          if(b.ariaPressed!=='true')throw Error('Selection lost');
        }
      });
    }
    assert.deepEqual(await worn(),['eyes','head','neck']);
    await slot(2);
    await page.locator('.styles button').first().tap();
    const all=['eyes','head','neck','tail'];
    assert.deepEqual(await worn(),all);
    await page.tap('.take-off');
    assert.deepEqual(await worn(),all.slice(0,3));
    await kind(1);await slot(2);
    await page.locator('.styles button').nth(1).tap();
    await tool(3);await tool(6);
    assert.deepEqual(await worn(),all);
    await page.tap('#language-toggle');await page.tap('#language-list [lang=en]');
    assert.equal(await page.locator('.locations [aria-pressed=true]').innerText(),'Tail');
    assert.deepEqual(await worn(),all);
    for(let i=1;i<6;i++){
      await pet(i);
      assert.deepEqual(await worn(),[]);
      await kind(0);
      await page.locator('.styles button').first().tap();
      assert.deepEqual(await worn(),['eyes']);
    }
    await pet(0);
    assert.deepEqual(await worn(),all);
    const snapshot=page.waitForEvent('download');await page.tap('#photo');
    assert.ok((await snapshot).suggestedFilename().endsWith('.png'));
    await page.tap('#restart');await page.tap('#yes');
    await page.waitForFunction(()=>window.worn().length===0);
    await pet(1);assert.deepEqual(await worn(),['eyes']);
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
});

test('touch drag between ears, scale, rotation, slot reset and music mute',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.addInitScript(()=>{
      const prototype=AudioBufferSourceNode.prototype;
      const {start,stop}=prototype;
      window.bgm=0;
      prototype.start=function(...args){
        if(this.loop&&this.buffer?.duration>40)window.bgm++;
        return start.apply(this,args);
      };
      prototype.stop=function(...args){
        if(this.loop&&this.buffer?.duration>40)window.bgm--;
        return stop.apply(this,args);
      };
    });
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      await route.fulfill({response,body:(await response.text()).replace('pet=current;',`pet=current;
        window.mount=()=>{
          const item=pet.model.getObjectByName('Wear-head');
          const v=item.getWorldPosition(new T.Vector3()).project(camera);
          return {x:(1+v.x)*innerWidth/2,y:(1-v.y)*innerHeight/2,local:item.position.x,
             size:item.scale.x,rotation:item.quaternion.toArray(),angle};
        };`)});
    });
    await page.goto('http://127.0.0.1:8769/?dress');
    await page.waitForSelector('#photo:enabled');
    await page.tap('.kinds button:nth-child(2)');
    await page.tap('.styles button:first-child');
    await page.waitForFunction(()=>bgm===1);
    const view=()=>page.evaluate(()=>window.mount());
    const initial=await view(),cdp=await page.context().newCDPSession(page);
    async function move(dx){
      const {x,y}=await view();
      for(const [type,points] of [['touchStart',[{x,y}]],['touchMove',[{x:dx,y:initial.y}]],['touchEnd',[]]]){
        await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      }
    }
    await move(145);assert.ok((await view()).local<-.12);
    await move(236);
    const right=await view();
    assert.ok(right.local>.12);assert.equal(right.angle,initial.angle);
    await page.locator('.adjust input[name=size]').fill('75');
    await page.locator('.adjust input[name=angle]').fill('-42');
    const styled=await view();
    assert.ok(Math.abs(styled.size/initial.size-.75)<.001);
    assert.notDeepEqual(styled.rotation,right.rotation);
    await page.tap('.styles button:nth-child(2)');
    assert.deepEqual(await view(),styled);
    await page.tap('.adjust button');
    assert.deepEqual(await view(),initial);
    await page.tap('#sound');assert.equal(await page.evaluate(()=>bgm),0);
    await page.tap('#sound');assert.equal(await page.evaluate(()=>bgm),1);
    await page.tap('#sound');await page.reload();
    await page.waitForSelector('#photo:enabled');await page.tap('.kinds button:nth-child(2)');
    assert.equal(await page.evaluate(()=>bgm),0);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
