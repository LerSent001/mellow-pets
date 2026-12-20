import {studio,porcelain} from './studio.js?v=window';

import {instruments} from './instruments.js?v=window';
import {preloadVoices,petVoice} from './voices.js?v=window';
import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.min.js';
import {createWater} from './water.js?v=window';
import {groomable} from './coat.js?v=blend';
import {createClippings} from './clippings.js?v=blend';
const $=s=>document.querySelector(s);
const canvas=$('#game'), scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,60);
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});

const instrumentsView=instruments();
const loader=new GLTFLoader();
// Retain the 4K source on disk. Limit decoded texture memory on high-DPI phones.
function fitTexture(tex){
  const limit=matchMedia('(pointer: coarse)').matches||innerWidth<760?1536:2048;
  if(!tex||tex.image.width<=limit)return;
  const image=document.createElement('canvas');image.width=image.height=limit;
  const ctx=image.getContext('2d');ctx.imageSmoothingQuality='high';
  ctx.drawImage(tex.image,0,0,limit,limit);
  tex.image.close?.();
  tex.image=image;tex.needsUpdate=true;
}
const water=createWater(scene);
// Original exports from studio.tripo3d.com/workspace/generate/<task id>
// cat      09f74bf9-22a5-413f-83b4-a3ffac7297f6
// snow     3a21c58b-0667-4f12-a472-7f1506694041
// apricot  27752927-a499-471b-bd6e-87307d4ed6f9
// room     4e659f0e-4399-4238-9133-584b549f368b
// bath     82981218-7ec1-4d3b-ae53-b819ef6e56e5
const pets=[['cat','糯米','布偶猫'],['snow','奶团','奶白博美'],['apricot','布丁','杏色玩具贵宾']];
const tools=['洗澡','冲洗','梳毛','修剪'];
const hints=['揉出泡泡','冲掉泡沫和盆里的落毛','沿想要的方向梳理',''];
const icons={
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  restart:'M4 11a8 8 0 1 1 2.6 7M4 4v7h7',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6'
};
function icon(id,name=id){$('#'+id).innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'}
['restart','sound','undo'].forEach(id=>icon(id));
const cache=new Map();
let pet,selected=0,tool=3,angle=0,target=0,sound=true,ready=false,ac,source,drag;
const group=new T.Group();scene.add(group);
function shadow(y,w,d,alpha){
  const img=document.createElement('canvas');img.width=img.height=256;
  const c=img.getContext('2d'),gradient=c.createRadialGradient(128,128,0,128,128,128);
  gradient.addColorStop(0,'rgba(68,38,17,1)');gradient.addColorStop(.58,'rgba(68,38,17,.72)');gradient.addColorStop(1,'rgba(68,38,17,0)');
  c.fillStyle=gradient;c.fillRect(0,0,256,256);
  const object=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(img),transparent:true,opacity:alpha,depthWrite:false}));
  object.rotation.x=-Math.PI/2;object.position.y=y;scene.add(object);
}
const floorY=-.153;
let dirty=true;
const room=studio(scene,renderer,floorY,()=>{dirty=true});
shadow(.014,2.15,2.15,.68);
// A small occlusion decal follows the actual footprint as the pet turns.
function contactShadow(model,positions){
  const mask=document.createElement('canvas');
  mask.width=mask.height=256;
  const ink=mask.getContext('2d');
  ink.fillStyle='#411e10';
  for(let j=0;j<positions.length;j+=3){
    if(positions[j+1]>.098)continue;
    ink.fillRect(125+positions[j]*112,125+positions[j+2]*112,6,6);
  }
  const field=document.createElement('canvas');
  field.width=field.height=256;
  const ctx=field.getContext('2d');
  ctx.filter='blur(3.5px)';ctx.drawImage(mask,0,0);
  const plane=new T.Mesh(new T.PlaneGeometry(256/112,256/112),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(field),transparent:true,opacity:.83,depthWrite:false
  }));
  plane.rotation.x=-Math.PI/2;plane.position.y=.022;
  model.add(plane);
}

