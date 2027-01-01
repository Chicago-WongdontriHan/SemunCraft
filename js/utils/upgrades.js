// ── UPGRADES ─────────────────────────────────────────────────────────────────
// Seven upgrades a side researches once, from its King, each for the whole side and the rest of the game. Starting
// one takes the turn, as a spawn does (never on top of a pawn's order); one at a time; it counts down at the head
// of the side's own turns and is ready when it reaches nought. The King keeps spawning while it runs. The same
// rules are in js/engine.js (UPGRADES, hitDamage, maxHpOf, tickResearch), and tests/parity.test.js holds the
// two together. The state itself, `upgrades` and `research`, is in js/state.js. Below the rules: the Upgrades
// panel, between Actions and Map View.
// Attack and Health are for one type of piece, which the side picks as it starts them: `upgrades[c].attack` is
// that type (the others are just true), and so is `piece` on a research under way.
const ATTACK_PIECES=['knight','bishop','rook','queen','guardian','mage'];   // no pawn, nor the Siege (2 already) or the Paladin (kills)
const HEALTH_PIECES=['knight','bishop','rook','queen','siege','guardian','paladin','mage'];
const UPGRADES={
  attack:{gold:3,elixir:0,turns:4,pieces:ATTACK_PIECES},
  health:{gold:2,elixir:0,turns:4,pieces:HEALTH_PIECES},
  masonry:{gold:2,elixir:0,turns:5},
  deepMine:{gold:2,elixir:0,turns:4},
  longStride:{gold:2,elixir:0,turns:4},   // slideReach and beyondSight in js/utils/chess-moves.js
  farSight:{gold:2,elixir:0,turns:4},     // sightOf in js/state.js
  doubleMove:{gold:4,elixir:0,turns:5},   // js/utils/double-march.js
  // Attack and Health once more, dearer, once the first is ready (`after`), for a second kind of piece: still +1,
  // never twice on the same one (the user, 2026-12-28). They share the first one's box, name and words
  attack2:{gold:4,elixir:0,turns:4,pieces:ATTACK_PIECES,after:'attack'},
  health2:{gold:3,elixir:0,turns:4,pieces:HEALTH_PIECES,after:'health'},
};
const RECRUIT_COST={knight:3,rook:4};   // Masonry: the piece's parts and 1 Gold more

