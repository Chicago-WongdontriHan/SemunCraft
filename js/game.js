// ── GAME ─────────────────────────────────────────────────────────────────────
// Play vs AI (the title screen's ⚔ button; "Quick Match" and, before that, "Single Player" in older notes): its own pre-game choices, made
// in its own setup overlay before Start Game (js/maps.js has the map library itself): which opponent, then
// which map (its own theme is baked in, see selectSpMap). The overlay itself matches the campaign select
// screen's own look (#campaign-select), not the plain title-screen buttons — a map or an opponent is a
// button you tap, never a native <select>.

// The opponents, in two ladders with the weakest at the top of each: the difficulties, and the challengers —
// networks that each play a style of their own. Each `id` is a NETAI_LEVELS entry (js/netai.js), and its line
// is shown under the ladders while it is picked. The challengers' order and strengths come from their games
// against Master and each other (js/netai.js's notes): against Master under the
// rules of 2027-01-01 (wins-losses-draws): Rush 0-28-20, Strip 6-20-22, Guardians 31-15-2, Trained 46-2-0.
const SP_OPPONENTS=[
  {id:'easy',     icon:'🌿',name:'Easy',     ladder:true,
   desc:'An early snapshot of the first training run. Loose play — good for learning the pieces.'},
  {id:'medium',   icon:'⚔', name:'Medium',   ladder:true,
   desc:'A later snapshot of the same run. It builds and attacks, but still blunders.'},
  {id:'hard',     icon:'🔥',name:'Hard',     ladder:true,
   desc:'The same run after 8 more hours of training: the strongest of these three networks.'},
  {id:'master',   icon:'👑',name:'Master',   ladder:true,
   desc:'The hand-written AI: nine battle plans, a different one each game, and it guards its King.'},
  {id:'rush',     icon:'⚡',name:'Rush',
   desc:'A march of helmeted pawns, that lands by ambush. It holds Master to a draw at times.'},
  {id:'strip',    icon:'✂', name:'Strip',
   desc:'Builds Bishops to strip your pawns’ helmets. Slow — it draws many games against Master.'},
  {id:'guardians',icon:'🛡️',name:'Guardians',
   desc:'A Guardian army that holds the mines and springs. It beats Master more often than not.'},
  {id:'trained',  icon:'🧠',name:'Trained',
   desc:'The strongest AI here. It upgrades its Knights early and wins with them. Beats Master in most games.'},
];
const SP_LEVELS=SP_OPPONENTS.map(o=>o.id);

// the last match started is set up again next visit (introNewPlayer, js/ui.js, also reads it: someone who
// has played one isn't new)
const VS_AI_STORE='semuncraft-quick-match'; // the key keeps the old Quick Match name, so a returning player's last match carries over
let spMapId='random-forest', spDifficulty='easy';
try{const saved=JSON.parse(localStorage.getItem(VS_AI_STORE)||'null');
  if(saved&&typeof saved.map==='string')spMapId=saved.map;
  if(saved&&SP_LEVELS.includes(saved.opponent))spDifficulty=saved.opponent;}catch(e){}

