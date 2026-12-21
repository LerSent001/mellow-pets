// Indexed by permanent guide ID, not its current draw order. Each lock
// stores two RGBA colours and the length at which its tips were painted.
// The last four bytes record the stamp coverage at each guide knot.
export const dyeStride=13;

export function dyeKit(values,count,mark){
  const ink=new Uint8Array(count*dyeStride);
  const history=[];
  let active,peaks;
  function begin(){
    active=new Map();
    peaks=new Map();
  }
  function end(){
    if(active?.size){
      const ids=Uint32Array.from(active.keys()),before=new Uint8Array(ids.length*dyeStride);
      ids.forEach((id,i)=>before.set(active.get(id),i*dyeStride));
      history.push({ids,before});
      if(history.length>8)history.shift();
    }
    active=peaks=null;
  }
  function undo(){
    end();
    const stroke=history.pop();
    if(!stroke)return;
    stroke.ids.forEach((id,i)=>{
      ink.set(stroke.before.subarray(i*dyeStride,(i+1)*dyeStride),id*dyeStride);
      mark(id);
    });
  }
  function reset(){
    active=peaks=null;history.length=0;ink.fill(0);
  }
  function paint(id,amount,mode,rgb,stamp){
    // A swipe contributes its peak coverage once, even with many input events.
    if(!active||amount<.012||amount<=(peaks.get(id)||0))return;
    const k=id*dyeStride,erase=mode==='erase',tips=mode==='tips'||mode==='heart';
    if(erase&&!ink[k+3]&&!ink[k+7]&&!active.has(id))return;
    if(!active.has(id))active.set(id,ink.slice(k,k+dyeStride));
    const prior=active.get(id);
    peaks.set(id,amount);
    if(erase){
      ink[k+3]=Math.round(prior[3]*(1-amount));
      ink[k+7]=Math.round(prior[7]*(1-amount));
    }else{
      const offset=tips?4:0,len=1-values[id*4+2];
      const oldEnd=prior[8]/255;
      const remaining=tips&&oldEnd>0?Math.min(1,Math.max(0,(len/oldEnd-.32)/.48)):1;
      const kept=(1-amount)*prior[offset+3]/255*remaining;
      const alpha=amount+kept;
      for(let c=0;c<3;c++)ink[k+offset+c]=Math.round((prior[offset+c]*kept+rgb[c]*amount)/alpha);
      ink[k+offset+3]=Math.round(255*alpha);
      if(tips){
        ink[k+8]=Math.round(255*len);
        for(let c=0;c<4;c++)ink[k+9+c]=mode==='heart'?stamp[c]:0;
      }
      else ink[k+7]=Math.round(prior[7]*(1-amount));
    }
    mark(id);
  }
  function hasColor(){
    for(let i=0;i<count;i++){
      const k=i*dyeStride;
      if(ink[k+3])return true;
      if(!ink[k+7])continue;
      const length=(1-values[i*4+2])*255/ink[k+8];
      let first=0;
      while(first<4&&!ink[k+9+first])first++;
      if(length>(first===4?.32:(first-1)/3))return true;
    }
    return false;
  }
  function save(){
    end();
    return history.length||ink.some(Boolean)?{ink,history}:null;
  }
  function restore(state){
    if(!state)return;
    ink.set(state.ink);history.push(...state.history);
  }
  return {ink,begin,end,undo,reset,paint,hasColor,save,restore,get canUndo(){return !!(history.length||active?.size)}};
}
