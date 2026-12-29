// ── THE LAST STAGE OF EACH CHAPTER ───────────────────────────────────────────
// Chapters 1 to 3 each end in a finale of their own (the user, 2026-12-29: "at the end of each chapter it should also look
// like the final of that chapter", "not massive army fight, but something like boss fight or special mission that is more
// dynamic"): the Gatekeeper on The Last Wall, the King's run through The Toll Road, and the Night Beast in The Long Night.
// Here are the monsters' looks and voices, the title card a stage opens with, the light on its board, its music and the
// words when it is won. How they fight is in js/utils/boss-rules.js and finale-rules.js. Nothing here may call Math.random.
// Chapter 4 ends in The Mirror Citadel, which has its own (js/utils/finale-art.js) and stays the largest.
const CHAPTER_ENDS={
  10:{small:'The end of Chapter 1',look:'gate',left:['paladin','w'],right:['warden','b'],go:'Bring it down →',won:'The wall is down!',
    text:['The wall itself is getting up.','The red squares are where it strikes next. Step off them, then hit back. Two knights still make a Paladin, and a Paladin hits stone for '+SemunBoss.PALADIN_HIT+'.']},
  15:{small:'The end of Chapter 2',look:'toll',left:['king','w'],right:['queen','b'],go:'Run for the gate →',won:'Through the gate!',
    text:['You don’t have to beat her army. You have to get past it.','Bring your King to the gate. The Toll Queen throws the crown’s own Gold at you, and the walls on the road change sides every 5 turns.']},
  20:{small:'The end of Chapter 3',look:'night',left:['pip','w'],right:['beast','b'],go:'Into the dark →',won:'Morning!',
    text:['Something is hunting the camp.','It leaps at the paw print. Get everyone out of the way, first of all the one marked with jaws, then hit it before it leaps back into the dark.']},
};
const chapterEnd=()=>campaignLevel&&gameMode==='campaign'&&CHAPTER_ENDS[campaignLevel.id]||null;

Object.assign(PIECE_TINTS.b,{warden:['#A9A396','#77705F'],beast:['#3C3A5E','#232140']});
Object.assign(PIECE_SHAPES,{
  // the gatehouse of his wall, standing up: battlements for a crown, a portcullis for a mouth and a fist on either side
  warden:{ring:36,shine:[30,40],
    back:pieceStroke('M24 50 C8 50 5 62 10 72','{body}',13)+pieceStroke('M76 50 C92 50 95 62 90 72','{body}',13),
    body:'<path d="M22 90 V24 H18 V8 H31 V15 H43 V8 H57 V15 H69 V8 H82 V24 H78 V90 Z"/><path d="M1 68 H20 V88 H1 Z"/><path d="M80 68 H99 V88 H80 Z"/>',
    detail:'<path d="M22 25 H78 M24 44 H32 M68 44 H76 M22 60 H31 M69 60 H78 M22 76 H30 M70 76 H78 M50 26 V32 M1 77 H20 M80 77 H99 M10 77 V88 M90 77 V88" fill="none" stroke="{line}" stroke-width="2.2" opacity=".55"/>'
      +'<path d="M34 90 V64 C34 52 66 52 66 64 V90 Z" fill="#241A12" stroke="{line}" stroke-width="3"/><path d="M42 56 V88 M50 54 V88 M58 56 V88 M35 68 H65 M35 79 H65" stroke="#8D95A3" stroke-width="3.2"/>'
      +'<path d="M32 35 L46 39 L45 47 H33 Z M68 35 L54 39 L55 47 H67 Z" fill="#241A12"/><circle cx="40" cy="42" r="3.8" fill="#FF9A2E"/><circle cx="60" cy="42" r="3.8" fill="#FF9A2E"/><circle cx="40" cy="42" r="1.4" fill="#fff"/><circle cx="60" cy="42" r="1.4" fill="#fff"/>'
      +'<path d="M24 28 C28 34 24 38 28 42 M74 60 C71 66 76 70 72 75" fill="none" stroke="#5E8A3C" stroke-width="3.4" stroke-linecap="round"/>'},
  // a wolf of the Mirror Court: black fur, and splinters of mirror for a mane
  beast:{ring:36,shine:[40,34],
    back:pieceStroke('M76 78 C98 78 97 54 86 48','{body}',10)
      +[['M26 42 L6 28 L18 56 Z','#BFE3F5'],['M22 58 L3 56 L20 74 Z','#8FB9D6'],['M74 42 L94 26 L82 56 Z','#BFE3F5'],['M36 22 L30 2 L48 16 Z','#8FB9D6'],['M64 22 L70 2 L52 16 Z','#BFE3F5']].map(([d,f])=>'<path d="'+d+'" fill="'+f+'" stroke="{line}" stroke-width="2.6" stroke-linejoin="round"/>').join(''),
    body:'<path d="M25 90 C20 74 22 62 28 54 L22 18 L40 29 C46 26 54 26 60 29 L78 18 L72 54 C78 62 80 74 75 90 Z"/>',
    detail:'<path d="M27 26 L36 32 L30 42 Z M73 26 L64 32 L70 42 Z" fill="#7B4A6E"/>'
      +'<path d="M37 54 C40 48 60 48 63 54 L59 70 C56 76 44 76 41 70 Z" fill="{shade}" stroke="{line}" stroke-width="2.4"/><path d="M44 54 H56 L50 61 Z" fill="#15101E"/>'
      +'<path d="M41 66 L45 73 L48 67 L52 67 L55 73 L59 66 Z" fill="#fff" stroke="{line}" stroke-width="1.6" stroke-linejoin="round"/>'
      +'<path d="M31 40 L46 46 L36 51 Z M69 40 L54 46 L64 51 Z" fill="#E9FF6A" stroke="{line}" stroke-width="2"/><path d="M39 43 L40 49 M61 43 L60 49" stroke="#15101E" stroke-width="2.6"/>'
      +'<path d="M30 90 V80 M37 90 V82 M63 90 V82 M70 90 V80" stroke="#E6F7FF" stroke-width="3.4" stroke-linecap="round"/>'},
});
Object.assign(PIECE_VOICES,{
  warden:{arrive:t=>{bossGrowl(70,48,1.1)(t);sfxNoise({t,d:.8,vol:.7,attack:.05,filters:[['lowpass',420]]});},fall:t=>{bossGrowl(80,24,1.6)(t);[0,.25,.5,.8].forEach(o=>sfxNoise({t:t+o,d:.6,vol:.9,attack:.01,filters:[['lowpass',520]]}));}},
  beast:{arrive:t=>{sfxTone({type:'sawtooth',f:210,to:420,glide:.5,t,d:1.3,vol:.45,low:1300,attack:.15,vib:[5,.03]});bossGrowl(96,70,.8)(t+.1);},fall:t=>{sfxTone({type:'sawtooth',f:430,to:120,glide:1.2,t,d:1.5,vol:.5,low:1200,attack:.05,vib:[6,.04]});bossGrowl(90,30,1.5)(t+.2);}},
});