function showSpSetup(){
  const overlay=document.getElementById('sp-setup');if(!overlay)return;
  renderSpOpponents();
  selectSpDifficulty(spDifficulty);
  if(findMapById(spMapId).id!==spMapId)spMapId='random-forest';   // a saved map since deleted
  selectSpMap(spMapId);   // fresh preview + titleTileData for whichever map is (still) selected, and
                          // (re)builds the map list itself — see selectSpMap
  // new to the pieces: one line to where each can be tried (js/tutorial.js)
  document.getElementById('sp-practice').style.display=TUT_GROUPS.some(g=>g.lessons.some(l=>tutPassed()[l.id]))||loadCampaignProgress().some(Boolean)?'none':'';
  overlay.classList.add('show');fitSpDesc();
}
function renderSpOpponents(){
  const cols={true:document.getElementById('sp-opp-ladder'),false:document.getElementById('sp-opp-styles')};
  if(!cols.true||!cols.false||cols.true.querySelector('.diff-btn'))return;   // built once
  SP_OPPONENTS.forEach(o=>{
    const b=document.createElement('button');
    b.className='diff-btn';b.id='spd-'+o.id;b.textContent=o.icon+' '+o.name;
    b.onclick=()=>selectSpDifficulty(o.id);
    cols[!!o.ladder].appendChild(b);
  });
}
function hideSpSetup(){
  const overlay=document.getElementById('sp-setup');if(overlay)overlay.classList.remove('show');
}
// the maps, as tiles to tap (js/utils/map-tiles.js); the player's own can be deleted here
function renderSpMapList(){
  const list=document.getElementById('sp-map-list');
  if(list)fillMapTiles(list,spMapId,selectSpMap,deleteSpMap);
}
function deleteSpMap(id){
  deleteCustomMap(id);
  if(spMapId===id)selectSpMap('random-forest');
  renderSpMapList();
}
// picking a map previews it right away, the same trick selectMap already does for a plain theme
// (initGame reuses titleTileData so the board you start on is the one you just saw)
function selectSpMap(mapId){
  spMapId=mapId;
  loadMap(mapId);
  titleTileData=tileData.slice();
  titleAnimals=animals.map(a=>({...a}));
  stopAnimalLoop();animals=[];
  render();resizeBoard();
  renderSpMapList();   // rebuild so the newly-picked row's .sel highlight moves with it
}
function selectSpDifficulty(d){
  spDifficulty=d;
  SP_LEVELS.forEach(x=>{
    const b=document.getElementById('spd-'+x);if(b)b.classList.toggle('sel-map',x===d);
  });
  const o=SP_OPPONENTS.find(o=>o.id===d),desc=document.getElementById('sp-opp-desc');
  if(desc&&o){desc.innerHTML=spOppText(o);fitSpDesc();}
}
function spOppText(o){return '<b>'+o.name+'</b> — '+o.desc;}
function fitSpDesc(){keepSize(document.getElementById('sp-opp-desc'),'',SP_OPPONENTS,(el,o)=>{el.innerHTML=spOppText(o);});}   // js/utils/fit-size.js
function confirmStartSp(){
  try{localStorage.setItem(VS_AI_STORE,JSON.stringify({map:spMapId,opponent:spDifficulty}));}catch(e){}
  hideSpSetup();startGame(spDifficulty);
}

function startGame(mode){
  gameMode=mode;
  difficulty=SP_LEVELS.includes(mode)?mode:mode==='pvp'?'pvp':'easy';
  // start loading this difficulty's trained network (js/netai.js)
  if(mode!=='pvp'&&typeof netAiPreload==='function')netAiPreload();
  // reset board size and campaign state for non-campaign modes
  campaignLevel=null; campaignLevelId=-1;
  COLS=9; ROWS=9;
  if(mode!=='pvp')bigGame=null;
  document.getElementById('intro').classList.add('hidden');
  initGame();
}

