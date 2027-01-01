// ── THE ENCYCLOPEDIA ─────────────────────────────────────────────────────────
// Settings → Encyclopedia (the user, 2026-12-28: "explains all piece/upgrade/gimmicks"): every piece, upgrade, skill
// and rule of the board, a tab for each. What the game already has written down is read from there, so it can't go out of
// date: HP and prices from the constants, the squares on a piece's little board from the movement code itself
// (encyReach), upgrades from UPGRADES and UPGRADE_TEXT, skills from SKILL_TREE. A new piece, or a rule that changes,
// needs its words changed here; tests/encyclopedia.test.js fails when a piece is missing or a recipe is wrong.

// `art` is the drawing; `type` what the rules call it; `from` every pair that merges into it
const ENCY_PIECES=[
  {art:'pawn',type:'pawn',name:'Pawn',from:[],how:'Your King spawns it for 1 Gold',
    move:'1 square in any direction. Its first move may be 2: straight ahead or sideways.',
    attack:'The 4 squares diagonally beside it, never straight ahead or sideways.',
    more:['The only piece that can work a gold mine or a spring.','The only piece that can set an ambush.','Can be fortified for 1 Gold.']},
  {art:'fortified',type:'pawn',helmet:true,name:'Fortified Pawn',from:[],how:'Fortify a pawn for 1 Gold',
    move:'As a pawn.',attack:'As a pawn.',
    more:()=>['Its armour mends 1 HP '+FORTIFIED_MEND+' turns after the last hit it took.','Merges only with a pawn, into a Rook.','Can’t work a mine or a spring.','A Bishop can take its helmet off for good.']},
  {art:'knight',type:'knight',name:'Knight',from:[['pawn','pawn']],
    move:'An L-shaped jump, over anything in the way.',attack:'The same L-shaped squares.',
    more:['Can merge with a Pawn, Knight or Bishop an L-jump away. That kind of merge doesn’t use up your turn.']},
  {art:'bishop',type:'bishop',name:'Bishop',from:[['pawn','knight']],
    move:'Up to 2 squares diagonally.',attack:()=>'Up to '+BISHOP_REACH+' squares diagonally. Pieces and obstacles block it.',
    more:['Heals a wounded friend on its diagonals.','Takes the helmets off enemy pawns nearby, by itself.','Scries: lights up any part of the board.','All three use mana.']},
  {art:'rook',type:'rook',name:'Rook',from:[['fortified','pawn'],['fortified','fortified']],
    move:'Up to 2 squares straight.',attack:'Up to 3 squares straight, past any pieces in between. Obstacles block it.',more:[]},
  {art:'queen',type:'queen',name:'Queen',from:[['knight','bishop']],
    move:'Up to 2 squares in any direction.',attack:'Up to 2 squares in the same 8 directions, over pieces and obstacles.',more:['The strongest piece that needs no Elixir.']},
  {art:'guardian',type:'guardian',name:'Guardian',from:[['rook','knight']],
    move:'Up to 2 squares straight.',attack:'Every square a Rook or a Knight could hit. A straight shot damages every enemy along its line.',
    more:['Sees 3 squares around it, not 2.','Merges no further.']},
  {art:'siege',type:'siege',name:'Siege Tower',from:[['rook','rook']],
    move:'1 square in any direction, given as an order: it arrives at the start of your next turn. It doesn’t fire on either turn.',
    attack:'2 to 4 squares straight, over everything. It can’t hit the square right beside it.',
    more:['Does 2 damage, and 1 to every other piece on the 8 squares around the target, yours too.','Right-click it, or tap it twice, to take it apart into two Rooks.']},
  {art:'mage',type:'mage',name:'Mage',from:[['bishop','rook']],
    move:'Up to 2 squares diagonally.',attack:'8 bent lines of fire: 1 square straight, then 2 diagonally. Every enemy on the line burns, behind obstacles too.',
    more:['Sees along its own lines of fire, even through fog.','Casts Meteor with its mana.','Merges no further.']},
  {art:'paladin',type:'paladin',name:'Paladin',from:[['knight','knight']],
    move:'An L-shaped jump, over anything in the way.',attack:'The same L-shaped squares. It destroys any target in one hit, then leaps onto its square.',
    more:['Never attacks by itself: you choose its target.','Merges no further.']},
  {art:'king',type:'king',name:'King',from:[],how:'You start with one',
    move:'1 square in any direction.',attack:'Any square beside him.',
    more:['Lose him and you lose the game.','With him in hand, tap an enemy beside him to strike it.','Spawns pawns beside him, and orders your upgrades.']},
  {art:'pip',type:'pawn',hero:true,name:'Pip',from:[],how:'Campaign only: the Pip Joins skill',hp:'2 to 6',
    move:'As a pawn.',attack:'As a pawn. The Captain Pip skill lets Pip strike in all 8 directions.',
    more:['Never merges and never wears a helmet.','Other skills teach Pip to strike through a line, hit beside the target, push it, and Blink over walls and enemies.','If Pip falls, Pip is back on the next stage.']},
  {art:'magpie',type:'pawn',color:'b',hero:true,name:'Magpie',from:[],how:'Campaign only: the enemy’s hero, in Chapters 3 and 4',hp:'4 to 6',
    move:'As a pawn.',attack:'As a pawn, but every hit does 2 damage. In Chapter 4 Magpie strikes in all 8 directions.',
    more:['The thief who took the Gold from the crown.','Never merges and never wears a helmet.','Tap Magpie during a stage to see what he can do.']},
];
const encyNames={pawn:'Pawn',fortified:'Fortified Pawn',knight:'Knight',bishop:'Bishop',rook:'Rook'};

