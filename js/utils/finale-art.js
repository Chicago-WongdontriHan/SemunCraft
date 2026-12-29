// ── HOW THE LAST STAGE LOOKS AND SOUNDS ──────────────────────────────────────
// The hall of mirrors of The Mirror Citadel (js/utils/finale.js): its floor and walls, the Mirror King once his mirror is
// broken, the marks of his spells, the scene between the two halves, the card the stage opens with, and its music.
const inHall=()=>!!campaignLevel&&!!campaignLevel.finale&&!!campaignLevel.finale.hp&&gameMode==='campaign';   // (without `hp`: The Toll Road)
const HALL_LOOK={lt:'#8D90B4',dk:'#5E6189',border:'#2A2440',tiles:THEMES.ocean.tiles};
const HI='#231D38';
SCENERY.hall={
  quiet:[scStroke('M5 30 L14 25 L19 29 L31 22','#C7CBEA',1.8,HI),scStroke('M8 34 L20 32 M24 27 L33 29','#C7CBEA',1.6,HI)],
  feature:[
    '<path d="M8 34 L14 20 L20 31 Z M22 35 L27 26 L31 34 Z" fill="#DDF1FF" stroke="'+HI+'" stroke-width="1.8" stroke-linejoin="round"/>',
    '<path d="M18 18 L28 28 L18 38 L8 28 Z" fill="#B9A5E0" stroke="'+HI+'" stroke-width="1.8"/><path d="M18 23 L23 28 L18 33 L13 28 Z" fill="#E9E0FF"/>',
  ],
};
FOG_STYLE.hall={solid:'#8C8AA6',veil:'rgba(206,204,226,.6)',text:'rgba(40,34,62,.85)'};
// a wall of the hall: a tall mirror in a gold frame
const MIRROR_WALL='<ellipse cx="50" cy="92" rx="38" ry="6" fill="rgba(0,0,0,.35)"/>'
  +'<path d="M16 90 V34 C16 14 32 6 50 6 C68 6 84 14 84 34 V90 Z" fill="#D9A93A" stroke="'+HI+'" stroke-width="5" stroke-linejoin="round"/>'
  +'<path d="M27 82 V36 C27 23 37 17 50 17 C63 17 73 23 73 36 V82 Z" fill="#BFE3F5" stroke="'+HI+'" stroke-width="3.5"/>'
  +'<path d="M34 66 L62 30 M42 74 L68 42" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity=".85"/>'
  +'<path d="M50 1 L56 9 L50 15 L44 9 Z" fill="#E4533D" stroke="'+HI+'" stroke-width="3"/>';
TERRAIN_ART.mirrorwall=MIRROR_WALL;
PIECE_SETS.hall={colors:Object.assign({},PIECE_SETS.ocean.colors),base:()=>''};

// ── the Mirror King without his mirror: the same King, cracked from the crown down, in a ring of loose glass ──
PIECE_TINTS.b.mirror=['#C3D6EC','#8396BC'];
PIECE_SHAPES.mirror=(()=>{
  const k=PIECE_SHAPES.king,shard=(d,f)=>'<path d="'+d+'" fill="'+f+'" stroke="{line}" stroke-width="2.6" stroke-linejoin="round"/>';
  return Object.assign({},k,{ring:36,blush:null,
    back:shard('M4 52 L15 40 L17 58 Z','#DDF3FF')+shard('M10 20 L22 14 L20 30 Z','#A9CFEA')+shard('M84 56 L97 46 L95 66 Z','#DDF3FF')+shard('M79 12 L92 18 L82 29 Z','#A9CFEA')+shard('M6 74 L16 70 L14 84 Z','#A9CFEA')+k.back,
    eyes:[],
    detail:k.detail+'<path d="M50 28 L46 36 L52 42 L47 50 L51 58 L46 68 L52 78 L48 86 M46 36 L38 34 M52 42 L62 45 M46 68 L34 72 M52 78 L64 76" fill="none" stroke="{line}" stroke-width="2.6" stroke-linejoin="round"/>'
      +'<circle cx="44" cy="41" r="4" fill="#FF5A4A"/><circle cx="57" cy="41" r="4" fill="#FF5A4A"/><circle cx="44" cy="41" r="1.5" fill="#fff"/><circle cx="57" cy="41" r="1.5" fill="#fff"/>'});
})();
PIECE_VOICES.mirror={arrive:t=>{bossGrowl(98,60,1.1)(t);glassSound(t,.5);},fall:t=>{bossGrowl(120,30,1.8)(t);glassSound(t+.2,1);glassSound(t+.7,.8);}};
function glassSound(t,v){
  [2100,2750,3400,4300,5200].forEach((f,k)=>sfxTone({type:'triangle',f:f*(1+.02*k),to:f*.8,t:t+k*.035,d:.5-.05*k,vol:.16*v}));
  sfxNoise({t,d:.45,vol:.4*v,attack:.005,filters:[['highpass',3200]]});
}