function initGame(){
  if(typeof netAiResetProfile==='function')netAiResetProfile();   // Master draws a fresh strategy each game
  if(bigGame)COLS=ROWS=bigSize(bigGame.order.length);   // 3 or 4 players online (js/utils/big-game.js)
  pieces=new Array(ROWS*COLS).fill(null);
  const wKiPos=idx(7,1), bKiPos=idx(1,7);
  pieces[wKiPos]={type:'king',color:'w',hp:5,maxHp:5};
  pieces[bKiPos]={type:'king',color:'b',hp:5,maxHp:5};
  // place 3 starting pawns for each side on the king-adjacent tiles closest to the enemy king
  const wPawnTiles=adj8(wKiPos).filter(j=>!pieces[j]).sort((a,b)=>cheb(a,bKiPos)-cheb(b,bKiPos)).slice(0,3);
  wPawnTiles.forEach(j=>{pieces[j]={type:'pawn',color:'w',hp:STATS.pawn.hp,maxHp:STATS.pawn.maxHp,firstMove:true};});
  const bPawnTiles=adj8(bKiPos).filter(j=>!pieces[j]).sort((a,b)=>cheb(a,wKiPos)-cheb(b,wKiPos)).slice(0,3);
  bPawnTiles.forEach(j=>{pieces[j]={type:'pawn',color:'b',hp:STATS.pawn.hp,maxHp:STATS.pawn.maxHp,firstMove:true};});
  resetView();
  turn='w'; over=false; thinking=false; logLines=[]; kingSelected=false;
  whiteTargets={}; blackTargets={};
  spawnHistory=[]; blackSpawnHistory=[]; whiteTurnCount=0; blackTurnCount=0; movedThisTurn=-1; blackMovedThisTurn=-1;
  scans=[];meteors=[];flareTiles=[];sharedLog=[];turnPlaying=false;elixir={w:0,b:0};mineTurns={w:0,b:0};goldSpent={w:0,b:0};springs={};resetUpgrades();
  orderLeft={w:ORDER_BUDGET,b:ORDER_BUDGET};orderTurns=0;
  if(bigGame)bigDeal();
  exploredTiles=new Set();
  // regular games start fogged (the tutorial and campaign set their own default)
  mapCheat=false;
  const mcBtn=document.getElementById('btn-mapcheat');if(mcBtn)mcBtn.innerHTML=uiLabel('map','Map Cheat: OFF');
  const tc=document.getElementById('turn-counter');if(tc)tc.textContent='Turn 0';
  animalDivs.forEach(el=>el.remove());animalDivs.clear();
  // single-player: reuse title-screen map; PvP always regenerates
  if(!pvpActive&&gameMode!=='pvp'&&titleTileData){
    tileData=titleTileData.slice();
    animals=ANIMALS_ON?titleAnimals.map(a=>({...a})):[];
    animals.forEach(na=>{
      if(na.isMummy){
        const pr=Math.round(na.y-0.5),pc=Math.round(na.x-0.5);
        const si=inB(pr,pc)?idx(pr,pc):-1;
        if(si<0||isTileBlocked(si)){
          const empties=si>=0?adj8(si).filter(j=>!isTileBlocked(j)&&!pieces[j]):[];
          if(empties.length){
            na.x=COL(empties[0])+0.5;na.y=ROW(empties[0])+0.5;
            na.tx=na.x;na.ty=na.y;na.prevTileR=ROW(empties[0]);na.prevTileC=COL(empties[0]);
          }
        }
      }
    });
    if(ANIMALS_ON){startAnimalLoop();setTimeout(()=>renderAnimalOverlay(),50);}
  }else if(bigGame){
    bigMap((pvpDealtMap||{}).theme);resizeBoard();   // White's is sent to the others
  }else if(pvpActive&&(pvpRole==='host'||rtReferee())&&pvpDealsMap){
    loadMap(pvpDealtMap||pvpMapId);   // the map this host picked in the lobby (js/pvp.js); the guest is sent it
  }else{
    generateMap();
  }
  titleTileData=null; titleAnimals=null;
  // PvP: animals roam on each client's own clock and can't be kept in sync, so multiplayer has none
  if(gameMode==='pvp'){animals=[];stopAnimalLoop();}
  blackLastFrom=-1; blackLastTo=-1;
  targetMode=false; targetSrc=-1;
  dragSrc=-1; dragging=false;
  document.getElementById('ghost').style.display='none';
  document.getElementById('thinking-dot').classList.remove('on');
  document.getElementById('log').textContent='';
  if(!pvpActive && gameMode!=='pvp') pickStrategy();
  if(!bgmPaused&&!bgmPlaying) startBgm();
  if(typeof replayBegin==='function')replayBegin();   // written down from here on (js/utils/replay-record.js)
  syncUI(); render();
  setStatus("White's turn");
}

// ── PLAYING ON ───────────────────────────────────────────────────────────────
// The game is decided, but the board is still there. This picks it up again and lets the pieces fight
// on without the king that fell: nothing else ends a plain game, so it runs until the other king goes
// too (and then you can play on again). White takes the turn.
function keepPlaying(){
  if(campaignLevel||pvpActive||gameMode==='aivsai')return;
  hideGameOver();
  over=false;thinking=false;movedThisTurn=-1;blackMovedThisTurn=-1;
  turn='w';
  const dot=document.getElementById('thinking-dot');if(dot)dot.classList.remove('on');
  addLog('Playing on');
  startWhiteTurn();
}

