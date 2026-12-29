// ── THE PIECES SPEAK ─────────────────────────────────────────────────────────
// Click a piece of yours and it answers in its own voice, as units do in StarCraft (the user, 2026-12-28). The words
// are spoken by the device's own English voices (speechSynthesis), each kind of piece at a pitch and pace of its
// own, over a short sound of its own (`cue`: a hoofbeat, a bell, a stone set down). A device without an English voice
// babbles instead: vowels through three formants, at the piece's pitch. Click the same piece again and again
// and it loses its patience (`cross`). The Sound Effects volume rules it all; at 0 nobody speaks.
// voice: f or m, pitch 0-2, rate; hz: the babble's pitch
const PIECE_LINES={
  pawn:{sex:'f',pitch:1.7,rate:1.15,hz:300,say:['Yes, sire?','Ready!','Where to?','I can do it!'],cross:['Stop poking me!','I am small, not deaf!'],
    cue:t=>sfxTone({type:'triangle',f:620,to:980,glide:.05,t,d:.09,vol:.4})},
  fortified:{sex:'f',pitch:1.25,rate:1.05,hz:240,say:['Helmet on!','Let them come.','Standing firm.','Shield up!'],cross:['Mind the helmet!','That is my good ear.'],
    cue:t=>sfxBell(1760,t,.25,.14)},
  knight:{sex:'m',pitch:1.15,rate:1.2,hz:150,say:['To horse!','Ready to ride!','Shall we charge?','Whoa, boy!'],cross:['You are scaring the horse!','He kicks, you know.'],
    cue:t=>[0,.11].forEach(o=>sfxTone({f:o?430:520,to:240,t:t+o,d:.08,vol:.6}))},
  bishop:{sex:'m',pitch:1.35,rate:.88,hz:170,say:['Bless you.','Who needs healing?','Peace, my friend.','I hear you.'],cross:['Patience is a virtue.','I shall pray for you.'],
    cue:t=>sfxBell(1319,t,.6,.2)},
  rook:{sex:'m',pitch:.45,rate:.85,hz:85,say:['Solid as stone.','I stand guard.','Hmm. Move me.','The walls hold.'],cross:['Stop knocking.','Nobody is home.'],
    cue:t=>sfxTone({f:130,to:55,t,d:.22,vol:.7})},
  queen:{sex:'f',pitch:1.05,rate:.92,hz:220,say:['You may speak.','Your Queen listens.','At last.','Leave it to me.'],cross:['Do not touch the gown.','I have beheaded for less.'],
    cue:t=>sfxTone({type:'sawtooth',f:1047,t,d:.14,vol:.16,low:3200,attack:.015})},
  king:{sex:'m',pitch:.8,rate:.88,hz:110,say:['What news?','The crown is listening.','Speak, my friend.','For the kingdom.'],cross:['I am the King, you know.','Guards!'],
    cue:t=>sfxTone({type:'sawtooth',f:147,t,d:.25,vol:.22,low:1000,attack:.04})},
  // the King once Masonry is ready
  'king-m':{sex:'m',pitch:.7,rate:.88,hz:100,say:['Bring me my masons!','Let us build.','Stone upon stone.','What shall we raise?'],cross:['Mind the towers!','I am the King, you know.'],
    cue:t=>{sfxTone({f:130,to:60,t,d:.2,vol:.6});sfxTone({type:'sawtooth',f:147,t,d:.25,vol:.22,low:1000,attack:.04});}},
  siege:{sex:'m',pitch:.25,rate:.95,hz:70,say:['Loaded and ready.','Point me at a wall.','Boom?','Rolling out.'],cross:['Careful. I am loaded.','Do not touch the fuse!'],
    cue:t=>[0,.1].forEach(o=>sfxTone({type:'triangle',f:1180,to:1020,t:t+o,d:.1,vol:.18}))},
  mage:{sex:'f',pitch:.7,rate:.85,hz:190,say:['The fire awaits.','I was reading.','Shall it burn?','I see all.'],cross:['Want to be a frog?','That is one spark too many.'],
    cue:t=>[784,1175,1568].forEach((f,k)=>sfxBell(f,t+k*.05,.5,.1))},
  paladin:{sex:'m',pitch:.95,rate:1,hz:125,say:['My lance is yours.','For honor!','Name the target.','We ride as one.'],cross:['There are two of us in here.','Honor has its limits.'],
    cue:t=>{sfxTone({f:480,to:240,t,d:.08,vol:.6});sfxBell(1568,t+.05,.35,.12);}},
  guardian:{sex:'m',pitch:.6,rate:.92,hz:95,say:['None shall pass.','I am the wall.','At your side.','I am watching.'],cross:['You shall not pass either.','I never sleep. Because of you.'],
    cue:t=>{sfxTone({f:130,to:60,t,d:.2,vol:.6});sfxTone({f:430,to:220,t:t+.1,d:.08,vol:.5});}},
  // the heroes of the campaign (js/utils/skills.js): yours, and the enemy's, who answers when you tap him
  pip:{sex:'m',pitch:1.9,rate:1.2,hz:270,say:['Pip here!','On it, sire!','Me? Really?','For the King!'],cross:['Hey, that tickles!','I am a hero now!'],
    cue:t=>[660,880].forEach((f,k)=>sfxTone({type:'triangle',f,t:t+k*.07,d:.08,vol:.35}))},
  magpie:{sex:'m',pitch:.95,rate:1.25,hz:180,say:['Magpie, at your service.','Shiny crown. Mine soon.','Catch me first.','Missing some Gold?'],cross:['Hands off the hood!','Poke me again and I take the spoon.'],
    cue:t=>[1320,990].forEach((f,k)=>sfxTone({type:'square',f,t:t+k*.06,d:.06,vol:.14}))},
};
const CROSS_AFTER=4;   // this many answers in a row from one piece, and the next ones are cross

