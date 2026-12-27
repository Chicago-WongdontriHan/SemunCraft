// ── UPGRADES ─────────────────────────────────────────────────────────────────
// Four upgrades a side researches once, from its King, each for the whole side and the rest of the game. Starting
// one takes the turn, as a spawn does (never on top of a pawn's order); one at a time; it counts down at the head
// of the side's own turns and is ready when it reaches nought. The King keeps spawning while it runs. The same
// rules are in js/engine.js (UPGRADES, hitDamage, bishopReach, tickResearch), and tests/parity.test.js holds the
// two together. The state itself, `upgrades` and `research`, is in js/state.js. Below the rules: the Upgrades
// panel, between Actions and Map View.
const UPGRADES={
  lance:{gold:2,elixir:0,turns:4},
  masonry:{gold:2,elixir:0,turns:5},
  swiftStrip:{gold:1,elixir:0,turns:4},
  longDiagonal:{gold:2,elixir:0,turns:4},
};
const RECRUIT_COST={knight:3,rook:4};   // Masonry: the piece's parts and 1 Gold more
const LANCE_DAMAGE=2, LONG_DIAGONAL=3;

// ── the rules ────────────────────────────────────────────────────────────────
// every game but the campaign's levels and the tutorial's lessons, which are balanced without them, except the
// lesson about them (its board says which can be researched: `upgrades` in js/tutorial.js)
function upgradesAllowed(){return !campaignLevel||!!campaignLevel.upgrades;}
function resetUpgrades(){upgrades={w:{},b:{}};research={w:null,b:null};kingRecruit=null;}
function hasUpgrade(color,id){return !!(upgrades[color]&&upgrades[color][id]);}
// how far a bishop of this side reaches along a diagonal: 2, or 3 with Long Diagonal (it still moves 2)
function bishopReach(color){return hasUpgrade(color,'longDiagonal')?LONG_DIAGONAL:2;}
// what one hit does: a Siege 2, a Paladin all of it, a Knight with Lance 2 on a helmet, anything else 1
function hitDamage(ap,t,color){
  if(!ap)return 1;
  if(ap.type==='siege')return 2;
  if(ap.type==='paladin')return t.hp;
  if(ap.type==='knight'&&t.type==='pawn'&&t.fortified&&hasUpgrade(color,'lance'))return LANCE_DAMAGE;
  return 1;
}
// research that comes due at the head of `own`'s turn (turnUpkeep); without one, both sides'
function tickResearch(own){
  for(const c of own?[own]:['w','b']){
    const r=research[c];
    if(!r||--r.turns>0)continue;
    upgrades[c][r.id]=true;research[c]=null;
    if(c===viewColor()){addLog(UPGRADE_TEXT[r.id].name+' is ready');if(!fastPlay())SFX.extract();}
    else if(mapCheat)addLog((c==='w'?'White':'Black')+' has '+UPGRADE_TEXT[r.id].name);
  }
}
function kingOf(color){return pieces.findIndex(p=>p&&p.color===color&&p.type==='king');}
// why this seat can't start a research (or recruit, for `gold`) now, or '' when it can
function kingBusy(gold,need){
  const mc=myColor();
  if(over)return 'The game is over';
  if(gameMode==='aivsai')return 'The AIs choose their own';
  if(!isMyTurn()||thinking)return 'Wait for your turn';
  if(kingOf(mc)<0)return 'No King to order it';
  if(ordersOnly(mc))return HALF_TURN_MSG;
  if(spawnRemaining()<gold)return 'Needs '+gold+' Gold';
  if(need&&elixir[mc]<need)return 'Needs '+need+' Elixir';
  return '';
}
function researchBlock(id){
  const mc=myColor(),u=UPGRADES[id];
  if(!upgradesAllowed()||!u||hasUpgrade(mc,id))return 'Not available';
  if(campaignLevel&&Array.isArray(campaignLevel.upgrades)&&!campaignLevel.upgrades.includes(id))return 'Not in this step';
  if(research[mc])return research[mc].id===id?'Under way':UPGRADE_TEXT[research[mc].id].name+' is under way: one at a time';
  return kingBusy(u.gold,u.elixir);
}
function startResearch(id){
  const why=researchBlock(id);
  if(why){setStatus(why);return;}
  const mc=myColor(),u=UPGRADES[id];
  goldSpent[mc]+=u.gold;elixir[mc]-=u.elixir;
  research[mc]={id,turns:u.turns};
  dropHand();
  addLog('Researching '+UPGRADE_TEXT[id].name+': ready in '+u.turns+' turns');SFX.order();tutCheckAction('research',{id});
  render();endTurn();
}
// Masonry: the King takes a Knight or a Rook straight onto a free square beside him
function recruitBlock(piece){
  if(!upgradesAllowed()||!hasUpgrade(myColor(),'masonry')||!RECRUIT_COST[piece])return 'Not available';
  return kingBusy(RECRUIT_COST[piece],0);
}
function recruitAt(to,piece){
  const mc=myColor(),ki=kingOf(mc),why=recruitBlock(piece);
  if(why){setStatus(why);return;}
  if(!adj8(ki).includes(to)||pieces[to]||isTileBlocked(to)){setStatus('Tap a free square beside the King');return;}
  pieces[to]={type:piece,color:mc,hp:STATS[piece].hp,maxHp:STATS[piece].maxHp,newborn:true};
  goldSpent[mc]+=RECRUIT_COST[piece];
  dropHand();
  movedThisTurn=to;   // it holds its fire this turn, as a merge's new piece does
  addLog('Recruited a '+piece+' ('+goldText(spawnRemaining())+' Gold left)');spawnFlash(to);SFX.arrive(piece);tutCheckAction('recruit',{to});
  endTurn();
}
// what is in hand, and any skill half aimed, is put away
function dropHand(){
  scryMode=stripMode=meteorMode=targetMode=false;scrySrc=stripSrc=meteorSrc=targetSrc=-1;
  selectedPieces=new Set();kingSelected=false;kingRecruit=null;
}