// ── TURN MANAGEMENT ───────────────────────────────────────────────────────────
function startWhiteTurn(){
  turn='w';thinking=false;
  // the level may already be decided: its turns ran out, or the objective was met while Black moved
  if(campaignLevel&&!over){
    const r=checkCampaignWin();
    if(r){over=true;setTimeout(()=>handleCampaignEnd(r),300);return;}
  }
  landMeteors('w',beginWhiteTurn);   // at once, unless a meteor of White's has to fall first
}
function beginWhiteTurn(){
  tickScans('w');tickFlares('w');runMeteors('w');
  turnUpkeep('w');
  landingShots('w',openWhiteTurn);   // whoever came in by order fires before you choose
}
function openWhiteTurn(){
  if(over){   // an order that came due ended it
    const mine=pieces.some(q=>q&&q.color===myColor()&&q.type==='king');
    syncUI();render();
    if(campaignLevel){const cr=checkCampaignWin();setTimeout(()=>handleCampaignEnd(cr||'lose'),600);}
    else{setStatus(mine?'White wins! \u2654':'Black wins! \u265A');mine?SFX.win():SFX.lose();
      setTimeout(()=>showGameOver(mine?'win':'lose'),600);}
    return;
  }
  // an order that just landed can also complete the level's objective (a piece arriving on the tile it
  // has to reach, a strike that clears the last target) — judged now, as the engine's finishTurn does
  // after its upkeep, not a whole turn later
  if(campaignCheckpoint()){syncUI();render();return;}
  if(typeof undoMark==='function')undoMark();   // the Undo button comes back to here (js/utils/undo.js)
  syncUI();render();
  setStatus((campaignLevel&&campaignHint)||waveStatus()||bossStatus()||finaleStatus()||"White's turn");
  if(isTutorialActive())tutWhiteTurn();   // the lesson's prompts wait for this (js/tutorial.js)
}

// start-of-turn upkeep, for whichever side is about to move; in PvP each client only touches its own
// pieces, and classic mode now calls this once per side too (own='w' or 'b'), each right as that side's
// own turn begins, instead of bundling both together at the head of White's turn alone
function turnUpkeep(own){
  if(own===undefined)own=pvpActive?myColor():null;
  // clear newborn aura from previous turn
  for(let i=0;i<ROWS*COLS;i++){if(pieces[i]?.newborn&&(!own||pieces[i].color===own))pieces[i].newborn=false;}
  // a piece fought its way out of hiding at one square; once it's no longer standing there, whatever
  // it revealed no longer applies, and the next visit to undergrowth judges it fresh (inCover)
  for(let i=0;i<ROWS*COLS;i++){const p=pieces[i];if(p&&p.exposedAt!==undefined&&p.exposedAt!==i)delete p.exposedAt;}
  // bishop and Mage mana: +1 every 3 turns since it last changed (the Mage doesn't heal, but the same
  // field and the same clock do the job — lastHealTurn is just “when the mana last moved”)
  for(let i=0;i<ROWS*COLS;i++){
    const p=pieces[i];
    if(p&&(p.type==='bishop'||p.type==='mage')&&(!own||p.color===own)&&(p.mana||0)<2){
      const lastHeal=p.lastHealTurn||0;
      if(whiteTurnCount-lastHeal>=3&&whiteTurnCount>0){
        p.mana=Math.min(2,(p.mana||0)+1);
        p.lastHealTurn=whiteTurnCount; // reset cooldown from this regen
        if(p.mana===2)flashSq(i,'heal-flash');
      }
    }
  }
  // a fortified pawn's armour mends 1 HP five turns after the last hit it took (upkeep in engine.js)
  for(let i=0;i<ROWS*COLS;i++){
    const p=pieces[i];
    if(p&&p.fortified&&(!own||p.color===own)&&p.hp<p.maxHp){
      const last=p.lastHitTurn||0;
      if(whiteTurnCount-last>=FORTIFIED_MEND&&whiteTurnCount>0){p.hp++;p.lastHitTurn=whiteTurnCount;flashSq(i,'heal-flash');}
    }
  }
  // the orders that come due are carried out here, at the head of the turn, so the board has settled
  // before its side decides what else to do. A siege tower that rolled last turn may fire again now.
  for(let i=0;i<ROWS*COLS;i++){const p=pieces[i];if(p&&(!own||p.color===own)){delete p.rolled;delete p.landed;}}
  movedGroup=[];                         // last turn's group has long since fired, or not
  tickResearch(own);                     // an upgrade that comes due is ready before the orders go off
  runOrders(own);
  if(!own||own==='w')orderLeft.w=ORDER_BUDGET;
  if(!own||own==='b')orderLeft.b=ORDER_BUDGET;
  if(bigGame)orderLeft[own]=ORDER_BUDGET;
  orderTurns=0;
}

