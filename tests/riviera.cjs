const test=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');

test('the salon uses layered geometry, redraws on camera changes and caches stationary views',async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    p.setDefaultTimeout(15000);
    const requested=[];
    p.on('request',request=>{
      const path=new URL(request.url()).pathname;
      if(path.includes('/seaside/')&&path.endsWith('.webp'))requested.push(path.split('/').pop());
    });
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/Salon unavailable|Bay unavailable/.test(m.text()))errors.push(m.text())});
    await p.route('**/riviera.js*',async r=>{
      const res=await r.fetch();
      const body=(await res.text()).replace('renderer.render(room,lens);',`renderer.render(room,lens);
        window.renders=(window.renders||0)+1;
        window.layers=room.children[0].children.map(o=>o.geometry.index.count);
        window.crop=lens.aspect;
        window.bays=room.children.filter(o=>o.material?.uniforms?.plate).map(o=>{
          const tex=o.material.uniforms.plate.value;
          return [o.name,o.geometry.index.count,tex.image.width,tex.image.height,tex.version];
        });`);
      await r.fulfill({response:res,body});
    });
    await p.goto('http://127.0.0.1:8769/?pet=shaded');
    await p.waitForSelector('#photo:enabled');
    await p.waitForFunction(()=>window.layers&&window.crop<1&&window.bays.length===2);
    assert.deepEqual(requested.sort(),['beacon-mobile.webp','harbour-mobile.webp','orbit-mobile.webp']);
    const sizes=await p.evaluate(()=>window.layers);
    const bays=await p.evaluate(()=>window.bays);
    assert.deepEqual(bays.map(([name])=>name).sort(),['Beacon','Harbour']);
    for(const [,indices,width,height,version] of bays){
      assert.equal(indices,6);
      assert.ok(width>0&&height>0&&Math.max(width,height)<=768&&version>0);
    }
    assert.equal(sizes.length,9);
    assert.ok(sizes.every(n=>n>0)&&sizes.reduce((a,n)=>a+n,0)<240000);
    await p.setViewportSize({width:1280,height:720});
    await p.waitForFunction(()=>window.crop>1.7);
    await p.tap('#pets button:nth-child(1)');
    await p.waitForSelector('#photo:enabled');
    const n=await p.evaluate(()=>window.renders);
    await p.mouse.move(640,292);
    await p.mouse.down();await p.mouse.move(612,366,{steps:12});await p.mouse.up();
    await p.waitForSelector('#undo:enabled');
    assert.equal(await p.evaluate(()=>window.renders),n);
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
});

const offline=require('node:path').resolve(__dirname,'../双击游玩.html');
test('the packaged game draws the salon mesh without a network connection',
  {skip:!require('node:fs').existsSync(offline)},async()=>{
    const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
    try{
      const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
      p.setDefaultTimeout(20000);
      await p.context().setOffline(true);
      const errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.on('console',m=>{if(/Salon unavailable|Bay unavailable/.test(m.text()))errors.push(m.text())});
      // Recognise actual indexed draws of all nine interior groups, not just a
      // successful boot with the flat fallback or a missing scene.
      const file=require('node:fs').readFileSync(require('node:path').join(__dirname,'../models/seaside/orbit.glb'));
      const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
      const indices=doc.meshes.map(m=>doc.accessors[m.primitives[0].indices].count);
      await p.addInitScript(counts=>{
        window.pending=new Set(counts);
        const proto=WebGL2RenderingContext.prototype,draw=proto.drawElements;
        proto.drawElements=function(...args){
          window.pending.delete(args[1]);
          return draw.apply(this,args);
        };
      },indices);
      await p.goto(require('node:url').pathToFileURL(offline).href);
      await p.waitForSelector('#photo:enabled');
      assert.deepEqual(errors,[]);
      await p.waitForFunction(()=>window.pending.size===0);
    }finally{await b.close()}
  });

test('dragging orbits the camera while the worktop, animal and room stay fixed',async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const p=await b.newPage({viewport:{width:1220,height:800},reducedMotion:'reduce'});
    p.setDefaultTimeout(12000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(/GL_INVALID|GL_INVALID_OPERATION|Salon unavailable/.test(m.text()))errors.push(m.text())});
    const patch=async(file,find,code)=>p.route('**/'+file+'.js*',async r=>{
      const res=await r.fetch();
      await r.fulfill({response:res,body:(await res.text()).replace(find,find+code)});
    });
    await patch('game','pet=current;',`
      window.orbitState=()=>{
        const station=scene.getObjectByName('Grooming station');
        return {pet:pet.mesh.matrixWorld.toArray(),table:station.children.map(m=>m.matrixWorld.toArray()),
          width:new T.Box3().setFromObject(station).getSize(new T.Vector3()).x,
          position:camera.position.toArray(),eye:camera.quaternion.toArray(),done:angle===target};
      };`);
    await patch('riviera','renderer.render(room,lens);',`
      window.backgroundView={eye:lens.quaternion.toArray(),walls:room.children[0].matrixWorld.toArray()};`);
    await p.goto('http://127.0.0.1:8769/');
    await p.waitForSelector('#photo:enabled');
    await p.waitForFunction(()=>window.backgroundView&&window.orbitState().done);
    const sample=()=>p.evaluate(()=>({...window.orbitState(),room:window.backgroundView}));
    const first=await sample();
    assert.ok(first.width>2.7&&first.width<3);
    await p.mouse.move(125,330);await p.mouse.down();
    await p.mouse.move(387,364,{steps:18});await p.mouse.up();
    await p.waitForFunction(()=>window.orbitState().done);
    const back=await sample();
    assert.deepEqual(back.table,first.table);
    assert.deepEqual(back.pet,first.pet);
    assert.deepEqual(back.room.walls,first.room.walls);
    assert.ok(back.position[2]<-6&&first.position[2]>6);
    assert.ok(back.position[1]>first.position[1]+.5);
    assert.deepEqual(back.eye,back.room.eye);
    assert.notDeepEqual(back.eye,first.eye);
    assert.ok(await p.isDisabled('#undo'));
    await p.mouse.move(610,350);await p.mouse.down();
    await p.mouse.move(608,394,{steps:8});await p.mouse.up();
    await p.waitForSelector('#undo:enabled');
    assert.deepEqual((await sample()).position,back.position);
    await p.locator('#pets button').last().click();
    await p.waitForSelector('#photo:enabled');
    const changed=await sample();
    assert.deepEqual(changed.table,back.table);
    assert.ok(changed.position.every((x,i)=>Math.abs(back.position[i]-x)<1e-6));
    assert.deepEqual(errors,[]);
  }finally{await b.close()}
});

test('the game ships two baked views and omits the outdoor set from the room mesh',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const read=name=>fs.readFileSync(path.join(__dirname,'../models/seaside',name));
  const file=read('orbit.glb');
  const doc=JSON.parse(file.toString('utf8',20,20+file.readUInt32LE(12)));
  assert.equal(doc.meshes.some(m=>m.name.startsWith('09 |')),false);
  const packaged=fs.existsSync(offline)?fs.readFileSync(offline,'utf8'):null;
  for(const name of ['harbour.webp','beacon.webp','harbour-mobile.webp','beacon-mobile.webp','orbit-mobile.webp']){
    const texture=read(name);
    assert.equal(texture.toString('ascii',8,12),'WEBP');
    if(packaged)assert.ok(packaged.includes(texture.toString('base64')),name);
  }
});