// The rest of the rules, in groups: [name, icon (UI_ICONS), text, only where]
const ENCY_RULES=()=>[
  ['Your turn',[
    ['One action a turn','next','Move, merge, spawn, heal, cast, fortify or research: any one of these is your turn. You can also skip, and a turn with nothing left to do ends by itself. With Double March you may move two pieces.'],
    ['Attacks','attackUp','After your action, every piece of yours with an enemy in range fires by itself, once. The piece that just moved or healed holds its fire. A hit does 1 damage unless the piece says otherwise.'],
    ['Choosing a target','target','Drag a piece onto an enemy to aim it there: that is your turn. Right-click the piece, then the enemy, to aim without using the turn. With no target chosen, a piece picks the enemy King first, then usually the weakest enemy.'],
    ['Merging','merge','Drag a piece onto a friend beside it to make a stronger one at full HP. The Pieces tab shows every recipe.'],
    ['Ambush','ambush','Pick a square: after the enemy’s turn your pawn lands there and fires first, before you do anything. Setting it uses this turn. Until it lands the pawn stays where it is, in plain sight, and holds its fire, and it can’t move again on the turn it lands. If an enemy is standing on the square by then, the pawn strikes it instead.'],
  ]],
  ['Gold and Elixir',[
    ['Gold','coin','You start with '+GOLD_START+' and earn a sixth of a Gold each turn. It pays for pawns, helmets and upgrades. Campaign stages set their own amounts.'],
    ['Gold mine','deepMine','A plain pawn standing on one earns another sixth of a Gold each turn. A regular map has 3.'],
    ['Elixir','extract','Pays for the strongest merges: '+['paladin','mage','guardian','siege'].map(t=>ENCY_PIECES.find(p=>p.type===t).name+' '+ELIXIR_COST[t]).join(', ')+'.'],
    ['Spring','extract','A plain pawn standing on one draws half an Elixir each turn. A spring holds '+SPRING_CAP+'. Left alone, it gains 1 back every '+SPRING_REFILL+' turns.'],
    ['Spawn','spawn','Your King makes a pawn on a free square beside him for 1 Gold.'],
    ['Fortify','fortify','For 1 Gold a pawn puts on a helmet and has '+FORTIFIED_HP+' HP. Each pawn can do this once.'],
  ]],
  ['Mana and magic',[
    ['Mana','scry','Bishops and Mages hold up to 2. A new one starts with 1, and gains 1 every 3 turns it doesn’t spend any.'],
    ['Heal','heal','A Bishop gives 2 HP to a wounded friend up to '+BISHOP_REACH+' squares away on its diagonals. Costs 1 mana and your turn.'],
    ['Strip','strip','At the end of your turn, each Bishop with mana takes the helmet off one enemy pawn within 2 squares. Costs 1 mana but not your turn. That pawn can never wear a helmet again.'],
    ['Scry','scry','A Bishop lights up any 3x3 on the board for '+SCRY_TURNS+' turns, even inside undergrowth. Costs 2 mana and your turn.'],
    ['Meteor','meteor','A Mage calls a meteor onto a 2x2 within '+METEOR_REACH+' squares. It lands '+METEOR_TURNS+' turns later and does '+METEOR_DAMAGE+' damage to everyone there, yours too. Both sides see it coming. Costs '+METEOR_MANA+' mana and your turn.'],
  ]],
  ['The board',[
    ['Fog','map','You see 2 squares around each of your pieces, 3 with the Far Sight upgrade. Guardians see 1 more. You can’t attack what you can’t see. Map Cheat turns the fog off. Online, a room’s host can turn Map Cheat off for its players.'],
    ['Obstacles','masonry','Trees, palms, ruins, sandstone and sea rocks: nothing can stand on them. They stop the shots of Bishops and Rooks, and a Guardian’s straight shots. Knights, Queens, Mages and Siege Towers attack over them.'],
    ['Undergrowth','hide','Jungle maps only. A piece in it stays hidden, and nothing fires at it by itself. Send a piece into a bush next to it and it moves in, or attacks if somebody is hiding there. From farther off it can shoot at the bush, but if nobody is there the shot is wasted.'],
  ]],
  ['Campaign',[
    ['Stars','star','Each stage has 3 stars, and each star is a point for the skill tree. The blue special star is for winning on Brutal, with any skills, or on the bonus stage with none. It gives no point.'],
    ['Normal, Hard and Brutal','leaf','Picked before each stage. Normal opens the next stage too, but gives 2 stars at most and no special star. A stage keeps its best result. Brutal is in Chapters 2 to 4, on the stages where skills work, once all of the chapter is won: bring strong skills.'],
    ['Undo and Map Cheat','undo','On a campaign stage, Undo takes back your last move and the enemy’s answer, as often as you like. A stage won with it gives 2 stars at most and no special star. So does Map Cheat, where the stage starts with it off.'],
    ['Castling','masonry','On Clash in the Dunes only: a King who hasn’t moved goes 2 squares toward a Rook that hasn’t either, and the Rook crosses over. The way must be clear, and no enemy may have the King’s squares in range. Neither fires that turn.'],
    ['Waves','spawn','In Chapter 3 enemies arrive on set turns. Red shapes show where they will land, and the number is how many turns are left. They go for whoever stands on the mine or spring you hold, so don’t leave that piece alone.'],
    ['Being on the mine at the end','target','Where the goal is to be on a mine, a spring, a floor or a bridge when a turn ends, only that moment counts: any piece of yours on a gold square will do. You may leave and come back before then.'],
  ]],
  ['Pirates',[
    ['Boats','spawn','Boats with black sails come in from the open sea, one square a turn. Two turns before one lands, a red square shows where. The pirates aboard are ordinary pieces in pirate clothes. They can’t move or attack on the turn they land.'],
  ]],
  ['Monsters',[
    ['How a monster fights','target','A monster changes its way of attacking every 4 turns. It marks the squares it will hit in red a turn or two ahead, and strikes them right after your turn. Step off them in time. The number is how many turns are left.'],
    ['Hurting a monster','attackUp','A monster never merges. A Paladin does '+SemunBoss.PALADIN_HIT+' damage to it instead of destroying it, and a Meteor its usual '+METEOR_DAMAGE+'. At half HP it marks more squares each turn.'],
    ...Object.values(SemunBoss.KINDS).filter(k=>CAMPAIGN_LEVELS.some(lv=>(lv.black||[]).some(p=>SemunBoss.KINDS[p.type]===k)||lv.finale&&lv.finale.hp&&k===SemunBoss.KINDS.mirror)).map(k=>['The '+k.name,k.sign,k.cycle.map(c=>'<b>'+c.name+'</b>: '+c.tip).join('<br>')]),
    ['The Mirror King’s spells','mirror','While his Court stands he casts one every few turns, in this order.<br>'+SemunFinale.SPELLS.map(x=>'<b>'+x.name+'</b>: '+x.tip).join('<br>')],
    ['The Toll Queen','coin','On The Toll Road she throws one of these every 4 turns, for as long as she stands.<br>'+Object.values(CAMPAIGN_LEVELS[15].finale.words).map(x=>'<b>'+x.name+'</b>: '+x.tip).join('<br>')],
    ['Walls that change','mirror','On The Toll Road and in the last stage two sets of walls take turns standing. A pale wall shows where one rises next. It never rises under a piece.'],
  ]],
  ['Replays',[
    ['Watching a game again','next','Every game against the AI or online is saved when it ends: '+REPLAY_RECENT+' of the latest, and up to '+REPLAY_KEPT+' you mark to keep. Watch and share them from Replays on the main menu.'],
  ]],
  ['Online',[
    ['Turn clock','delay','In Find Match you have 45 seconds a turn. If time runs out your turn is skipped, and 3 in a row lose the game. In your own room you choose the limit, or none.'],
    ['Real time','skip','A room’s host can choose Real time instead of turns. Everyone moves whenever they like, then waits 4, 5 or 8 seconds before moving again; the ring at the top shows the wait. A move chosen early waits, with a small ticking clock on its piece, and goes by itself. Whoever reaches a square first has it. Your pieces fire right after your move. A turn is one such wait, for everyone at once. A minute without a move or a Skip and you are out.'],
  ]],
];
// signs that no button has: a target, a star and a leaf
const ENCY_ICONS={
  target:'<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  star:'<path d="M12 3.5l2.6 5.5 6 .8-4.4 4.1 1.1 6L12 17l-5.3 2.9 1.1-6-4.4-4.1 6-.8z"/>',
  mummy:'<path d="M6 20C5 9 7 4 12 4s7 5 6 16"/><path d="M8.5 9h7v4h-7z"/><path d="M8 16h8M8 19h8M10.5 11h.1M13.5 11h.1"/>',
  kraken:'<path d="M8 13C6 8 8 4 12 4s6 4 4 9"/><path d="M9 13c0 4-5 2-5 5 0 2 3 2 3 0M15 13c0 4 5 2 5 5 0 2-3 2-3 0M12 13v7M10.3 9.5h.1M13.7 9.5h.1"/>',
  mirror:'<path d="M6 21V9c0-4 3-6 6-6s6 2 6 6v12z"/><path d="M12 3l-2 6 4 3-3 4 2 5M14 12l4-1"/>',
  warden:'<path d="M5 21V4h3v2h3V4h2v2h3V4h3v17z"/><path d="M9 21v-6c0-3 6-3 6 0v6M9.5 10h.1M14.5 10h.1"/>',
  beast:'<path d="M5 4l4 4h6l4-4-1 9c0 5-3 8-6 8s-6-3-6-8z"/><path d="M9 12l2 1M15 12l-2 1M10.5 17h3"/>',
  coin:'<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10h5M9.5 14h5"/>',
  hide:'<path d="M5 20C5 10 10 5 20 4c0 10-5 15-13 14"/><path d="M5 20c2-5 5-8 9-10"/>',
};
function encyIcon(id){return ENCY_ICONS[id]?UI_LINE+ENCY_ICONS[id]+'</svg>':uiLabel(id,'');}

