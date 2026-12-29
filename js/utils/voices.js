// ── THE PIECES SPEAK ─────────────────────────────────────────────────────────
// Click a piece of yours and it answers in its own voice, as units do in StarCraft (the user, 2026-12-28), over a short
// sound of its own (`cue`: a hoofbeat, a bell, a stone set down). Click the same piece again and again and it loses its
// patience (`cross`). The Sound Effects volume rules it all; at 0 nobody speaks.
// The lines are recordings, voices/<kind>-<n>.mp3, n counting through `say` and then `cross` (the user, 2026-12-29: the
// device's own speech, which they used until then, was "too robotic"). voices/make_voices.py makes them and says who
// speaks for whom: run it after changing a line (tests/voices.test.js fails until then).
const PIECE_LINES={
  pawn:{say:['Yes, sire?','Ready!','Where to?','I can do it!'],cross:['Stop poking me!','I am small, not deaf!'],
    cue:t=>sfxTone({type:'triangle',f:620,to:980,glide:.05,t,d:.09,vol:.4})},
  fortified:{say:['Helmet on!','Let them come.','Standing firm.','Shield up!'],cross:['Mind the helmet!','That is my good ear.'],
    cue:t=>sfxBell(1760,t,.25,.14)},
  knight:{say:['To horse!','Ready to ride!','Shall we charge?','Whoa, boy!'],cross:['You are scaring the horse!','He kicks, you know.'],
    cue:t=>[0,.11].forEach(o=>sfxTone({f:o?430:520,to:240,t:t+o,d:.08,vol:.6}))},
  bishop:{say:['Bless you.','Who needs healing?','Peace, my friend.','I hear you.'],cross:['Patience is a virtue.','I shall pray for you.'],
    cue:t=>sfxBell(1319,t,.6,.2)},
  rook:{say:['Solid as stone.','I stand guard.','Hmm. Move me.','The walls hold.'],cross:['Stop knocking.','Nobody is home.'],
    cue:t=>sfxTone({f:130,to:55,t,d:.22,vol:.7})},
  queen:{say:['You may speak.','Your Queen listens.','At last.','Leave it to me.'],cross:['Do not touch the gown.','I have beheaded for less.'],
    cue:t=>sfxTone({type:'sawtooth',f:1047,t,d:.14,vol:.16,low:3200,attack:.015})},
  king:{say:['What news?','The crown is listening.','Speak, my friend.','For the kingdom.'],cross:['I am the King, you know.','Guards!'],
    cue:t=>sfxTone({type:'sawtooth',f:147,t,d:.25,vol:.22,low:1000,attack:.04})},
  // the King once Masonry is ready
  'king-m':{say:['Bring me my masons!','Let us build.','Stone upon stone.','What shall we raise?'],cross:['Mind the towers!','I am the King, you know.'],
    cue:t=>{sfxTone({f:130,to:60,t,d:.2,vol:.6});sfxTone({type:'sawtooth',f:147,t,d:.25,vol:.22,low:1000,attack:.04});}},
  siege:{say:['Loaded and ready.','Point me at a wall.','Boom?','Rolling out.'],cross:['Careful. I am loaded.','Do not touch the fuse!'],
    cue:t=>[0,.1].forEach(o=>sfxTone({type:'triangle',f:1180,to:1020,t:t+o,d:.1,vol:.18}))},
  mage:{say:['The fire awaits.','I was reading.','Shall it burn?','I see all.'],cross:['Want to be a frog?','That is one spark too many.'],
    cue:t=>[784,1175,1568].forEach((f,k)=>sfxBell(f,t+k*.05,.5,.1))},
  paladin:{say:['My lance is yours.','For honor!','Name the target.','We ride as one.'],cross:['There are two of us in here.','Honor has its limits.'],
    cue:t=>{sfxTone({f:480,to:240,t,d:.08,vol:.6});sfxBell(1568,t+.05,.35,.12);}},
  guardian:{say:['None shall pass.','I am the wall.','At your side.','I am watching.'],cross:['You shall not pass either.','I never sleep. Because of you.'],
    cue:t=>{sfxTone({f:130,to:60,t,d:.2,vol:.6});sfxTone({f:430,to:220,t:t+.1,d:.08,vol:.5});}},
  // the heroes of the campaign (js/utils/skills.js): yours, and the enemy's, who answers when you tap him
  pip:{say:['Pip here!','On it, sire!','Me? Really?','For the King!'],cross:['Hey, that tickles!','I am a hero now!'],
    cue:t=>[660,880].forEach((f,k)=>sfxTone({type:'triangle',f,t:t+k*.07,d:.08,vol:.35}))},
  magpie:{say:['Magpie, at your service.','Shiny crown. Mine soon.','Catch me first.','Missing some Gold?'],cross:['Hands off the hood!','Poke me again and I take the spoon.'],
    cue:t=>[1320,990].forEach((f,k)=>sfxTone({type:'square',f,t:t+k*.06,d:.06,vol:.14}))},
};
const CROSS_AFTER=4;   // this many answers in a row from one piece, and the next ones are cross

// ── the recordings ───────────────────────────────────────────────────────────
// Fetched once the page has settled (about 1 MB in all), so that the first click is answered at once, and decoded when
// first spoken. One that can't be had leaves the piece with its cue alone.
const VOICE_TAG=typeof document!=='undefined'&&document.currentScript&&(document.currentScript.src.match(/\?.*$/)||[''])[0]||'';
const voiceFiles={},voiceSound={};   // 'pawn-0' -> a promise of the file's bytes, and of its sound
function voiceFile(id){
  return voiceFiles[id]=voiceFiles[id]||fetch('voices/'+id+'.mp3'+VOICE_TAG).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();})
    .catch(()=>{delete voiceFiles[id];return null;});   // asked for again next time
}
function voiceClip(id){
  return voiceSound[id]=voiceSound[id]||voiceFile(id).then(b=>b&&new Promise((ok,no)=>getAudioCtx().decodeAudioData(b.slice(0),ok,no)))
    .catch(()=>null).then(clip=>{if(!clip)delete voiceSound[id];return clip;});
}
async function fetchVoices(){
  for(const kind in PIECE_LINES){
    if(!(sfxVol>0))return;
    await Promise.all([...PIECE_LINES[kind].say,...PIECE_LINES[kind].cross].map((_,n)=>voiceFile(kind+'-'+n)));
  }
}
if(typeof window!=='undefined'&&window.addEventListener)window.addEventListener('load',()=>setTimeout(fetchVoices,2500));

// ── speaking ─────────────────────────────────────────────────────────────────
const VOICE_LATE=900;   // ms: an answer that takes longer than this to arrive is not given
let speaking=null,lastSpoke={piece:null,line:'',count:0};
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
  const kind=voiceKind(p),L=PIECE_LINES[kind],line=pickLine(p,kind),asked=performance.now(),ctx=getAudioCtx();
  L.cue(ctx.currentTime+.01);
  if(speaking&&speaking.src)try{speaking.src.stop();}catch(e){}   // the piece clicked last has the word
  const me=speaking={src:null};
  voiceClip(kind+'-'+[...L.say,...L.cross].indexOf(line)).then(clip=>{
    if(!clip||speaking!==me||performance.now()-asked>VOICE_LATE)return;
    const src=me.src=ctx.createBufferSource();
    src.buffer=clip;src.connect(sfxGain);src.start(ctx.currentTime+.05);
  });
};
