import * as T from './vendor/three.module.min.js';
import {accessory,collections,release} from './accessories.js?v=clay1';
import {photoPets} from './photo-pets.js?v=clay1';
import {t} from './language.js?v=clay1';

export const dressIcon=`<svg class="tool bottle" viewBox="0 0 64 64" aria-hidden="true">
 <path fill="#bf395b" d="M28 30 11 50l10-1 4 8 8-24 9 24 4-9 10 1-19-21Z"/>
 <path fill="#ff7295" d="M33 23C8 2 4 10 6 31s17 7 27 2c20 13 26 11 26-10S49 10 33 23"/>
 <path fill="#df436a" d="M27 26 11 21l13 10-12 7 17-5M36 26l17-5-13 10 12 7-17-5"/>
 <circle cx="32" cy="28" r="10" fill="#e39638"/><circle cx="32" cy="27" r="8" fill="#ffda67"/>
 <path fill="#fff4d9" d="m32 21 2 4 4 1-3 3 .4 4-3.4-2-4 2 1-4-3-3 4-1Z"/></svg>`;

// Front depth & wrap of frames. Hat clip, bib and tail mounts are measured
// in each model's rest space; the final offset follows the local coat length.
const fit={
  cat:     [.969,.135,[.14,1.68,.84],[0,.925,.91],[0,1.55,-1.06],.19],
  snow:    [.96,.21,[.18,1.71,.85],[0,.914,.89],[0,1.38,-1.07],.215],
  apricot: [.945,.237,[.155,1.746,.835],[0,.947,.794],[0,1.22,-1.136],.204],
  shiba:   [.912,.185,[.126,1.716,.79],[0,.988,.786],[0,1.414,-1.035],.183],
  shaded:  [.966,.13,[.13,1.598,.82],[0,.898,.93],[0,1.326,-1.134],.186],
  lop:     [1.01,.88,[.163,1.293,.75],[.015,.548,.927],[.03,.623,-1.17],.186]
};
const areas=['eyes','head','neck','tail'];
const titles=['眼镜','蝴蝶结','领结'];
const spots=['眼睛','头上','脖子','尾巴'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function attach(pet,slot,type,index,pose){
  const {kind,mesh,coat}=pet;
  const [front,wrap,head,neck,tail,width]=fit[kind];
  const [left,right]=photoPets[kind].eyes;
  const item=accessory(type,index,wrap);
  item.name='Wear-'+areas[slot];
  const anchor=new T.Group();
  const bone=slot===3?(coat.rig.byName.Tail2||coat.rig.byName.Tail1):slot===2?null:coat.rig.byName.Head;
  if(bone){
    anchor.matrixAutoUpdate=false;
    anchor.matrix.copy(mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(bone)]);
  }
  (bone||mesh).add(anchor);
  anchor.add(item);
  let refit;
  if(!slot){
    item.position.set((left[0]+right[0])/2,(left[1]+right[1])/2,front);
    item.rotation.z=Math.atan2(right[1]-left[1],right[0]-left[0]);
    item.scale.setScalar((right[0]-left[0])/2.4);
    if(kind==='lop')item.scale.y*=.69;
  }else{
    const radius=width*[0,.94,1.12,kind==='lop'?.64:.78][slot];
    const base=new T.Vector3(...[null,head,neck,tail][slot]);
    const rest=new T.Euler(...[null,[-.53,.28,-.31],[.07,0,0],[-.19,Math.PI,.14]][slot],'YXZ');
    const normal=new T.Vector3(),up=new T.Vector3(0,1,0),centre=new T.Vector3();
    refit=()=>{
      const hit=pose.hit;
      if(hit){
        item.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(hit.n,centre,up));
        item.rotateZ(rest.z);
      }else item.rotation.copy(rest);
      normal.set(0,0,1).applyQuaternion(item.quaternion);
      item.position.copy(coat.mountPoint(hit?.id,base.clone(),normal));
      // A ribbon dragged from the chest onto an ear follows the head from
      // then on. Store just the root index, never the previous GLB's bone.
      let joint=bone;
      if(hit){
        const {skinIndex,skinWeight}=mesh.geometry.attributes;
        let best=hit.id*4;
        for(let j=best+1;j<hit.id*4+4;j++)if(skinWeight.array[j]>skinWeight.array[best])best=j;
        joint=mesh.skeleton.bones[skinIndex.array[best]];
      }
      if(anchor.parent!==(joint||mesh)){
        anchor.matrixAutoUpdate=false;
        if(joint)anchor.matrix.copy(mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(joint)]);
        else anchor.matrix.identity();
        anchor.matrixWorldNeedsUpdate=true;
        (joint||mesh).add(anchor);
      }
      item.rotateZ(-T.MathUtils.degToRad(pose.angle));
      item.scale.setScalar(radius*pose.size/100);
      coat.pin(slot,item);
    };
    refit();
  }
  return {anchor,item,type,index,refit,pose};
}
export function wardrobe(panel,change){
  const kinds=panel.querySelector('.kinds'),locations=panel.querySelector('.locations');
  const strip=panel.querySelector('.styles'),clear=panel.querySelector('.take-off');
  const previous=panel.querySelector('.prev'),next=panel.querySelector('.next');
  const saved=new Map(),mounted=new Map();
  const adjust=panel.querySelector('.adjust'),reset=adjust.querySelector('button');
  const sliders=[...adjust.querySelectorAll('input')];
  const defaults=()=>({angle:0,size:100,hit:null});
  const positions=[0,1,2];
  let pet,type=0;
  const position=()=>positions[type];
  function drop(slot){
    const old=mounted.get(slot);
    if(old){pet.coat.pin(slot,null);release(old.item);old.anchor.removeFromParent();mounted.delete(slot)}
  }
  function equip(slot,pick){
    drop(slot);
    if(pick)mounted.set(slot,attach(pet,slot,...pick));
  }
  function commit(pick){
    if(!pet||panel.inert)return;
    const slot=position();
    if(slot&&pick)pick.push(mounted.get(slot)?.pose??defaults());
    saved.get(pet.kind)[slot]=pick;
    equip(slot,pick);
    sync();change(slot,true);
  }
  function mark(button,value){button.setAttribute('aria-pressed',String(value))}
  function sync(){
    const active=mounted.get(position());
    [...kinds.children].forEach((b,i)=>mark(b,type===i));
    locations.hidden=!type;
    [...locations.children].forEach((b,i)=>{
      mark(b,i+1===position());
      b.classList.toggle('worn',mounted.has(i+1));
    });
    adjust.hidden=!type||!active;
    if(!adjust.hidden)values(active.pose);
    clear.disabled=!active;
    clear.title=t('取下')+' · '+t(spots[position()]);
    clear.setAttribute('aria-label',clear.title);
    [...strip.children].forEach((b,i)=>{
      mark(b,active?.type===type&&active.index===i);
      b.title=t(titles[type])+' '+String(i+1).padStart(2,'0');
      b.setAttribute('aria-label',b.title);
      b.firstChild.style.backgroundPosition=(i*100/(collections[type].length-1))+'% '+type*50+'%';
    });
  }
  function values(pose){
    for(const el of sliders){
      el.value=pose[el.name];
      el.nextElementSibling.value=el.value+(el.name==='size'?'%':'°');
      el.setAttribute('aria-valuetext',el.nextElementSibling.value);
      el.style.setProperty('--fill',(el.value-el.min)*100/(el.max-el.min)+'%');
    }
  }
  function alter(delta){
    const active=mounted.get(position());
    if(!active?.pose)return;
    Object.assign(active.pose,delta);
    values(active.pose);active.refit();change(position(),true,false,true);
  }
  for(const el of sliders)el.oninput=()=>alter({[el.name]:el.valueAsNumber});
  reset.onclick=()=>alter(defaults());
  function arrows(){
    previous.disabled=strip.scrollLeft<1;
    next.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
  }
  function reveal(){
    sync();
    const selected=strip.querySelector('[aria-pressed=true]');
    strip.scrollLeft=selected?selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2:0;
    arrows();
  }
  function buttons(container,labels,action){
    labels.forEach((label,i)=>{
      const b=document.createElement('button');b.innerHTML=label;
      b.onclick=()=>action(i);container.append(b);
    });
  }
  buttons(kinds,titles,i=>{type=i;reveal();change(position())});
  buttons(locations,spots.slice(1),i=>{positions[type]=i+1;reveal();change(position())});
  buttons(strip,collections[0].map(()=>'<span></span>'),i=>commit([type,i]));
  clear.onclick=()=>commit(null);
  for(const [button,d] of [[previous,-1],[next,1]])button.onclick=()=>{
    strip.scrollBy({left:d*(strip.clientWidth-32),behavior:reduced.matches?'instant':'smooth'});
  };
  strip.onscroll=arrows;
  strip.onwheel=e=>{
    if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&!e.ctrlKey){
      e.preventDefault();strip.scrollLeft+=e.deltaY;
    }
  };
  new ResizeObserver(arrows).observe(strip);
  const ray=new T.Raycaster(),inverse=new T.Matrix4(),projected=new T.Vector3();
  function aim(x,y,camera){
    pet.model.updateWorldMatrix(true,true);
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera);
  }
  function grab(x,y,camera,touch){
    if(panel.hidden||panel.inert||!mounted.size)return;
    aim(x,y,camera);
    let nearest=Infinity,slot;
    for(const [key,{item}] of mounted){
      if(!key)continue;
      const hit=ray.intersectObject(item,true)[0];
      const centre=item.getWorldPosition(projected);
      const distance=centre.distanceTo(camera.position);
      centre.project(camera);
      const dx=(centre.x+1)*innerWidth*.5-x,dy=(1-centre.y)*innerHeight*.5-y;
      if(!hit&&Math.hypot(dx,dy)>(touch?21:10))continue;
      const depth=hit?.distance??distance;
      if(depth<nearest){nearest=depth;slot=key}
    }
    if(!slot)return;
    // A clasp on the far side must not grab a turn gesture through the pet.
    if((ray.intersectObject(pet.pick,false)[0]?.distance??Infinity)<nearest-.025)return;
    const part=mounted.get(slot);
    part.item.getWorldPosition(projected).project(camera);
    type=part.type;positions[type]=slot;reveal();
    return {slot,dx:(projected.x+1)*innerWidth*.5-x,dy:(1-projected.y)*innerHeight*.5-y};
  }
  function move(handle,x,y,camera){
    aim(x+handle.dx,y+handle.dy,camera);
    const localRay=ray.ray.applyMatrix4(inverse.copy(pet.mesh.matrixWorld).invert());
    const hit=pet.coat.mountHit(localRay);
    if(!hit)return; // keep the last valid contact when dragged off the silhouette
    const part=mounted.get(handle.slot);
    part.pose.hit=hit;
    part.refit();
  }
  function refit(){for(const part of mounted.values())part.refit?.()}
  return {
    sync,refit,grab,move,
    show(active,current){
      const opened=active&&(panel.hidden||pet!==current);
      panel.hidden=!active;
      if(pet!==current){
        for(const slot of mounted.keys())drop(slot);
        pet=current;
        if(!saved.has(pet.kind))saved.set(pet.kind,[]);
        saved.get(pet.kind).forEach((pick,slot)=>equip(slot,pick));
      }else if(opened)refit();
      if(opened){reveal();change(position(),false,true)}
    },
    reset(){
      saved.set(pet.kind,[]);
      for(const slot of mounted.keys())drop(slot);
      sync();
    }
  };
}
