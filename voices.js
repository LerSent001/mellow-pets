// Short, local recordings. See sound/SOURCES.md for the original clips.
const recordings=new Map();
let pending;
export function preloadVoices(){
  if(pending)return pending;
  const Decoder=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!Decoder)return Promise.resolve();
  let decoder;
  try{decoder=new Decoder(1,1,32000)}catch{return Promise.resolve()}
  pending=Promise.all(['snip','clipper','laowu','woof','pop'].map(async name=>{
    try{
      const response=await fetch(new URL('./sound/'+name+'.wav',import.meta.url));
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
  volume.gain.linearRampToValueAtTime(.42,t+.035);
  src.start();
  return {
    load(on){
      volume.gain.setTargetAtTime(on?.66:.42,ac.currentTime,.03);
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

// One short voice and one UI tick at most. Retire the previous note gently.
const playing=new Map();
function fade(src,gain,now){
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
