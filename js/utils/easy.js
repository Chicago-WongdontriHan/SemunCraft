// ── NORMAL AND HARD (and Brutal, js/utils/hard.js) ──────────────────────────────────────────────────────────
// Each campaign stage can be played on Normal or on Hard, picked on its briefing (the user, 2026-12-28). Hard is the
// stage as js/campaign.js has it. Normal is the same stage and the same enemy AI with what EASY changes: weaker enemies
// in Chapter 1, more Gold and turns, smaller waves and a poorer enemy King after it. Normal opens the next stage just
// the same but gives two stars at most (winning, and the second star's own condition) and no special star. Stars are
// skill points, so a Normal player has 28 at most by Chapter 3: the stages were tuned by simulation for that many.
// On screen the three are Normal, Hard and Brutal since 2026-12-30 (the user: "so that a new gamer naturally selects
// current easy mode"); they were Easy, Normal and Hard, and the code still says easy, plain and hard.
const EASY_STORE='semuncraft_campaign_easy';   // the last pick, '1' for Normal, '0' for Hard and '2' for Brutal; Normal until one is picked; it stays for the stages after it
const EASY_STARS=2;

// What Normal changes, by the stage's place in CAMPAIGN_LEVELS; `easyNote` says it on the briefing. Help is easy to
// overdo on a small board: an enemy that walks up to you is beaten by skipping every turn once your pieces are a
// little stronger, so a tree or other starting squares keep that from working on four stages of Chapter 1. After any
// change here, simulate a player who only skips.
const less=(i,n,not)=>CAMPAIGN_LEVELS[i].black.filter(p=>!not||!not(p)).map(p=>p.type==='pawn'?p:Object.assign({},p,{plus:-n}));
const LESS1='enemy pieces have 1 less Health',LESS2='enemy pieces have 2 less Health';
const EASY={
  // Chapter 1: weaker enemies, or a helmet more
  0:()=>({white:[{type:'pawn',r:0,c:0,fortified:true}],obstacles:[[1,1]],easyNote:'your pawn wears a helmet, and a guide shows each move'}),
  1:()=>({white:[{type:'pawn',r:0,c:0,fortified:true},{type:'pawn',r:2,c:0}],obstacles:[[1,1]],easyNote:'one of your pawns wears a helmet too'}),
  2:()=>({black:less(2,2),easyNote:'the enemy knight has 2 less Health and the bishop 1 less, and a guide shows how to beat the bishop'}),
  3:()=>({black:less(3,2),easyNote:LESS2}),
  4:()=>({black:less(4,2),white:[{type:'rook',r:0,c:0},{type:'knight',r:2,c:0}],easyNote:LESS2}),
  // the user's pick (2026-12-30): both knights stay and the queen has 2 Health. Rook and knight wait in the corners: from their
  // squares on Hard, skipping every turn wins
  8:()=>({black:CAMPAIGN_LEVELS[8].black.map(p=>({...p,plus:p.type==='queen'?-3:-2})),white:[{type:'rook',r:4,c:0},{type:'knight',r:4,c:4}],easyNote:'the queen and the knights have only 2 Health each'}),
  9:()=>({black:less(9,2),white:[{type:'pawn',r:3,c:4,fortified:true},{type:'pawn',r:4,c:3,fortified:true},{type:'mage',r:4,c:2}],easyNote:LESS2}),
  10:()=>({turnLimit:50,black:[{type:'warden',r:0,c:3,hp:9},...CAMPAIGN_LEVELS[10].black.slice(1)],easyNote:'10 more turns, and the Gatekeeper has 9 Health, not 14'}),
  6:()=>({black:less(6,2,p=>p.type==='queen'),turnLimit:80,easyNote:'he has no queen, his other pieces but the pawns have 2 less Health, and you have 16 more turns'}),
  // Chapter 2: more Gold and turns, weaker enemies
  12:()=>({spawnLimit:4,turnLimit:34,easyNote:'1 more Gold, 10 more turns, and a guide to spawning, merging and helmets'}),
  5:()=>({spawnLimit:4,black:less(5,1),desc:'Stand on the Mint floor while the presses wake. Your Gold does not grow.',easyNote:'1 more Gold, and '+LESS1}),
  13:()=>({spawnLimit:4,turnLimit:50,black:less(13,1),desc:'Your Gold does not grow. Two pawns merge into a Knight, and a third makes it a Bishop.',easyNote:'1 more Gold, 10 more turns, and '+LESS1}),
  14:()=>({spawnLimit:6,turnLimit:55,black:less(14,1,p=>p.r===3),easyNote:'2 more Gold, 10 more turns, one knight fewer, and '+LESS1}),
  15:()=>({spawnLimit:11,turnLimit:55,black:less(15,1,p=>p.type==='pawn'&&p.c===5),finale:Object.assign({},CAMPAIGN_LEVELS[15].finale,{every:5,first:4}),easyNote:'2 more Gold, 10 more turns, one helmet fewer, '+LESS1+', and the Toll Queen throws less often'}),
  // Chapter 3: more Gold, smaller waves (on the same turns, or near them)
  16:()=>({gold:6,easyNote:'4 more Gold, and smaller waves',
    waves:[{turn:2,units:[['knight',0,2]]},{turn:4,units:[['rook',0,3],['knight',2,0]]},{turn:7,units:[['rook',3,6]]}]}),
  17:()=>({gold:8,easyNote:'4 more Gold, and smaller waves',
    waves:[{turn:3,units:[['knight',0,2]]},{turn:5,units:[['rook',0,5]]},{turn:8,units:[['bishop',3,6]]},{turn:11,units:[['rook',0,3]]},{turn:13,units:[['pawn',0,4]]}]}),
  18:()=>({gold:9,easyNote:'6 more Gold, and smaller waves',skillFoes:{pip:[{type:'pawn',r:0,c:2},{type:'pawn',r:0,c:4}]},   // or Pip, left on the mine, lasts alone
    waves:[{turn:2,units:[['knight',4,0],['bishop',5,0]]},{turn:5,units:[['rook',0,5]]},{turn:8,units:[['rook',0,1],['knight',0,4]]},{turn:11,units:[['rook',0,6],['knight',0,5]]},{turn:15,units:[['rook',1,0]]}]}),
  19:()=>({gold:10,easyNote:'9 more Gold, and smaller waves',
    waves:[{turn:2,units:[['pawn',1,6,true],['pawn',0,2,true]]},{turn:5,units:[['pawn',0,2,true],['pawn',0,1,true]]},{turn:9,units:[['rook',0,3]]},{turn:13,units:[['pawn',0,3,true]]}],
    story:Object.assign({},CAMPAIGN_LEVELS[19].story,{win:[['pip','I counted every helmet, sire. Nobody is wearing them now.']]})}),
  20:()=>({gold:9,turnLimit:60,easyNote:'4 more Gold and 10 more turns, the Night Beast has 8 less Health, and smaller waves',
    black:[{type:'beast',r:0,c:3,hp:8}],skillFoes:{kingsword:[{type:'knight',r:2,c:2}]},   // or a King with his Sword, left alone, beats it
    waves:[{turn:6,units:[['pawn',1,1]]},{turn:13,units:[['pawn',1,3]]},{turn:21,units:[['knight',0,1]]},{turn:29,units:[['bishop',0,5]]}]}),
  // Chapter 4: more Gold for you, less for him, and a weaker King
  21:()=>({gold:12,enemyGold:0,turnLimit:70,black:weakKing(21,2),easyNote:'3 more Gold and 10 more turns; he starts without Gold, and his King has 2 less Health'}),
  22:()=>({gold:11,enemyGold:0,turnLimit:80,black:weakKing(22,2,p=>p.type==='rook'),easyNote:'3 more Gold and 10 more turns; he starts without Gold or his rook, and his King has 2 less Health'}),
  23:()=>({gold:13,enemyGold:0,turnLimit:85,black:weakKing(23,2,p=>p.type==='knight'||p.type==='pawn'&&p.c===4),easyNote:'3 more Gold and 10 more turns; he starts without Gold, his knight or one helmet, and his King has 2 less Health'}),
  24:()=>({gold:16,turnLimit:130,finale:Object.assign({},CAMPAIGN_LEVELS[24].finale,{hp:30,first:5,every:5}),
    white:CAMPAIGN_LEVELS[24].white.map(p=>p.type==='king'?Object.assign({},p,{plus:7}):p),black:CAMPAIGN_LEVELS[24].black.filter(p=>!['0,6','1,6','1,8','2,7'].includes(p.r+','+p.c)),
    easyNote:'6 more Gold and 20 more turns; he has one queen, one Siege Tower and no Paladin, casts less often, and has 15 less Health once his mirror breaks'}),
  // the two stages against Magpie: more Gold for you, and less Health for him
  25:()=>({gold:5,turnLimit:45,black:weakHero(25,1),easyNote:'2 more Gold and 10 more turns, and Magpie has 1 less Health'}),
  26:()=>({gold:11,enemyGold:0,turnLimit:70,black:weakHero(26,1,p=>p.type==='rook'&&p.c===4),easyNote:'3 more Gold and 10 more turns; his side starts without Gold and with one rook, and Magpie has 1 less Health'}),
  // the monsters: more Gold and turns for you, less Health for them
  27:()=>({turnLimit:60,black:less(27,3),easyNote:'10 more turns, and the Mummy has 3 less Health'}),
  // the three before the gate
  28:()=>({spawnLimit:11,turnLimit:65,black:less(28,1),desc:'A Guardian, a Mage and a Paladin. Your Gold does not grow.',easyNote:'3 more Gold, 10 more turns, and '+LESS1}),
  29:()=>({turnLimit:60,black:less(29,3),easyNote:'10 more turns, and the Kraken has 3 less Health'}),
  31:()=>({defeat:39,goal:'Beat all 39 of the swarm',easyNote:'a smaller swarm, 39 of them',
    waves:[{turn:2,units:[['pawn',6,2],['pawn',6,3],['pawn',6,4]]},{turn:4,units:[['pawn',1,0],['pawn',3,0],['pawn',5,0],['pawn',3,6]]},{turn:7,units:[['knight',0,3],['pawn',0,1],['pawn',0,5],['pawn',6,1],['pawn',6,5]]},
      {turn:10,units:[['pawn',0,2],['pawn',0,4],['pawn',6,2],['pawn',6,4],['knight',3,0],['knight',3,6]]},{turn:13,units:[['rook',0,3],['pawn',1,0],['pawn',1,6],['pawn',5,0],['pawn',5,6],['pawn',0,1],['pawn',0,5],['knight',6,3]]},
      {turn:18,units:[['knight',0,3],['pawn',0,1],['pawn',0,5],['pawn',6,1],['pawn',6,5]]},
      {turn:23,units:[['knight',3,0],['knight',3,6],['pawn',0,3],['pawn',6,2],['pawn',6,4]]}]}),
  32:()=>({easyNote:'Pip has 2 more Health',
    white:[{type:'pawn',r:7,c:0,hero:Object.assign({},CAMPAIGN_LEVELS[32].white[0].hero,{hp:7})},CAMPAIGN_LEVELS[32].white[1]]}),
  33:()=>({easyNote:'Pip has 2 more Health, and one knight fewer',
    white:[{type:'pawn',r:0,c:2,hero:{hp:7}}],black:CAMPAIGN_LEVELS[33].black.slice(0,5)}),
  34:()=>({easyNote:'Pip has 4 more Health, and fewer of them come',   // much fewer, or much more Health, and skipping every turn wins
    white:[{type:'pawn',r:3,c:3,hero:Object.assign({},CAMPAIGN_LEVELS[34].white[0].hero,{hp:12})}],
    waves:CAMPAIGN_LEVELS[34].waves.map((w,k)=>k===3?{turn:w.turn,units:w.units.slice(0,2)}:w)}),
  30:()=>({gold:8,easyNote:'5 more Gold, and fewer pirates in the boats, with one Siege Tower',   // without that one, skipping every turn won with some skills
    waves:[{turn:2,units:[['pawn',2,2],['pawn',2,4]]},{turn:4,units:[['knight',2,3],['pawn',3,1]]},{turn:7,units:[['knight',2,3],['pawn',3,5]]},{turn:9,units:[['rook',5,1],['knight',2,4]]},{turn:12,units:[['queen',2,2],['knight',4,5]]},{turn:15,units:[['siege',2,3],['rook',6,5]]},{turn:17,units:[['queen',2,4],['rook',4,1]]}]}),
};
function weakKing(i,n,not){return CAMPAIGN_LEVELS[i].black.filter(p=>!not||!not(p)).map(p=>p.type==='king'?Object.assign({},p,{plus:-n}):p);}
function weakHero(i,n,not){return CAMPAIGN_LEVELS[i].black.filter(p=>!not||!not(p)).map(p=>p.hero?Object.assign({},p,{hero:Object.assign({},p.hero,{hp:p.hero.hp-n})}):p);}

