import {toolPreview} from './tool-preview.js?v=comb1';
import {maxGuard} from './guides.js?v=comb1';
import {preparePet} from './pet-loader.js?v=clay1';
import {petArrival} from './arrival.js?v=clay1';
import {wardrobe,dressIcon} from './wardrobe.js?v=clay1';
import {toolEffects} from './tool-fx.js?v=clay1';
import {t,languageSwitch} from './language.js?v=orbit1';
import {dockIcons} from './tool-icons.js?v=salon6';
import {photoPets} from './photo-pets.js?v=clay1';
import {colourPanel,sprayIcon} from './palette.js?v=clay1';
import {studio} from './studio.js?v=comb1';

import {instruments} from './instruments.js?v=comb1';
import {careAudio,salonMusic,preloadVoices,bladeAudio,feedback,silenceFeedback,toolPop} from './voices.js?v=cleared1';
import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.min.js';
import {createWater} from './water.js?v=orbit1';
import {groomable} from './coat.js?v=comb1';
import {createClippings} from './clippings.js?v=trim2';
const $=s=>document.querySelector(s);
const canvas=$('#game'), scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.1,60);
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});

const arrival=petArrival(scene,renderer);
function settleArrival(){
  if(arrival.finish())dirty=true;
}
const instrumentsView=instruments();
const preview=toolPreview($('#tool-model'));
const loader=new GLTFLoader();
// Retain the 4K source on disk. Limit decoded texture memory on high-DPI phones.
function fitTexture(tex,limit){
  if(!tex||tex.image.width<=limit)return;
  const image=document.createElement('canvas');image.width=image.height=limit;
  const ctx=image.getContext('2d');ctx.imageSmoothingQuality='high';
  ctx.drawImage(tex.image,0,0,limit,limit);
  tex.image.close?.();
  tex.image=image;tex.needsUpdate=true;
}
const water=createWater(scene);
import {pets} from './pets.js?v=salon6';
const tools=['泡泡','冲洗','梳毛','修剪','染色','生毛','装饰'];
const hints=['抹上泡泡','冲掉污渍、泡泡和落毛','','','','',''];
const icons={
  undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  restart:'M4 11a8 8 0 1 1 2.6 7M4 4v7h7',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6'
};
function icon(id,name=id){$('#'+id).innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>'}
['restart','undo'].forEach(id=>icon(id));
$('#undo-dye').innerHTML=$('#undo').innerHTML;
const palette=colourPanel($('#palette'),()=>{
  if(!ready)return;
  finish();pet.coat.undoDye();dirty=true;update();
},i=>cue('pop',i/9));
const cache=new Map();
const query=new URLSearchParams(location.search);
let pet,selected=0,tool=query.has('dress')?6:query.has('grow')?5:query.has('diy')?4:3,angle=0,target=0,sound=true,ready=false,ac,source,drag;
const dressing=wardrobe($('#wardrobe'),(slot,wearing,opening,quiet)=>{
  if(!ready)return;
  if(!opening&&!quiet)cue('pop',wearing?.76:.3);
  dirty=true;
  // Turn along the shortest arc to the fitting area. Preserve manual zoom
  // and rotation while comparing several pieces on the same side.
  if(wearing)return;
  const yaw=slot===3?Math.PI+.12:-.11;
  const delta=Math.atan2(Math.sin(yaw-angle),Math.cos(yaw-angle));
  if(Math.abs(delta)>.65||opening||pitch>.7||camera.zoom>1.5){
    target=angle+delta;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)angle=target;
    pitch=.14;
    detail();
  }
});
// Resting orientation is fixed in the salon. Only the entrance animation
// rotates the model inside this group. Grooming views orbit the entire set.
const group=new T.Group();scene.add(group);
function shadow(y,w,d,alpha){
  const img=document.createElement('canvas');img.width=img.height=256;
  const c=img.getContext('2d'),gradient=c.createRadialGradient(128,128,0,128,128,128);
  gradient.addColorStop(0,'rgba(68,38,17,1)');gradient.addColorStop(.58,'rgba(68,38,17,.72)');gradient.addColorStop(1,'rgba(68,38,17,0)');
  c.fillStyle=gradient;c.fillRect(0,0,256,256);
  const object=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(img),transparent:true,opacity:alpha,depthWrite:false}));
  object.renderOrder=-3;object.rotation.x=-Math.PI/2;object.position.y=y;scene.add(object);
}
const floorY=-.257;
let dirty=true;
const room=studio(scene,renderer,floorY,()=>{dirty=true});
shadow(.014,2.15,2.15,.68);
// Match the contact shadow to the footprint in the stationary basin.
function contactShadow(positions){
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
  plane.renderOrder=-2;plane.rotation.set(-Math.PI/2,0,0,'YXZ');plane.position.y=.022;
  return plane;
}

