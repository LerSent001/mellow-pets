// Short, local CC0 recordings. See sound/SOURCES.md for the original clips.
const recordings=new Map();
let pending;
export function preloadVoices(){
  if(pending)return pending;
  const Decoder=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!Decoder)return Promise.resolve();
  let decoder;
  try{decoder=new Decoder(1,1,32000)}catch{return Promise.resolve()}
  pending=Promise.all(['cat','dog'].map(async name=>{
    try{
      const response=await fetch(new URL('./sound/'+name+'.wav',import.meta.url));
      if(!response.ok)return;
      const clip=await decoder.decodeAudioData(await response.arrayBuffer());
      if(clip.duration>0)recordings.set(name,clip);
    }catch{/* An unavailable decoder or file leaves the local synthesis path active. */}
  }));
  return pending;
}

// Fallback for a reaction before decoding finishes, or an offline asset error.
function synth(ac,cat){
  const rate=32000,duration=cat?.91:.438;
  const clip=ac.createBuffer(1,Math.round(rate*duration),rate);
  const samples=clip.getChannelData(0);
  let phase=0,prev=0,low=0;
  for(let i=0;i<samples.length;i++){
    const t=i/rate,x=t/duration,noise=2*Math.random()-1;
    if(cat){
      // Fast air onset, slow release and a slightly fluttering high band.
      low+=.79*(noise-low);
      const envelope=Math.min(1,t*21)*Math.pow(1-x,1.24)*(.83+.16*Math.sin(t*53));
      samples[i]=envelope*(low-prev)*.26;
      prev=low;
    }else{
      // A short voiced pulse, climbing and then falling in pitch.
      phase+=Math.PI*2*(240+230*Math.exp(-((x-.19)**2)/.017)-110*x+noise*32)/rate;
      const envelope=Math.min(1,t*40)*Math.exp(-x*4.3)*(1-x);
      samples[i]=envelope*(.22*Math.sin(phase)+.24*Math.sin(phase*2)+.17*Math.sin(phase*3)+.09*noise);
    }
  }
  return clip;
}

const patterns={
  cat:[[0,1,.82]],
  snow:[[0,1.23,.78],[.30,1.14,.67]],
  apricot:[[0,1,.80]]
};
export function petVoice(ac,kind){
  if(!ac||ac.state==='closed'||!patterns[kind])return ()=>{};
  if(ac.state==='suspended')ac.resume().catch(()=>{});
  preloadVoices();
  const cat=kind==='cat';
  const clip=recordings.get(cat?'cat':'dog')||synth(ac,cat);
  const bus=ac.createGain(),live=new Set();
  bus.connect(ac.destination);
  const now=ac.currentTime;
  for(const [delay,speed,level] of patterns[kind]){
    const source=ac.createBufferSource(),gain=ac.createGain();
    source.buffer=clip;source.playbackRate.value=speed;gain.gain.value=level;
    source.connect(gain);gain.connect(bus);
    live.add(source);
    source.onended=()=>{
      source.disconnect();gain.disconnect();live.delete(source);
      if(!live.size)bus.disconnect();
    };
    source.start(now+delay);
  }
  let stopped=false;
  return ()=>{
    if(stopped||!live.size)return;
    stopped=true;
    const end=ac.currentTime+.014;
    bus.gain.setValueAtTime(bus.gain.value,ac.currentTime);
    bus.gain.linearRampToValueAtTime(0,end);
    for(const source of live)source.stop(end);
  };
}
