// Bake the exact resolution used on touch screens to avoid a full-size
// image decode followed by a second canvas allocation on small devices.
const sharp=require('sharp');
const {join}=require('node:path');
(async()=>{
  for(const [name,size] of [['orbit',3072],['harbour',768],['beacon',768]]){
    await sharp(join(__dirname,name+'.webp')).resize(size,size,{fit:'inside',withoutEnlargement:true})
      .webp({quality:92}).toFile(join(__dirname,name+'-mobile.webp'));
  }
})().catch(e=>{console.error(e);process.exitCode=1});