const homePitch=Math.atan2(2.94,6.75),distance=Math.hypot(6.75,2.94);
let pitch=homePitch,centerY=.8,span=4,pixels=170,power=0,bladeWidth=1;
let choosing=false,panX=0,panY=0;
function aimCamera(){
  const y=centerY+panY*Math.cos(pitch),z=-panY*Math.sin(pitch);
  camera.position.set(panX,y+distance*Math.sin(pitch),z+distance*Math.cos(pitch));
  room.fit(span,camera.aspect,centerY,pitch);
  camera.lookAt(panX,y,z);camera.updateMatrixWorld();dirty=true;
}
function detail(x,y){
  choosing=false;
  const close=x!==undefined;
  // Translate parallel to the image plane so each ray and the tooth guide
  // still use the same projection. Recompute pixels per model unit too.
  panX=close?.86*(x-innerWidth*.5)*span/innerHeight:0;
  panY=close?.86*(innerHeight*.5-y)*span/innerHeight-.108:0;
  setZoom(close?2.1:1);
}
function setZoom(zoom){
  choosing=false;
  const close=zoom>1;
  camera.zoom=zoom;
  camera.updateProjectionMatrix();
  pixels=innerHeight*camera.zoom/span;
  aimCamera();hideBlade();
  $('#detail').setAttribute('aria-pressed',close);
  $('#detail').title=close?'返回全景':'放大局部';
  $('#detail').setAttribute('aria-label',$('#detail').title);
  $('#task').hidden=true;
}
$('#detail').onclick=()=>{
  if(!ready||drag)return;
  advanceBlade(0,true);dismiss();hideBlade();
  if(choosing||camera.zoom!==1){detail();return}
  choosing=true;canvas.style.cursor='zoom-in';
  $('#detail').setAttribute('aria-pressed','true');
  clearTimeout(hintId);
  $('#task').hidden=false;
  $('#task').textContent='点选要放大的部位';
};
async function fixture(id){
  const {scene:object}=await loader.loadAsync('models/'+id+'.glb');
  object.traverse(o=>{
    if(!o.isMesh)return;
    o.geometry.rotateY(-Math.PI/2);
    if(id==='bath'){
      // Keep the back of the basin high but reveal the clippings behind the front lip.
      const pos=o.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const y=pos.getY(i),front=T.MathUtils.smoothstep(pos.getZ(i),.02,.45);
        pos.setY(i,y-.44*front*Math.max(0,y-.068));
      }
      o.geometry.computeVertexNormals();
    }
    fitTexture(o.material.map);
    porcelain(o);
  });
  object.scale.set(2.54,1.88,2.54);
  object.position.y=floorY;
  renderer.shadowMap.needsUpdate=true;
  scene.add(object);dirty=true;
}
// Only sample continuous input. Do not interpret idle or tab pauses as
// slow GPU frames. Reduce pixel cost before dropping any editable guides.
let limited=false,pixelScale=1,slowFrames=0,measure=0,previousSample=0;
function frameBudget(ms){
  const dt=ms-previousSample;previousSample=ms;
  if(!drag||!ready||dt>120||document.hidden){measure=slowFrames=0;return}
  if(dt>26)slowFrames++;
  if(++measure<28)return;
  if(slowFrames>=15&&pixelScale>.72){
    limited=true;
    pixelScale=Math.max(.72,pixelScale*.86);
    renderer.setPixelRatio(deviceRatio(innerWidth,innerHeight));dirty=true;
  }
  measure=slowFrames=0;
}
function deviceRatio(w,h){
  const phone=matchMedia('(pointer: coarse)').matches||w<760;
  return Math.min(devicePixelRatio,1.5,Math.sqrt((phone?920000:1760000)/(w*h)))*pixelScale;
}
function resize(){
  const w=innerWidth,h=innerHeight;
  const small=w<=900&&h>580;
  const top=small?125:h<=580?56:108,bottom=h<=580?107:small?208:153;
  span=Math.max(3.02*h/Math.max(200,h-top-bottom),(small?2.86:3.54)*h/w);
  centerY=.804+(top-bottom)*.5*span/h;
  camera.aspect=w/h;
  pixels=h*camera.zoom/span;
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(span/(2*distance)));
  camera.updateProjectionMatrix();aimCamera();
  renderer.setPixelRatio(deviceRatio(w,h));
  renderer.setSize(w,h);dirty=true;
}
resize();addEventListener('resize',resize);
function sprite(tool){const i=[1,2,4,5][tool];return (i%3*50)+'% '+(i>2?100:0)+'%'}
function selectTool(i){
  if(drag)finish();
  advanceBlade(0,true);
  if(!ready)return;
  dismiss();
  if(choosing)detail();
  tool=i;
  pet.water=i===1;water.reset(pet.coat);
  pet.coat.select(i);dirty=true;
  if(i>=2)pet.coat.prepare(camera);
  hideBlade();

  $('#cursor').style.backgroundPosition=sprite(i);
  $('#cursor').classList.toggle('comb',i===2);
  update();
}
function update(){
  $('#task').hidden=true;
  $('#judge').disabled=false;
  $('#blade').hidden=$('#clip-options').hidden=tool!==3;
  $('#undo').disabled=!pet.coat.canUndo;
  $('#hint').textContent=hints[tool];
  [...$('#tools').children].forEach((b,i)=>b.setAttribute('aria-pressed',tool===i));
  [...$('#pets').children].forEach((b,i)=>b.setAttribute('aria-pressed',selected===i));
}
const powers=[...document.querySelectorAll('#powers button')];
powers.forEach((b,i)=>b.onclick=()=>{
  power=i;
  powers.forEach((item,j)=>item.setAttribute('aria-pressed',j===i));
});
const cutterButtons=[...document.querySelectorAll('#cutters button')];
const tiltInput=$('#tilt input'),guardInput=$('#length input'),dirInput=$('#direction input'),widthInput=$('#guard input');
let scissors=false,roll=0,guard=0,direction=0,hover=null,hintId;
const rad=Math.PI/180;
function guideRadius(){
  return scissors?Math.max(26,pixels*.215)*bladeWidth:Math.max(12,pixels*.135)*bladeWidth;
}
function profile(){
  const tilt=Number(tiltInput.value),height=Number(guardInput.value);
  bladeWidth=Number(widthInput.value)*.01;
  roll=tilt*rad;guard=.0019*height;direction=dirInput.value*rad;
  $('#tilt output').value=(tilt>0?'+':'')+tilt+'°';
  $('#length output').value=height?height/5+' 档':'短绒';
  $('#direction output').value=dirInput.value+'°';
  $('#guard output').value=Number(bladeWidth.toFixed(2))+'×';
  $('#guard span').textContent=scissors?'刃长':'刀宽';
  widthInput.setAttribute('aria-label',scissors?'剪刀刃长':'刀头宽度');
  for(const name of ['#section','#tilt','#length','#powers'])$(name).toggleAttribute('hidden',scissors);
  for(const name of ['#shear-section','#direction','#flip'])$(name).toggleAttribute('hidden',!scissors);
  cutterButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===Number(scissors)));
  $('#axis-line').setAttribute('transform','rotate('+dirInput.value+' 72 36)');
  const half=Math.min(58,42*bladeWidth)*Math.cos(roll);
  const slope=Math.tan(roll)*.68;
  const h=57-height*.257-Math.abs(slope)*half;
  const cut=x=>Math.max(6,h-slope*(x-72));
  const x0=72-half,x1=72+half;
  $('#edge').setAttribute('d','M'+x0+' '+cut(x0)+'L'+x1+' '+cut(x1));
  $('#toe').setAttribute('cx',tilt<0?x1:x0);$('#toe').setAttribute('cy',57-height*.257);
  let fibres='';
  for(let x=13;x<=132;x+=4){
    const tip=x<x0||x>x1?12+Math.sin(x)*4:cut(x)+2;
    fibres+='M'+x+' 62Q'+(x-2)+' '+(tip+5)+' '+x+' '+tip;
  }
  $('#strands').setAttribute('d',fibres);
  if(hover)showBlade(hover.x,hover.y);
  if(tool===3&&drag?.prev&&!drag.rotate)showBlade(drag.prev.x,drag.prev.y,drag.ux,drag.uy);
  dirty=true;
}
function showBlade(x,y,ux=0,uy=-1){
  instrumentsView.aim({x,y,ux,uy,scissors,angle:direction,roll,radius:guideRadius()});
  dirty=true;
}
function hideBlade(){
  hover=null;
  if(instrumentsView.visible){instrumentsView.hide();dirty=true}
  if(!drag)canvas.style.cursor=choosing?'zoom-in':'grab';
}
function info(message){
  clearTimeout(hintId);
  $('#task').textContent=message;$('#task').hidden=false;
  hintId=setTimeout(()=>{if(ready)$('#task').hidden=true},3000);
}
function adjustAngle(delta){
  const input=scissors?dirInput:tiltInput;
  let degrees=Number(input.value)+delta;
  if(scissors)degrees=degrees>180?degrees-360:degrees< -180?degrees+360:degrees;
  input.value=degrees;profile();
}
for(const input of [tiltInput,guardInput,dirInput,widthInput])input.oninput=profile;
$('#flip').onclick=()=>adjustAngle(180);
$('#neutral').onclick=()=>{
  if(scissors)dirInput.value=0;else tiltInput.value=guardInput.value=0;
  widthInput.value=100;profile();
};
cutterButtons.forEach((button,i)=>button.onclick=()=>{
  if(!ready||scissors===!!i)return;
  finish();advanceBlade(0,true);hideBlade();dismiss();pet.coat.select(3);
  scissors=!!i;profile();
  if(choosing)detail();
  const small=innerWidth<=760;
  info(scissors?(small?'按住瞄准，松开下剪':'沿虚线下剪 · Q / E 调角度'):(small?'倾斜刀头修渐层':'Q / E 调倾角 · 留长限制剪深'));
});
// Keep the focus under the mouse at its actual depth for each wheel gesture.
let zoomAt=-Infinity,focusDistance=distance;
canvas.addEventListener('wheel',e=>{
  if(!ready||e.metaKey)return;
  e.preventDefault();
  if(drag||!e.deltaY)return;
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
  const old=camera.zoom;
  const zoom=T.MathUtils.clamp(old*Math.exp(-delta*(e.ctrlKey?.009:.0022)),1,4);
  if(zoom===old)return;
  advanceBlade(0,true);
  if(zoom===1){detail();return}
  if(e.timeStamp-zoomAt>220||old===1){
    uv.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight);
    ray.setFromCamera(uv,camera);
    pet.mesh.updateWorldMatrix(true,false);
    const hit=ray.intersectObject(pet.coat.rig.uniforms.posing.value?pet.mesh:pet.pick,false)[0];
    focusDistance=hit?-hit.point.applyMatrix4(camera.matrixWorldInverse).z:distance;
  }
  zoomAt=e.timeStamp;
  const offset=(1/old-1/zoom)*span/innerHeight*focusDistance/distance;
  const bound=Math.min(1,(zoom-1)*2);
  panX=T.MathUtils.clamp(panX+(e.clientX-innerWidth*.5)*offset,-1.25*bound,1.25*bound);
  panY=T.MathUtils.clamp(panY+(innerHeight*.5-e.clientY)*offset,-1.45*bound,1.55*bound);
  setZoom(zoom);
},{passive:false});
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(choosing||camera.zoom!==1)&&!drag){detail();return}
  if(!ready||tool!==3||e.metaKey||e.ctrlKey||e.altKey||$('#confirm').open)return;
  if(e.code==='KeyQ'||e.code==='KeyE'){e.preventDefault();adjustAngle(e.code==='KeyQ'?-5:5)}
});
profile();

