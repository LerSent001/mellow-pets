const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('inner Ragdoll tail stays warm at 4x, including cropped fur and undoing blue dye',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:920,height:820}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('pet=current;',`pet=current;
        window.tailPixels=(yaw,h)=>{
          target=angle=group.rotation.y=yaw;pitch=h;
          const spot=new T.Vector3(0,1.422,-.505).applyAxisAngle(new T.Vector3(0,1,0),angle);
          panX=spot.x;panY=(spot.y-centerY)*Math.cos(h)-spot.z*Math.sin(h);
          setZoom(4);pet.coat.renderCoat(angle,pitch,4,false);
          renderer.render(group,camera);
          const gl=renderer.getContext(),data=new Uint8Array(160*160*4);
          gl.readPixels(gl.drawingBufferWidth/2-80,gl.drawingBufferHeight/2-80,160,160,gl.RGBA,gl.UNSIGNED_BYTE,data);
          let blue=0,solid=0;
          for(let i=0;i<data.length;i+=4){
            if(data[i+3]<240)continue;
            solid++;
            if(data[i+2]>data[i]+6&&data[i]<145)blue++;
          }
          return {solid,blue};
        };`);
      await route.fulfill({response,body});
    });
    await page.goto('http://127.0.0.1:8769/?pet=cat');
    await page.waitForSelector('#photo:enabled');
    const sample=async(yaw=-.56,pitch=.46)=>{
      const {solid,blue}=await page.evaluate(args=>window.tailPixels(...args),[yaw,pitch]);
      assert.ok(solid>21000);
      return blue;
    };
    for(const view of [[.51,.38],[0,.58],[-1,.56],[-.56,.46]])assert.ok(await sample(...view)<10);
    const stroke=async()=>{
      await page.mouse.move(391,473);await page.mouse.down();
      await page.mouse.move(489,336,{steps:12});await page.mouse.up();
    };
    await page.click('#powers button:last-child');
    await stroke();await page.waitForSelector('#undo:enabled');
    assert.ok(await sample()<10);
    await page.click('#tools button:nth-child(5)');
    await page.click('.swatches button:nth-child(5)');
    await stroke();await page.waitForSelector('#undo-dye:enabled');
    assert.ok(await sample()>2000);
    await page.click('#undo-dye');
    assert.ok(await sample()<10);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