function easyPicked(){try{return (localStorage.getItem(EASY_STORE)||'1')==='1';}catch(e){return true;}}
// `pick` is true for Normal, false for Hard and 'hard' for Brutal, here and below
function pickEasy(pick){try{localStorage.setItem(EASY_STORE,pick==='hard'?'2':pick?'1':'0');}catch(e){}}
// the stage at this place as it is played: on Normal or Brutal, a copy with what EASY or HARD changes
function campaignStage(i,pick){
  const lv=CAMPAIGN_LEVELS[i];
  if(pick==='hard')return HARD[i]?Object.assign({},lv,HARD[i](),{hard:true}):lv;
  return pick&&EASY[i]?Object.assign({},lv,EASY[i](),{easy:true}):lv;
}

// ── on the briefing and the result cards ─────────────────────────────────────
function easyChoice(i,lv,pick){
  const shut=!!HARD[i]&&!hardOpen(i);
  const b=(on,name,stars,off)=>'<button type="button" class="ui-btn'+(on===pick?' on':'')+'" aria-pressed="'+(on===pick)+'"'+(off?' disabled':'')+' onclick="chooseEasy('+(on==='hard'?'\'hard\'':on)+')">'+name+' <i'+(on==='hard'?' class="special">★':'>'+'★'.repeat(stars))+'</i></button>';
  return '<div class="level-pick" role="group" aria-label="Difficulty">'+b(true,'Normal',EASY_STARS)+b(false,'Hard',3)+(HARD[i]?b('hard','Brutal',1,shut):'')+'</div>'
    +'<div class="level-note">'+(pick==='hard'?'Compared with Hard: '+lv.hardNote+'. Bring your best skills.':pick?'Compared with Hard: '+lv.easyNote+'.':'The stage as it was made, for all three stars.')
    +(shut?' Brutal opens when this chapter is won.':'')+'</div>';
}
function chooseEasy(pick){
  pickEasy(pick);
  fillBriefing(document.getElementById('briefing-box'),briefingIdx);
}
// in the third star's place, unless it is won already
function easyBriefing(stars){return stars>EASY_STARS?'':'<div class="briefing-star go-star-off">☆ The third star is won on Hard</div>';}
// the next easier way to play a stage just lost
function easyRetryButton(lv){
  const b=document.createElement('button');
  b.className='go-btn secondary';b.textContent='Try on '+(lv.hard?'Hard':'Normal');
  b.onclick=()=>{pickEasy(!lv.hard);hideGameOver();startCampaignLevel(campaignLevelId);};
  return b;
}
