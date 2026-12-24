const {chromium}=require('playwright');
const test=require('node:test');
const assert=require('node:assert/strict');

// Independently project fitted meshes into the skin depth buffer. No
// renderer readback and no diagnostic hooks in the shipped game.
test('tools clear legs, backs, ears and tails at shallow and overhead angles',async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:896,height:820}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const inject=(file,marker,body)=>page.route('**/'+file+'.js*',async route=>{
      const response=await route.fetch(),src=await response.text();
      assert.ok(src.includes(marker));
      await route.fulfill({response,body:src.replace(marker,body)});
    });
    await inject('instruments','renderer.render(scene,camera);',
      'group.updateMatrixWorld(true);window.verify(group,camera,coat);');
    await inject('water','spray.position.copy(point);',
      'spray.position.copy(point);spray.updateMatrixWorld(true);window.verify(hub,camera,coat);');
    await inject('game','pet=current;',`pet=current;
      window.probe=(yaw,tilt,zoom)=>{
        pitch=tilt;target=angle=yaw;
        panY=(pet.kind==='lop'?.67:.92)-centerY;
        setZoom(zoom);pet.coat.prepare(camera);
        const positions=[],v=new T.Vector3(),instance=new T.Matrix4();
        let worst=0,checked=0;
        window.verify=(obj,cam,coat)=>{
          obj.traverseVisible(o=>{
            if(!o.isMesh)return;
            const a=o.geometry.attributes.position;
            for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
              if(o.isInstancedMesh)o.getMatrixAt(k,instance);
              for(let i=0;i<a.count;i++){
                v.fromBufferAttribute(a,i);
                if(o.isInstancedMesh)v.applyMatrix4(instance);
                v.applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
                const z=-v.z;
                v.applyMatrix4(cam.projectionMatrix);
                const d=coat.skinAt((v.x+1)*innerWidth*.5,(1-v.y)*innerHeight*.5);
                worst=Math.max(worst,z-d);
              }
            }
          });
          checked++;
        };
        for(let x=230;x<680;x+=63)for(let y=226;y<604;y+=78){
          if(!Number.isFinite(pet.coat.skinAt(x,y)))continue;
          positions.push([x,y]);
          for(const mode of ['tilt','long','narrow','snip','brush']){
            const sc=mode==='snip',a=(x+y)*.045;
            instrumentsView.aim({x,y,angle:a,ux:Math.sin(a),uy:Math.cos(a),brush:mode==='brush',
              scissors:sc,roll:mode==='narrow'?-.87:.8,
              width:mode==='narrow'?.35:mode==='long'?1.6:1,
              height:mode==='long'||mode==='narrow'?1:0,
              radius:mode==='brush'?50:sc?pixels*.34:pixels*(mode==='narrow'?.04725:.216),
              surface:pet.coat.shearPose(x,y,a,camera)});
            instrumentsView.draw(renderer,0,true,camera,pet.coat);
          }
        }
        instrumentsView.hide();
        selectTool(1);
        for(const [x,y] of positions){
          const hit=pet.coat.apply(x,y,1,null,camera);
          drag={};rinse(x,y,hit);drag=null;
        }
        water.aim(null);selectTool(3);
        return {kind:pet.kind,worst,checked};
      };`);
    await page.goto('http://127.0.0.1:8769/');
    await page.waitForSelector('#photo:enabled');
    await page.click('#sound');
    for(let i=0;i<6;i++){
      if(i)await page.locator('#pets button').nth(i).click();
      await page.waitForSelector('#photo:enabled');
      for(const view of [[-.62,.15,1.18],[-2.46,.37,1.18],[1.88,1.22,4]]){
        const result=await page.evaluate(args=>window.probe(...args),view);
        assert.ok(result.checked>12&&result.worst<.006,JSON.stringify({view,...result}));
      }
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
});
