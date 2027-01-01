// Every sound is made here, from scratch. There are no audio files to load.
// Small things sound small: a tick is a tap on wood, a deposit is a coin, and
// reaching a camp is the only one that sings.
let ac=null
function tone(c,t,{f=440,to=f,len=.1,type='sine',gain=.2,attack=.003}) {
  const o=c.createOscillator(),g=c.createGain()
  o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+len)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+len)
  o.connect(g).connect(c.destination);o.start(t);o.stop(t+len+.02)
}
function knock(c,t,{f=1800,len=.03,gain=.25,q=2}) {
  const b=c.createBuffer(1,Math.ceil(c.sampleRate*len),c.sampleRate),d=b.getChannelData(0)
  for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3
  const s=c.createBufferSource(),p=c.createBiquadFilter(),g=c.createGain()
  s.buffer=b;p.type='bandpass';p.frequency.value=f;p.Q.value=q;g.gain.value=gain
  s.connect(p).connect(g).connect(c.destination);s.start(t)
}
const voices={
  key:(c,t)=>{knock(c,t,{f:2400,len:.018,gain:.3});tone(c,t,{f:190,to:120,len:.045,gain:.12})},
  tick:(c,t)=>{knock(c,t,{f:1500,len:.03,gain:.5,q:3});tone(c,t,{f:520,to:390,len:.09,type:'triangle',gain:.2})},
  untick:(c,t)=>{knock(c,t,{f:700,len:.03,gain:.35});tone(c,t,{f:300,to:210,len:.08,type:'triangle',gain:.14})},
  // Pulling up the ridge climbs in pitch with the amount.
  notch:(c,t,n=0)=>{knock(c,t,{f:3000,len:.012,gain:.2});tone(c,t,{f:330*2**(Math.min(24,n)/12),len:.05,type:'triangle',gain:.09})},
  coin:(c,t)=>{for(const [d,f] of [[0,1976],[.07,2637]])for(const h of [1,2.76])tone(c,t+d,{f:f*h,len:h===1?.42:.16,gain:h===1?.11:.04})},
  done:(c,t)=>[523,659,784].forEach((f,i)=>tone(c,t+i*.075,{f,len:.34,type:'triangle',gain:.15})),
  camp:(c,t)=>{[392,494,587,784,988].forEach((f,i)=>{tone(c,t+i*.11,{f,len:1.1-i*.08,type:'triangle',gain:.13});tone(c,t+i*.11,{f:f*2.001,len:.5,gain:.035})});knock(c,t,{f:160,len:.2,gain:.5,q:1})},
  slide:(c,t)=>knock(c,t,{f:900,len:.07,gain:.16,q:.7}),
  undo:(c,t)=>tone(c,t,{f:620,to:310,len:.16,type:'triangle',gain:.14})
}
export const schedule=(c,t,name,n)=>voices[name]?.(c,t,n)
export function play(on,name,n) {
  self.__sounds?.push([performance.now(),name,n])
  if(!on)return
  try {
    ac??=new (self.AudioContext||self.webkitAudioContext)()
    if(ac.state!=='running')ac.resume()
    schedule(ac,ac.currentTime+.005,name,n)
  }catch{}
}