// ── DELAYED ORDERS ───────────────────────────────────────────────────────────
// An order counts down at the start of its side's turn and is carried out the moment it reaches nought,
// before that side does anything else — the move plays out where you can see it, so the turn is decided
// on the board as it then stands. The piece moves to the square it reserved, or strikes an enemy
// standing there instead, or the order simply lapses — when a piece of its own is on the square, or
// the square has gone out of its reach.
// Mirrored by runOrders in js/engine.js, which the parity tests hold to this one.
function runOrders(own){
  for(let i=0;i<ROWS*COLS;i++){
    const p=pieces[i];
    if(!p||!p.order||(own&&p.color!==own))continue;
    if(--p.order.turns>0)continue;
    const to=p.order.to,leftSeen=squareSeen(i);delete p.order;
    const mine=p.color===viewColor();
    const t=pieces[to],d=getDragDests(i),tgts=sideTargets(p.color);
    // rawAttack, unlike attack, still holds a square hidden in undergrowth: the order walks right up
    // to it regardless, discovering whoever it finds there
    if(isFoe(t,p.color)&&d.rawAttack.has(to)){
      const dmg=hitDamage(p,t,p.color);   // a Siege 2, the Attack upgrade's type 2, else 1
      t.hp-=dmg;
      const stood=standUp(t,dmg);   // the Scarecrow never falls
      if(t.fortified)t.lastHitTurn=whiteTurnCount;
      p.exposedAt=i;t.exposedAt=to;
      flashSq(to,'hit-flash');SFX.attack();
      addLog(p.type+' strikes '+t.type+'@'+sqName(to)+(p.type==='pawn'?' from ambush':' as ordered'),true);
      if(t.type==='scarecrow')addLog(scarecrowHit(to,t,dmg,stood));
      if(t.hp<=0){
        showDeath(to,t.color,t.type);SFX.fall(t.type);
        pieces[to]=null;
        if(campaignLevel){const cr=checkCampaignWin(true);if(cr)over=true;}
        else if(t.type==='king')kingFell(t.color);
      }
      // an ordered shell bursts over the 3x3 too (siegeSplash in js/combat.js)
      if(p.type==='siege'&&!over){const notes=siegeSplash(i,to,p.color);if(notes.length)addLog('Splash: '+notes.join(', '),true);}
      if(p.hero){const notes=over?[]:heroBlow(i,to,p.color);if(p.hero.smash)notes.push(...heroShoves([{attacker:i,target:to,t}],p.color));if(notes.length)addLog(notes.join(', '),true);}
      p.rolled=true;   // the strike was its attack on the new square: no second shot from the old one (heldFire)
      if(p.type!=='siege')p.landed=true;   // the order was carried out: no move of its own this turn (js/utils/landing.js)
    }else if(!t&&(d.move.has(to)||(p.type==='siege'&&adj8(i).includes(to)&&!isTileBlocked(to)))){
      delete tgts[i];
      if(p.type==='pawn')p.firstMove=false;
      pieces[to]=p;pieces[i]=null;
      // it fires from here at once and does not move again this turn (js/utils/landing.js), having held its fire on
      // its old square the turn before, its moving turn (heldFire); only a Siege, which spent the turn rolling,
      // keeps its guns quiet one turn more, until turnUpkeep clears this
      if(p.type==='siege')p.rolled=true;else p.landed=true;
      flashSq(to,'order-flash');
      // an enemy's arrival is told only where you can see it
      if(squareSeen(to)){SFX.move();addLog(p.type==='pawn'?'pawn lands on '+sqName(to)+' from ambush':p.type+' moves to '+sqName(to)+' as ordered');}
      else if(leftSeen)addLog(p.type+' leaves '+sqName(i));
      // and it is seen going: the piece slides across while the board behind it already shows the move
      if(typeof animatePieceMove==='function')
        animatePieceMove(i,to,p.type,p.color,p.color==='b',()=>{},p.type==='knight'?260:180);
    }else if(mine)addLog(p.type+(p.type==='pawn'?"'s ambush at ":"'s order at ")+sqName(to)+' lapses');
  }
}
// who holds their fire this turn (holdsFire in js/engine.js): a piece on its moving turn — its order has one
// turn left and goes off at the head of its side's next turn, so it shoots from where it lands then, not
// from the square it's leaving now (the earlier turns of a 2- or 3-turn order fire as usual: one piece, one
// shot a turn — the user, 2026-10-02); a siege tower that rolled to its ordered square, or any piece whose
// order struck instead of moving, that strike being its shot (both marked `rolled` by runOrders); and every
// piece of a group that walked together — one move each, so none of them shoot as well.
// (A single piece's move is remembered in movedThisTurn, which the attack lists already leave out.)
let movedGroup=[];
function heldFire(i){const p=pieces[i];return !!(p&&(p.rolled||(p.order&&p.order.turns===1)))||movedGroup.indexOf(i)>=0;}