// ── a piece's little board ───────────────────────────────────────────────────
// The squares it can move to and hit from the middle of an empty 9x9, asked of the game's own movement code on a
// board lent to it for the moment: the one being played is put back untouched.
const ENCY_BOARD=9;
function encyReach(e){
  const keep=[COLS,ROWS,pieces,tileData,campaignLevel,upgrades];
  try{
    COLS=ROWS=ENCY_BOARD;pieces=new Array(81).fill(null);tileData=new Array(81).fill('');campaignLevel=null;upgrades={w:{},b:{}};
    const at=40;
    pieces[at]={type:e.type,color:'w',hp:1,maxHp:1};
    return{at,move:[...orderTargets(at)],hit:[...fireRange(at)]};
  }finally{[COLS,ROWS,pieces,tileData,campaignLevel,upgrades]=keep;}
}
function encyBoard(e){
  const {at,move,hit}=encyReach(e);
  let out='';
  for(let i=0;i<81;i++){
    const x=i%9*10,y=Math.floor(i/9)*10;
    out+='<rect x="'+x+'" y="'+y+'" width="10" height="10" fill="'+(hit.includes(i)?'#A8402F':(x+y)/10%2?'#2C4420':'#3A5729')+'"/>';
    if(move.includes(i))out+='<circle cx="'+(x+5)+'" cy="'+(y+5)+'" r="2.7" fill="#A6F07A" stroke="#16240C" stroke-width=".8"/>';
  }
  return '<div class="ency-board"><svg viewBox="0 0 90 90" role="img" aria-label="Where the '+e.name+' moves and attacks">'+out+'</svg><div class="ency-mid">'+pieceSVG(e.art,e.color||'w','forest',22,true)+'</div></div>';
}