$('#undo').onclick=()=>{
  if(!ready)return;
  finish();advanceBlade(0,true);dismiss();pet.coat.undo();dirty=true;update();
};
preloadVoices();
let stopVoice,hideResult,reply;
function dismiss(){
  clearTimeout(hideResult);
  $('#reaction').hidden=true;
  stopVoice?.();stopVoice=null;reply=null;
  pet?.coat.react(0,0);dirty=true;
}
$('#reaction').onclick=dismiss;
$('#judge').onclick=()=>{
  if(!ready)return;
  finish();advanceBlade(0,true);dismiss();
  if(choosing)detail();
  $('#task').hidden=true;
  const result=pet.coat.evaluate(),low=result?.score<60;
  $('#points').textContent=result?result.score:'';
  $('#exclaim').textContent=!result?'先剪一笔试试':low?(pet.kind==='cat'?'嘶——！':pet.kind==='snow'?'汪！汪！':'汪！'):result.score>=90?'喜欢这个造型！':'很有想法！';
  $('#comment').textContent=result?.comment||'长短随你，留长毛也能得高分';
  $('#reaction').classList.toggle('low',low);
  $('#reaction').hidden=false;
  hideResult=setTimeout(dismiss,4700);
  if(!result)return;
  if(low){
    if(sound){ac??=new AudioContext();ac.resume()}
    target=Math.round(angle/(2*Math.PI))*2*Math.PI;
    pitch=homePitch;detail();
  }
  reply={at:performance.now()+(low?Math.min(280,Math.abs(angle-target)*180):0),low,started:false};
};
function response(ms){
  const t=(ms-reply.at)/1000;
  if(t<0)return;
  if(!reply.started){
    if(sound&&reply.low&&ac)stopVoice=petVoice(ac,pet.kind);
    reply.started=true;
  }
  const pulse=(at,d)=>Math.sin(Math.PI*T.MathUtils.clamp((t-at)/d,0,1))**2;
  const hiss=reply.low&&pet.kind==='cat';
  const move=!reply.low?-.56*pulse(0,.42):hiss?pulse(0,.86)**.43:pulse(0,.24)+(pet.kind==='snow'?pulse(.30,.23):0);
  pet.coat.react(move,hiss?move:0);
  if(t>=1){reply=null;pet.coat.react(0,0)}
  dirty=true;
}
let introShown=false;
async function selectPet(i){
  if(drag)finish();
  advanceBlade(0,true);
  dismiss();hideBlade();
  const [id,name]=pets[i];selected=i;ready=false;
  $('#judge').disabled=true;$('#task').hidden=false;
  $('#task').textContent='正在接'+name+'过来…';
  if(!cache.has(i)){
    cache.set(i,loader.loadAsync('models/rigged/'+id+'.glb?v=ruff').then(({scene:model})=>{
      let mesh;model.traverse(o=>{if(o.isMesh)mesh=o});
      // Rigged GLBs already use pet space. The original Studio exports stay intact.
      mesh.castShadow=true;
      const surface=mesh.geometry;
      fitTexture(mesh.material.map);

      const clippings=createClippings(mesh,id);
      const coat=groomable(mesh,id,clippings,renderer);
      // Gestures dismiss reactions. At rest the shared triangle buffer
      // gives identical hits without skinning every triangle on the CPU.
      const pick=new T.Mesh(surface,mesh.material);
      pick.matrixAutoUpdate=false;pick.matrixWorld=mesh.matrixWorld;
      contactShadow(model,surface.attributes.position.array);
      return {kind:id,model,mesh,pick,name,coat,clippings,water:false};
    }));
  }
  try{
    const current=await cache.get(i);
    if(i!==selected)return;
    group.clear();
    if(pet)scene.remove(pet.clippings.group);
    if(pet&&current!==pet&&(innerWidth<760||matchMedia('(pointer: coarse)').matches))pet.coat.sleep();
    pet=current;group.add(pet.model);
    scene.add(pet.clippings.group);
    target=angle=group.rotation.y=0;pitch=homePitch;detail();ready=true;selectTool(tool);
    if(!introShown){
      introShown=true;
      info(innerWidth<=900?'拖动空白处转身或俯看':'拖空白处转身 · 滚轮缩放 · Q / E 调角度');
    }
  }catch(e){console.error(e);cache.delete(i);$('#task').textContent='加载失败，点击头像重试'}
}
for(const [i,[id,name,breed]] of pets.entries()){
  const b=document.createElement('button');b.title=breed;b.setAttribute('aria-label',name+' · '+breed);
  b.innerHTML='<span class="face" style="background-image:url(art/'+id+'.jpg)"></span>'+name;
  b.onclick=()=>selectPet(i);$('#pets').append(b);
}
tools.forEach((label,i)=>{
  const b=document.createElement('button');
  b.innerHTML='<span class="tool" style="background-position:'+sprite(i)+'"></span>'+label;
  b.onclick=()=>selectTool(i);$('#tools').append(b);
});
$('#sound').onclick=()=>{sound=!sound;icon('sound',sound?'sound':'mute');stopAudio();if(!sound)stopVoice?.()};
$('#restart').onclick=()=>{
  if(!ready)return;
  $('#question').textContent='重新造型 · '+pet.name+'？';
  $('#explain').textContent='会恢复原来的毛长和毛流，清空盆里的落毛。';
  $('#confirm').showModal();
};
$('#confirm').onclose=()=>{if($('#confirm').returnValue==='yes'){passes.length=samples.length=0;finish();pet.coat.reset();pet.clippings.reset();pet.water=false;target=angle=group.rotation.y=0;pitch=homePitch;detail();selectTool(tool)}};
let noise;
function startAudio(){
  if(!sound||source)return;
  ac??=new AudioContext();ac.resume();
  const buf=noise??ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
  if(!noise){
    noise=buf;
    const channel=buf.getChannelData(0);
    for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
  }
  const filter=ac.createBiquadFilter(),vol=ac.createGain();
  filter.type='bandpass';filter.frequency.value=[970,4300,1100,155][tool];
  filter.Q.value=tool===3?6:.65;vol.gain.value=tool===3?.38:.075;
  source=ac.createBufferSource();source.buffer=buf;source.loop=true;
  source.connect(filter).connect(vol).connect(ac.destination);source.start();
}
function stopAudio(){source?.stop();source=null}
function cursor(e){
  const el=$('#cursor');el.hidden=false;
  el.style.left=e.clientX+'px';el.style.top=e.clientY+'px';
}
const ray=new T.Raycaster(),uv=new T.Vector2();
const waterLine=new T.Plane(new T.Vector3(0,1,0),-.038);