// ── THE MAGE'S METEOR ────────────────────────────────────────────────────────
// A meteor comes due at the start of its caster's own turn, METEOR_TURNS after it was cast (tickMeteors
// counts it down in js/state.js). It strikes every one of its four tiles for METEOR_DAMAGE, whoever is
// standing there — its own side's pieces are not spared either. Mirrored by runMeteors in js/engine.js.
// The rock is seen to fall first: landMeteors (js/utils/meteor.js) runs this as it hits the ground.
// returns the winning colour when a strike takes the last of one side's kings, so the caller can end
// the game the same way an order that finishes it does (orderEndsGame)
function runMeteors(own){
  const due=tickMeteors(own);
  // helmets mend by the clock of the side whose turn begins. Online the page of the player who just moved runs this,
  // and White's count is one ahead of Black's then: by it a helmet mended a turn late (until 2026-12-28)
  const clock=pvpActive&&playsAfterMe(own)?whiteTurnCount-1:whiteTurnCount;
  let winner;
  for(const m of due){
    flareTiles.push({tiles:m.tiles,turns:1,color:m.color});   // smoulders for a turn, no more damage
    for(const j of m.tiles){
      const t=pieces[j];
      if(!t||(t.color!==m.color&&sameTeam(t.color,m.color)))continue;   // (a teammate's is spared)
      t.hp-=METEOR_DAMAGE;
      const stood=standUp(t,METEOR_DAMAGE);
      if(t.fortified)t.lastHitTurn=clock;
      t.exposedAt=j;
      if(t.hp<=0){
        showDeath(j,t.color,t.type);SFX.fall(t.type);
        pieces[j]=null;
        addLog(t.type+'@'+sqName(j)+' ✕ (the meteor struck '+sqName(m.tiles[0])+')',true);
        if(campaignLevel){const cr=checkCampaignWin(true);if(cr){over=true;winner=cr==='win'?'w':'b';}}
        else if(t.type==='king'){kingFell(t.color);winner=t.color==='w'?'b':'w';}
      }else addLog((t.type==='scarecrow'?scarecrowHit(j,t,METEOR_DAMAGE,stood):t.type+'@'+sqName(j)+' '+t.hp+'HP')+' (the meteor struck '+sqName(m.tiles[0])+')',true);
    }
  }
  return winner;
}

