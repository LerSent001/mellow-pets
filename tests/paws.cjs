const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('all four paws carry fibres, first Trim adds real length and switching preserves cuts',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:860}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/coat.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('mesh.add(hair);',`mesh.add(hair);
        mesh.userData.measure=()=>{
          const paws=[0,0,0,0],ends=sculpt.draw;
          let n=0,length=0,cut=0;
          for(let i=0;i<count;i++){
            if(!weight[i])continue;
            const j=i*16,x=ends[j],y=ends[j+1],z=ends[j+2];
            const span=Math.hypot(x-ends[j+12],y-ends[j+13],z-ends[j+14]);
            if(y>.053&&y<.145&&Math.abs(z)>.1&&span>.016)paws[(x>0?1:0)+(z>0?2:0)]++;
            if(y>ref.body[1]&&y<ref.body[1]+.24&&Math.abs(z)<.28){length+=span;n++}
            cut+=values[i*4+2];
          }
          return {kind,paws,mean:length/n,cut};
        };`);
      await route.fulfill({response,body});
    });
    await page.route('**/game.js*',async route=>{
      const response=await route.fetch();
      const body=(await response.text()).replace('pet=current;', 'pet=current;window.measure=pet.mesh.userData.measure;');
      await route.fulfill({response,body});
    });
    await page.goto('http://127.0.0.1:8769/?diy');
    await page.waitForSelector('#photo:enabled');
    await page.click('#sound');
    const tool=i=>page.locator('#tools button').nth(i).click();
    const read=()=>page.evaluate(()=>window.measure());
    const choose=async i=>{
      await page.locator('#pets button').nth(i).click();
      await page.waitForSelector('#photo:enabled');
    };
    const saved=[];
    for(let i=0;i<6;i++){
      await choose(i);
      const before=await read();
      assert.ok(before.paws.every(n=>n>20),JSON.stringify(before));
      await tool(3);
      const long=await read();
      if(i>=3)assert.ok(long.mean>before.mean*1.25,JSON.stringify([before,long]));
      assert.ok(long.mean>.145,JSON.stringify(long));
      await page.mouse.move(435,420);await page.mouse.down();
      await page.mouse.move(516,388,{steps:6});await page.mouse.up();
      await page.waitForSelector('#undo:enabled');
      await tool(2);
      const after=await read();
      assert.ok(after.cut>0);
      await tool(3);
      assert.deepEqual(await read(),after);
      saved.push(after);
      await tool(4);
    }
    for(let i=0;i<6;i++){
      await choose(i);await tool(3);
      assert.deepEqual(await read(),saved[i]);
      await page.click('#undo');
      assert.equal((await read()).cut,0);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