// (`jaws`: the one the Night Beast is after)
const PAW='<g fill="#15101E" stroke="#E9FF6A" stroke-width="4"><path d="M30 70 C30 54 42 48 50 48 C58 48 70 54 70 70 C70 84 58 82 50 78 C42 82 30 84 30 70 Z"/><ellipse cx="24" cy="44" rx="9" ry="12"/><ellipse cx="42" cy="28" rx="9" ry="13"/><ellipse cx="62" cy="28" rx="9" ry="13"/><ellipse cx="79" cy="44" rx="9" ry="12"/></g>';
Object.assign(BOSS_MARK_ART,{
  stone:'<g fill="#A9A396" stroke="#2B2320" stroke-width="5" stroke-linejoin="round"><path d="M22 34 L44 20 L62 32 L56 54 L30 56 Z"/><path d="M58 66 L76 56 L88 72 L74 86 L58 82 Z"/><path d="M16 74 L32 68 L40 82 L24 90 Z"/></g>',
  claw:'<g fill="none" stroke-linecap="round"><path d="M22 12 C34 36 34 60 24 88 M48 10 C60 36 60 62 50 92 M74 12 C86 36 86 60 76 88" stroke="#15101E" stroke-width="15"/><path d="M22 12 C34 36 34 60 24 88 M48 10 C60 36 60 62 50 92 M74 12 C86 36 86 60 76 88" stroke="#E6F7FF" stroke-width="7"/></g>',
  jaws:'<circle cx="50" cy="50" r="46" fill="#15101E" stroke="#FF5A4A" stroke-width="7"/><path d="M18 38 L28 56 L38 40 L50 60 L62 40 L72 56 L82 38 C70 26 30 26 18 38 Z M24 66 L34 58 L42 72 L50 62 L58 72 L66 58 L76 66 C66 84 34 84 24 66 Z" fill="#fff"/>',
  coin:'<g fill="#F0C94A" stroke="#6B4510" stroke-width="5"><circle cx="34" cy="34" r="18"/><circle cx="68" cy="52" r="16"/><circle cx="36" cy="74" r="14"/></g><g fill="none" stroke="#6B4510" stroke-width="4"><path d="M34 25 V43 M68 44 V60 M36 67 V81"/></g>',
});
const BLOW_DUST={jaws:['#FF5A4A','#E6F7FF'],stone:['#A9A396','#6E675A'],claw:['#E6F7FF','#3C3A5E'],coin:['#F0C94A','#A87416']};
Object.assign(BOSS_SOUNDS,{
  stone:t=>{sfxNoise({t:t+.2,d:.7,vol:1,attack:.01,filters:[['lowpass',560]]});sfxTone({f:80,to:32,t:t+.3,d:.6,vol:1.2});},
  claw:t=>[0,.08,.16].forEach(o=>sfxNoise({t:t+.12+o,d:.18,vol:.6,attack:.02,filters:[['bandpass',2600-o*5000,1.5]]})),
  coin:t=>[1870,2350,2100,2790,2480,3130].forEach((f,k)=>sfxTone({type:'triangle',f,to:f*.97,t:t+.18+k*.05,d:.3,vol:.22})),
});

