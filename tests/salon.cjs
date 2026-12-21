// Run with the same local server and Playwright setup as coat-coverage.cjs.
const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('rear view draws both floor shadows and water before the coat on all pets',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:780,height:720}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('pet=current;',`pet=current;
        window.rearView=(yaw,tilt)=>{
          group.rotation.y=angle=target=yaw;pitch=tilt;aimCamera();
          pet.coat.renderCoat(angle,pitch,1,false);
          const order=[],restore=[];
          scene.traverse(o=>{
            if(!o.isMesh||!o.material.transparent)return;
            const layer=o.geometry.isInstancedBufferGeometry&&o.material.defines?.PILE?'fur':
              o.geometry.type==='PlaneGeometry'&&o.material.isMeshBasicMaterial?'shadow':
              o.geometry.type==='PlaneGeometry'&&o.material.uniforms?.level?'water':null;
            if(!layer)return;
            const cb=o.onBeforeRender;
            o.onBeforeRender=()=>order.push(layer);
            restore.push(()=>o.onBeforeRender=cb);
          });
          room.focus(camera);renderer.render(scene,camera);restore.forEach(f=>f());
          return order;
        };`);
      await route.fulfill({response,body});
    });
    await page.goto(process.argv[2]||'http://127.0.0.1:8769/');
    await page.waitForSelector('#photo:enabled');
    const count=await page.locator('#pets button').count();
    assert.equal(count,6);
    for(let i=0;i<count;i++){
      if(i)await page.locator('#pets button').nth(i).click();
      await page.waitForSelector('#photo:enabled');
      for(const wet of [false,true]){
        await page.locator('nav button').nth(wet?1:2).click();
        await page.waitForTimeout(135);
        for(const [yaw,tilt] of [[-2.47,.15],[3.14,.75],[2.53,.39],[-3.14,1.03]]){
          const order=await page.evaluate(args=>window.rearView(...args),[yaw,tilt]);
          assert.equal(order.filter(layer=>layer==='shadow').length,2);
          if(wet)assert.ok(order.includes('water'));
          assert.equal(order.at(-1),'fur',JSON.stringify({i,yaw,tilt,order}));
        }
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