function rinse(x,y,hit){
  const previous=drag.jet;
  const pile=!hit&&pet.clippings.spray(x,y,previous,camera);
  uv.set(2*x/innerWidth-1,1-2*y/innerHeight);
  ray.setFromCamera(uv,camera);
  const floor=ray.ray.intersectPlane(waterLine,new T.Vector3());
  const surface=hit&&pet.mesh.localToWorld(hit.point.clone());
  let aim=null,onPet=false;
  if(surface){
    const view=surface.clone().project(camera);
    const d=Math.hypot((view.x-uv.x)*innerWidth,(view.y-uv.y)*innerHeight)*.5;
    if(d<pixels*.14){
      const depth=surface.clone().sub(camera.position).dot(ray.ray.direction);
      aim=ray.ray.at(depth-.097,new T.Vector3());onPet=true;
    }
  }
  if(!aim&&floor&&Math.hypot(floor.x,floor.z)<1.15)aim=floor;
  if(!aim&&pile)aim=pile;
  if(!aim&&surface){aim=surface;onPet=true}
  if(!aim){water.aim(null);drag.jet=null;return false}
  aim.y=Math.max(aim.y,.038);
  drag.jet=onPet?null:{x,y};
  pet.water=true;
  water.aim(aim,onPet,hit?.freed>1);
  canvas.style.cursor='none';
  startAudio();return true;
}
// Coalesce near-collinear samples from high-rate mice and pens. Timestamp
// and pressure belong to the input, never to the number of rendered frames.
const passes=[],samples=[];
let frame=0,lastShear=-Infinity,strokeID=0;
function snipSound(){
  if(!sound)return;
  ac??=new AudioContext();ac.resume();
  const duration=.085,click=ac.createBuffer(1,Math.ceil(ac.sampleRate*duration),ac.sampleRate);
  const data=click.getChannelData(0);
  let prev=0;
  for(let i=0;i<data.length;i++){
    const t=i/ac.sampleRate,n=Math.random()-.5;
    data[i]=.32*(n-prev)*Math.exp(-t*55)+.074*Math.sin(11200*t)*Math.exp(-t*86)+
      (t>.022?.17*(n-prev)*Math.exp(-140*(t-.022)):0);
    prev=n;
  }
  const src=ac.createBufferSource();src.buffer=click;src.connect(ac.destination);src.start();
}
function snip(e){
  const x=e.clientX,y=e.clientY;
  if(!drag.prev){
    drag.stroke=++strokeID;drag.ux=0;drag.uy=-1;drag.lastSnip=-Infinity;
    canvas.style.cursor='none';
  }
  drag.prev={x,y};
  showBlade(x,y);
  return true;
}
function closeScissors(ms,release=false){
  if(tool!==3||!scissors||!drag?.prev||drag.rotate||drag.touch&&!release)return;
  const {x,y}=drag.prev;
  if(ms-drag.lastSnip<178||Math.hypot(x-drag.cutX,y-drag.cutY)<3)return;
  drag.lastSnip=ms;drag.cutX=x;drag.cutY=y;
  instrumentsView.close(ms);
  samples.push({x,y,scissors:true,radius:guideRadius(),angle:direction,stroke:drag.stroke});
}
function pushClipper(e){
  const x=e.clientX,y=e.clientY,prev=drag.prev,now=e.timeStamp||performance.now();
  const dx=x-(prev?.x??x),dy=y-(prev?.y??y),dist=Math.hypot(dx,dy);
  if(prev&&dist<.55)return true;
  if(!prev){
    drag.ux=0;drag.uy=-1;
    drag.speed=2.2;drag.stroke=drag.serial=++strokeID;drag.travel=0;
    drag.turnX=x;drag.turnY=y;drag.vx=drag.vy=0;
    canvas.style.cursor='none';
  }else{
    const a=drag.directed?Math.min(1,.33+dist/23):1;
    const u=drag.ux*(1-a)+dx/dist*a,v=drag.uy*(1-a)+dy/dist*a;
    const q=Math.hypot(u,v)||1;
    drag.ux=u/q;drag.uy=v/q;drag.directed=true;
    drag.travel+=dist;
    // Require real travel before treating a reversal as another pass.
    const mx=x-drag.turnX,my=y-drag.turnY,d=Math.hypot(mx,my);
    if(d>=Math.max(6,pixels*.06)){
      if((mx*drag.vx+my*drag.vy)<-.52*d)drag.serial=++strokeID;
      drag.vx=mx/d;drag.vy=my/d;drag.turnX=x;drag.turnY=y;
    }
    const speed=dist*1000/(pixels*Math.max(2,now-prev.time));
    drag.speed+=(Math.min(9,speed)-drag.speed)*Math.min(1,.22+dist/25);
  }
  // A standard mouse only reports .5 while down. Slow passes cut deeper;
  // on pressure-capable surfaces an actual pressure measurement wins.
  const sensed=e.pointerType==='pen'||(e.pointerType==='touch'&&e.pressure>0&&e.pressure!==.5);
  const strength=sensed?Math.min(1,Math.max(0,e.pressure)):
    prev?1/(1+(drag.speed/2.25)**1.5):.23;
  const p={x,y,time:now,ux:drag.ux,uy:drag.uy,radius:guideRadius(),roll,guard,
    serial:drag.serial,travel:drag.travel,stroke:drag.stroke,width:bladeWidth,
    depth:[.154+.25*strength,.266+.31*strength,1.04+.21*strength][power],strength,
    prev:prev?{x:prev.x,y:prev.y}:null};
  // A first tap has no travel direction. If movement starts before the
  // teeth close, align that pending contact to the actual first segment.
  if(prev&&!drag.aligned){
    drag.aligned=true;
    const start=samples[samples.length-1]||passes[passes.length-1];
    if(start&&start.stroke===p.stroke&&!start.prev){start.ux=p.ux;start.uy=p.uy}
  }
  const tail=samples[samples.length-1];
  if(tail?.prev&&tail.serial===p.serial&&tail.roll===p.roll&&tail.guard===p.guard&&tail.ux*p.ux+tail.uy*p.uy>.995){
    p.prev=tail.prev;samples.pop();
  }
  samples.push(p);
  drag.prev={x,y,time:now,strength};
  drag.lastPress=performance.now();
  showBlade(x,y,p.ux,p.uy);
  return true;
}
function advanceBlade(ms,flush=false){
  if(samples.length){
    for(const p of samples){
      if(!flush&&!p.scissors)pet.coat.press(p.x,p.y,p.ux,p.uy,camera,p.prev,p.strength,p.width,p);
      p.frame=frame;p.due=ms+(p.scissors?64:36);
      passes.push(p);
    }
    samples.length=0;
  }
  if(!passes.length)return;
  let removed=0;
  while(passes.length){
    const p=passes[0];
    if(!flush&&(ms<p.due||frame===p.frame))break;
    passes.shift();
    if(p.scissors){
      if(!flush)snipSound();
      if(drag?.stroke===p.stroke&&drag.prev){p.x=drag.prev.x;p.y=drag.prev.y;p.angle=direction}
    }
    removed+=pet.coat.apply(p.x,p.y,3,p.prev,camera,p).removed;
  }
  if(removed){
    if(!flush&&!scissors){startAudio();lastShear=ms}
    $('#undo').disabled=false;
  }
  if(flush||(!passes.length&&(!drag||drag.rotate))){
    $('#cursor').hidden=true;
    canvas.style.cursor=drag?.rotate?'grabbing':'grab';
    if(flush)stopAudio();
    if(!hover&&!instrumentsView.animating)hideBlade();
  }
  dirty=true;
}
function stroke(e){
  dirty=true;
  if(tool===3)return scissors?snip(e):pushClipper(e);
  const prev=drag.prev;
  const hit=pet.coat.apply(e.clientX,e.clientY,tool,prev,camera);
  drag.prev=hit;drag.lastWater=performance.now();
  if(tool===2){
    cursor(e);canvas.style.cursor='none';
    if(prev){
      const dx=hit.x-prev.x,dy=hit.y-prev.y;
      // Pivot around the bristles, with the handle trailing the stroke.
      const turn=54*dx/Math.max(2,Math.hypot(dx,dy))-33;
      drag.turn=(drag.turn??0)*.64+.36*turn;
    }
    $('#cursor').style.setProperty('--turn',(drag.turn??0)+'deg');
    if(hit.touched){drag.lastComb=performance.now();startAudio()}
    else stopAudio();
    return true;
  }
  if(tool===1){
    if(rinse(e.clientX,e.clientY,hit))return true;
    stopAudio();canvas.style.cursor='grab';$('#cursor').hidden=true;return false;
  }
  if(!hit){stopAudio();$('#cursor').hidden=true;return false}
  cursor(e);
  const world=pet.mesh.localToWorld(hit.point.clone());
  startAudio();pet.water=true;
  if(!drag.froth||performance.now()-drag.froth>42){
    water.contact(world);drag.froth=performance.now();
  }
  return true;
}
// Test the gesture origin once, before any brush can touch a nearby hair.
// A turn remains a turn even when a finger crosses the entire animal.
function onWorkSurface(x,y){
  if(tool===3&&scissors&&pet.coat.canSnip(x,y,guideRadius(),direction,camera))return true;
  if(tool>=2&&pet.coat.onSurface(x,y,camera))return true;
  uv.set(2*x/innerWidth-1,1-2*y/innerHeight);
  ray.setFromCamera(uv,camera);
  if(tool===1){
    // Allow the nozzle to enter from the lip of the 2.54-unit basin.
    const floor=ray.ray.intersectPlane(waterLine,new T.Vector3());
    if(floor&&Math.hypot(floor.x,floor.z)<1.32||pet.coat.hitFoam(x,y,camera))return true;
  }
  pet.mesh.updateWorldMatrix(true,false);
  // The instanced coat uses shader-space positions, so raycast only the
  // underlying GLB here and check the visible fringe separately.
  return ray.intersectObject(pet.coat.rig.uniforms.posing.value?pet.mesh:pet.pick,false).length>0||pet.coat.hitFur(x,y,camera);
}
let pointer=null;
function track(e){
  pointer={x:e.clientX,y:e.clientY};
}
canvas.onpointerdown=e=>{
  track(e);
  if(!ready||drag)return;
  if(choosing){detail(e.clientX,e.clientY);return}
  $('#task').hidden=true;
  if(!$('#reaction').hidden)dismiss();
  if(passes.length||samples.length)advanceBlade(0,true);
  hideBlade();
  const rotate=e.button===2||!onWorkSurface(e.clientX,e.clientY);
  // Hold the displayed angle fixed during a grooming stroke.
  target=angle;
  const pan=camera.zoom!==1&&(e.button===2||e.shiftKey);
  drag={id:e.pointerId,touch:e.pointerType==='touch',x:e.clientX,y:e.clientY,pitch,angle,pan,panX,panY,rotate:pan||rotate,prev:null};
  canvas.setPointerCapture(e.pointerId);
  if(drag.rotate)canvas.style.cursor='grabbing';
  else {stroke(e);closeScissors(performance.now())}
};
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointermove=e=>{
  if(e.pointerType!=='touch'||drag)track(e);
  if(!ready)return;
  if(!drag){
    if(choosing){canvas.style.cursor='zoom-in';return}
    if(passes.length||samples.length)return;
    const x=e.clientX,y=e.clientY;
    if(tool===3&&e.pointerType!=='touch'&&
        (pet.coat.onSurface(x,y,camera)||pet.coat.hitFur(x,y,camera)||
          scissors&&pet.coat.canSnip(x,y,guideRadius(),direction,camera))){
      hover={x,y};showBlade(x,y);canvas.style.cursor='none';
    }else hideBlade();
    return;
  }
  if(drag.id!==e.pointerId)return;
  if(drag.pan){
    panX=T.MathUtils.clamp(drag.panX-(e.clientX-drag.x)/pixels,-1.25,1.25);
    panY=T.MathUtils.clamp(drag.panY+(e.clientY-drag.y)/pixels,-1.45,1.55);
    aimCamera();
  }else if(drag.rotate){
    target=drag.angle+(e.clientX-drag.x)*.012;
    pitch=T.MathUtils.clamp(drag.pitch+(e.clientY-drag.y)*.0045,.15,1.33);
    aimCamera();
  }
  else stroke(e);
};
function finish(){
  if(tool===2&&drag?.prev)pet.coat.endBrush();

  water.aim(null);drag=null;
  if(passes.length||samples.length)return;
  canvas.style.cursor='grab';
  if(!instrumentsView.animating)hideBlade();
  $('#cursor').hidden=true;stopAudio();
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(e.pointerType==='touch'||e.type==='pointercancel')pointer=null;
  if(e.pointerId!==drag?.id)return;
  if(drag.touch&&e.type==='pointerup')closeScissors(performance.now(),true);
  finish();
};
canvas.onpointerleave=()=>{pointer=null;if(!drag&&!passes.length&&!samples.length)hideBlade()};
window.addEventListener('blur',()=>{pointer=null;finish();hideBlade()});