const homePitch=Math.atan2(2.94,6.75),distance=Math.hypot(6.75,2.94);
let pitch=homePitch,centerY=.8,span=4,pixels=170,power=0,bladeWidth=1;
let panX=0,panY=0;
function homeView(){
  const view=photoPets[pet.kind];
  target=angle=view?.yaw??0;
  pitch=view?.pitch??homePitch;
  detail();
}
function aimCamera(){
  // Pan in camera space so a sideways drag still follows the pointer
  // behind the pet. The arm stays the same length at every elevation.
  camera.rotation.set(-pitch,group.rotation.y-angle,0,'YXZ');
  camera.position.set(panX,panY,distance).applyQuaternion(camera.quaternion);
  camera.position.y+=centerY;
  camera.updateMatrixWorld();dirty=true;
}
function detail(){
  panX=panY=0;
  setZoom(1);
}
function setZoom(zoom){
  // Any close-up needs a stationary coat, including programmatic views.
  if(zoom>1)settleArrival();
  camera.zoom=zoom;
  camera.updateProjectionMatrix();
  pixels=innerHeight*camera.zoom/span;
  aimCamera();hideBlade();
  $('#task').hidden=true;
}
// Only sample continuous input. Do not interpret idle or tab pauses as
// slow GPU frames. Reduce pixel cost before dropping any editable guides.
const coarse=matchMedia('(pointer: coarse)');
let pinch=null;
let fastWindows=0,limited=false,pixelScale=1,slowFrames=0,measure=0,previousSample=0;
function frameBudget(ms){
  const dt=ms-previousSample;previousSample=ms;
  if((!drag&&!pinch)||!ready||dt>120||document.hidden){measure=slowFrames=0;return}
  if(dt>26)slowFrames++;
  if(++measure<28)return;
  // Restore resolution only after several healthy samples. A brief
  // slowdown during a switch must not leave the rest of the visit soft.
  fastWindows=slowFrames<=1?fastWindows+1:0;
  let next=pixelScale;
  // A 60 Hz display already drops to about 46 fps with eight missed
  // refreshes per window. Take a smaller first step for that case.
  if(slowFrames>=15)next=Math.max(.72,pixelScale*.86);
  else if(slowFrames>=8&&pixelScale>.85)next=Math.max(.85,pixelScale*.92);
  else if(fastWindows>=4)next=Math.min(1,pixelScale+.08);
  if(next!==pixelScale){
    pixelScale=next;limited=next<1;fastWindows=0;
    renderer.setPixelRatio(deviceRatio(innerWidth,innerHeight));dirty=true;
  }
  measure=slowFrames=0;
}
function deviceRatio(w,h){
  const phone=coarse.matches||w<760;
  return Math.min(devicePixelRatio,1.5,Math.sqrt((phone?920000:1760000)/(w*h)))*pixelScale;
}
function resize(){
  // Do not replay pending samples against a different camera after rotation.
  pinch=null;
  if(drag){finish();hideBlade()}
  if(ready){advanceBlade(0,true);hideBlade();$('#cursor').hidden=true}
  const w=innerWidth,h=innerHeight;
  // Reserve the docked controls even when changing tools to keep the pet still.
  const landscape=h<=580&&w>=480,small=w<=900&&!landscape;
  const topPad=Math.max(0,$('header').offsetTop-(landscape?8:small?16:24));
  const bottomPad=Math.max(0,h-$('footer').getBoundingClientRect().bottom-(landscape?8:small?12:16));
  const top=(landscape?56:small?120:108)+topPad;
  let bottom=156;
  if(landscape)bottom=124;
  else if(small){
    if(w<=570)bottom=h<=580?224:h<740?248:232;
    else bottom=w<=760?212:228;
  }
  if(!landscape&&w<=570)bottom+=24;
  bottom+=bottomPad;
  span=Math.max(3.02*h/Math.max(landscape?136:200,h-top-bottom),(small?3.23:3.54)*h/w);
  centerY=.726+(top-bottom)*.5*span/h;
  camera.aspect=w/h;
  pixels=h*camera.zoom/span;
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(span/(2*distance)));
  camera.updateProjectionMatrix();aimCamera();
  const ratio=deviceRatio(w,h);
  if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
  renderer.setSize(w,h);dirty=true;
}
resize();addEventListener('resize',resize);
function sprite(tool){const i=[1,2,4,5][tool];return (i%3*50)+'% '+(i>2?100:0)+'%'}
function selectTool(i){
  pinch=null;
  settleArrival();
  if(drag)finish();
  advanceBlade(0,true);
  if(!ready)return;

  tool=i;
  pet.water=i===1;water.reset(pet.coat);
  pet.coat.select(i);dirty=true;
  if(i===3)dressing.refit();
  if(i>=2&&i!==6&&!loading)pet.coat.prepare(camera);
  hideBlade();

  $('#cursor').hidden=true;
  $('#cursor').style.width='';
  $('#cursor').style.backgroundPosition=i>=4?'':sprite(i);
  $('#cursor').classList.toggle('growth',i===5);
  $('#cursor').classList.toggle('comb',i===2);
  update();
}
function update(){
  $('#task').hidden=true;
  $('#photo').disabled=!ready;
  $('#blade').hidden=$('#clip-options').hidden=tool!==3;
  $('#comb-options').hidden=tool!==2;
  $('#growth-options').hidden=tool!==5;
  $('#undo-growth').disabled=$('#undo').disabled=!pet.coat.canUndo;
  palette.show(tool===4,pet.coat.dye);
  dressing.show(tool===6,pet);
  $('#hint').textContent=t(hints[tool]);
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
// Same end stops and default as the original continuous tool controls.
// Leave more room between the longer guards for grown-out coats.
const guardHeights=[0,15,35,60,100],bladeScales=[.35,.65,1,1.3,1.6];
const lengths=['短绒','偏短','适中','偏长','长毛'];
const widths=['极窄','偏窄','标准','偏宽','极宽'];
const blades=['极短','偏短','标准','偏长','极长'];
function markLevel(input,names){
  const index=input.valueAsNumber-1;
  const label=input.closest('label');
  const caption=t(names[index]);
  label.querySelector('output').value=caption;
  input.setAttribute('aria-valuetext',t('{n} 档，{label}',{n:input.value,label:caption}));
  label.querySelectorAll('.levels span').forEach((n,i)=>n.classList.toggle('chosen',index===i));
  return index;
}
function fillTrack(input){
  input.style.setProperty('--stop',100*(input.valueAsNumber-input.min)/(input.max-input.min)+'%');
}
for(const input of document.querySelectorAll('input[type="range"]:not(.levels input)')){
  fillTrack(input);
  input.addEventListener('input',()=>fillTrack(input));
}
function profile(){
  fillTrack(tiltInput);fillTrack(dirInput);
  const tilt=tiltInput.valueAsNumber,height=guardHeights[markLevel(guardInput,lengths)];
  bladeWidth=bladeScales[markLevel(widthInput,scissors?blades:widths)];
  roll=tilt*rad;guard=maxGuard/100*height;direction=dirInput.value*rad;
  $('#tilt output').value=(tilt>0?'+':'')+tilt+'°';
  $('#direction output').value=dirInput.value+'°';
  $('#guard span').textContent=t(scissors?'刃长':'刀宽');
  widthInput.setAttribute('aria-label',t(scissors?'剪刀刃长':'刀头宽度'));
  for(const name of ['#tilt','#length','#powers'])$(name).toggleAttribute('hidden',scissors);
  for(const name of ['#direction','#flip'])$(name).toggleAttribute('hidden',!scissors);
  cutterButtons.forEach((b,i)=>b.setAttribute('aria-pressed',i===Number(scissors)));
  if(hover&&tool===3)showBlade(hover.x,hover.y);
  if(tool===3&&drag?.prev&&!drag.rotate)showBlade(drag.prev.x,drag.prev.y,drag.ux,drag.uy);
  dirty=true;
}
function projectedBlade(x,y){
  return guideRadius()*Math.cos(pet.coat.shearPose(x,y,direction,camera).yaw);
}
function showBlade(x,y,ux=0,uy=-1){
  const surface=scissors?pet.coat.shearPose(x,y,direction,camera):null;
  instrumentsView.aim({x,y,ux,uy,scissors,angle:direction,roll,width:bladeWidth,height:guard/maxGuard,radius:guideRadius(),surface});
  dirty=true;
}
function hideBlade(){
  hover=null;
  if(instrumentsView.visible){instrumentsView.hide();dirty=true}
  if(!drag)canvas.style.cursor='grab';
}
let statusText='正在准备洗护台…';
function statusMessage(message){
  statusText=message;
  $('#task').textContent=t(message,{pet:t(pets[selected][1])});
}
function info(message){
  clearTimeout(hintId);
  statusMessage(message);$('#task').hidden=false;
  hintId=setTimeout(()=>{if(ready)$('#task').hidden=true},3000);
}
function adjustAngle(delta){
  const input=scissors?dirInput:tiltInput;
  let degrees=Number(input.value)+delta;
  if(scissors)degrees=degrees>180?degrees-360:degrees< -180?degrees+360:degrees;
  input.value=degrees;profile();
  if(Math.abs(delta)<180)tickSlider(input);
}
for(const input of [tiltInput,guardInput,dirInput,widthInput])input.oninput=profile;
$('#flip').onclick=()=>adjustAngle(180);
$('#neutral').onclick=()=>{
  const inputs=scissors?[dirInput,widthInput]:[tiltInput,guardInput,widthInput];
  for(const input of inputs)input.value=input.defaultValue;
  profile();
};
cutterButtons.forEach((button,i)=>button.onclick=()=>{
  if(!ready||scissors===!!i)return;
  finish();advanceBlade(0,true);hideBlade();pet.coat.select(3);
  scissors=!!i;profile();
  const small=coarse.matches||innerWidth<=760;
  info(scissors?(small?'按住瞄准，松开下剪':'点击下剪 · Q / E 调角度'):(small?'倾斜刀头修渐层':'Q / E 调倾角 · 留长限制剪深'));
});
// Keep the focus under the mouse at its actual depth for each wheel gesture.
function depthAt(x,y){
    uv.set(2*x/innerWidth-1,1-2*y/innerHeight);
    ray.setFromCamera(uv,camera);
    pet.mesh.updateWorldMatrix(true,false);
    const hit=ray.intersectObject(pet.coat.rig.uniforms.posing.value?pet.mesh:pet.pick,false)[0];
    return hit?-hit.point.applyMatrix4(camera.matrixWorldInverse).z:distance;
}
let zoomAt=-Infinity,focusDistance=distance;
canvas.addEventListener('wheel',e=>{
  if(!ready||e.metaKey)return;
  settleArrival();
  e.preventDefault();
  if(drag||pinch||!e.deltaY)return;
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
  const old=camera.zoom;
  const zoom=T.MathUtils.clamp(old*Math.exp(-delta*(e.ctrlKey?.009:.0022)),1,4);
  if(zoom===old)return;
  advanceBlade(0,true);
  if(zoom===1){detail();return}
  if(e.timeStamp-zoomAt>220||old===1){
    focusDistance=depthAt(e.clientX,e.clientY);
  }
  zoomAt=e.timeStamp;
  const offset=(1/old-1/zoom)*span/innerHeight*focusDistance/distance;
  const bound=Math.min(1,(zoom-1)*2);
  panX=T.MathUtils.clamp(panX+(e.clientX-innerWidth*.5)*offset,-1.25*bound,1.25*bound);
  panY=T.MathUtils.clamp(panY+(innerHeight*.5-e.clientY)*offset,-1.45*bound,1.55*bound);
  setZoom(zoom);
},{passive:false});
window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('#confirm').open&&camera.zoom!==1&&!drag){detail();return}
  if(!ready||tool!==3||e.metaKey||e.ctrlKey||e.altKey||$('#confirm').open||!$('#language-list').hidden)return;
  if(e.code==='KeyQ'||e.code==='KeyE'){e.preventDefault();adjustAngle(e.code==='KeyQ'?-5:5)}
});
profile();

