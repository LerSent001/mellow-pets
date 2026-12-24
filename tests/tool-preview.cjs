const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

test('catalogue model follows the cutter, guard, width, direction and flip only on changes',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(10000);
    await p.addInitScript(()=>{
      window.rendered=0;
      const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage;
      proto.drawImage=function(...args){
        const value=draw.apply(this,args);
        if(this.canvas.id==='tool-model'&&args[0].id==='game')rendered++;
        return value;
      };
    });
    await p.goto('http://127.0.0.1:8769/');
    await p.waitForSelector('#photo:enabled');
    const canvas=p.locator('#tool-model');
    await p.waitForFunction(()=>rendered>0);
    const frame=()=>canvas.evaluate(el=>el.toDataURL());
    const count=()=>p.evaluate(()=>rendered);
    const change=async action=>{
      const prior=await frame(),n=await count();
      await action();
      await p.waitForFunction(n=>rendered>n,n);
      assert.ok(prior!==await frame(),'the model image should change');
    };
    const value=(name,v)=>change(()=>p.locator('#'+name+' input').evaluate((el,v)=>{
      el.value=v;el.dispatchEvent(new Event('input'));
    },v));
    const reset=()=>change(()=>p.tap('#neutral'));
    const first=await frame();
    await value('tilt',35);
    await value('length',4);
    await value('guard',5);
    await reset();
    assert.ok(await frame()===first);
    await change(()=>p.locator('#cutters button').last().tap());
    await value('direction',90);
    await value('guard',1);
    await change(()=>p.tap('#flip'));
    await reset();
    const n=await count();
    for(const [width,height] of [[320,568],[568,320],[768,1024],[1280,720]]){
      await p.setViewportSize({width,height});
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const r=await canvas.boundingBox();
      assert.ok(r.width>r.height&&r.x>=0&&r.y>=0&&r.x+r.width<=width&&r.y+r.height<=height);
    }
    assert.equal(await count(),n);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
