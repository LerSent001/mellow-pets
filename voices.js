// Short, local recordings. See sound/SOURCES.md for the original clips.
const recordings=new Map();
let pending;
export function preloadVoices(){
  if(pending)return pending;
  const Decoder=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!Decoder)return Promise.resolve();
  let decoder;
  try{decoder=new Decoder(1,1,32000)}catch{return Promise.resolve()}
  pending=Promise.all(['snip','clipper','cat-greeting','woof','pop','purr','puppy'].map(async name=>{
    try{
      const response=await fetch(new URL('./sound/'+name+'.wav?v=voice2',import.meta.url));
      if(!response.ok)return;
      const clip=await decoder.decodeAudioData(await response.arrayBuffer());
      if(clip.duration>0)recordings.set(name,clip);
    }catch{/* An unavailable decoder or file leaves the local synthesis path active. */}
  }));
  return pending;
}

// Snip peaks are 60 ms into each take, in sync with the hinge closing.
// The motor runs for the whole press, including passes over short fur.
let take=0;
export function bladeAudio(ac,shears){
  const buffer=recordings.get(shears?'snip':'clipper');
  if(!buffer)return null;
  const src=ac.createBufferSource(),volume=ac.createGain();
  src.buffer=buffer;
  src.connect(volume).connect(ac.destination);
  const t=ac.currentTime;
  if(shears){
    const duration=buffer.duration/3;
    volume.gain.value=.8;
    src.start(t,take++%3*duration,duration);
    return {stop(){src.stop()}};
  }
  src.loop=true;
  src.playbackRate.setValueAtTime(.78,t);
  src.playbackRate.linearRampToValueAtTime(1,t+.07);
  volume.gain.setValueAtTime(0,t);
  volume.gain.linearRampToValueAtTime(.14,t+.035);
  src.start();
  return {
    load(on){
      volume.gain.setTargetAtTime(on?.225:.14,ac.currentTime,.03);
      src.playbackRate.setTargetAtTime(on?.958:1,ac.currentTime,.04);
    },
    stop(){
      const now=ac.currentTime;
      volume.gain.cancelScheduledValues(now);volume.gain.setTargetAtTime(0,now,.018);
      src.playbackRate.cancelScheduledValues(now);src.playbackRate.setTargetAtTime(.67,now,.048);
      src.stop(now+.09);
    }
  };
}

// A voiced meow introduces the purring sustain. Repeated strokes enter
// directly at a breath boundary. Each dog take contains a complete woof.
const purrStart=1.9;
export function careAudio(){
  let voice,nextMeow=0,nextBark=0,take=0,releaseTimer;
  const tails=new Set();
  function stop(immediate=false){
    clearTimeout(releaseTimer);
    if(immediate){
      nextMeow=nextBark=0;
      for(const {src,gain} of tails)fade(src,gain,src.context.currentTime);
      tails.clear();
    }
    if(!voice)return;
    const {src,gain}=voice,now=src.context.currentTime;
    const remaining=voice.holdUntil-now;
    if(!immediate&&remaining>0){
      // Complete the opening syllable even on a short grooming pass.
      releaseTimer=setTimeout(()=>stop(),remaining*1000+8);
      return;
    }
    if(!immediate)tails.add(voice);
    voice=null;
    if(immediate)fade(src,gain,now);
    else{
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0,now,.085);
      src.stop(now+.43);
    }
  }
  function touch(ac,kind){
    if(kind==='lop'||!ac||document.hidden)return;
    const cat=kind==='cat'||kind==='shaded',now=ac.currentTime;
    if(!cat&&now<nextBark)return;
    const buffer=recordings.get(cat?'purr':'puppy');
    if(!buffer)return;
    // Dog barks are short one-shots. Only the purr needs a release timer.
    if(cat){
      clearTimeout(releaseTimer);
      releaseTimer=setTimeout(()=>stop(),285);
    }
    if(voice)return;
    const intro=cat&&now>=nextMeow;
    const src=ac.createBufferSource(),gain=ac.createGain();
    src.buffer=buffer;src.loop=cat;
    gain.gain.setValueAtTime(0,now);
    gain.gain.setTargetAtTime(cat?.37:.275,now,cat&&!intro?.067:.018);
    src.connect(gain).connect(ac.destination);
    const playing=voice={src,gain,holdUntil:now+(intro?.96:0)};
    src.onended=()=>{
      if(voice===playing)voice=null;
      tails.delete(playing);
      src.disconnect();gain.disconnect();
    };
    if(cat){
      src.loopStart=purrStart;
      src.loopEnd=buffer.duration;
      src.start(now,intro?0:purrStart);
      if(intro)nextMeow=now+7;
    }else{
      const duration=buffer.duration/2;
      src.start(now,(take++%2)*duration,duration);
      nextBark=now+5;
    }
  }
  return {touch,stop};
}

