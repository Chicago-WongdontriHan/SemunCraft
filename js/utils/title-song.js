// ── THE TITLE SONG ───────────────────────────────────────────────────────────
// The title screen's own song (the user, 2026-12-29: "title song more impactful"): D minor at 100 beats a minute, 40
// bars, about a minute and a half, then around again without a gap. Two drum blows and a horn call open it cold; the
// theme comes in alone over a galloping string line, then with the whole band; a quiet middle in F major leads up to
// the peak, the theme an octave higher with choir and brass, which lands on D major; a harp and a heartbeat of drums
// carry it back to the opening blows. The call and the theme share their first notes, D up to A.
// It is written bar by bar, not in the dances' repeated phrases. js/music.js plays it, two bars at a time, through
// titlePhrase(); everything goes through a bus of its own (titleBus) that adds the hall's echo and holds the loudest
// moments under the ceiling.
const TITLE_BAR=8;       // eighth notes to the bar
const TITLE_STEP=2;      // bars scheduled at a time
// chords, in semitones from the D below middle C; the bass plays the first number of `bass`, an octave or so lower
const TITLE_CHORDS={
  Dm:{bass:-12,notes:[0,3,7,12]},  Bb:{bass:-16,notes:[-4,0,3,8]}, C:{bass:-14,notes:[-2,2,5,10]},
  F:{bass:-9,notes:[-2,3,7,10]},   Gm:{bass:-19,notes:[-4,0,5,8]}, A:{bass:-17,notes:[-5,-1,2,7]},
  D:{bass:-12,notes:[0,4,7,12]},
};
// notes: [scale degree (0 = D, 7 = the D above, null = a rest), length in eighths]. chords: one to the bar, or two
const TITLE_THEME=[[0,2],[4,4],[5,1],[4,1],  [5,3],[4,1],[3,2],[2,2],  [3,3],[2,1],[1,2],[3,2],  [4,6],[3,1],[1,1],
  [0,2],[4,4],[5,1],[6,1],  [7,3],[6,1],[5,2],[4,2],  [5,2],[3,2],[4,1],[3,1],[1,2],  [0,8]];