// a campaign level can be decided by White's own turn — the objective met, or the last enemy gone —
// before Black moves; the engine checks at the same point, so both end a level on the same turn
function campaignCheckpoint(){
  if(!campaignLevel||over)return false;
  const r=checkCampaignWin();
  if(!r)return false;
  over=true;
  setTimeout(()=>handleCampaignEnd(r),600);
  return true;
}

function endTurn(){
  if(over)return;
  if(pvpActive)turnClockActed();
  // the piece that moved or healed this turn does not fire at the end of it; the engine's finishTurn
  // takes the same note at the same moment, before the orders go off
  const justMoved=movedThisTurn;
  movedThisTurn=-1;
  // one seat, two sides: in the training ground each colour's turns are counted on its own clock
  if(trainingMode&&turn==='b')blackTurnCount++;else whiteTurnCount++;
  // the mines and springs pay for the turn they were held (finishTurn in engine.js); a spring that paid
  // the side at this seat sounds, as it did when a pawn drew from it by hand
  if(creditResources(turn).length&&turn===viewColor()&&!fastPlay())SFX.extract();
  blackHitBy=[]; // reset hit tracker before white auto-attacks populate it
  const tc=document.getElementById('turn-counter');if(tc)tc.textContent='Turn '+turnCountText();
  targetMode=false;targetSrc=-1;kingSelected=false;selectedPieces=new Set();boxSelecting=false;boxMouseDownOnEmpty=false;clearBoxSelect();

  // your bishops strip helmets by themselves, before the volley, which waits long enough for it to be seen
  const strips=autoStrip(turn);
  if(pvpActive||trainingMode){
    // PvP: the player who just acted fires their own side's auto-attacks, then passes the turn
    // Training: the same hand-over, with both sides in the same seat
    const mover=turn;
    const actions=computeActions(mover).filter(a=>a.attacker!==justMoved&&!heldFire(a.attacker)); dropBushAims(mover);   // an aim at a bush is one shot
    landedClear(mover);
    const passTurn=()=>{
      thinking=false;turnPlaying=false;
      // the training ground has nothing to win: a king falling is just one more thing to watch
      if(trainingMode&&over){over=false;trainKingFell();}
      if(bigGame){if(over)bigFinish(true);else{turn=nextSide(mover);bigBegin();}return;}
      if(over){
        setStatus(mover==='w'?'White wins! ♔':'Black wins! ♚');SFX.win();syncUI();render();
        broadcastState(mover);
        setTimeout(()=>showGameOver(myColor()===mover?'win':'lose'),600);
        return;
      }
      turn=mover==='w'?'b':'w';
      landMeteors(turn,begin);   // at once, unless a meteor of that side's has to fall first
    };
    const begin=()=>{
      tickScans(turn);tickFlares(turn);
      const meteorWinner=runMeteors(turn);   // a meteor may take either king, not only the loser's
      if(!trainingMode){open(meteorWinner);return;}
      turnUpkeep(turn);   // orders, mana and mending for the side taking over
      landingShots(turn,()=>open(meteorWinner));
    };
    const open=meteorWinner=>{
      if(trainingMode&&over){over=false;trainKingFell();}
      if(over){orderEndsGame(meteorWinner||turn);return;}
      broadcastState(null);syncUI();render();
      setStatus(trainingMode?(turn==='w'?"White's turn":"Black's turn"):isMyTurn()?'Your turn':pvpWaitText());
      if(trainingMode&&typeof trainAfterPass==='function')trainAfterPass();   // the AI may have this side
    };
    if(actions.length||strips){
      lockTurn();setStatus(strips?'Helmet stripped!':'Attacking...');
      setTimeout(()=>{if(actions.length)executeActions(actions,mover,passTurn);else passTurn();},100+strips);
    }else{
      passTurn();
    }
  }else{
    const wActions=computeActions('w').filter(a=>a.attacker!==justMoved&&!heldFire(a.attacker)); dropBushAims('w');   // an aim at a bush is one shot
    landedClear('w');
    // Black used to fire here too, reactively, before it had even chosen its own move — so nothing was
    // ever excluded from that pass, and whatever Black went on to do (move, spawn, let an order land)
    // got a free shot no White piece ever gets. Fixed by giving Black the exact same one-shot-per-own-
    // turn treatment as White: its own orders/mana/mend resolve here, then it acts, then IT fires
    // (finishBlackTurn), excluding whatever it just moved — never before it's decided anything.
    const runBlack=()=>{
      turnPlaying=false;
      landMeteors('b',beginBlack);
    };
    const beginBlack=()=>{
      tickScans('b');tickFlares('b');
      const meteorWinner=runMeteors('b');
      turnUpkeep('b');
      landingShots('b',()=>openBlack(meteorWinner));
    };
    const openBlack=meteorWinner=>{
      if(over){
        if(campaignLevel){const cr=checkCampaignWin();setTimeout(()=>handleCampaignEnd(cr||(meteorWinner==='w'?'win':'lose')),600);}
        else{setStatus(meteorWinner==='w'?'White wins! ♔':'Black wins! ♚');(meteorWinner===myColor()?SFX.win:SFX.lose)();syncUI();
          setTimeout(()=>showGameOver(myColor()===(meteorWinner||'b')?'win':'lose'),600);}
        return;
      }
      thinking=true;syncUI();render();
      document.getElementById('thinking-dot').classList.add('on');
      setStatus('Enemy thinking...');
      blackMovedThisTurn=-1;   // nothing of Black's has acted yet this turn
      if(campaignCheckpoint())return;
      setTimeout(aiAct,300);
    };
    if(wActions.length||strips){
      lockTurn();   // the volley is still this turn's: no second action while it plays out
      setStatus(strips?'Helmet stripped!':'Attacking...');
      if(!wActions.length){setTimeout(runBlack,100+strips);return;}
      setTimeout(()=>executeActions(wActions,'w',()=>{
        render();
        if(over){thinking=false;turnPlaying=false;if(campaignLevel){const cr=checkCampaignWin();setTimeout(()=>handleCampaignEnd(cr||'win'),600);}else{setStatus('White wins! ♔');SFX.win();syncUI();broadcastState('w');setTimeout(()=>showGameOver(myColor()==='w'?'win':'lose'),600);}return;}
        runBlack();
      }),100+strips);
    }else{
      runBlack();
    }
  }
}

