const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('care sounds follow actual contact, mute, species and release',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:960,height:860},reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(8500);
    await page.addInitScript(()=>{
      window.cues=[];window.starts=[];
      const proto=AudioBufferSourceNode.prototype,start=proto.start;
      proto.start=function(...args){
        const len=this.buffer?.duration;
        if(Math.abs(len-6.33)<.01||Math.abs(len-2.2)<.01){
          const cue={loop:this.loop,ended:false};
          cues.push(cue);
          starts.push({loopStart:this.loopStart,offset:args[1],duration:args[2]??null});
          this.addEventListener('ended',()=>cue.ended=true);
        }
        return start.apply(this,args);
      };
    });
    await page.goto(process.env.CARE_TEST_URL||'http://127.0.0.1:8769/');
    const ready=()=>page.waitForSelector('#photo:enabled');
    const pet=async i=>{await page.locator('#pets button').nth(i).click();await ready()};
    const hold=async(x=480,y=400)=>{
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(x+22,y+10,{steps:5});await page.waitForTimeout(480);
    };
    const cues=()=>page.evaluate(()=>window.cues);
    await ready();
    await hold(60,224);await page.mouse.up();
    assert.deepEqual(await cues(),[]);
    await hold();
    assert.deepEqual(await cues(),[{loop:true,ended:false}]);
    await page.mouse.up();
    await page.waitForFunction(()=>cues[0].ended);
    // A fresh stroke after release should resume the purr, skipping the meow.
    await hold();await page.mouse.up();
    assert.deepEqual(await page.evaluate(()=>starts),[
      {loopStart:1.9,offset:0,duration:null},{loopStart:1.9,offset:1.9,duration:null}
    ]);
    await page.click('#sound');
    await hold();await page.mouse.up();
    assert.equal((await cues()).length,2);
    await page.click('#sound');
    await pet(1);
    await page.locator('#tools button').nth(2).click();
    await hold();await page.mouse.up();
    assert.deepEqual((await cues())[2],{loop:false,ended:false});
    await hold();await page.mouse.up();
    assert.equal((await cues()).length,3);
    assert.deepEqual(await page.evaluate(()=>starts[2]),{loopStart:0,offset:0,duration:1.1});
    await pet(5);
    await hold();await page.mouse.up();
    assert.equal((await cues()).length,3);
    assert.ok((await cues())[2].ended);
    await pet(4);
    await hold();
    assert.deepEqual((await cues())[3],{loop:true,ended:false});
    await page.evaluate(()=>document.querySelector('#sound').click());
    await page.waitForFunction(()=>cues[3].ended);
    await page.mouse.up();
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