// One short voice and one UI tick at most. Retire the previous note gently.
const playing=new Map();
function fade(src,gain,now){
  if(gain.gain.cancelAndHoldAtTime)gain.gain.cancelAndHoldAtTime(now);
  else gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(0,now,.006);
  src.stop(now+.032);
}
export function silenceFeedback(){
  for(const {src,gain} of playing.values())fade(src,gain,src.context.currentTime);
  playing.clear();
}
export function feedback(ac,name,level=null){
  const buffer=recordings.get(name);
  if(!buffer)return;
  const tick=level!==null,ui=name==='pop',t=ac.currentTime,prior=playing.get(ui);
  if(prior){
    if(t-prior.t<(tick?.075:ui?.04:.15))return;
    fade(prior.src,prior.gain,t);
  }
  const src=ac.createBufferSource(),gain=ac.createGain();
  src.buffer=buffer;
  src.playbackRate.value=tick?1.25+.78*level:ui?1.08:name==='woof'?1.06:1;
  gain.gain.value=tick?.048:ui?.085:name==='woof'?.115:.12;
  src.connect(gain).connect(ac.destination);
  playing.set(ui,{src,gain,t});
  src.onended=()=>{
    if(playing.get(ui)?.src===src)playing.delete(ui);
    src.disconnect();gain.disconnect();
  };
  src.start();
}

// A soft air puff over a falling pitch, then a tiny glassy overtone.
// One shared envelope keeps rapid switches and the mute button quiet.
let air;
export function toolPop(ac,index){
  const t=ac.currentTime,prior=playing.get(true);
  if(prior)fade(prior.src,prior.gain,t);
  if(!air){
    air=ac.createBuffer(1,Math.ceil(ac.sampleRate*.16),ac.sampleRate);
    const samples=air.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  const level=ac.createGain(),filter=ac.createBiquadFilter();
  level.connect(ac.destination);
  level.gain.setValueAtTime(0,t);
  level.gain.linearRampToValueAtTime(.095,t+.012);
  level.gain.exponentialRampToValueAtTime(.032,t+.072);
  level.gain.exponentialRampToValueAtTime(.0001,t+.33);
  const puff=ac.createBufferSource();
  puff.buffer=air;
  filter.type='lowpass';filter.frequency.setValueAtTime(2400,t);
  filter.frequency.exponentialRampToValueAtTime(320,t+.14);
  puff.connect(filter).connect(level);puff.start(t);
  const note=[523,587,659,784,880,988,1046][index];
  function tone(at,from,to,duration,volume){
    const osc=ac.createOscillator(),env=ac.createGain();
    osc.frequency.setValueAtTime(from,at);
    osc.frequency.exponentialRampToValueAtTime(to,at+duration);
    env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime(volume,at+.007);
    env.gain.exponentialRampToValueAtTime(.001,at+duration);
    osc.connect(env).connect(level);osc.start(at);osc.stop(at+duration);
    return osc;
  }
  tone(t,330,76,.12,.8);
  const src=tone(t+.065,note*1.3,note*1.38,.24,.82);
  playing.set(true,{src,gain:level,t});
  src.onended=()=>{
    if(playing.get(true)?.src===src)playing.delete(true);
    level.disconnect();
  };
}

// Start only after a player gesture. Keep a single decoded loop and an
// independent gain so pausing the salon never interrupts a scissors sample.
export function salonMusic(){
  let ctx,buffer,loading,loop,gain,start=0,offset=0,enabled=false,motor=false,until=0,timer;
  function mix(){
    if(!gain)return;
    const now=ctx.currentTime,quiet=motor||now<until;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(quiet?.068:.235,now,quiet?.027:.35);
  }
  function play(){
    if(!enabled||document.hidden||!buffer||loop)return;
    loop=ctx.createBufferSource();
    loop.buffer=buffer;loop.loop=true;
    gain=ctx.createGain();gain.gain.value=0;
    loop.connect(gain).connect(ctx.destination);
    start=ctx.currentTime;
    loop.start(start,offset);mix();
  }
  function pause(){
    if(!loop)return;
    const now=ctx.currentTime;
    offset=(offset+now-start)%buffer.duration;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0,now,.004);
    loop.stop(now+.024);
    loop=gain=null;
  }
  document.addEventListener('visibilitychange',()=>document.hidden?pause():play());
  return {
    start(ac){
      ctx=ac;enabled=true;
      if(buffer){play();return}
      if(loading)return;
      loading=(async()=>{
        const data=typeof offlineBytes==='function'?offlineBytes('sound/afternoon.mp3'):
          await (await fetch('./sound/afternoon.mp3')).arrayBuffer();
        buffer=await ac.decodeAudioData(data);
        play();
      })().catch(()=>{loading=null});
    },
    stop(){enabled=motor=false;until=0;clearTimeout(timer);pause()},
    clip(active){if(motor!==active){motor=active;mix()}},
    snip(){
      until=ctx.currentTime+.38;mix();
      clearTimeout(timer);timer=setTimeout(()=>{until=0;mix()},405);
    }
  };
}