// ── the rules ────────────────────────────────────────────────────────────────
// Researching them, in every game but the campaign and the tutorial's lessons. In the campaign they are skills instead
// (js/utils/skills.js; the user, 2026-12-28: "so that user never upgrade in game"). The one lesson about them says which
// can be researched (`upgrades` in js/tutorial.js)
function upgradesAllowed(){return !campaignLevel||!!campaignLevel.upgrades;}
function resetUpgrades(){upgrades={w:{},b:{}};research={w:null,b:null};kingRecruit=null;}
function hasUpgrade(color,id){return !!(upgrades[color]&&upgrades[color][id]);}
// is this type one of the (up to two) that the side's Attack or Health names, or in the list the campaign's skill
// tree gives (`attacks`, `healths`: js/utils/skills.js)
function upgradeFor(color,id,type){const u=upgrades[color];return !!u&&(u[id]===type||u[id+'2']===type||(!!u[id+'s']&&u[id+'s'].includes(type)));}
// the health a piece of this side is made with: 1 more for a type its Health upgrade names
function maxHpOf(type,color){return STATS[type].maxHp+(upgradeFor(color,'health',type)?1:0);}
function freshPiece(type,color){const hp=maxHpOf(type,color);return{type,color,hp,maxHp:hp};}
// what a held gold mine pays a turn, in sixths of a Gold: 2 with Deep Mine
function mineRate(color){return hasUpgrade(color,'deepMine')?2:1;}
// what one hit does to its target: a Siege 2, a Paladin all of it, the type its side's Attack upgrade names 2,
// anything else 1 (whatever else the shot catches takes 1: siegeSplash and the lines in js/combat.js)
function hitDamage(ap,t,color){
  if(!ap)return 1;
  if(ap.type==='siege')return 2;
  if(ap.type==='paladin')return t.boss?SemunBoss.PALADIN_HIT:t.hp;   // no lance fells a monster at a blow
  if(ap.hero&&ap.hero.sword)return 2;   // Pip's Sword (js/utils/skills.js)
  return upgradeFor(color,'attack',ap.type)?2:1;
}
// research that comes due at the head of `own`'s turn (turnUpkeep); without one, both sides'
function tickResearch(own){
  for(const c of own?[own]:['w','b']){
    const r=research[c];
    if(!r||--r.turns>0)continue;
    upgrades[c][r.id]=r.piece||true;research[c]=null;
    // the pieces on the board gain theirs now, wounded or not; later ones are made with it (freshPiece)
    if(r.id==='health'||r.id==='health2')pieces.forEach(p=>{if(p&&p.color===c&&p.type===r.piece){p.maxHp++;p.hp++;}});
    if(c===viewColor()){addLog(upgradeName(r.id,r.piece)+' is ready');if(!fastPlay())SFX.extract();}
    else if(mapCheat||r.piece)addLog(sideName(c)+' has '+upgradeName(r.id,r.piece));   // a picked piece is no secret
  }
}
function sideName(c){return bigGame?wrName(c):SIDE_NAMES[c];}
// online the other side's research arrives with its turn (takeState in js/pvp.js): what it picked is told
function tellPicks(c,upBefore,rsBefore){
  const r=research[c];
  if(r&&r.piece&&!(rsBefore&&rsBefore.id===r.id))addLog(sideName(c)+' researches '+upgradeName(r.id,r.piece));
  for(const id in upgrades[c])if(UPGRADES[id]&&UPGRADES[id].pieces&&!(upBefore&&upBefore[id]))addLog(sideName(c)+' has '+upgradeName(id,upgrades[c][id]));
}
function kingOf(color){return pieces.findIndex(p=>p&&p.color===color&&p.type==='king');}
// why this seat can't start a research (or recruit, for `gold`) now, or '' when it can
function kingBusy(gold,need){
  const mc=myColor();
  if(over)return 'The game is over';
  if(watchOnly())return gameMode==='replay'?'This is a replay':'The AIs choose their own';
  if(!isMyTurn()||thinking)return rtOn()?'You are out':'Wait for your turn';
  if(kingOf(mc)<0)return 'No King to order it';
  if(ordersOnly(mc))return halfTurnMsg();
  if(spawnRemaining()<gold)return 'Needs '+gold+' Gold';
  if(need&&elixir[mc]<need)return 'Needs '+need+' Elixir';
  return '';
}
function researchBlock(id,piece){
  const mc=myColor(),u=UPGRADES[id];
  if(!upgradesAllowed()||!u||hasUpgrade(mc,id))return 'Not available';
  if(u.after&&!hasUpgrade(mc,u.after))return 'Needs '+UPGRADE_TEXT[u.after].name+' first';
  if(campaignLevel&&Array.isArray(campaignLevel.upgrades)&&!campaignLevel.upgrades.includes(u.after||id))return isTutorialActive()?'Not in this step':'Not on this level';
  if(piece&&campaignLevel&&campaignLevel.upgradePick&&campaignLevel.upgradePick!==piece)return 'Pick the '+cap1(campaignLevel.upgradePick)+' in this step';
  if(id==='doubleMove'&&rtOn())return 'Not in real time';
  if(research[mc])return research[mc].id===id?'Under way':upgradeName(research[mc].id)+' is under way: one at a time';
  return kingBusy(u.gold,u.elixir);
}
// the kinds of piece Attack or Health can be picked for: the second one's leave out what the first was for
function researchPieces(id){const u=UPGRADES[id];return u&&u.pieces&&u.pieces.filter(p=>!u.after||p!==upgrades[myColor()][u.after]);}
function startResearch(id,piece){
  const list=researchPieces(id);
  if(!list)piece=undefined;
  const why=researchBlock(id,piece)||(list&&!list.includes(piece)?'Pick a piece for it first':'');
  if(why){setStatus(why);return;}
  if(rtOrder('research',id,piece))return;
  const mc=myColor(),u=UPGRADES[id];
  goldSpent[mc]+=u.gold;elixir[mc]-=u.elixir;
  research[mc]=piece?{id,turns:u.turns,piece}:{id,turns:u.turns};
  dropHand();
  addLog('Researching '+upgradeName(id,piece)+': ready in '+u.turns+' turns');SFX.order();tutCheckAction('research',{id,piece});
  render();endTurn();
}
// Masonry: the King takes a Knight or a Rook straight onto a free square beside him
function recruitBlock(piece){
  if(!goldAllowed()||!hasUpgrade(myColor(),'masonry')||!RECRUIT_COST[piece])return 'Not available';
  return kingBusy(RECRUIT_COST[piece],0);
}
function recruitAt(to,piece){
  const mc=myColor(),ki=kingOf(mc),why=recruitBlock(piece);
  if(why){setStatus(why);return;}
  if(!adj8(ki).includes(to)||pieces[to]||isTileBlocked(to)){setStatus('Tap a free square beside the King');return;}
  if(rtOrder('recruit',to,piece))return;
  pieces[to]={...freshPiece(piece,mc),newborn:true};
  goldSpent[mc]+=RECRUIT_COST[piece];
  dropHand();
  movedThisTurn=to;   // it holds its fire this turn, as a merge's new piece does
  addLog('Recruited a '+piece+' ('+goldText(spawnRemaining())+' Gold left)');spawnFlash(to);SFX.arrive(piece);tutCheckAction('recruit',{to});
  endTurn();
}
// what is in hand, and any skill half aimed, is put away
function dropHand(){
  scryMode=meteorMode=targetMode=blinkMode=false;scrySrc=meteorSrc=targetSrc=blinkSrc=-1;
  selectedPieces=new Set();kingSelected=false;kingRecruit=null;
}

