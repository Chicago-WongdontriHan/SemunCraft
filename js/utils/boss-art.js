// ── HOW THE MONSTERS LOOK AND SOUND ──────────────────────────────────────────
// The campaign's monsters drawn in the pieces' own style (pieces/pieces.js), the squares they have marked, their blows
// and the box that says what they are doing. How they fight is in js/utils/boss-rules.js. Nothing here may call
// Math.random: the parity tests seed it for the game's own draws (meteorNoise does instead).
const artScale=type=>type==='warden'||type==='beast'?1.06:SemunBoss.KINDS[type]?1.22:.86;   // (those two fill their square to the top, and start on the board's edge)   a monster is drawn larger than its square

Object.assign(PIECE_TINTS.b,{mummy:['#E6D6AE','#BFA873'],kraken:['#8E4A8C','#5E2C62']});
Object.assign(PIECE_SHAPES,{
  // a king of old under a striped gold headcloth, wrapped from the chin down, his arms out and their bandages trailing
  mummy:{ring:29,shine:[33,76],
    back:pieceStroke('M12 52 C8 62 15 68 10 78','{body}',4)+pieceStroke('M88 52 C93 61 85 68 91 79','{body}',4),
    body:'<path d="M27 87 C26 71 30 61 37 56 L63 56 C70 61 74 71 73 87 Z"/><path d="M36 60 L13 45 C7 41 11 33 18 36 L42 50 Z"/><path d="M64 60 L87 45 C93 41 89 33 82 36 L58 50 Z"/><path d="M29 57 C24 30 34 10 50 10 C66 10 76 30 71 57 L61 60 L39 60 Z"/>',
    detail:'<path d="M29 57 C24 30 34 10 50 10 C66 10 76 30 71 57 L62 60 L62 35 C60 26 40 26 38 35 L38 60 Z" fill="{metal}" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'
      +'<path d="M31 29 L39 33 M28.5 39 L38 42 M28.5 49 L38 51 M69 29 L61 33 M71.5 39 L62 42 M71.5 49 L62 51 M42 13 L44 27 M58 13 L56 27" stroke="{gem}" stroke-width="4"/>'
      +'<path d="M50 6 C56 8 56 15 50 20 C44 15 44 8 50 6 Z" fill="#E4533D" stroke="{line}" stroke-width="2.4"/>'
      +'<path d="M39 36 H61 V47 H39 Z" fill="#241A12"/>'
      +'<path d="M38 36 L62 33 M38 49 L62 51 M39 55 L62 57" stroke="{shade}" stroke-width="2.6"/>'
      +'<circle cx="45" cy="42" r="3.6" fill="#7CFFE0"/><circle cx="55" cy="42" r="3.6" fill="#7CFFE0"/><circle cx="45" cy="42" r="1.4" fill="#fff"/><circle cx="55" cy="42" r="1.4" fill="#fff"/>'
      +'<path d="M31 67 L70 63 M28 76 L73 70 M27 84 L73 79 M50 60 L58 65" fill="none" stroke="{line}" stroke-width="2" opacity=".6"/>'
      +'<path d="M20 38 L16 48 M29 44 L24 54 M80 38 L84 48 M71 44 L76 54" stroke="{line}" stroke-width="2" opacity=".6"/>'},
  // a great head out of the water, two cross eyes, and tentacles curling up on both sides
  kraken:{ring:36,noRing:true,shine:[36,34],
    back:pieceStroke('M24 84 C4 82 0 58 14 54 C24 52 25 65 16 65','{body}',9)+pieceStroke('M76 84 C96 82 100 58 86 54 C76 52 75 65 84 65','{body}',9),
    body:'<path d="M22 88 C28 76 27 66 24 52 C20 26 32 6 50 6 C68 6 80 26 76 52 C73 66 72 76 78 88 Z"/>',
    eyes:[[39,52],[61,52]],
    detail:'<path d="M33 25 C31 30 30 35 30 40 M44 15 C48 13 53 13 57 15 M67 26 C69 31 70 35 70 40" fill="none" stroke="{shade}" stroke-width="4" stroke-linecap="round"/>'
      +[[41,24,3.4],[58,28,2.8],[49,34,2.4]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#C989C4" opacity=".7"/>`).join('')
      +pieceStroke('M38 88 C34 78 42 74 41 66','{body}',7)+pieceStroke('M62 88 C66 78 58 74 59 66','{body}',7)
      +'<path d="M44 63 C47 60 53 60 56 63" fill="none" stroke="{line}" stroke-width="3" stroke-linecap="round"/>',
    crown:'<path d="M30 43 L46 48 M70 43 L54 48" stroke="{line}" stroke-width="4.5" stroke-linecap="round"/>'
      +'<path d="M6 89 C14 82 22 94 30 88 C38 82 44 94 52 88 C60 82 68 94 76 88 C84 83 90 92 95 88 L95 96 C70 101 30 101 6 96 Z" fill="#3E9FC4" stroke="{line}" stroke-width="2.6"/>'
      +'<path d="M12 92 C20 87 26 97 34 92 M58 92 C66 87 72 97 80 92" fill="none" stroke="#DDF6FF" stroke-width="2.4" stroke-linecap="round"/>'},
});

// ── on the board ─────────────────────────────────────────────────────────────
const BOSS_MARK_ART={
  wraps:'<path d="M8 30 C30 18 40 42 60 30 C75 21 84 30 93 25 M7 68 C25 56 42 80 62 68 C76 60 86 70 94 64" fill="none" stroke="#6E5426" stroke-width="15" stroke-linecap="round"/><path d="M8 30 C30 18 40 42 60 30 C75 21 84 30 93 25 M7 68 C25 56 42 80 62 68 C76 60 86 70 94 64" fill="none" stroke="#F3E6C2" stroke-width="10" stroke-linecap="round"/>',
  sand:'<path d="M12 64 C26 40 38 72 50 52 C62 34 74 68 88 46" fill="none" stroke="#8A4E12" stroke-width="7" stroke-linecap="round"/><g fill="#8A4E12"><circle cx="24" cy="28" r="6"/><circle cx="54" cy="24" r="8"/><circle cx="78" cy="78" r="7"/><circle cx="38" cy="82" r="5"/></g>',
  arms:'<path d="M50 92 C22 78 74 62 48 46 C30 34 40 12 58 18 C70 23 62 38 54 32" fill="none" stroke="#3B1740" stroke-width="17" stroke-linecap="round"/><path d="M50 92 C22 78 74 62 48 46 C30 34 40 12 58 18 C70 23 62 38 54 32" fill="none" stroke="#B565B0" stroke-width="10" stroke-linecap="round"/>',
  wave:'<path d="M4 78 C16 78 14 40 44 34 C68 30 74 52 60 54 C52 55 50 46 56 44 M30 80 C44 80 48 66 66 66 C82 66 86 78 96 78" fill="none" stroke="#0F4C78" stroke-width="13" stroke-linecap="round"/><path d="M4 78 C16 78 14 40 44 34 C68 30 74 52 60 54 C52 55 50 46 56 44 M30 80 C44 80 48 66 66 66 C82 66 86 78 96 78" fill="none" stroke="#CDF1FF" stroke-width="7" stroke-linecap="round"/>',
  lash:'<path d="M8 74 C30 20 66 84 92 26" fill="none" stroke="#1B1226" stroke-width="18" stroke-linecap="round"/><path d="M8 74 C30 20 66 84 92 26" fill="none" stroke="#8E6BB8" stroke-width="9" stroke-linecap="round"/>',
};
// (sq,i)=> draws on a square what the monster has in store for it: the blow that is coming and the turns before it
// lands (the soonest, where two overlap), its ink, and the bubbles where it comes up next. The fog doesn't hide them.
function bossMarker(){
  const p=bossPiece(),c=p||over?null:finaleCaster(),b=over?null:p?p.boss:c&&c.m;   // or the Mirror King's spells (js/utils/finale.js)
  if(!b)return()=>{};
  const at=p?SemunBoss.find(pieces):c.at,due=new Map();
  for(const m of b.marks)for(const j of m.tiles)if(!due.has(j)||m.turns<due.get(j).turns)due.set(j,m);
  const ink=b.ink?new Set(SemunBoss.around(bossView(),at,SemunBoss.INK_REACH)):null;
  const put=(sq,cls,html,size)=>{const e=document.createElement('span');e.className=cls;e.innerHTML=html;if(size)e.style.fontSize=Math.max(9,Math.round(sqPx*size))+'px';sq.appendChild(e);};
  return(sq,i)=>{
    if(ink&&ink.has(i))put(sq,'boss-ink','');
    if(b.dive===i)put(sq,'boss-dive',p.type==='beast'?'<svg viewBox="0 0 100 100">'+PAW+'</svg>':p.type==='mirror'?'<svg viewBox="0 0 100 100">'+MIRROR_WALL+'</svg>':'<svg viewBox="0 0 100 100"><g fill="rgba(222,247,255,.75)" stroke="#0F4C78" stroke-width="4"><circle cx="34" cy="60" r="15"/><circle cx="62" cy="40" r="19"/><circle cx="66" cy="76" r="10"/><circle cx="34" cy="26" r="8"/></g></svg>');
    const m=due.get(i);
    if(!m)return;
    sq.classList.add('boss-mark');
    put(sq,'boss-mark-art'+(m.turns>1?' later':''),'<svg viewBox="0 0 100 100">'+BOSS_MARK_ART[m.look]+'</svg>');
    put(sq,'boss-count',m.turns,.22);
    if(m.look==='jaws')put(sq,'boss-prey','<svg viewBox="0 0 100 100">'+BOSS_MARK_ART.jaws+'</svg>');   // over the piece it is after
  };
}
// the squares the dead climb out of join the marks of a coming wave
function bossRise(marks){
  const p=bossPiece();
  if(p&&!over)for(const j of p.boss.rise)if(!marks.has(j))marks.set(j,{piece:{type:'pawn',color:'b'},turns:1});
  const c=over?null:finaleCaster();   // a Mirror Gate
  if(c)for(const j of c.m.rise)marks.set(j,{piece:{type:'knight',color:'b'},turns:1});
  return marks;
}
const bossBar=p=>'<i style="width:'+(100*p.hp/p.maxHp).toFixed(1)+'%"></i>';
function bossHpHtml(p){return bossBar(p)+'<b style="font-size:'+Math.max(9,Math.round(sqPx*.17))+'px">'+p.hp+'</b>';}

// ── the box in the left panel ────────────────────────────────────────────────
// Its Health, the way it is fighting now and for how long, and what that means. Built once for a stage and as tall as
// its longest words from the start (js/utils/fit-size.js).
function bossBoxHtml(p,b){
  const k=SemunBoss.KINDS[p.type],pt=SemunBoss.pattern(b),next=k.cycle[(b.phase+1)%k.cycle.length];
  return '<div class="boss-name"><b>'+k.name+'</b><span>'+p.hp+' / '+p.maxHp+' HP</span></div><div class="boss-hp">'+bossBar(p)+'</div>'
    +'<div class="boss-does"><b>'+pt.name+'</b><span>'+bossTurnsText(b)+'</span></div><div class="boss-tip">'+pt.tip+'</div><div class="boss-next">Next: '+next.name+'</div>';
}
function renderBossBox(){
  const box=document.getElementById('boss-box');if(!box)return;
  const p=isTutorialActive()?null:bossPiece();
  if(!p&&!isTutorialActive()&&renderFinaleBox(box))return;
  if(!p){   // fallen: the box stays, with nothing left in the bar
    box.hidden=!campaignLevel||campaignLevel.winType!=='slay';
    const hp=box.querySelector('.boss-name span'),bar=box.querySelector('.boss-hp i'),does=box.querySelector('.boss-does');
    if(hp&&!box.hidden){hp.textContent=hp.textContent.replace(/^\d+/,'0');bar.style.width='0';does.innerHTML='<b>Defeated</b>';}
    return;
  }
  box.hidden=false;
  box.style.fontSize=Math.max(9,Math.min(16,Math.floor((window.lastPf||10)*.98)))+'px';
  box.innerHTML=bossBoxHtml(p,p.boss);
  keepSize(box,p.type+box.style.fontSize,()=>SemunBoss.KINDS[p.type].cycle.map((pt,phase)=>({...p.boss,phase,turns:pt.turns})),(el,b)=>{el.innerHTML=bossBoxHtml(p,b);});
}

// ── its blows ────────────────────────────────────────────────────────────────
// Draws the marks of `struck` landing, over the board (#wep-overlay), and calls `cb` as they hit.
const BOSS_BLOW_MS=430;
const calm=()=>!!window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
function bossStrikeFx(at,struck,cb){
  const svg=document.getElementById('wep-overlay'),board=document.getElementById('board');
  if(!svg||!board||!svg.animate||fastPlay()){cb();return;}
  const q=(board.offsetWidth||board.getBoundingClientRect().width)/COLS,g=document.createElementNS('http://www.w3.org/2000/svg','g');
  svg.appendChild(g);
  const mid=j=>[(COL(j)+.5)*q,(ROW(j)+.5)*q],looks=new Set(struck.map(m=>m.look));
  const add=(html,x,y,frames,opt)=>{   // one drawing about its own origin, set down at (x,y)
    const o=document.createElementNS('http://www.w3.org/2000/svg','g'),e=document.createElementNS('http://www.w3.org/2000/svg','g');
    o.setAttribute('transform','translate('+x+' '+y+')');e.innerHTML=html;o.appendChild(e);g.appendChild(o);
    e.animate(frames,Object.assign({duration:BOSS_BLOW_MS*1.8,fill:'both',easing:'ease-out'},opt));
  };
  for(const m of struck){
    if(m.look==='wraps'||m.look==='blade'){
      const[x,y]=mid(at),[ex,ey]=mid(m.tiles.reduce((a,j)=>Math.hypot(COL(j)-COL(at),ROW(j)-ROW(at))>Math.hypot(COL(a)-COL(at),ROW(a)-ROW(at))?j:a));
      const len=Math.hypot(ex-x,ey-y),bend=q*.16,n=Math.max(2,Math.round(len/q)*2);
      let d='M0 0';for(let k=1;k<=n;k++)d+=' Q'+len*(k-.5)/n+' '+(k%2?bend:-bend)+' '+len*k/n+' 0';
      const line=(c,w)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+q*w+'" stroke-linecap="round" pathLength="100" stroke-dasharray="100"/>';
      const o=document.createElementNS('http://www.w3.org/2000/svg','g');
      o.setAttribute('transform','translate('+x+' '+y+') rotate('+Math.atan2(ey-y,ex-x)*180/Math.PI+')');o.innerHTML=(m.look==='blade'?line('#2B4A6B',.2)+line('#E6F7FF',.13):line('#5A4018',.24)+line('#F3E6C2',.17));g.appendChild(o);
      for(const e of o.children)e.animate([{strokeDashoffset:100},{strokeDashoffset:0,offset:.5},{strokeDashoffset:0,offset:.65},{strokeDashoffset:100}],{duration:BOSS_BLOW_MS*2,fill:'both',easing:'ease-out'});
      continue;
    }
    m.tiles.forEach((j,n)=>{
      const[x,y]=mid(j),r=meteorNoise(j+n);
      if(m.look==='arms'||m.look==='lash')
        add('<g transform="translate('+-q*.62+' '+-q*.95+') scale('+q*.0124+')">'+BOSS_MARK_ART.arms+'</g>',x,y+q*.35,
          [{transform:'scale(.7,0)',opacity:1},{transform:'scale(1,1.15)',opacity:1,offset:.45},{transform:'scale(1.05,1) rotate('+(r>.5?14:-14)+'deg)',opacity:1,offset:.65},{transform:'scale(.7,0)',opacity:.6}],{delay:m.look==='lash'?r*120:0});
      else if(m.look==='wave')
        add('<path d="M'+-q*.56+' '+q*.4+' C'+-q*.4+' '+-q*.7+' '+q*.4+' '+-q*.7+' '+q*.56+' '+q*.4+' Z" fill="rgba(62,159,196,.8)"/><path d="M'+-q*.5+' '+-q*.02+' C'+-q*.3+' '+-q*.55+' '+q*.3+' '+-q*.55+' '+q*.5+' '+-q*.02+'" fill="none" stroke="#fff" stroke-width="'+q*.1+'" stroke-linecap="round"/>',x,y,
          [{transform:'translateY('+-q*1.1+'px)',opacity:0},{transform:'translateY(0)',opacity:1,offset:.5},{transform:'translateY('+q*.5+'px)',opacity:0}]);
      else for(let k=0;k<4;k++){   // sand, thrown up from the square
        const a=meteorNoise(j*7+k)-.5,h=.5+meteorNoise(j*5+k)*.6;
        add('<circle r="'+q*(.1+.1*meteorNoise(j+k*3))+'" fill="'+(BLOW_DUST[m.look]?BLOW_DUST[m.look][k%2]:m.look==='glass'?(k%2?'#E6F7FF':'#9CCBE6'):k%2?'#E9C680':'#B9843A')+'"/>',x+a*q*.7,y+q*.3,
          [{transform:'translate(0,0) scale(.3)',opacity:0},{transform:'translate('+a*q*.5+'px,'+-h*q+'px) scale(1.2)',opacity:1,offset:.5},{transform:'translate('+a*q+'px,'+q*.1+'px) scale(.6)',opacity:0}],{delay:60*meteorNoise(j+k)});
      }
    });
  }
  looks.forEach(l=>BOSS_SOUNDS[l](getAudioCtx().currentTime+.01));
  setTimeout(()=>{if((looks.has('sand')||looks.has('stone')||looks.has('claw')||looks.has('coin')||looks.has('glass')||looks.has('arms')||looks.has('wave'))&&!calm())meteorShake(q*.6);cb();},BOSS_BLOW_MS);
  setTimeout(()=>g.remove(),BOSS_BLOW_MS*2.4);
}
const BOSS_SOUNDS={
  wraps:t=>[0,.09].forEach(o=>sfxNoise({t:t+o,d:.28,vol:.5,attack:.12,filters:[['bandpass',1700+o*6000,1.2]]})),
  sand:t=>{sfxNoise({t,d:.9,vol:.9,attack:.35,filters:[['lowpass',900]]});sfxTone({f:90,to:34,t:t+.32,d:.6,vol:1.1});},
  arms:t=>{sfxNoise({t,d:.5,vol:.6,attack:.2,filters:[['lowpass',700]]});sfxTone({f:75,to:150,glide:.35,t,d:.45,vol:.8});sfxTone({f:150,to:45,t:t+.38,d:.35,vol:1.1});},
  wave:t=>sfxNoise({t,d:1.3,vol:1,attack:.45,filters:[['lowpass',1100]]}),
  lash:t=>{sfxNoise({t,d:.35,vol:.5,attack:.12,filters:[['bandpass',900,1]]});sfxTone({f:210,to:70,t:t+.2,d:.25,vol:.6});},
};
// a new way of fighting begins: it swells up and lets out its voice
function bossRoar(at){
  SFX.arrive(pieces[at].type);
  const el=sqElAt(at),art=el&&el.querySelector('.piece-art');
  if(art&&art.animate&&!calm())art.animate([{transform:'scale(1)'},{transform:'scale(1.18)',offset:.35},{transform:'scale(1.1) rotate(-3deg)',offset:.55},{transform:'scale(1.12) rotate(3deg)',offset:.75},{transform:'scale(1)'}],{duration:620,easing:'ease-out'});
}
const bossGrowl=(f,to,d)=>t=>{sfxTone({type:'sawtooth',f,to,glide:d*.9,t,d,vol:.7,low:620,attack:.09,vib:[13,.05]});sfxTone({type:'sawtooth',f:f*1.5,to:to*1.5,glide:d*.9,t,d:d*.9,vol:.25,low:900,attack:.12,vib:[9,.04]});};
Object.assign(PIECE_VOICES,{
  mummy:{arrive:bossGrowl(88,66,.9),fall:t=>{bossGrowl(110,34,1.5)(t);sfxNoise({t:t+.6,d:1.2,vol:.5,attack:.3,filters:[['lowpass',900]]});}},
  kraken:{arrive:bossGrowl(58,44,1.2),fall:t=>{bossGrowl(74,26,1.8)(t);sfxNoise({t:t+.7,d:1.5,vol:.8,attack:.3,filters:[['lowpass',700]]});}},
});
