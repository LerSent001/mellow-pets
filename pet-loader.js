import {buildGuides} from './coat-guides.js?v=clay1';

// Only one model may be in preparation. Keep the worker warm between pets,
// but discard superseded jobs before they can enter the live cache.
let worker,serial=0,disabled=false;
function background(data,bitmap,signal,upload){
  return new Promise((resolve,reject)=>{
    if(!worker)worker=new Worker('./pet-worker.js?v=clay1',{type:'module'});
    const token=++serial;
    function clear(){
      signal.removeEventListener('abort',cancel);
      worker.onmessage=worker.onerror=worker.onmessageerror=null;
    }
    function cancel(){
      clear();
      worker.terminate();worker=null;
      reject(signal.reason);
    }
    signal.addEventListener('abort',cancel,{once:true});
    worker.onmessage=e=>{
      if(e.data.token!==token)return;
      if(e.data.pixels){
        try{upload(e.data)}catch{cancel()}
        return;
      }
      clear();resolve(e.data);
    };
    worker.onmessageerror=worker.onerror=e=>{e.preventDefault();cancel()};
    // Keep the original GLB buffers on the renderer. Copy just the three
    // typed views, never the backing file with its embedded texture.
    const points=data.points.slice(),normals=data.normals.slice(),idx=data.idx.slice();
    try{
      worker.postMessage({token,points,normals,idx,kind:data.kind,limit:data.limit,bitmap},
        [points.buffer,normals.buffer,idx.buffer,bitmap]);
    }catch{cancel()}
  });
}

export async function preparePet(mesh,kind,limit,signal,upload){
  const {attributes,index}=mesh.geometry;
  const data={kind,limit,points:attributes.position.array,normals:attributes.normal.array,idx:index.array};
  const image=mesh.material.map.image;
  if(!disabled&&globalThis.Worker&&globalThis.OffscreenCanvas&&globalThis.createImageBitmap){
    let bitmap;
    try{
      bitmap=await createImageBitmap(image);
      if(signal.aborted){bitmap.close();return}
      return await background(data,bitmap,signal,upload);
    }catch{
      bitmap?.close();
      if(signal.aborted)return;
      disabled=true;
    }
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,512,512);
  return {rgb:ctx.getImageData(0,0,512,512).data,guides:buildGuides(data)};
}