// ── the panel ────────────────────────────────────────────────────────────────
const UPGRADE_TEXT={
  attack:{name:'Attack +1',icon:'attackUp',text:'Pick one kind of piece. Its shots do 1 more damage to the piece they aim at. Once ready, you can research it once more, for a second kind.'},
  health:{name:'Health +1',icon:'healthUp',text:'Pick one kind of piece. Those you have and those you make later get 1 more HP. Once ready, you can research it once more, for a second kind.'},
  masonry:{name:'Masonry',icon:'masonry',text:'Your King can recruit a Knight (3 Gold) or a Rook (4 Gold) onto a square beside him.'},
  deepMine:{name:'Deep Mine',icon:'deepMine',text:'Every gold mine you hold pays double: a third of a Gold each turn, not a sixth.'},
  longStride:{name:'Long Stride',icon:'longStride',text:'Your Rooks, Bishops and Queens move any distance along their lines, as in chess, as far as your side can see: the whole line with Map Cheat on. Their attacks stay the same.'},
  farSight:{name:'Far Sight',icon:'farSight',text:'Every piece of yours sees 1 square farther, so Rooks and Siege Towers need a spotter less often. What a piece can hit stays the same. No use with Map Cheat on, which shows everything.'},
  doubleMove:{name:'Double March',icon:'doubleMove',text:'After you move a piece, you may move another one in the same turn, or press Skip turn to stop at one. Neither fires that turn. Only plain moves count: a merge, a spawn or an ambush still takes the whole turn.'},
};
// pictures of their own, with no piece in them (the user, 2026-12-28): Attack and Health are for any piece you pick,
// Deep Mine is a pickaxe over gold and Far Sight a spyglass. Three show pieces at it (the user, 2027-01-01): Masonry the King with
// the knight and the rook he can now make, Long Stride a rook at speed, Double March a pawn and a knight
// taking one step each at the same time (no speed lines: it is "not speed up but two pieces moving at their own speed together"). A box wears a piece only once one is picked for it.
const UP_PLUS='<g fill="none" stroke-linecap="round"><path d="M37 30v12M31 36h12" stroke="#1d160c" stroke-width="8"/><path d="M37 30v12M31 36h12" stroke="#8FE39A" stroke-width="4"/></g>';
const upSpeed=d=>[['#1d160c',6.4],['#F0B73A',3.4]].map(([c,w])=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round"/>').join('');
// an arrow pointing one step up, its tip at x,y
const upStep=(x,y)=>[['#1d160c',6.4],['#F0B73A',3.2]].map(([c,w])=>'<path d="M'+x+' '+(y+9)+'V'+y+'M'+(x-5)+' '+(y+4.5)+'L'+x+' '+y+'L'+(x+5)+' '+(y+4.5)+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>').join('');
// a piece's own drawing inside the 48x48 picture, leaning forward by `lean` degrees
const upPiece=(t,x,y,size,lean)=>'<g transform="translate('+x+','+y+')'+(lean?' skewX('+lean+')':'')+'">'+pieceSVG(t,'w','forest',size,true)+'</g>';
const UPGRADE_ART={
  attack:'<g stroke="#1d160c" stroke-width="2.4" stroke-linejoin="round"><path d="M41 5 L39 15 L20 34 L13 27 L32 8 Z" fill="#E9EEF2"/><path d="M41 5 L16.5 30.5" fill="none" stroke="#9AA9B4" stroke-width="2"/>'
    +'<path d="M8.5 25 L12 21.5 L26 35.5 L22.5 39 Z" fill="#F0B73A"/><path d="M13.5 30 L18 34.5 L10.5 42 L6 37.5 Z" fill="#8A5A2B"/></g>'+UP_PLUS,
  health:'<path d="M24 42 C10 32 5 25 5 17.5 A9.6 9.6 0 0 1 24 14 A9.6 9.6 0 0 1 43 17.5 C43 25 38 32 24 42 Z" fill="#E5484D" stroke="#1d160c" stroke-width="2.4" stroke-linejoin="round"/>'
    +'<path d="M11.5 17.5 A5 5 0 0 1 16 12.6" fill="none" stroke="#FFC9C4" stroke-width="3" stroke-linecap="round"/>'+UP_PLUS,
  deepMine:'<g stroke="#1d160c" stroke-width="2.4" stroke-linejoin="round"><path d="M11 43 L31 14 L35.5 17 L15.5 46 Z" fill="#8A5A2B"/><path d="M13 9 C24 2 39 7 45 23 C36 15 26 12 14 14.5 Z" fill="#DDE3E7"/>'
    +'<path d="M23 45 L25.5 37 L32 34 L36 38 L42 35.5 L46 45 Z" fill="#F0B73A"/></g><path d="M29 40 L32 37.5 M39 41 L41.5 39" stroke="#FFF0B8" stroke-width="2.4" stroke-linecap="round"/>',
  get longStride(){return upSpeed('M5 13H19M9 23H17M4 33H15M10 43H20')+upPiece('rook',17,2,42,-14);},
  get masonry(){return '<circle cx="24" cy="27" r="17" fill="#F0B73A" opacity=".35"/><circle cx="24" cy="27" r="12.5" fill="#FFE08A" opacity=".55"/>'
    +upPiece('knight',-4,-1,30)+upPiece('rook',22,-1,30)+upPiece('king',5,10,38);},
  farSight:'<g stroke="#1d160c" stroke-width="2.4" stroke-linejoin="round"><path d="M3.5 34 L13 26.5 L18 33 L8.5 40.5 Z" fill="#8A5A2B"/><path d="M12 24.5 L25 15 L31.5 23.5 L18.5 33.5 Z" fill="#B97A3D"/>'
    +'<path d="M23.5 12.5 L37 3.5 L45.5 15 L32.5 25 Z" fill="#F0B73A"/><path d="M37 3.5 L40 1.8 L47.6 12.6 L45.5 15 Z" fill="#8FD3F0"/></g><path d="M27.5 13.5 L37 7" stroke="#FFF0B8" stroke-width="2.2" stroke-linecap="round"/>'+UP_PLUS,
  get doubleMove(){return upStep(13,4)+upStep(35,4)+upPiece('pawn',-6,11,38)+upPiece('knight',15,10,38);},
};
const cap1=s=>s[0].toUpperCase()+s.slice(1);
const pluralPiece=p=>cap1(p)+'s';
// 'Masonry', or 'Attack +1 for Knights' once a piece is picked
function upgradeName(id,piece){return UPGRADE_TEXT[UPGRADES[id].after||id].name+(typeof piece==='string'?' for '+pluralPiece(piece):'');}
// the piece a side picked for an upgrade it has or is researching, or ''
function pickedPiece(color,id){
  const u=upgrades[color][id],r=research[color];
  return typeof u==='string'?u:r&&r.id===id&&r.piece||'';
}
function upgradePrice(id){const u=UPGRADES[id];return u.gold+' Gold'+(u.elixir?' + '+u.elixir+' Elixir':'');}
function turnsText(n){return n+' turn'+(n===1?'':'s');}
// where one side stands with an upgrade: 'ready', the turns left, or '' when it hasn't begun
function upgradeState(color,id){
  if(hasUpgrade(color,id))return 'ready';
  const r=research[color];return r&&r.id===id?turnsText(r.turns):'';
}
// Seven square picture boxes in two lines (one line until Double March made them seven; the user, 2026-12-29: "if upgrade is too many, use two lines?") (the user, 2026-12-27): the upgrade's own picture (UPGRADE_ART), or the piece
// it is for (the one picked) with the upgrade's sign in the corner. A number is the turns left, a tick is ready. The words are all on the card.
// Called by syncUI and, through syncPieceButtons, by every render.
function renderUpgrades(){
  const box=document.getElementById('upgrades-box'),el=document.getElementById('upgrades');if(!box||!el)return;
  const on=upgradesAllowed()&&!(bigGame&&pvpWatching()),ai=watchOnly(),mc=myColor();
  box.style.display=on?'':'none';
  if(!on){closeUpgradeCard();return;}
  wireUpgrades(el);
  const boxes=Object.keys(UPGRADES).filter(id=>!UPGRADES[id].after).map(id=>{
    const mark=c=>research[c]&&(research[c].id===id||research[c].id===id+'2')?String(research[c].turns):hasUpgrade(c,id)?'\u2713':'';
    const w=ai?mark('w'):mark(mc),b=ai?mark('b'):'';   // both sides' in an AI match, since neither is yours
    const cls=w==='\u2713'||b==='\u2713'?' up-ready':w||b?' up-running':!ai&&researchBlock(id)?' up-wait':'';
    const who=ai&&!pickedPiece('w',id)?'b':ai?'w':mc;
    const art=pickedPiece(who,id)||UPGRADE_TEXT[id].art||'',art2=pickedPiece(who,id+'2');   // the piece it was picked for, and the second
    return{id,w,b,cls:cls+(art2?' up-two':''),art,art2};
  });
  // rebuilt only when something it shows changes, so a tap in progress survives a render
  const key=mapTheme+ai+boxes.map(b=>b.w+'/'+b.b+b.cls+b.art+b.art2).join('|');
  if(el.dataset.key!==key){
    el.dataset.key=key;
    el.innerHTML=boxes.map(({id,w,b,cls,art,art2})=>'<button class="act-btn up-btn'+cls+'" data-up="'+id+'" aria-label="'+UPGRADE_TEXT[id].name+'">'
      +(art?pieceSVG(art,'w',mapTheme,40,true)+(art2?pieceSVG(art2,'w',mapTheme,40,true):'')+'<span class="up-sign">'+uiLabel(UPGRADE_TEXT[id].icon,'')+'</span>'
        :'<svg viewBox="0 0 48 48">'+UPGRADE_ART[id]+'</svg>')
      +(w?'<span class="up-mark">'+(ai?'W':'')+w+'</span>':'')+(b?'<span class="up-mark up-mark-b">B'+b+'</span>':'')+'</button>').join('');
  }
  if(upgradeCard)fillUpgradeCard();
}
// The card says what an upgrade does. The mouse over a box, or a finger held on it, shows it for as long as it
// stays there; a click or a quick tap pins it open with the button that starts the research, which takes a whole
// turn, so one tap must not spend it.
let upgradeCard=null,upgradeCardId=null,upgradePinned=false,upgradeHold=null,upgradeHeld=false;
let upgradePick='';   // the piece tapped on the open card, before Research confirms it
const UPGRADE_HOLD_MS=300;
function closeUpgradeCard(){
  if(!upgradeCard)return;
  upgradeCard.remove();upgradeCard=null;upgradeCardId=null;upgradePinned=false;upgradePick='';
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
// `saying` stands in for the reason it can't be researched, where only the card's size is wanted (upgradeCardStates)
function upgradeCardHtml(id,pinned,pick,saying){
  const t=UPGRADE_TEXT[id],ai=watchOnly(),mc=myColor(),s=ai?'':upgradeState(mc,id);
  const ids=UPGRADES[id+'2']?[id,id+'2']:[id];
  const offer=ai?id:ids.find(x=>!upgradeState(mc,x)&&(x===id||s==='ready')),list=offer&&researchPieces(offer);   // what can be researched next here
  const told=(x,st,p)=>'<div class="up-line">'+(st==='ready'?'\u2713 '+(p?p+': ready ':'Ready ')+'for the rest of the game':(p?p+': ready':'Ready')+' in '+st)+'</div>';
  let foot='',why='';   // the buttons only on a pinned card: a peeking one can't be reached
  if(!ai)for(const x of ids){const st=upgradeState(mc,x),p=pickedPiece(mc,x);if(st)foot+=told(x,st,p&&pluralPiece(p));}
  if(s==='ready'){
    if(id==='masonry'&&pinned)foot+='<div class="up-row">'+['knight','rook'].map(p=>{
      const w=recruitBlock(p);why=why||saying||w;
      return '<button class="king-choice-btn" '+(w?'disabled ':'')+'onclick="pickRecruit(\''+p+'\')">'+chipArt(p,mc)+(p==='knight'?'Knight ':'Rook ')+goldCost(RECRUIT_COST[p])+'</button>';}).join('')+'</div>';
  }
  if(offer){
    foot+='<div class="up-line">'+(offer!==id?'A second kind of piece: ':'')+upgradePrice(offer)+' \u00B7 ready in '+turnsText(UPGRADES[offer].turns)+' \u00B7 takes this turn</div>';
    why=saying||researchBlock(offer,pick);
    if(!ai&&pinned){
      if(list)foot+='<div class="up-picks">'+list.map(p=>'<button class="king-choice-btn up-pick'+(p===pick?' on':'')+'" aria-pressed="'+(p===pick)+'" onclick="pickUpgradePiece(\''+p+'\')">'
        +pieceSVG(p,mc,mapTheme,32,true)+'<span>'+cap1(p)+'</span></button>').join('')+'</div>';
      foot+='<div class="up-row"><button class="king-choice-btn on" '+(why||(list&&!pick)?'disabled ':'')+'onclick="confirmResearch(\''+offer+'\')">'
        +(!list?'Research':pick?'Research for '+pluralPiece(pick):'Pick a piece')+'</button></div>';
    }
  }
  // what the other side picked is no secret; in an AI match neither side is yours, so both are told
  if(UPGRADES[id].pieces)for(const c of bigGame?bigGame.order.filter(c=>c!==mc):ai?['w','b']:[mc==='w'?'b':'w']){
    const his=ids.filter(x=>pickedPiece(c,x)).map(x=>pluralPiece(pickedPiece(c,x))+(hasUpgrade(c,x)?'':' in '+upgradeState(c,x)));
    if(his.length)foot+='<div class="up-line">'+sideName(c)+': '+his.join(', ')+'</div>';
  }
  // the upgrade's picture fills what a short card has to spare, and never makes one taller
  const art=pinned&&list&&!ai?'':'<div class="up-art">'+(t.art?pieceSVG(t.art,'w',mapTheme,90,true):'<svg viewBox="0 0 48 48">'+UPGRADE_ART[id]+'</svg>')+'</div>';
  const at=foot.indexOf('<div class="up-row">');
  return '<b>'+t.name+'</b><p>'+t.text+'</p>'+(at<0?foot+art:foot.slice(0,at)+art+foot.slice(at))+(why?'<div class="up-why">'+why+'</div>':'');
}
// every card there can be, for its size (js/utils/fit-size.js): each upgrade unresearched, and done with a second
// one still to pick while the other side has two
function upgradeCardStates(pinned){
  const keep=[upgrades,research],out=[],why=upgradeName('health2')+' is under way: one at a time';
  const all={attack:'guardian',health:'guardian',masonry:true,deepMine:true,longStride:true,farSight:true},boxes=Object.keys(UPGRADES).filter(id=>!UPGRADES[id].after);
  try{
    for(const mine of [{},all]){
      const mc=myColor(),theirs={...all,attack2:'bishop',health2:'bishop'};
      upgrades=bigGame?Object.fromEntries(SIDES.map(c=>[c,theirs])):{w:theirs,b:theirs};upgrades[mc]=mine;research={w:null,b:null};
      for(const id of boxes)for(const pick of ['','bishop'])out.push(upgradeCardHtml(id,pinned,pick,why));
    }
  }finally{[upgrades,research]=keep;}
  return out;
}
function fillUpgradeCard(){
  const id=upgradeCardId,html=upgradeCardHtml(id,upgradePinned,upgradePick);
  if(upgradeCard.dataset.html!==html){upgradeCard.dataset.html=html;upgradeCard.innerHTML=html;}
  keepSize(upgradeCard,[upgradePinned,watchOnly(),myColor(),mapTheme].join(),()=>upgradeCardStates(upgradePinned),(c,x)=>{c.innerHTML=x;});
  // beside the panel where it is a column, above the buttons where it is a strip under the board (a phone)
  const btn=document.querySelector('.up-btn[data-up="'+id+'"]');if(!btn)return;
  const r=btn.getBoundingClientRect(),panel=document.getElementById('right-panel').getBoundingClientRect();
  const w=upgradeCard.offsetWidth,h=upgradeCard.offsetHeight,column=panel.width<innerWidth*.6;
  const left=column?panel.left-w-8:r.left+r.width/2-w/2,top=column?r.top+r.height/2-h/2:r.top-h-8;
  upgradeCard.style.left=Math.max(6,Math.min(left,innerWidth-w-6))+'px';
  upgradeCard.style.top=Math.max(6,Math.min(top,innerHeight-h-6))+'px';
}
function pickUpgradePiece(p){upgradePick=p;fillUpgradeCard();}
function confirmResearch(id){const p=upgradePick;closeUpgradeCard();startResearch(id,p);}
// the recruit is then placed on the board, as a spawned pawn is (setKingMode in js/actions.js)
function pickRecruit(piece){
  const why=recruitBlock(piece);closeUpgradeCard();
  if(why){setStatus(why);return;}
  dropHand();setKingMode(kingOf(myColor()),piece);
}