let last=0,lastEye=0,flexing=false;
renderer.setAnimationLoop(ms=>{
  frame++;frameBudget(ms);
  closeScissors(ms);
  if(instrumentsView.animating)dirty=true;
  if(reply)response(ms);
  const eyeDt=Math.min(.05,(ms-lastEye)*.001);lastEye=ms;
  if(ready&&pet.coat.follow(camera,drag?.rotate||reply?null:pointer,eyeDt))dirty=true;
  if(!passes.length&&!samples.length&&!dirty&&!drag&&!pet?.clippings.moving&&!flexing&&!water.active&&angle===target&&ms-last*1000<40)return;
  const t=ms/1000,dt=Math.min(.05,t-last);last=t;
  if(tool===3&&source&&ms-lastShear>110)stopAudio();
  if(tool===2&&source&&ms-drag?.lastComb>95)stopAudio();
  advanceBlade(ms);
  // Holding the guard down keeps the next tuft flat without feeding new
  // hair to the teeth or generating any more clippings.
  if(tool===3&&!scissors&&drag?.prev&&!drag.rotate&&ms-drag.lastPress>=90){
    pet.coat.press(drag.prev.x,drag.prev.y,drag.ux,drag.uy,camera,drag.prev,drag.prev.strength,bladeWidth,{radius:guideRadius(),roll,guard,ux:drag.ux,uy:drag.uy});
    drag.lastPress=ms;
  }
  const growing=flexing=pet?.coat.animate(dt);
  if(!dirty&&!pet?.clippings.moving&&!drag&&!growing&&!water.active&&angle===target)return;
  dirty=false;
  if(Math.abs(target-angle)<.0002)angle=target;
  if(!passes.length&&!(tool===3&&drag&&!drag.rotate))angle+=(target-angle)*(1-Math.exp(-dt*19));
  group.rotation.y=angle;
  if(pet){
    const remaining=pet.clippings.remaining;
    if(tool===1&&drag?.jet&&!drag.rotate&&remaining){
      pet.clippings.spray(drag.jet.x,drag.jet.y,null,camera);
    }
    pet.clippings.animate(dt);
    if(drag?.prev&&!drag.rotate&&tool<=1&&ms-drag.lastWater>65){
      stroke({clientX:drag.prev.x,clientY:drag.prev.y});
    }
  }
  water.animate(t,dt,pet?.water,angle,pitch);
  pet?.coat.renderCoat(angle,pitch,camera.zoom,limited);
  room.shadows(pet,angle);
  renderer.render(scene,camera);
  if(instrumentsView.visible){
    instrumentsView.draw(renderer,ms,!!drag&&!drag.rotate);
    if(!drag&&!hover&&!passes.length&&!instrumentsView.animating)hideBlade();
  }
});
fixture('bath');
selectPet(0);