// the walls of The Toll Road, the ones that stand and, paler, the ones that rise next (the user, 2026-12-29: "should be the
// same as the one when being summoned"; those that stood were the desert's rocks)
const onTollRoad=()=>!!campaignLevel&&!!campaignLevel.finale&&!!campaignLevel.finale.walls&&!campaignLevel.finale.hp&&gameMode==='campaign';
const ROAD_WALL='<path d="M8 92 V46 L20 34 H80 L92 46 V92 Z" fill="#C99A4E" stroke="#4A2E10" stroke-width="5" stroke-linejoin="round"/><path d="M8 62 H92 M8 78 H92 M36 36 V62 M64 36 V62 M22 62 V78 M50 62 V78 M78 62 V78 M36 78 V92 M64 78 V92" stroke="#4A2E10" stroke-width="3" opacity=".6"/>';
TERRAIN_ART.roadwall=ROAD_WALL;

// ── the card, the light and the end ──
function chapterEndOpening(){
  const e=chapterEnd();if(!e||fastPlay())return;
  finaleCard('<div class="fin-box fin-title" role="dialog" aria-modal="true" aria-labelledby="fin-title"><small>'+e.small+'</small><h2 id="fin-title">'+campaignLevel.name+'</h2>'
    +'<div class="fin-kings">'+pieceSVG(...e.left,mapTheme,96,true)+'<i></i>'+pieceSVG(...e.right,mapTheme,96,true)+'</div>'
    +e.text.map(x=>'<p>'+x+'</p>').join('')+'<button class="go-btn primary" onclick="finaleClose()">'+e.go+'</button></div>');
}
function chapterEndLook(){   // render, js/render.js
  const e=chapterEnd();
  for(const look of ['gate','toll','night'])document.body.classList.toggle('end-'+look,!!e&&e.look===look);
}
BOSS_SOUNDS.jaws=t=>{BOSS_SOUNDS.claw(t);sfxTone({f:140,to:50,t:t+.2,d:.3,vol:1});};
// what the board throws up when the stage is won
function chapterEndFx(){
  const e=chapterEnd(),board=document.getElementById('board');
  if(!e||fastPlay()||!board||!board.animate)return;
  const b=board.getBoundingClientRect(),t=getAudioCtx().currentTime+.01,mark={gate:'stone',toll:'coin',night:'claw'}[e.look],[a,z]=BLOW_DUST[mark];
  BOSS_SOUNDS[mark](t);BOSS_SOUNDS[mark](t+.35);
  if(calm())return;
  meteorShake(12);
  for(let k=0;k<44;k++){
    const s=document.createElement('i'),x=b.left+b.width*meteorNoise(k*3),y=b.top+b.height*meteorNoise(k*5+1),d=b.width*(.1+.25*meteorNoise(k*7)),w=b.width*(.02+.03*meteorNoise(k));
    s.className='end-bit '+e.look;s.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+w+'px;background:'+(k%2?a:z);
    document.body.appendChild(s);
    s.animate([{transform:'scale(.4)',opacity:0},{transform:'translate('+(meteorNoise(k*11)-.5)*d+'px,'+-d+'px) rotate(200deg) scale(1.2)',opacity:1,offset:.4},{transform:'translate('+(meteorNoise(k*11)-.5)*2*d+'px,'+d+'px) rotate(420deg) scale(.6)',opacity:0}],{duration:1500,delay:k*12,easing:'ease-out',fill:'both'}).onfinish=()=>s.remove();
  }
}

// ── the music: one tune for the three, each in its own pitch, pace and instruments ──
const END_TUNE={tonic:246.94,mode:'harmonic',unit:.23,bar:4,
  sections:[{lead:'shawm',accomp:'lute',drums:'full'},{lead:'fiddle',accomp:'harp',drums:'full'}],
  phrases:[
    {notes:[[0,1],[0,.5],[1,.5],[2,1],[0,1],[4,1.5],[3,.5],[2,2]],chords:[0,3]},
    {notes:[[2,1],[1,.5],[0,.5],[-1,1],[1,1],[0,1],[2,1],[1,2]],chords:[4,4]},
    {notes:[[4,1],[4,.5],[5,.5],[7,1],[5,1],[4,1.5],[2,.5],[3,2]],chords:[0,3]},
    {notes:[[3,.5],[2,.5],[1,1],[2,.5],[1,.5],[-1,1],[0,1],[-1,1],[0,2]],chords:[4,0]},
  ]};
Object.assign(MEDIEVAL_TUNES,{
  endgate:END_TUNE,
  endtoll:Object.assign({},END_TUNE,{tonic:293.66,unit:.2,sections:END_TUNE.sections.slice().reverse()}),
  endnight:Object.assign({},END_TUNE,{tonic:220,unit:.25,sections:[{lead:'fiddle',accomp:'harp',drums:'full'},{lead:'shawm',accomp:'harp',drums:'full'}]}),
});