const TITLE_PARTS=[
  {name:'call',bars:4,chords:['Dm','Dm','Bb',['C','A']],lead:'call',drums:'blows',
    notes:[[0,2],[4,6],  [0,1],[0,1],[4,6],  [0,2],[7,6],  [6,2],[8,2],[4,4]]},
  {name:'theme',bars:8,chords:['Dm','Bb','C','A','Dm','Bb',['Gm','C'],'Dm'],lead:'horn',strings:.5,level:.9,drums:'heartbeat',
    notes:TITLE_THEME},
  {name:'theme, whole band',bars:8,chords:['Dm','Bb','C','A','Dm','Bb',['Gm','C'],'Dm'],lead:'band',strings:.9,level:.85,
    drums:'march',crash:true,notes:TITLE_THEME},
  {name:'the quiet middle',bars:8,chords:['F','C','Dm','Bb','F','C','Gm','A'],lead:'fiddle',harp:true,choir:.45,drums:'build',
    notes:[[6,2],[9,4],[8,2],  [8,3],[7,1],[6,4],  [7,2],[9,4],[8,1],[7,1],  [7,3],[6,1],[5,4],
      [6,2],[9,4],[10,1],[11,1],  [10,3],[9,1],[8,4],  [7,2],[8,1],[9,1],[10,4],  [11,7],[null,1]]},
  {name:'the peak',bars:8,chords:['Dm','Bb','C','A','Dm','Bb',['Gm','C'],'D'],lead:'peak',strings:1.1,choir:1,level:1.15,
    drums:'peak',crash:true,
    notes:[...TITLE_THEME.slice(0,15),
      [0,2],[4,4],[5,1],[6,1],  [7,3],[8,1],[9,4],  [10,2],[9,1],[7,1],[8,3],[6,1],  [7,8]]},
  {name:'the way back',bars:4,chords:['D','Dm','C','A'],lead:'harp',drums:'away',
    notes:[[null,8],  [0,2],[4,4],[5,1],[4,1],  [3,2],[1,2],[2,2],[1,2],  [4,8]]},
];
// drums by the bar: [eighth, drum, velocity]; a list's bars take turns
const TITLE_DRUMS={
  blows:[[[0,'blow',1],[2,'blow',1]],  [[0,'taiko',.5],[1,'taiko',.5],[2,'blow',.9],[5,'taiko',.45],[6,'taiko',.6],[7,'taiko',.75]],
    [[0,'blow',1],[2,'blow',1]],  [[0,'blow',.9],[2,'blow',.9],[4,'blow',1],...roll(4.5,8,.25,.9)]],
  heartbeat:[[[0,'taiko',.7],[3,'taiko',.3],[4,'taiko',.45]],  [[0,'taiko',.65],[3,'taiko',.3],[4,'taiko',.45],[7,'taiko',.4]]],
  march:[[[0,'kick',1],[0,'taiko',.8],[2,'snare',.8],[3,'taiko',.5],[4,'kick',.9],[6,'snare',.9],[7,'taiko',.5],[7.5,'snare',.4]],
    [[0,'kick',1],[0,'taiko',.8],[2,'snare',.8],[3,'taiko',.5],[4,'kick',.9],[5,'taiko',.5],[6,'snare',.9],[7,'snare',.5],[7.5,'snare',.6]]],
  // hardly a drum until the last two bars, which roll up to the peak
  build:[[],[],[[0,'taiko',.35]],[],[[0,'taiko',.4]],[[0,'taiko',.4],[4,'taiko',.4]],
    [[0,'taiko',.5],[2,'taiko',.5],[4,'taiko',.55],[6,'taiko',.6],...roll(4,8,.12,.35)],
    [[0,'taiko',.7],[2,'taiko',.75],[4,'taiko',.85],[5,'taiko',.85],[6,'taiko',1],...roll(0,7,.35,1)]],
  peak:[[[0,'kick',1],[0,'taiko',1],[1.5,'taiko',.5],[2,'snare',1],[3,'kick',.7],[3,'taiko',.7],[4,'kick',1],[4,'taiko',.8],[5.5,'taiko',.5],[6,'snare',1],[7,'taiko',.7],[7.5,'snare',.5]],
    [[0,'kick',1],[0,'taiko',1],[1.5,'taiko',.5],[2,'snare',1],[3,'kick',.7],[4,'kick',1],[4,'taiko',.8],[5,'taiko',.6],[6,'snare',1],[6.5,'snare',.5],[7,'snare',.7],[7.5,'snare',.8]]],
  away:[[[0,'blow',1]],  [[0,'taiko',.5],[3,'taiko',.25]],  [[0,'taiko',.5],[3,'taiko',.25],[4,'taiko',.35]],
    [[0,'taiko',.5],[2,'taiko',.4],[4,'taiko',.6],[5,'taiko',.6],[6,'taiko',.8],[7,'taiko',.95]]],
};
// a snare roll in sixteenths, growing from one strength to another
function roll(from,to,v0,v1){
  const hits=[];
  for(let at=from;at<to;at+=.5)hits.push([at,'snare',v0+(v1-v0)*(at-from)/(to-from)]);
  return hits;
}
MEDIEVAL_TUNES.title={style:'title',tonic:293.66,mode:'aeolian',unit:.3,bar:TITLE_BAR,
  steps:TITLE_PARTS.reduce((n,p)=>n+p.bars,0)/TITLE_STEP};

// the song's own way out: a little echo of a stone hall, then a limiter, then the music volume
function titleBus(){
  const ctx=audioCtx,input=ctx.createGain(),hall=ctx.createConvolver(),wet=ctx.createGain(),
    limit=ctx.createDynamicsCompressor(),out=ctx.createGain();
  const len=Math.floor(ctx.sampleRate*1.9),echo=ctx.createBuffer(2,len,ctx.sampleRate);
  for(let c=0;c<2;c++){
    const d=echo.getChannelData(c);let soft=0;   // each echo a little duller than the noise it is made of
    for(let i=0;i<len;i++){soft+=.35*(Math.random()*2-1-soft);d[i]=soft*Math.pow(1-i/len,3.2);}
  }
  hall.buffer=echo;wet.gain.value=.3;
  limit.threshold.value=-5;limit.knee.value=4;limit.ratio.value=14;limit.attack.value=.003;limit.release.value=.18;
  out.gain.value=TITLE_LEVEL;
  input.connect(limit);input.connect(hall);hall.connect(wet);wet.connect(limit);limit.connect(out);out.connect(bgmGain);
  return {input,out};
}
const TITLE_LEVEL=.8;
// leaving the title or stopping the music: the echo goes with it
function titleBusClose(bus,after){
  const now=audioCtx.currentTime;
  bus.out.gain.setTargetAtTime(0,now,after/5);
  setTimeout(()=>bus.out.disconnect(),after*1000+200);
}

