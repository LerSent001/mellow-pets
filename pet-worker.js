import {buildGuides} from './coat-guides.js?v=clay1';

self.onmessage=({data})=>{
  const {bitmap,token,limit}=data;
  const side=Math.min(bitmap.width,limit);
  const canvas=new OffscreenCanvas(side,side);
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(bitmap,0,0,side,side);
  bitmap.close();
  const preview=new OffscreenCanvas(512,512).getContext('2d',{willReadFrequently:true});
  preview.drawImage(canvas,0,0,512,512);
  const rgb=preview.getImageData(0,0,512,512).data;
  // Transfer the actual texels. Uploading a canvas-backed bitmap can
  // force the browser to read back the entire image on the UI thread.
  const pixels=ctx.getImageData(0,0,side,side).data.buffer;
  // Allow the upload to run in parallel with generation of the guide frames.
  self.postMessage({token,pixels,side},[pixels]);
  const guides=buildGuides(data);
  const buffers=Object.values(guides).filter(ArrayBuffer.isView).map(a=>a.buffer);
  self.postMessage({token,guides,rgb},[...buffers,rgb.buffer]);
};