// ── the pages ────────────────────────────────────────────────────────────────
const ENCY_TABS=[['pieces','Pieces'],['upgrades','Upgrades'],['skills','Skills'],['rules','Rules']];
let encyTab='pieces';
const encySay=x=>typeof x==='function'?x():x;
function encyHow(e){
  if(!e.from.length)return e.how;
  const cost=ELIXIR_COST[e.type];
  return e.from.map(p=>p.map(x=>encyNames[x]).join(' + ')).join(', or ')+(cost?', and '+cost+' Elixir':'');
}
function encyCard(art,name,tag,body,id){
  return '<article class="ency-card"'+(id?' id="ency-'+id+'"':'')+'><div class="ency-art">'+art+'</div><div class="ency-words"><h3>'+name+(tag?' <small>'+tag+'</small>':'')+'</h3>'+body+'</div></article>';
}
const encyHead=t=>'<h4 class="ency-head">'+t+'</h4>';
const ENCY_PAGES={
  pieces:()=>'<div class="ency-index">'+ENCY_PIECES.map(e=>'<button type="button" onclick="encyJump(\''+e.art+'\')" title="'+e.name+'" aria-label="'+e.name+'">'+pieceSVG(e.art,e.color||'w','forest',36,true)+'</button>').join('')+'</div>'
    +'<div class="ency-key"><span><i class="k-move"></i>moves</span><span><i class="k-hit"></i>attacks</span></div>'
    +ENCY_PIECES.map(e=>encyCard(encyBoard(e),e.name,(e.hp||(e.helmet?FORTIFIED_HP:STATS[e.type].hp))+' HP',
      '<p class="ency-from">'+pieceSVG(e.art,e.color||'w','forest',44,true)+'<span>'+encyHow(e)+'</span></p>'
      +'<p><b>Moves</b> '+encySay(e.move)+'</p><p><b>Attacks</b> '+encySay(e.attack)+'</p>'
      +encySay(e.more).map(x=>'<p>'+x+'</p>').join(''),e.art)).join(''),
  upgrades:()=>'<p class="ency-intro">Your King researches these during a game, one at a time. Starting one uses your turn, and it lasts for the rest of the game. In the campaign they are skills instead.</p>'
    +Object.keys(UPGRADES).filter(id=>!UPGRADES[id].after).map(id=>{
      const t=UPGRADE_TEXT[id],u=UPGRADES[id],again=UPGRADES[id+'2'];
      return encyCard(UPGRADE_ART[id]?'<svg viewBox="0 0 48 48">'+UPGRADE_ART[id]+'</svg>':pieceSVG(t.art,'w','forest',52,true),t.name,'',
        '<p class="ency-cost">'+upgradePrice(id)+' · ready in '+turnsText(u.turns)+'</p><p>'+t.text+'</p>'
        +(u.pieces?'<p>For: '+u.pieces.map(pluralPiece).join(', ')+'.</p>':'')+(again?'<p>The second kind costs '+upgradePrice(id+'2')+'.</p>':''));
    }).join(''),
  skills:()=>'<p class="ency-intro">Campaign only, once 2-1 is won. Every star you win is a point to spend in the skill tree, and Reset gives the points back. Skills work on stages where you have a King, and Pip’s own work where he stands alone too.</p>'
    +SKILL_TREE.map(b=>encyHead(b.name)+b.skills.map((s,k)=>encyCard(s.up?'<svg viewBox="0 0 48 48">'+UPGRADE_ART[s.up]+'</svg>':pieceSVG(s.art,'w','forest',52,true),s.name,pointsText(skillCost(b,k)),
      '<p>'+s.text+'</p>'+(skillNeeds(b,k).length?'<p class="ency-need">Needs '+needsText(b,skillNeeds(b,k))+'</p>':''))).join('')).join(''),
  rules:()=>ENCY_RULES().map(([head,list])=>encyHead(head)+list.map(([name,icon,text])=>encyCard('<span class="ency-sign">'+encyIcon(icon)+'</span>',name,'','<p>'+text+'</p>')).join('')).join(''),
};
function renderEncyclopedia(){
  document.getElementById('ency-tabs').innerHTML=ENCY_TABS.map(([id,name])=>'<button type="button" role="tab" class="ency-tab" aria-selected="'+(id===encyTab)+'" onclick="pickEncyTab(\''+id+'\')">'+name+'</button>').join('');
  const page=document.getElementById('ency-page');
  page.className='ency-'+encyTab;page.innerHTML=ENCY_PAGES[encyTab]();page.scrollTop=0;
}
function pickEncyTab(id){encyTab=id;renderEncyclopedia();}
function encyJump(art){
  const page=document.getElementById('ency-page'),card=document.getElementById('ency-'+art);
  page.scrollTop+=card.getBoundingClientRect().top-page.getBoundingClientRect().top-6;   // at once: a smooth scroll over twelve cards is slow
}
// opened over Settings, which is there again when it closes (closeMenu in js/ui.js)
function openEncyclopedia(){renderEncyclopedia();document.getElementById('encyclopedia').classList.add('show');}