function finishBlackTurn(){
  document.getElementById('thinking-dot').classList.remove('on');
  // `thinking` stays on through Black's volley, so White can't act in the middle of it (startWhiteTurn clears it)
  if(over){thinking=false;orderEndsGame('b');return;}
  // Black fires now, excluding whatever it just moved — its own turn ending exactly like White's does
  // (endTurn's wActions), instead of firing reactively before it had even chosen a move
  const justMovedB=blackMovedThisTurn;
  blackMovedThisTurn=-1;
  // the mines and springs pay before the volley, as White's do (endTurn): a Siege's splash can fell the pawn that
  // held one, and until 2026-12-28 that cost Black the turn's pay
  blackTurnCount++;
  creditResources('b');
  const strips=autoStrip('b');
  const bActions=computeActions('b').filter(a=>a.attacker!==justMovedB&&!heldFire(a.attacker));
  landedClear('b');
  blackActed=new Set(bActions.map(a=>a.attacker));
  const proceed=()=>{
    if(over){thinking=false;orderEndsGame('b');return;}
    startWhiteTurn();
  };
  if(bActions.length){
    setTimeout(()=>executeActions(bActions,'b',()=>{render();proceed();}),150+strips);
  }else if(strips){
    setTimeout(proceed,strips);
  }else{
    proceed();
  }
}

// an order that came due took the last king: the side whose order it was has won
function orderEndsGame(winner){
  render();syncUI();
  if(campaignLevel){const cr=checkCampaignWin();setTimeout(()=>handleCampaignEnd(cr||(winner==='w'?'win':'lose')),600);return;}
  setStatus(winner==='w'?'White wins! ♔':'Black wins! ♚');
  const won=myColor()===winner;won?SFX.win():SFX.lose();
  broadcastState(winner);
  setTimeout(()=>showGameOver(won?'win':'lose'),600);
}