// ── the device's voices ──────────────────────────────────────────────────────
// They come in late on some browsers, so the list is asked for at the start and again at every click.
const VOICE_F=/zira|samantha|karen|moira|tessa|fiona|victoria|hazel|susan|jenny|aria|serena|kate|catherine|allison|ava|nicky|michelle|sonia|libby|female|google us english/i;
const VOICE_M=/david|mark|daniel|alex|fred|george|james|guy|ryan|aaron|arthur|oliver|tom|gordon|rishi|lee|male/i;
function deviceVoices(){
  if(typeof speechSynthesis==='undefined')return [];
  const en=speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)),here=en.filter(v=>v.localService);
  return here.length?here:en;   // one on the device answers at once; one over the network keeps you waiting
}
deviceVoices();
// a piece keeps one voice: those of its sex are dealt out in PIECE_LINES' order, as far as the device has them
function voiceFor(kind){
  const all=deviceVoices();if(!all.length)return null;
  if(kind==='king-m')kind='king';   // the same man
  const sex=PIECE_LINES[kind].sex,f=v=>VOICE_F.test(v.name),m=v=>!f(v)&&VOICE_M.test(v.name);
  const fit=all.filter(sex==='f'?f:m),list=fit.length?fit:all;
  return list[Object.keys(PIECE_LINES).filter(k=>PIECE_LINES[k].sex===sex&&k!=='king-m').indexOf(kind)%list.length];
}

// ── the babble ───────────────────────────────────────────────────────────────
const VOWELS=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410],[300,870,2240]];   // ah eh ee oh oo
function babble(kind,text){
  const ctx=getAudioCtx(),L=PIECE_LINES[kind],up=/\?$/.test(text),n=Math.min(6,Math.max(2,(text.match(/[aeiouy]+/gi)||[]).length));
  const step=.13/L.rate,size=L.sex==='f'?1.15:L.hz<100?.85:1;   // a smaller head rings higher
  for(let k=0;k<n;k++){
    const t=ctx.currentTime+.08+k*step,osc=ctx.createOscillator(),env=ctx.createGain(),end=k===n-1;
    const f=L.hz*(1+.12*Math.sin(k*2.1+text.length)+(end?(up?.3:-.12):0)),v=VOWELS[(text.charCodeAt(k%text.length)+k)%VOWELS.length];
    osc.type='sawtooth';osc.frequency.setValueAtTime(f,t);osc.frequency.linearRampToValueAtTime(f*(end?(up?1.25:.85):.97),t+step);
    env.gain.value=0;env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(sfxVol*.8,t+.02);env.gain.linearRampToValueAtTime(0,t+step*(end?1.5:.92));
    v.forEach((hz,j)=>{const b=ctx.createBiquadFilter(),g=ctx.createGain();b.type='bandpass';b.frequency.value=hz*size;b.Q.value=9;g.gain.value=[1,.6,.3][j];osc.connect(b);b.connect(g);g.connect(env);});
    env.connect(sfxGain);osc.start(t);osc.stop(t+step*1.6);
  }
}

// ── speaking ─────────────────────────────────────────────────────────────────
let speaking=null,lastSpoke={piece:null,line:'',count:0};   // `speaking` keeps the line alive: Chrome drops one nobody holds
function voiceKind(p){const k=p.hero?heroName(p.color).toLowerCase():pieceArt(p);return PIECE_LINES[k]?k:'pawn';}
function pickLine(p,kind){
  const again=lastSpoke.piece===p,count=again?lastSpoke.count+1:1,L=PIECE_LINES[kind];
  const list=(count>CROSS_AFTER?L.cross:L.say).filter(x=>x!==lastSpoke.line);   // never the same line twice running
  const line=list[Math.floor(Math.random()*list.length)];
  lastSpoke={piece:p,line,count};
  return line;
}
SFX.speak=p=>{
  if(!p||!(sfxVol>0)||fastPlay())return;
  const kind=voiceKind(p),L=PIECE_LINES[kind],text=pickLine(p,kind),voice=voiceFor(kind);
  L.cue(getAudioCtx().currentTime+.01);
  if(!voice){babble(kind,text);return;}
  if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel();   // the piece clicked last has the word
  const u=speaking=new SpeechSynthesisUtterance(text);
  u.voice=voice;u.lang=voice.lang;u.pitch=L.pitch;u.rate=L.rate;u.volume=Math.min(1,sfxVol);
  // a browser can take a line and drop it unspoken: it ends at once, never having started. The piece babbles then
  let heard=false;const since=performance.now();
  u.onstart=u.onboundary=()=>{heard=true;};
  u.onend=()=>{if(u===speaking&&!heard&&performance.now()-since<100)babble(kind,text);};
  u.onerror=e=>{if(u===speaking&&!/cancel|interrupt/.test(e.error||''))babble(kind,text);};
  speechSynthesis.speak(u);
};