$('#undo').onclick=()=>{
  if(!ready)return;
  finish();advanceBlade(0,true);pet.coat.undo();dressing.refit();dirty=true;update();
};
$('#undo-growth').innerHTML=$('#undo').innerHTML;
$('#undo-growth').onclick=$('#undo').onclick;
preloadVoices();
let introShown=false;
// Keep only the current and most recently visited simulations. A dormant
// pet needs its edits and undo records, not its full physics and GPU buffers.
const savedPets=new Map();
let loading;
function parkPrevious(){
  for(const [i,old] of cache){
    if(old===pet)continue;
    savedPets.set(i,{coat:old.coat.save(),clippings:old.clippings.save()});
    old.coat.dispose();
    old.shadow.material.map.dispose();
    old.shadow.material.dispose();
    old.shadow.geometry.dispose();
    cache.delete(i);
  }
}
async function modelBytes(id,signal){
  const path='models/rigged/'+id+'.glb';
  // The standalone build supplies an in-memory asset reader.
  if(typeof offlineBytes==='function')return offlineBytes(path);
  const response=await fetch(path+'?v=salon6',{signal,cache:'force-cache'});
  if(!response.ok)throw Error('Model '+id+': HTTP '+response.status);
  return response.arrayBuffer();
}
async function createPet(i,signal){
  const [id,name]=pets[i];
  const bytes=await modelBytes(id,signal);
  if(signal.aborted)return;
  parkPrevious();
  const {scene:model}=await loader.parseAsync(bytes,'');
  let mesh;model.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
  if(signal.aborted){mesh.material.map.image.close?.();return}
  mesh.castShadow=true;
  const surface=mesh.geometry;
  const texture=mesh.material.map;
  const limit=coarse.matches||innerWidth<760?1536:2048;
  let map;
  const data=await preparePet(mesh,id,limit,signal,({pixels,side})=>{
    const prepared=new T.DataTexture(new Uint8Array(pixels),side,side);
    for(const k of ['colorSpace','flipY','wrapS','wrapT','magFilter','minFilter','generateMipmaps'])
      prepared[k]=texture[k];
    prepared.needsUpdate=true;
    renderer.initTexture(prepared);
    map=prepared;
  });
  if(signal.aborted){map?.dispose();texture.image.close?.();return}
  if(map){
    texture.image.close?.();
    mesh.material.map=map;
  }else fitTexture(texture,limit);
  const clippings=createClippings(mesh,id,data.rgb);
  const coat=groomable(mesh,id,clippings,renderer,data.guides);
  const saved=savedPets.get(i);
  if(saved){
    coat.restore(saved.coat);clippings.restore(saved.clippings);
    savedPets.delete(i);
  }
  const pick=new T.Mesh(surface,mesh.material);
  pick.matrixAutoUpdate=false;pick.matrixWorld=mesh.matrixWorld;
  const shadow=contactShadow(surface.attributes.position.array);
  const current={kind:id,model,shadow,mesh,pick,name,coat,clippings,water:false};
  cache.set(i,current);
  return current;
}
async function selectPet(i){
  if(i===selected&&(ready||loading))return;
  settleArrival();
  comfort.stop(true);
  pinch=null;
  const previous=pet;
  pointer=null;
  $('#cursor').hidden=true;
  if(drag)finish();
  advanceBlade(0,true);
  hideBlade();
  loading?.abort();
  const request=loading=new AbortController();
  selected=i;ready=false;$('#wardrobe').inert=true;
  $('#photo').disabled=true;
  clearTimeout(hintId);
  // Avoid a flash of loading text on cache hits.
  $('#task').hidden=!!pet;
  if(pet)hintId=setTimeout(()=>{if(loading===request)$('#task').hidden=false},450);
  [...$('#pets').children].forEach((b,n)=>b.classList.toggle('arriving',n===i));
  $('#pets').setAttribute('aria-busy','true');
  statusMessage('正在接{pet}过来…');
  arrival.depart(previous);
  try{
    const current=cache.get(i)??await createPet(i,request.signal);
    if(request.signal.aborted)return;
    settleArrival();
    if(current!==pet){
      group.clear();
      if(pet)scene.remove(pet.clippings.group);
      pet=current;group.add(pet.model,pet.shadow);
      scene.add(pet.clippings.group);
      // Breed-specific resting poses must not steer the room on a swap.
      const orbitYaw=group.rotation.y-angle;
      group.rotation.y=photoPets[pet.kind].yaw;
      if(previous){
        target=angle=group.rotation.y-orbitYaw;
        aimCamera();
      }else homeView();
    }
    clearTimeout(hintId);
    ready=true;selectTool(tool);
    if(previous&&previous!==pet){
      // Start and land on the requested fitting side. Do not run the
      // wardrobe camera turn and the entrance in opposite directions.
      angle=target;aimCamera();
      arrival.start(pet);
    }
    if(!introShown){
      introShown=true;
      info(tool===6?'拖动结饰调整位置 · 拖空白处转视角':tool===5?'按住喷雾，停留越久毛越长':tool===4?'先染毛尖，剪短后露出底色':(coarse.matches||innerWidth<=900)?'拖空白处转视角 · 双指缩放和移动':'拖空白处转视角 · 滚轮缩放 · Q / E 调角度');
    }
  }catch(e){
    if(request.signal.aborted)return;
    console.error(e);
    settleArrival();
    // A failed download must not lock the player out of the previous pet.
    if(pet){
      selected=pets.findIndex(([id])=>id===pet.kind);
      ready=true;update();
    }
    info('加载失败，点击头像重试');
  }finally{
    if(loading===request){
      $('#wardrobe').inert=false;
      $('#pets').children[i].classList.remove('arriving');
      loading=null;
      $('#pets').removeAttribute('aria-busy');
    }
  }
}
for(const [i,[id,name,breed]] of pets.entries()){
  const b=document.createElement('button');b.title=breed;b.setAttribute('aria-label',name+' · '+breed);
  b.innerHTML='<span class="face" style="background-image:url(art/'+id+'.jpg?v=front)"></span><span class="name">'+name+'</span>';
  b.onclick=()=>selectPet(i);$('#pets').append(b);
}
const switchTool=toolEffects($('#tools'));
tools.forEach((label,i)=>{
  const b=document.createElement('button');
  const artwork=i===6?dressIcon:dockIcons[i]??(i===4?sprayIcon:$('#growth-icon').innerHTML);
  b.innerHTML=artwork+label;
  b.onclick=()=>{
    if(!ready)return;
    if(audioReady())toolPop(ac,i);
    selectTool(i);
    switchTool(b,i);
  };
  $('#tools').append(b);
});
const music=salonMusic(),comfort=careAudio();
const soundKey='mellow-pets.sound';
try{sound=localStorage.getItem(soundKey)!=='off'}catch{/* Session only. */}
function showSound(){
  icon('sound',sound?'sound':'mute');
  $('#sound').setAttribute('aria-pressed',String(sound));
}
showSound();
// Initialising the system audio device can take longer than a full pet
// switch. Do this once during startup. Only a gesture may start playback.
if(sound&&window.AudioContext){
  try{ac=new AudioContext()}catch{/* Retry in the first user gesture. */}
}
$('#sound').onclick=()=>{
  sound=!sound;
  showSound();
  try{localStorage.setItem(soundKey,sound?'on':'off')}catch{/* Session only. */}
  if(!sound){comfort.stop(true);music.stop();stopAudio();snipping?.stop();silenceFeedback()}
  else audioReady();
};
// Snapshot only the WebGL layers. The tool overlay is drawn in a later pass.
const print=$('#print');
let printTimer,printURL;
document.addEventListener('visibilitychange',()=>{if(document.hidden){interruptGesture();settleArrival()}});
document.addEventListener('pointerdown',e=>{
  if(e.target.closest('footer,#restart'))settleArrival();
  if(printURL&&!print.contains(e.target))retirePrint();
},true);
function retirePrint(){
  clearTimeout(printTimer);print.hidden=true;
  if(printURL)URL.revokeObjectURL(printURL);
  printURL=null;
}
$('#photo').onclick=()=>{
  if(!ready||drag||pinch)return;
  settleArrival();
  advanceBlade(0,true);hideBlade();
  pet.coat.renderCoat(angle,pitch,camera.zoom,false);
  room.shadows(pet,arrival.active);room.focus(camera);
  renderer.render(scene,camera);
  const label=pet.name,filename=t(label)+'-'+Date.now()+'.png';
  canvas.toBlob(blob=>{
    if(!blob){info('快照生成失败，请重试');return}
    retirePrint();
    printURL=URL.createObjectURL(blob);
    print.href=printURL;print.download=filename;
    print.querySelector('img').src=printURL;
    print.dataset.pet=label;
    print.querySelector('span').textContent=t(label);
    print.hidden=false;
    print.click();
    printTimer=setTimeout(retirePrint,5200);
  },'image/png');
  dirty=true;
};
$('#restart').onclick=()=>{
  if(!ready)return;
  $('#question').textContent=t('重新造型 · {pet}？',{pet:t(pet.name)});
  $('#explain').textContent=t('会恢复原来的毛色、毛长和毛流，取下装饰并清空盆里的落毛。');
  $('#confirm').returnValue='no';
  $('#confirm').showModal();
};
$('#confirm').onclose=()=>{if($('#confirm').returnValue==='yes'){passes.length=samples.length=0;finish();dressing.reset();pet.coat.reset();pet.clippings.reset();pet.water=false;homeView();selectTool(tool)}};
function audioReady(){
  if(!sound||!window.AudioContext)return false;
  try{
    ac??=new AudioContext();
    if(ac.state==='suspended')ac.resume().catch(()=>{});
    music.start(ac);
    return true;
  }catch{return false}
}
function cue(name,level=null){
  if(!audioReady())return;
  feedback(ac,name,level);
}
let lastGreeting=-Infinity;
function greetPet(){
  lastGreeting=performance.now();
  const id=pets[selected][0];
  if(id!=='lop')cue(id==='cat'||id==='shaded'?'cat-greeting':'woof');
}
function tickSlider(input){
  cue('pop',(input.valueAsNumber-input.min)/(input.max-input.min));
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button||button.disabled||button.closest('#tools,.swatches,.fitting,.styles'))return;
  if(button.parentElement===$('#pets')){
    greetPet();
  }else cue('pop');
});
document.addEventListener('input',e=>{
  if(e.target.type==='range')tickSlider(e.target);
});
let noise;
function startAudio(){
  if(source||!audioReady())return;
  const buf=noise??ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
  if(!noise){
    noise=buf;
    const channel=buf.getChannelData(0);
    for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1;
  }
  const filter=ac.createBiquadFilter(),vol=ac.createGain();
  filter.type='bandpass';filter.frequency.value=[970,4300,1100,155,6200,3300][tool];
  filter.Q.value=.65;vol.gain.value=tool===2?.024:tool===5?.045:.075;
  source=ac.createBufferSource();source.buffer=buf;source.loop=true;
  source.connect(filter).connect(vol).connect(ac.destination);source.start();
}
function stopAudio(){music.clip(false);source?.stop();source=null}
function cursor(e){
  const el=$('#cursor');el.hidden=false;
  el.style.left=e.clientX+'px';el.style.top=e.clientY+'px';
}
const ray=new T.Raycaster(),uv=new T.Vector2();
const cameraBack=new T.Vector3();
const waterLine=new T.Plane(new T.Vector3(0,1,0),-.038);

