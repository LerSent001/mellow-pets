// Start the local game server first. Render the same objects as the fitting room.
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']});
  try{
    const p=await browser.newPage();
    await p.goto((process.env.SALON_URL||'http://127.0.0.1:8769')+'/vendor/three.module.min.js');
    const url=await p.evaluate(async()=>{
      const T=await import('/vendor/three.module.min.js');
      const {collections,accessory,release}=await import('/accessories.js');
      const r=new T.WebGLRenderer({antialias:true,alpha:true});
      const size=160;
      r.setSize(size,size);
      const c=document.createElement('canvas');c.width=15*size;c.height=3*size;
      const ctx=c.getContext('2d'),scene=new T.Scene(),light=new T.DirectionalLight(0xffeedc,2.3);
      light.position.set(-2,4,3);
      const fill=new T.DirectionalLight(0xdceaff,1.2);fill.position.set(3,1,3);
      scene.add(light,fill,new T.HemisphereLight(0xfff9ef,0xffdbec,1.74));
      for(const [type,row] of collections.entries())for(const i of row.keys()){
        const item=accessory(type,i),s=type?1.17:3.19;
        const cam=new T.OrthographicCamera(-s,s,s,-s,.1,30);cam.position.z=9;
        item.rotation.set(.055,-.15,.084);
        if(type===1)item.position.y=.12;
        scene.add(item);r.render(scene,cam);
        ctx.drawImage(r.domElement,i*size,type*size);release(item);
      }
      return c.toDataURL('image/webp',.95);
    });
    require('fs').writeFileSync('art/accessories.webp',Buffer.from(url.split(',')[1],'base64'));
  }finally{await browser.close()}
})();