// ── his marks ──
Object.assign(BOSS_MARK_ART,{
  glass:'<g stroke="#2B4A6B" stroke-width="5" stroke-linejoin="round"><path d="M22 58 L36 14 L50 56 Z" fill="#E6F7FF"/><path d="M52 82 L68 34 L82 80 Z" fill="#BFE3F5"/><path d="M16 90 L28 66 L40 90 Z" fill="#BFE3F5"/></g>',
  blade:'<path d="M12 88 L70 30 L86 14 L80 38 L24 94 Z" fill="#E6F7FF" stroke="#2B4A6B" stroke-width="5" stroke-linejoin="round"/><path d="M30 82 L78 28" stroke="#fff" stroke-width="5"/>',
});
Object.assign(BOSS_SOUNDS,{glass:t=>glassSound(t+.25,1),blade:t=>{sfxNoise({t,d:.25,vol:.5,attack:.08,filters:[['bandpass',3600,1.4]]});glassSound(t+.15,.6);}});
// what the ground shows before a wall rises on it (render, js/render.js)
function wallMarker(){
  const f=finaleHere();
  if(!f||!f.walls||over)return()=>{};
  const now=SemunFinale.wallSet(f,blackTurnCount-1),next=SemunFinale.wallSet(f,blackTurnCount);
  if(now===next)return()=>{};
  const rise=new Set(f.walls[next].map(([r,c])=>idx(r,c)));
  return(sq,i)=>{
    if(!rise.has(i)||tileData[i])return;
    const e=document.createElement('span');e.className='wall-rise';e.innerHTML='<svg viewBox="0 0 100 100">'+(f.hp?MIRROR_WALL:ROAD_WALL)+'</svg>';sq.appendChild(e);
  };
}
function wallsTurnFx(turned){
  if(fastPlay())return;
  const at=getAudioCtx().currentTime+.01;
  if(inHall())glassSound(at,.35);else BOSS_SOUNDS.stone(at);
  for(const[i]of turned){
    const el=sqElAt(i);
    if(el&&el.animate&&!calm())el.animate([{filter:'brightness(2)'},{filter:'brightness(1)'}],{duration:500,easing:'ease-out'});
  }
}
function spellFx(k){
  if(fastPlay())return;
  sfxTone({type:'sine',f:520,to:1040,glide:.4,t:getAudioCtx().currentTime+.01,d:.6,vol:.35,vib:[7,.02]});
  const el=sqElAt(k);if(el&&el.animate&&squareSeen(k)&&!calm())el.animate([{boxShadow:'inset 0 0 0 4px #C9A7FF'},{boxShadow:'inset 0 0 0 0 #C9A7FF'}],{duration:700});
}

// ── the box in the left panel, while he still casts ──
function finaleBoxHtml(p,m){
  const f=finaleHere(),S=SemunFinale.spells(f),out=m.marks.length||m.rise.length,sp=S[(m.phase+(out?S.length-1:0))%S.length];
  return '<div class="boss-name"><b>'+(f.hp?'Mirror King':f.who.replace('The ',''))+'</b><span>'+p.hp+' / '+p.maxHp+' HP</span></div><div class="boss-hp">'+bossBar(p)+'</div>'
    +'<div class="boss-does"><b>'+sp.name+'</b><span>'+(out?'now':'in '+m.wait+' turn'+(m.wait>1?'s':''))+'</span></div><div class="boss-tip">'+sp.tip+'</div><div class="boss-next">'+(f.hp?'His spells end with him':'It all stops if she falls')+'</div>';
}
function renderFinaleBox(box){
  const c=finaleCaster();if(!c)return false;
  box.hidden=false;
  box.style.fontSize=Math.max(9,Math.min(16,Math.floor((window.lastPf||10)*.98)))+'px';
  box.innerHTML=finaleBoxHtml(c.p,c.m);
  keepSize(box,'magic'+box.style.fontSize,()=>SemunFinale.spells(finaleHere()).map((s,phase)=>({phase,wait:4,marks:[],rise:[]})),(el,m)=>{el.innerHTML=finaleBoxHtml(c.p,m);});
  return true;
}

// ── the two cards: the stage opens with one, and the mirror breaks on the other ──
const FINALE_LINES=[['mirror','You broke the glass. You did not break me.'],['pip','Sire, look! His pawns are putting their swords down.'],
  ['pawns','We do dream. We dreamed of a king who asks.'],['king','Then I am asking. Stand with us, all of you.']];
Object.assign(SPEAKERS,{pawns:{name:'His pawns',type:'pawn',color:'b'}});
const CRACKS='<svg class="fin-cracks" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="#DDF3FF" stroke-width="1" stroke-linejoin="round">'
  +['M200 150 L150 110 L120 40 L70 0','M200 150 L230 90 L215 40 L240 0','M200 150 L290 120 L330 60 L400 40','M200 150 L280 190 L340 180 L400 220','M200 150 L230 240 L215 310 L260 400','M200 150 L140 220 L130 300 L80 400','M200 150 L110 165 L60 140 L0 170','M150 110 L230 90 L290 120 L280 190 L230 240 L140 220 L110 165 Z','M120 40 L215 40 L330 60 L340 180 L215 310 L130 300 L60 140 Z'].map((d,k)=>'<path d="'+d+'" pathLength="100" style="animation-delay:'+(k<7?k*.05:.35)+'s"/>').join('')+'</g></svg>';