const titleHz=semis=>146.83*Math.pow(2,semis/12);
// brass: saws whose tone opens as the note is blown and settles again
function titleBrass(f,t,d,peak){
  const ctx=audioCtx,tone=ctx.createBiquadFilter(),amp=ctx.createGain(),a=Math.min(.045,d*.3);
  tone.type='lowpass';tone.Q.value=.8;
  tone.frequency.setValueAtTime(f*1.5,t);tone.frequency.linearRampToValueAtTime(Math.min(f*7,7000),t+a*1.6);
  tone.frequency.exponentialRampToValueAtTime(f*3.2,t+Math.max(d*.8,a*2));
  amp.gain.setValueAtTime(.0001,t);amp.gain.linearRampToValueAtTime(peak,t+a);
  amp.gain.linearRampToValueAtTime(peak*.72,t+d*.75);amp.gain.exponentialRampToValueAtTime(.0001,t+d);
  tone.connect(amp);amp.connect(bgmOut());
  [.997,1.003].forEach(m=>{const o=ctx.createOscillator();o.type='sawtooth';o.frequency.value=f*m;
    o.connect(tone);o.start(t);o.stop(t+d+.05);bgmTrack(o);});
}
// a choir's "ah": one reedy tone through the two resonances of the open mouth
function titleChoir(f,t,d,peak){
  [[750,1],[1150,.7]].forEach(([mouth,a])=>
    bgmTone({type:'sawtooth',f,t,d,peak:peak*a,attack:.16,vib:[5.1,.006],band:[mouth/f,3.2]}));
}
const TITLE_HITS={
  kick:PERC.kick,
  snare:(t,v)=>PERC.snare(t,v*1.25),
  // a great barrel drum: a deep drop, the skin's slap and the room under it
  taiko:(t,v)=>{bgmThump(t,135,52,.3*v,.5);bgmNoiseHit(t,.11*v,.09,[['lowpass',900]]);},
  // the opening blows: every drum at once, a cymbal, and a floor-shaking low note
  blow:(t,v)=>{TITLE_HITS.taiko(t,v*1.15);bgmThump(t,75,36,.3*v,1.1);bgmNoiseHit(t,.07*v,.5,[['bandpass',420,.7]]);titleCrash(t,.8*v);},
};
function titleCrash(t,v){bgmMetal(t,.02*v,1.8);bgmNoiseHit(t,.045*v,.48,[['highpass',3200]]);bgmNoiseHit(t,.02*v,.5,[['highpass',6000]]);}

// the note of the chord that goes under a melody note: the nearest at least a minor third below it
function titleUnder(semis,chord){
  let best=-99;
  TITLE_CHORDS[chord].notes.forEach(n=>{for(let o=-24;o<=36;o+=12)if(n+o<=semis-3&&n+o>best)best=n+o;});
  return best;
}
// how the melody is played, by part: (degree's semitones above the low D, start, length, chord under it)
const TITLE_LEADS={
  call:(s,t,d)=>{titleBrass(titleHz(s+12),t,d,.075);titleBrass(titleHz(s),t,d,.085);titleBrass(titleHz(s-12),t,d,.06);},
  horn:(s,t,d)=>{titleBrass(titleHz(s),t,d,.075);INSTRUMENTS.recorder(titleHz(s+12),t,d,.45);},
  band:(s,t,d,ch)=>{titleBrass(titleHz(s+12),t,d,.062);titleBrass(titleHz(s),t,d,.055);
    titleBrass(titleHz(titleUnder(s+12,ch)),t,d,.034);INSTRUMENTS.fiddle(titleHz(s+12),t,d,1);},
  fiddle:(s,t,d)=>{INSTRUMENTS.fiddle(titleHz(s),t,d,1.5);INSTRUMENTS.recorder(titleHz(s),t,d,.5);},
  peak:(s,t,d,ch)=>{titleBrass(titleHz(s+12),t,d,.085);titleBrass(titleHz(s),t,d,.06);
    titleBrass(titleHz(titleUnder(s+12,ch)),t,d,.05);
    INSTRUMENTS.fiddle(titleHz(s+24),t,d,1.1);titleChoir(titleHz(s+12),t,d,.075);},
  harp:(s,t,d)=>{INSTRUMENTS.harp(titleHz(s+12),t,Math.max(d,1.4),1.3);INSTRUMENTS.harp(titleHz(s),t,Math.max(d,1.4),.8);},
};
const titleSemis=deg=>{const oct=Math.floor(deg/7);return 12*oct+MUSIC_MODES.aeolian[deg-oct*7];};
// the string line's gallop, in eighths: long, short-short, with the fifth and the octave on the turns
const TITLE_GALLOP=[[0,0],[1,0],[1.5,0],[2,7],[3,0],[3.5,0],[4,12],[5,0],[5.5,0],[6,7],[7,0],[7.5,0]];