// ── the panel ────────────────────────────────────────────────────────────────
const UPGRADE_TEXT={
  lance:{name:'Lance',icon:'lance',art:'knight',text:'Your Knights deal 2 damage to a pawn in a helmet, instead of 1.'},
  masonry:{name:'Masonry',icon:'masonry',art:'rook',text:'Your King can recruit a Knight (3 Gold) or a Rook (4 Gold) onto a square beside him.'},
  swiftStrip:{name:'Swift Strip',icon:'swiftStrip',art:'fortified',text:'Stripping a helmet no longer ends your turn, and the Bishop still attacks. Once a turn for each Bishop.'},
  longDiagonal:{name:'Long Diagonal',icon:'longDiagonal',art:'bishop',text:'Your Bishops attack, heal and see 3 squares along their diagonals. They still move 2.'},
};
function upgradePrice(id){const u=UPGRADES[id];return u.gold+' Gold'+(u.elixir?' + '+u.elixir+' Elixir':'');}
function turnsText(n){return n+' turn'+(n===1?'':'s');}
// where one side stands with an upgrade: 'ready', the turns left, or '' when it hasn't begun
function upgradeState(color,id){
  if(hasUpgrade(color,id))return 'ready';
  const r=research[color];return r&&r.id===id?turnsText(r.turns):'';
}
// Four square picture boxes in one line (the user, 2026-12-27): the piece each one is for, with the upgrade's own
// sign in the corner. A number is the turns left, a tick is ready. The words are all on the card.
// Called by syncUI and, through syncPieceButtons, by every render.
function renderUpgrades(){
  const box=document.getElementById('upgrades-box'),el=document.getElementById('upgrades');if(!box||!el)return;
  const on=upgradesAllowed(),ai=gameMode==='aivsai',mc=myColor();
  box.style.display=on?'':'none';
  if(!on){closeUpgradeCard();return;}
  wireUpgrades(el);
  const boxes=Object.keys(UPGRADES).map(id=>{
    const mark=c=>hasUpgrade(c,id)?'\u2713':research[c]&&research[c].id===id?String(research[c].turns):'';
    const w=ai?mark('w'):mark(mc),b=ai?mark('b'):'';   // both sides' in an AI match, since neither is yours
    const cls=w==='\u2713'||b==='\u2713'?' up-ready':w||b?' up-running':!ai&&researchBlock(id)?' up-wait':'';
    return{id,w,b,cls};
  });
  // rebuilt only when something it shows changes, so a tap in progress survives a render
  const key=mapTheme+ai+boxes.map(b=>b.w+'/'+b.b+b.cls).join('|');
  if(el.dataset.key!==key){
    el.dataset.key=key;
    el.innerHTML=boxes.map(({id,w,b,cls})=>'<button class="act-btn up-btn'+cls+'" data-up="'+id+'" aria-label="'+UPGRADE_TEXT[id].name+'">'
      +pieceSVG(UPGRADE_TEXT[id].art,'w',mapTheme,40,true)
      +'<span class="up-sign">'+uiLabel(UPGRADE_TEXT[id].icon,'')+'</span>'
      +(w?'<span class="up-mark">'+(ai?'W':'')+w+'</span>':'')+(b?'<span class="up-mark up-mark-b">B'+b+'</span>':'')+'</button>').join('');
  }
  if(upgradeCard)fillUpgradeCard();
}
// The card says what an upgrade does. The mouse over a box, or a finger held on it, shows it for as long as it
// stays there; a click or a quick tap pins it open with the button that starts the research, which takes a whole
// turn, so one tap must not spend it.
let upgradeCard=null,upgradeCardId=null,upgradePinned=false,upgradeHold=null,upgradeHeld=false;
const UPGRADE_HOLD_MS=300;
function closeUpgradeCard(){
  if(!upgradeCard)return;
  upgradeCard.remove();upgradeCard=null;upgradeCardId=null;upgradePinned=false;
  document.removeEventListener('pointerdown',upgradeCardOutside,true);
}
function upgradeCardOutside(e){
  if(upgradeCard&&!upgradeCard.contains(e.target)&&!(e.target.closest&&e.target.closest('.up-btn')))closeUpgradeCard();
}
function openUpgradeCard(id,pinned){
  closeUpgradeCard();
  upgradeCard=document.createElement('div');upgradeCard.id='upgrade-card';upgradeCardId=id;upgradePinned=pinned;
  if(!pinned)upgradeCard.className='up-peek';   // it passes the mouse through, so it can't flicker under it
  document.body.appendChild(upgradeCard);
  fillUpgradeCard();
  document.addEventListener('pointerdown',upgradeCardOutside,true);
}
function toggleUpgradeCard(id){
  if(upgradePinned&&upgradeCardId===id)closeUpgradeCard();else openUpgradeCard(id,true);
}
function wireUpgrades(el){
  if(el.dataset.wired)return;
  el.dataset.wired='1';
  const at=e=>{const b=e.target.closest&&e.target.closest('.up-btn');return b?b.dataset.up:null;};
  const letGo=()=>{clearTimeout(upgradeHold);if(!upgradePinned)closeUpgradeCard();};
  el.addEventListener('pointerover',e=>{const id=at(e);
    if(id&&e.pointerType==='mouse'&&!upgradePinned&&upgradeCardId!==id)openUpgradeCard(id,false);});
  el.addEventListener('pointerleave',letGo);
  el.addEventListener('pointerdown',e=>{const id=at(e);upgradeHeld=false;clearTimeout(upgradeHold);
    if(id&&e.pointerType!=='mouse')upgradeHold=setTimeout(()=>{upgradeHeld=true;openUpgradeCard(id,false);},UPGRADE_HOLD_MS);});
  el.addEventListener('pointerup',e=>{clearTimeout(upgradeHold);if(e.pointerType!=='mouse'&&upgradeHeld)letGo();});
  el.addEventListener('pointercancel',letGo);
  el.addEventListener('contextmenu',e=>e.preventDefault());   // a long press is ours, not the browser's menu
  el.addEventListener('click',e=>{const id=at(e);if(upgradeHeld){upgradeHeld=false;return;}if(id)toggleUpgradeCard(id);});
}
function fillUpgradeCard(){
  const id=upgradeCardId,t=UPGRADE_TEXT[id],s=gameMode==='aivsai'?'':upgradeState(myColor(),id);
  let foot='',why='';   // the buttons only on a pinned card: a peeking one can't be reached
  if(s==='ready'){
    foot='<div class="up-line">\u2713 Ready for the rest of the game</div>';
    if(id==='masonry'&&upgradePinned)foot+='<div class="up-row">'+['knight','rook'].map(p=>{
      const w=recruitBlock(p);why=why||w;
      return '<button class="king-choice-btn" '+(w?'disabled ':'')+'onclick="pickRecruit(\''+p+'\')">'+(p==='knight'?'\u265E Knight':'\u265C Rook')+' ('+RECRUIT_COST[p]+')</button>';}).join('')+'</div>';
  }else if(s)foot='<div class="up-line">Ready in '+s+'</div>';
  else{
    foot='<div class="up-line">'+upgradePrice(id)+' \u00B7 ready in '+turnsText(UPGRADES[id].turns)+' \u00B7 takes this turn</div>';
    why=researchBlock(id);
    if(gameMode!=='aivsai'&&upgradePinned)foot+='<div class="up-row"><button class="king-choice-btn on" '+(why?'disabled ':'')+'onclick="confirmResearch(\''+id+'\')">Research</button></div>';
  }
  const html='<b>'+t.name+'</b><p>'+t.text+'</p>'+foot+(why?'<div class="up-why">'+why+'</div>':'');
  if(upgradeCard.dataset.html!==html){upgradeCard.dataset.html=html;upgradeCard.innerHTML=html;}
  // beside the panel where it is a column, above the buttons where it is a strip under the board (a phone)
  const btn=document.querySelector('.up-btn[data-up="'+id+'"]');if(!btn)return;
  const r=btn.getBoundingClientRect(),panel=document.getElementById('right-panel').getBoundingClientRect();
  const w=upgradeCard.offsetWidth,h=upgradeCard.offsetHeight,column=panel.width<innerWidth*.6;
  const left=column?panel.left-w-8:r.left+r.width/2-w/2,top=column?r.top+r.height/2-h/2:r.top-h-8;
  upgradeCard.style.left=Math.max(6,Math.min(left,innerWidth-w-6))+'px';
  upgradeCard.style.top=Math.max(6,Math.min(top,innerHeight-h-6))+'px';
}
function confirmResearch(id){closeUpgradeCard();startResearch(id);}
// the recruit is then placed on the board, as a spawned pawn is (setKingMode in js/actions.js)
function pickRecruit(piece){
  const why=recruitBlock(piece);closeUpgradeCard();
  if(why){setStatus(why);return;}
  dropHand();setKingMode(kingOf(myColor()),piece);
}