let finaleThen=null;
function finaleCard(html,then){
  const el=document.getElementById('finale-card');
  el.innerHTML=html;finaleThen=then||null;
  el.classList.add('show');
  const b=el.querySelector('button');if(b)b.focus({preventScroll:true});
}
function finaleClose(){
  const el=document.getElementById('finale-card');if(!el.classList.contains('show'))return;
  el.classList.remove('show');el.innerHTML='';
  const then=finaleThen;finaleThen=null;if(then)then();
}
function finaleScene(then){
  if(fastPlay()){then();return;}
  glassSound(getAudioCtx().currentTime+.01,1.4);if(!calm())meteorShake(14);
  finaleCard(CRACKS+'<div class="fin-box" role="dialog" aria-modal="true" aria-labelledby="fin-title"><h2 id="fin-title">The mirror breaks</h2><div class="fin-king">'+pieceSVG('mirror','b','hall',120,true)+'</div>'
    +'<div class="fin-lines">'+storyLines(FINALE_LINES)+'</div><button class="go-btn primary" onclick="finaleClose()">Finish this →</button></div>',then);
}
// the stage's own title, before the first turn
function finaleOpening(){
  if(!inHall()||fastPlay())return;
  finaleCard('<div class="fin-box fin-title" role="dialog" aria-modal="true" aria-labelledby="fin-title"><small>The last stage of The Hollow Crown</small><h2 id="fin-title">'+campaignLevel.name+'</h2>'
    +'<div class="fin-kings">'+pieceSVG('king','w','hall',96,true)+'<i></i>'+pieceSVG('king','b','hall',96,true)+'</div>'
    +'<p>His whole Court is here. So is everyone who walked with you.</p><p>Let them come to you: the one who steps in close is hit first. Watch for his spells, and for the mirror walls, which turn every '+campaignLevel.finale.wallTurns+' turns.</p>'
    +'<button class="go-btn primary" onclick="finaleClose()">For the crown →</button></div>');
}
// glass over the whole board: as his mirror breaks, and as he falls for good
function finaleBreakFx(did,big){
  if(fastPlay())return;
  const board=document.getElementById('board');if(!board||!board.animate)return;
  const b=board.getBoundingClientRect(),t=getAudioCtx().currentTime+.01;
  glassSound(t,1);if(big){glassSound(t+.3,1.2);glassSound(t+.7,1);}
  if(calm())return;
  meteorShake(big?18:9);
  const at=big?pieces.map((p,i)=>i).filter(i=>i%2):did.shattered;
  at.forEach((i,n)=>{
    for(let k=0;k<(big?2:4);k++){
      const e=document.createElement('i'),q=b.width/COLS,x=b.left+(COL(i)+.5)*q,y=b.top+(ROW(i)+.5)*q,a=meteorNoise(i*7+k)*6.28,d=q*(1+2*meteorNoise(i+k*5));
      e.className='fin-shard';e.style.cssText='left:'+x+'px;top:'+y+'px;width:'+q*.34+'px;height:'+q*.42+'px';
      document.body.appendChild(e);
      e.animate([{transform:'translate(-50%,-50%) rotate(0) scale(1)',opacity:1},{transform:'translate('+Math.cos(a)*d+'px,'+(Math.sin(a)*d+q)+'px) rotate('+(a*160)+'deg) scale(.3)',opacity:0}],{duration:big?1500:900,delay:big?n*6:0,easing:'cubic-bezier(.2,.7,.4,1)',fill:'both'}).onfinish=()=>e.remove();
    }
  });
}

// ── its music: a march in D minor, and once the mirror breaks the same tune higher and quicker ──
MUSIC_MODES.harmonic=[0,2,3,5,7,8,11];
const FINALE_TUNE={tonic:293.66,mode:'harmonic',unit:.215,bar:4,
  sections:[{lead:'shawm',accomp:'harp',drums:'full'},{lead:'fiddle',accomp:'lute',drums:'full'}],
  phrases:[
    {notes:[[0,1.5],[0,.5],[4,1],[4,1],[5,1],[4,.5],[3,.5],[4,2]],chords:[0,5]},
    {notes:[[3,1],[2,.5],[3,.5],[4,1],[2,1],[1,1],[-1,1],[0,2]],chords:[3,4]},
    {notes:[[7,1.5],[8,.5],[9,1],[7,1],[6,1],[7,.5],[8,.5],[7,2]],chords:[5,4]},
    {notes:[[9,.5],[8,.5],[7,1],[5,1],[4,1],[3,.5],[2,.5],[1,.5],[-1,.5],[0,2]],chords:[3,0]},
  ]};
MEDIEVAL_TUNES.finale=FINALE_TUNE;
MEDIEVAL_TUNES.finale2=Object.assign({},FINALE_TUNE,{tonic:349.23,unit:.18});
