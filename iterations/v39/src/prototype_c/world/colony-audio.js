// Short gestures leave room for the audience's own sound. Frequencies are in Hz,
// duration and delay in seconds. An optional fourth value glides the note to that pitch.
// All sounds are synthesised here with WebAudio; no recorded or third-party audio is used.
const SCORE={
  start:[[392,0,.13],[522,.105,.23]], place:[[175,0,.085]], drop:[[440,0,.12],[660,.09,.22]],
  pet:[[520,0,.12,760],[700,.13,.10,560],[610,.25,.22,880],[190,.42,.32,160]],
  purr:[[180,0,.34,150],[210,.05,.30,170]], hello:[[660,0,.09,900],[880,.1,.12,700]],
  jump:[[300,0,.16,640],[640,.16,.10,520]],
  emote_happy:[[660,0,.09,880],[880,.1,.14,990]], emote_wink:[[880,0,.06,1180],[700,.09,.12,940]],
  emote_angry:[[220,0,.12,180],[200,.13,.14,160]], emote_surprised:[[440,0,.18,980]],
  emote_sad:[[520,0,.22,350],[392,.2,.25,300]], emote_love:[[620,0,.1,820],[740,.12,.1,980],[880,.24,.18,1040]],
  paceUp:[[392,0,.10],[494,.1,.10],[587,.2,.16]], pause:[[330,0,.12,262]], resume:[[262,0,.10,392]], stow:[[440,0,.10],[554,.075,.11],[659,.16,.23]],
  research:[[523,0,.11],[784,.11,.18]], season:[[349,0,.22],[392,.18,.22]],
  power:[[196,0,.10],[294,.09,.12]], service:[[330,0,.09],[392,.10,.15]],
  close:[[392,0,.28],[440,.21,.28],[392,.44,.45]],
  cook:[[196,0,.08,150],[262,.07,.1,300],[220,.17,.12,170]], serve:[[523,0,.1],[659,.09,.1],[784,.18,.2]],
  tinker:[[330,0,.05,260],[392,.09,.05,300],[294,.2,.07,220]], water:[[880,0,.06,520],[740,.07,.07,420],[620,.15,.12,360]],
  pulse:[[110,0,.4,220],[220,.08,.3,440],[330,.2,.3,560]],
  discover:[[523,0,.1],[659,.1,.1],[784,.2,.1],[1047,.3,.32]], pickup:[[700,0,.07,980]],
  avgTalk:[[680,0,.07,880],[860,.08,.08,1080],[980,.17,.12,1180]],
  avgPet:[[560,0,.09,820],[780,.10,.09,980],[920,.20,.16,1120],[660,.34,.14,880]],
  blocked:[[148,0,.12]]
};
const PREF='ucug1505-c-game-audio';
export function createGameAudio(){
  let audio=null,enabled=true,liveMic=false;
  try{enabled=localStorage.getItem(PREF)!=='off';}catch{}
  function unlock(){
    if(!enabled)return;
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    try{audio??=new Context();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}
  }
  function play(key,x=0){
    if(!enabled||!audio||audio.state!=='running'||!SCORE[key])return;
    const start=audio.currentTime+.012;
    for(const [hz,delay,duration,glide] of SCORE[key]){
      const t=start+delay,end=t+duration;
      const voice=audio.createOscillator(),env=audio.createGain();
      const pan=audio.createStereoPanner?.();
      voice.type=key==='place'||key==='blocked'||key==='purr'?'triangle':'sine';
      voice.frequency.setValueAtTime(hz*.967,t);voice.frequency.exponentialRampToValueAtTime(hz,t+.034);
      if(glide)voice.frequency.exponentialRampToValueAtTime(glide,end);
      let wobble=null,depth=null;
      if(key==='pet'||key==='purr'||key==='avgTalk'||key==='avgPet'||key.startsWith('emote_')){
        // A small vibrato makes the touch reply sound like a soft, wordless creature voice.
        wobble=audio.createOscillator();depth=audio.createGain();
        wobble.frequency.value=key==='purr'?24:9;depth.gain.value=key==='purr'?18:hz*.035;
        wobble.connect(depth);depth.connect(voice.frequency);wobble.start(t);wobble.stop(end+.018);
      }
      const loud=key==='pet'||key==='purr'||key==='hello'||key==='jump'||key==='avgTalk'||key==='avgPet'||key.startsWith('emote_')?.085:.06;
      env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(liveMic?.016:loud,t+.012);
      env.gain.exponentialRampToValueAtTime(.0001,end);voice.connect(env);
      if(pan){pan.pan.value=Math.max(-.72,Math.min(.72,x/24));env.connect(pan);pan.connect(audio.destination);}
      else env.connect(audio.destination);
      voice.onended=()=>{voice.disconnect();env.disconnect();pan?.disconnect();wobble?.disconnect();depth?.disconnect();};
      voice.start(t);voice.stop(end+.018);
    }
  }
  return {unlock,play,isOn:()=>enabled,setMicrophone(value){liveMic=value;},toggle(){
    enabled=!enabled;try{localStorage.setItem(PREF,enabled?'on':'off');}catch{}
    if(enabled){unlock();play('place');}return enabled;
  },dispose(){audio?.close().catch(()=>{});}};
}
