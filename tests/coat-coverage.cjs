// With the local server running, use NODE_PATH pointing to the directory
// containing Playwright and run node tests/coat-coverage.cjs [local URL].
const {chromium}=require('playwright');
const {test}=require('node:test');
const assert=require('node:assert/strict');

test('short coat outline stays covered behind long fibres at 4x',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:1160,height:800},hasTouch:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    // Insert the probes only in the test page. No debug API in the game.
    for(const [file,marker,code] of [
      ['game','pet=current;',`window.testView=a=>{
        angle=target=group.rotation.y=a;pitch=.27;
        // Frame the back of the standing coat at each breed's shoulder height.
        panY=photoPets[pet.kind].head[1]-.97;panX=-.52*Math.sign(a);setZoom(4);
        pet.coat.renderCoat(angle,pitch,4,true);
        return {renderer,camera,group};
      };`],
      ['coat','mesh.add(hair);','window.testHair=hair;']
    ]){
      await page.route('**/'+file+'.js*',async route=>{
        const response=await route.fetch(),src=await response.text();
        assert.ok(src.includes(marker));
        await route.fulfill({response,body:src.replace(marker,marker+code)});
      });
    }
    await page.goto(process.argv[2]||'http://127.0.0.1:8769/');
    await page.waitForSelector('#photo:enabled');
    for(let i=0;i<6;i++){
      if(i)await page.locator('#pets button').nth(i).click();
      await page.waitForSelector('#photo:enabled');
      for(const angle of [1.22,1.41,1.58,1.82,2.1,-1.25,-1.41,-1.67,-2.04]){
        const {rows,gaps}=await page.evaluate(angle=>{
          const {renderer,camera,group}=window.testView(angle);
          const gl=renderer.getContext(),w=gl.drawingBufferWidth;
          // Exclude the room. Compare alpha with and without the groom.
          function profile(visible){
            window.testHair.visible=visible;
            renderer.render(group,camera);
            const data=new Uint8Array(w*338*4);
            gl.readPixels(0,233,w,338,gl.RGBA,gl.UNSIGNED_BYTE,data);
            return data;
          }
          const skin=profile(false),fur=profile(true),step=angle>0?1:-1;
          let rows=0,gaps=0;
          for(let y=0;y<338;y++){
            let x=step>0?0:w-1;
            while(x>=0&&x<w&&skin[(y*w+x)*4+3]<240)x+=step;
            if(x<=20||x>=w-20)continue;
            rows++;
            for(let j=2;j<=14;j++)if(fur[4*(y*w+x-step*j)+3]<200)gaps++;
          }
          return {rows,gaps};
        },angle);
        assert.ok(rows>320);
        assert.ok(gaps<=4,'pet '+i+', view '+angle+', gaps '+gaps);
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