// which part a bar belongs to, and which bar of it
function titlePart(bar){
  let k=0;
  while(bar>=TITLE_PARTS[k].bars)bar-=TITLE_PARTS[k++].bars;
  return {part:TITLE_PARTS[k],bar};
}
// plays the bars of one step, starting at time t, into the bus; returns their length in seconds
function titlePhrase(tune,step,t){
  for(let k=0;k<TITLE_STEP;k++){
    const {part,bar}=titlePart(step*TITLE_STEP+k);
    titleBar(tune,part,bar,t+k*TITLE_BAR*tune.unit);
  }
  return TITLE_STEP*TITLE_BAR*tune.unit;
}
function titleBar(tune,part,bar,t){
  const u=tune.unit,barLen=TITLE_BAR*u,chords=[].concat(part.chords[bar]),share=TITLE_BAR/chords.length;
  const chordAt=pos=>chords[Math.min(chords.length-1,Math.floor(pos/share))];
  // the melody: whichever notes begin in this bar
  if(bar===0)bgmBus.gain.setTargetAtTime(part.level||1,Math.max(0,t-.02),.008);   // how loud this part stands
  let pos=-bar*TITLE_BAR;
  part.notes.forEach(([deg,len])=>{
    if(deg!==null&&pos>=0&&pos<TITLE_BAR)TITLE_LEADS[part.lead](titleSemis(deg),t+pos*u,len*u*.95,chordAt(pos));
    pos+=len;
  });
  // the chords: bass and, by part, brass blows, the strings' gallop, a harp and a choir
  chords.forEach((name,k)=>{
    const c=TITLE_CHORDS[name],ct=t+k*share*u,cd=share*u,loud=part.lead==='peak'||part.lead==='band';
    const blows=part.drums==='blows'||(part.drums==='away'&&bar===0);
    INSTRUMENTS.bass(titleHz(c.bass),ct,cd*.96,loud||blows?1.25:.8);
    if(loud||blows){
      titleBrass(titleHz(c.bass+(c.bass<-14?12:0)),ct,cd*.94,.05);
      c.notes.forEach(n=>titleBrass(titleHz(n),ct,cd*.94,blows?.034:.022));
    }
    if(part.harp)[0,1,2,3,2,1].forEach((n,j)=>{if(j<share)INSTRUMENTS.harp(titleHz(c.notes[n]+12),ct+j*u,u*2,.6);});
    if(part.choir)c.notes.slice(0,3).forEach(n=>titleChoir(titleHz(n+12),ct,cd,.05*part.choir));
  });
  if(part.strings)TITLE_GALLOP.forEach(([at,up])=>{
    const root=TITLE_CHORDS[chordAt(at)].bass+12,v=part.strings*(at%2===0?1:.7);
    bgmTone({type:'sawtooth',f:titleHz(root+up),t:t+at*u,d:u*(at%2===0?.8:.45),peak:.05*v,attack:.012,low:700+900*part.strings});
  });
  const drums=TITLE_DRUMS[part.drums];
  drums[bar%drums.length].forEach(([at,hit,v])=>TITLE_HITS[hit](t+at*u,v));
  if(part.crash&&bar%4===0)titleCrash(t,bar?.7:1.2);
}
