// ── WAVES THAT ARRIVE ON SET TURNS ───────────────────────────────────────────
// The levels of Chapter 3, Hold the Land: `waves:[{turn, units:[[type, r, c, helmet]]}]` on a level. Black's turn after
// White's `turn`th brings that wave in, one piece on each square given, or on the free square nearest it. Coming in is
// that turn: the new pieces neither move nor fire until the next one, and Black moves nothing else, though pieces of
// his already in range still fire. The engine's twin is waveIn in js/engine.js. White sees a wave coming for the
// WAVE_NOTICE turns before it: each piece's shape where it will land, and how many turns are left.
const WAVE_NOTICE=2;
function waveNotice(){return WAVE_NOTICE;}

function waveSquare(r,c){
  const at=idx(r,c),far=j=>(ROW(j)-r)**2+(COL(j)-c)**2;
  let to=-1;
  for(let j=0;j<pieces.length;j++)if(!pieces[j]&&!isTileBlocked(j)&&(to<0||far(j)<far(to)))to=j;
  return !pieces[at]&&!isTileBlocked(at)?at:to;
}
// the wave due on this turn of Black's, onto the board; true if one came in
function campaignWaveIn(){
  const wave=(campaignLevel.waves||[]).find(w=>w.turn===whiteTurnCount);
  if(!wave)return false;
  const came=[];
  for(const[type,r,c,helmet]of wave.units){
    const to=waveSquare(r,c);
    if(to<0)continue;
    const hp=helmet?FORTIFIED_HP:STATS[type].hp;
    pieces[to]={type,color:'b',hp,maxHp:hp,rolled:true};
    if(type==='pawn')pieces[to].firstMove=true;
    if(helmet)pieces[to].fortified=true;
    if(type==='bishop')pieces[to].mana=2;
    campaignEntered++;came.push(to);
  }
  if(!came.length)return false;
  campaignWave++;
  addLog('Wave '+campaignWave+' of '+campaignLevel.waves.length+': '+waveNames(wave));
  SFX.arrive(wave.units[0][0]);render();came.forEach(spawnFlash);
  return true;
}
// '2 knights and a rook'
function waveNames(wave){
  const n={};
  wave.units.forEach(([type,,,helmet])=>{const k=helmet?'helmeted pawn':type==='siege'?'Siege Tower':type;n[k]=(n[k]||0)+1;});
  const parts=Object.keys(n).map(k=>n[k]>1?n[k]+' '+k+'s':'a '+k);
  return parts.length<2?parts[0]:parts.slice(0,-1).join(', ')+' and '+parts[parts.length-1];
}
// how many of White's turns are left before a wave lands, this one included
function waveTurnsLeft(wave){return wave.turn-whiteTurnCount;}
function nextWave(){return campaignLevel&&(campaignLevel.waves||[]).find(w=>waveTurnsLeft(w)>0);}
// the status line on White's turns: what is coming, or how long is left
function waveStatus(){
  if(campaignLevel&&campaignLevel.loot)return guardStatus();   // js/utils/guards.js
  if(!campaignLevel||!campaignLevel.waves)return '';
  if(campaignLevel.winType==='slay')return bossStatus()||(nextWave()?waveWords():'');   // the monster first (The Long Night)
  const h=campaignLevel.swarm?pieces.findIndex(p=>p&&p.color==='w'&&p.hero&&p.hero.whirl):-1;
  return (h<0?'':whirlWait(h)?whirlLabel(h)+' turn'+(whirlWait(h)>1?'s':'')+' · ':'Whirlwind ready · ')+waveWords();
}
function waveWords(){
  const w=nextWave(),left=(campaignLevel.surviveTurns||0)-whiteTurnCount;
  if(!w&&campaignLevel.winType==='defeat')return 'That was the last wave: '+(campaignLevel.defeat-campaignBeaten())+' left';
  // on a `hold` stage only where you stand at the end counts, so it doesn't say "hold" (the user, 2026-12-29)
  if(!w){
    const end=left>1?'in '+left+' turns':'when this turn ends';
    return 'That was the last wave. '+(campaignLevel.winType==='hold'?'Be on a gold square '+end:left>1?left+' turns to go':'One turn to go');
  }
  const t=waveTurnsLeft(w);
  return t>waveNotice()?'Next wave in '+t+' turns':cap1(waveNames(w))+(t===1?' landing after this turn':' landing in '+t+' turns');
}
// square -> {piece, turns} for the wave in sight, drawn by js/render.js
function waveMarks(){
  const marks=new Map(),w=nextWave();
  if(!w||over||waveTurnsLeft(w)>waveNotice())return marks;
  for(const[type,r,c,helmet]of w.units)marks.set(idx(r,c),{piece:{type,color:'b',fortified:!!helmet},turns:waveTurnsLeft(w)});
  return marks;
}
// '5 of 12' on a level that is won by lasting, and '5' anywhere else
function turnCountText(){
  const lv=campaignLevel;
  return whiteTurnCount+(lv&&lv.waves&&lv.surviveTurns?' of '+lv.surviveTurns:'');
}