function rinse(x,y,hit){
  const previous=drag.jet;
  const blocker=pet.coat.skinAt(x,y);
  const pile=!hit&&!Number.isFinite(blocker)&&pet.clippings.spray(x,y,previous,camera,pet.coat.skinAt);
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
  // A gap between wash particles still has a solid body in front of
  // the basin. Stop the stream on that surface, even over bare skin.
  if(Number.isFinite(blocker)){
    const limit=blocker/(-ray.ray.direction.dot(cameraBack.setFromMatrixColumn(camera.matrixWorld,2)))-.055;
    if(!aim||camera.position.distanceTo(aim)>limit){
      aim=ray.ray.at(limit,new T.Vector3());onPet=true;
    }
  }
  if(!aim&&floor&&Math.hypot(floor.x,floor.z)<1.15)aim=floor;
  if(!aim&&pile)aim=pile;
  if(!aim&&surface){aim=surface;onPet=true}
  drag.onPet=onPet;
  if(!aim){water.aim(null);drag.jet=null;return false}
  aim.y=Math.max(aim.y,.038);
  drag.jet=onPet?null:{x,y};
  pet.water=true;
  water.aim(aim,onPet,hit?.freed>1,camera);
  canvas.style.cursor='none';
  startAudio();return true;
}
// Coalesce near-collinear samples from high-rate mice and pens. Timestamp
// and pressure belong to the input, never to the number of rendered frames.
const passes=[],samples=[];
let frame=0,lastShear=-Infinity,strokeID=0;
let snipping;
function bladeStart(shears){
  if(!audioReady())return;
  if(shears){music.snip();snipping=bladeAudio(ac,true)}
  else {music.clip(true);source??=bladeAudio(ac,false)}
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
  instrumentsView.close(ms);bladeStart(true);
  samples.push({x,y,scissors:true,radius:projectedBlade(x,y),angle:direction,stroke:drag.stroke});
}
function pushClipper(e){
  const x=e.clientX,y=e.clientY,prev=drag.prev,now=e.timeStamp||performance.now();
  const dx=x-(prev?.x??x),dy=y-(prev?.y??y),dist=Math.hypot(dx,dy);
  if(prev&&dist<.55)return true;
  if(!prev){
    drag.ux=0;drag.uy=-1;
    bladeStart(false);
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
      if(drag?.stroke===p.stroke&&drag.prev){p.x=drag.prev.x;p.y=drag.prev.y;p.angle=direction;p.radius=projectedBlade(p.x,p.y)}
    }
    removed+=pet.coat.apply(p.x,p.y,3,p.prev,camera,p).removed;
  }
  if(removed){
    if(!flush&&!scissors){source?.load?.(true);lastShear=ms}
    $('#undo').disabled=false;
  }
  if(flush||(!passes.length&&(!drag||drag.rotate))){
    pet.coat.endTrim();dressing.refit();
    $('#cursor').hidden=true;
    canvas.style.cursor=drag?.rotate?'grabbing':'grab';
    if(flush)stopAudio();
    if(!hover&&!instrumentsView.animating)hideBlade();
  }
  dirty=true;
}
const combSize=$('#comb-options input');
function combRadius(){return Math.max(8,pixels*Number(combSize.value)*.01)}
function aimComb(e,angle=-.56){
  const radius=combRadius();
  $('#cursor').style.setProperty('--comb-diameter',2*radius+'px');
  cursor(e);canvas.style.cursor='none';
  if(!drag)hover={x:e.clientX,y:e.clientY};
  instrumentsView.aim({x:e.clientX,y:e.clientY,brush:true,radius:T.MathUtils.clamp(radius,16,52),angle});
  dirty=true;
}
const nozzleSize=$('#growth-options input');
function growthRadius(){return Math.max(9,pixels*Number(nozzleSize.value)*.01)}
function aimGrowth(e){
  $('#cursor').style.width=growthRadius()*2+'px';
  cursor(e);canvas.style.cursor='none';
}
function advanceGrowth(flush=false){
  if(tool!==5||!drag?.prev)return;
  const now=performance.now(),elapsed=(now-drag.growTime)*.001;
  if(!flush&&elapsed<.024)return;
  drag.growTime=now;
  pet.coat.grow(drag.prev.x,drag.prev.y,growthRadius(),Math.min(.2,elapsed));
  $('#undo-growth').disabled=!pet.coat.canUndo;
  dirty=true;
}
function stroke(e){
  dirty=true;
  if(tool===3)return scissors?snip(e):pushClipper(e);
  const prev=drag.prev;
  if(tool===5){
    drag.prev={x:e.clientX,y:e.clientY};
    aimGrowth(e);
    if(!prev){
      drag.growTime=performance.now()-60;
      $('#cursor').classList.add('mist');
      advanceGrowth();startAudio();
    }
    return true;
  }
  if(tool===4){
    const x=e.clientX,y=e.clientY;
    const distance=prev?Math.hypot(x-prev.x,y-prev.y):0;
    const steps=palette.segments(pixels,distance);
    palette.aim(pixels);cursor(e);canvas.style.cursor='none';
    let brush;
    for(let i=1;i<=steps;i++){
      brush=palette.brush(pixels,distance/steps);
      const px=i===steps?x:prev.x+(x-prev.x)*i/steps;
      const py=i===steps?y:prev.y+(y-prev.y)*i/steps;
      drag.prev=pet.coat.colourStroke(px,py,drag.prev,camera,brush);
    }
    if(drag.prev.touched&&brush.mode!=='erase'){
      startAudio();drag.lastSpray=performance.now();
      if(brush.mode!=='heart')$('#cursor').classList.add('colour-mist');
    }
    $('#undo-dye').disabled=!pet.coat.dye.canUndo;
    return;
  }
  const hit=pet.coat.apply(e.clientX,e.clientY,tool,prev,camera,tool===2?{radius:combRadius()}:null);
  drag.prev=hit;drag.lastWater=performance.now();
  if(tool===2){
    if(prev){
      const dx=hit.x-prev.x,dy=hit.y-prev.y;
      // Pivot around the bristles, with the handle trailing the stroke.
      const turn=66*dx/Math.max(2,Math.hypot(dx,dy))-18;
      drag.turn=(drag.turn??0)*.64+.36*turn;
    }
    aimComb(e,-(drag.turn??-30)*Math.PI/180);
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
  if(tool===3&&scissors&&pet.coat.canSnip(x,y,projectedBlade(x,y),direction,camera))return true;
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
// Commit taps on release and strokes on movement. A second contact can
// then claim the camera without putting a cut or a spray dot under it.
function startTouch(){
  if(!drag?.pending)return;
  clearTimeout(drag.delay);
  const e=drag.pending;
  drag.pending=null;
  stroke(e);
}
function startPinch(e){
  const a={id:drag.id,x:drag.lastX??drag.x,y:drag.lastY??drag.y};
  const b={id:e.pointerId,x:e.clientX,y:e.clientY};
  finish();advanceBlade(0,true);hideBlade();pointer=null;
  target=angle;
  canvas.setPointerCapture(b.id);
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
  pinch={a,b,x,y,panX,panY,zoom:camera.zoom,scale:span/innerHeight*depthAt(x,y)/distance,
    gap:Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))};
}
function movePinch(e){
  const {a,b,x,y,zoom,gap,scale}=pinch;
  const point=e.pointerId===a.id?a:e.pointerId===b.id?b:null;
  if(!point)return;
  point.x=e.clientX;point.y=e.clientY;
  const next=T.MathUtils.clamp(zoom*Math.hypot(a.x-b.x,a.y-b.y)/gap,1,4);
  const bound=Math.min(1,(next-1)*2);
  // Keep the original surface point under the midpoint, including when
  // spreading both fingers and panning at the same time.
  const dx=(x-innerWidth/2)/zoom-(a.x+b.x-innerWidth)/(2*next);
  const dy=(y-innerHeight/2)/zoom-(a.y+b.y-innerHeight)/(2*next);
  panX=T.MathUtils.clamp(pinch.panX+dx*scale,-1.25*bound,1.25*bound);
  panY=T.MathUtils.clamp(pinch.panY-dy*scale,-1.45*bound,1.55*bound);
  setZoom(next);
}
canvas.onpointerdown=e=>{
  if(!ready||pinch)return;
  if(drag?.touch&&e.pointerType==='touch'&&drag.id!==e.pointerId)return startPinch(e);
  if(drag||!e.isPrimary)return;
  track(e);
  settleArrival();
  audioReady();
  $('#task').hidden=true;
  if(passes.length||samples.length)advanceBlade(0,true);
  hideBlade();
  const rotate=tool===6||e.button===2||!onWorkSurface(e.clientX,e.clientY);
  // Hold the displayed angle fixed during a grooming stroke.
  target=angle;
  const pan=camera.zoom!==1&&(e.button===2||e.shiftKey);
  drag={id:e.pointerId,tapStart:e.timeStamp,touch:e.pointerType==='touch',x:e.clientX,y:e.clientY,pitch,angle,pan,panX,panY,rotate:pan||rotate,prev:null};
  canvas.setPointerCapture(e.pointerId);
  if(tool===6&&e.button===0&&!pan){
    drag.clasp=dressing.grab(drag.x,drag.y,camera,drag.touch);
  }
  if(drag.rotate){canvas.style.cursor='grabbing';$('#cursor').hidden=true}
  else if(drag.touch){
    drag.pending=e;
    drag.delay=setTimeout(startTouch,105);
  }else {stroke(e);closeScissors(performance.now())}
};
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointermove=e=>{
  if(pinch)return movePinch(e);
  if(e.pointerType==='touch'&&e.pointerId!==drag?.id)return;
  if(e.pointerType!=='touch'||drag)track(e);
  if(!ready)return;
  if(!drag){
    if(arrival.active||passes.length||samples.length)return;
    const x=e.clientX,y=e.clientY;
    if(tool===2&&e.pointerType!=='touch')return aimComb(e);
    if(tool===5&&e.pointerType!=='touch')return aimGrowth(e);
    if(tool===4&&e.pointerType!=='touch'){
      palette.aim(pixels);cursor(e);canvas.style.cursor='none';return;
    }
    if(tool===3&&e.pointerType!=='touch'&&
        (pet.coat.onSurface(x,y,camera)||pet.coat.hitFur(x,y,camera)||
          scissors&&pet.coat.canSnip(x,y,projectedBlade(x,y),direction,camera))){
      hover={x,y};showBlade(x,y);canvas.style.cursor='none';
    }else hideBlade();
    return;
  }
  if(drag.id!==e.pointerId)return;
  // Pointer capture keeps delivering samples even over the dock and outside
  // the window. Stop the stroke there instead of shaving behind a panel.
  if(!drag.rotate&&document.elementFromPoint(e.clientX,e.clientY)!==canvas){
    finish();advanceBlade(0,true);hideBlade();return;
  }
  drag.lastX=e.clientX;drag.lastY=e.clientY;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.tapStart=-Infinity;
  if(drag.pending){
    if(drag.tapStart!==-Infinity)return;
    startTouch();
  }
  if(drag.clasp){
    if(drag.tapStart===-Infinity&&document.elementFromPoint(e.clientX,e.clientY)===canvas){
      dressing.move(drag.clasp,e.clientX,e.clientY,camera);dirty=true;
    }
    return;
  }
  if(drag.pan){
    panX=T.MathUtils.clamp(drag.panX-(e.clientX-drag.x)/pixels,-1.25,1.25);
    panY=T.MathUtils.clamp(drag.panY+(e.clientY-drag.y)/pixels,-1.45,1.55);
    aimCamera();
  }else if(drag.rotate){
    target=drag.angle+(e.clientX-drag.x)*.012;
    pitch=T.MathUtils.clamp(drag.pitch+(e.clientY-drag.y)*.0045,.10,1.33);
    aimCamera();
  }
  else stroke(e);
};
function finish(){
  if(drag?.pending)clearTimeout(drag.delay);
  if(tool===5&&drag?.prev){
    advanceGrowth(true);pet.coat.endGrowth();
    $('#cursor').classList.remove('mist');
  }
  if(tool===4&&drag?.prev){
    pet.coat.dye.end();$('#cursor').classList.remove('colour-mist');
  }
  if(tool===2&&drag?.prev)pet.coat.endBrush();
  if(tool===3&&drag?.prev){
    stopAudio();
    if(!passes.length&&!samples.length)pet.coat.endTrim();
  }

  if(drag?.prev&&[2,3,5].includes(tool))dressing.refit();
  water.aim(null);drag=null;
  if(passes.length||samples.length)return;
  canvas.style.cursor='grab';
  if(!instrumentsView.animating)hideBlade();
  $('#cursor').hidden=true;stopAudio();
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(e.pointerType==='touch'||e.type==='pointercancel')pointer=null;
  if(pinch&&(e.pointerId===pinch.a.id||e.pointerId===pinch.b.id)){
    pinch=null;return;
  }
  if(e.pointerId!==drag?.id)return;
  if(e.type==='pointerup')startTouch();
  // Short taps greet the pet. Keep sustained passes, basin taps and turns quiet.
  if(e.type==='pointerup'&&!drag.rotate&&drag.prev&&e.timeStamp-drag.tapStart<225&&
    Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=6&&performance.now()-lastGreeting>1350&&
    (tool!==3||!scissors||pet.coat.onSurface(drag.x,drag.y,camera)))greetPet();
  if(drag.touch&&e.type==='pointerup')closeScissors(performance.now(),true);
  finish();
};
canvas.onpointerleave=()=>{pointer=null;if((tool===2||tool>=4)&&!drag)$('#cursor').hidden=true;if(!drag&&!passes.length&&!samples.length)hideBlade()};
function interruptGesture(){
  pinch=null;pointer=null;comfort.stop(true);finish();hideBlade();
}
window.addEventListener('blur',interruptGesture);
// Mobile browsers can evict a background tab's WebGL buffers. Three
// restores resources on demand, but the salon also caches the camera.
canvas.addEventListener('webglcontextlost',interruptGesture);
canvas.addEventListener('webglcontextrestored',()=>{
  room.invalidate();
  renderer.shadowMap.needsUpdate=true;
  dirty=true;
});

// Transparent hair batches are sorted and culled in pet space. Account
// for the entrance as well as the player's independent turntable.
const viewDirection=new T.Vector3(),inverseTurn=new T.Quaternion();
function renderCoat(){
  if(!pet)return;
  if(!arrival.active)return pet.coat.renderCoat(angle,pitch,camera.zoom,limited);
  const c=Math.cos(pitch);
  viewDirection.set(-Math.sin(angle)*c,Math.sin(pitch),Math.cos(angle)*c)
    .applyQuaternion(inverseTurn.copy(pet.model.quaternion).invert());
  const {x,y,z}=viewDirection;
  pet.coat.renderCoat(Math.atan2(-x,z),Math.asin(y),camera.zoom,limited);
}

// Check contact at a low rate and reuse the picking data. A tap keeps
// its short greeting, and the shower can run over the empty basin silently.
function careContact(ms){
  if(!sound||!ac||!ready||!drag?.prev||drag.rotate||tool===6||pet.kind==='lop')return;
  if(ms-drag.tapStart<225||ms-drag.lastCheck<88)return;
  drag.lastCheck=ms;
  const {x,y}=drag.prev;
  if(tool===1&&!drag.onPet)return;
  if(tool>=2&&!pet.coat.onSurface(x,y,camera)&&!pet.coat.hitFur(x,y,camera))return;
  comfort.touch(ac,pet.kind);
}
let last=0,lastEye=0,flexing=false;
renderer.setAnimationLoop(ms=>{
  frame++;frameBudget(ms);
  closeScissors(ms);
  careContact(ms);
  if(arrival.tick(ms)||instrumentsView.animating)dirty=true;
  const eyeDt=Math.min(.05,(ms-lastEye)*.001);lastEye=ms;
  if(ready&&pet.coat.follow(camera,drag?.rotate||arrival.active?null:pointer,eyeDt))dirty=true;
  if(!passes.length&&!samples.length&&!dirty&&!drag&&!pet?.clippings.moving&&!flexing&&!water.active&&angle===target&&ms-last*1000<40)return;
  const t=ms/1000,dt=Math.min(.05,t-last);last=t;
  if(tool===4&&source&&ms-drag?.lastSpray>115)stopAudio();
  if(tool===3&&source&&ms-lastShear>110&&lastShear!==-Infinity){
    source.load?.(false);lastShear=-Infinity;
  }
  if(tool===2&&source&&ms-drag?.lastComb>95)stopAudio();
  advanceGrowth();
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
  const previousAngle=angle;
  if(Math.abs(target-angle)<.0002)angle=target;
  if(!passes.length&&!(tool===3&&drag&&!drag.rotate))angle+=(target-angle)*(1-Math.exp(-dt*19));
  if(previousAngle!==angle)aimCamera();
  if(pet){
    const remaining=pet.clippings.remaining;
    if(tool===1&&drag?.jet&&!drag.rotate&&remaining){
      pet.clippings.spray(drag.jet.x,drag.jet.y,null,camera,pet.coat.skinAt);
    }
    pet.clippings.animate(dt);
    if(drag?.prev&&!drag.rotate&&tool<=1&&ms-drag.lastWater>65){
      stroke({clientX:drag.prev.x,clientY:drag.prev.y});
    }
  }
  water.animate(t,dt,pet?.water,group.rotation.y);
  renderCoat();
  room.shadows(pet,arrival.active);
  room.focus(camera);
  if(tool===3)preview(renderer,scissors,bladeWidth,roll,guard,direction);
  renderer.render(scene,camera);
  if(instrumentsView.visible){
    instrumentsView.draw(renderer,ms,!!drag&&!drag.rotate,camera,pet.coat);
    if(!drag&&!hover&&!passes.length&&!instrumentsView.animating)hideBlade();
  }
});
languageSwitch(()=>{
  [...$('#pets').children].forEach((button,i)=>{
    const [,name,breed]=pets[i];
    button.setAttribute('aria-label',t(name)+' · '+t(breed));
  });
  dressing.sync();
  statusMessage(statusText);
  $('#hint').textContent=t(hints[tool]);
  if(!print.hidden)print.querySelector('span').textContent=t(print.dataset.pet);
  profile();
});
selectPet(Math.max(0,pets.findIndex(([id])=>id===query.get('pet'))));
