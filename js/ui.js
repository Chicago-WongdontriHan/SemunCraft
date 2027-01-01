// ── UI ───────────────────────────────────────────────────────────────────────
// ── ICONS ────────────────────────────────────────────────────────────────────
// Every button's icon is drawn here in one line style, so no button falls back to an emoji that
// wouldn't match the rest. A button says which one it wants with data-icon and keeps its text.
const UI_LINE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">';
const UI_ICONS={
  spawn:'<path d="M12 20v-7"/><path d="M12 13c-3.6 0-5.5-2.2-5.5-5.5C10 7.5 12 9.6 12 13z"/>'
    +'<path d="M12 13c0-3.4 2-5.5 5.5-5.5C17.5 10.8 15.6 13 12 13z"/><path d="M7 20h10"/>',
  merge:'<path d="M5 4v4a5 5 0 0 0 5 5h4a5 5 0 0 1 5 5v2"/><path d="M19 4v4a5 5 0 0 1-5 5"/><path d="M16 17l3 3 3-3"/>',
  skip:'<path d="M5 5l9 7-9 7z"/><path d="M18 5v14"/>',
  menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
  zoomIn:'<circle cx="11" cy="11" r="6.5"/><path d="M15.8 15.8L21 21M11 8.5v5M8.5 11h5"/>',
  zoomOut:'<circle cx="11" cy="11" r="6.5"/><path d="M15.8 15.8L21 21M8.5 11h5"/>',
  map:'<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13M15 6.5v13"/>',
  audio:'<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M16 9.2a4 4 0 0 1 0 5.6"/><path d="M18.6 6.6a7.5 7.5 0 0 1 0 10.8"/>',
  host:'<path d="M12 12.8a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z"/><path d="M8.2 7.2a5.4 5.4 0 0 0 0 7.6M15.8 7.2a5.4 5.4 0 0 1 0 7.6"/>'
    +'<path d="M5.4 4.4a9.4 9.4 0 0 0 0 13.2M18.6 4.4a9.4 9.4 0 0 1 0 13.2"/><path d="M12 13v7"/>',
  restart:'<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v4h4"/>',
  undo:'<path d="M8.5 5L4 9.5 8.5 14"/><path d="M4 9.5h10a5.5 5.5 0 0 1 0 11H9"/>',
  refresh:'<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4h-4"/>',
  scry:'<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.6"/>',
  cancel:'<path d="M6 6l12 12M18 6L6 18"/>',
  delay:'<circle cx="12" cy="13" r="7.4"/><path d="M12 9.2v4l2.7 1.7"/><path d="M9.4 2.8h5.2"/>',
  // a pawn behind a bush: Ambush, on until 2026-12-30 the clock above and the name Delay
  ambush:'<path d="M8.4 9.6 A3.7 3.7 0 1 1 14.4 9.2"/><path d="M20 2.5 L17.4 10"/><path d="M2.6 20.5 C0.8 16.6 3.4 13.4 6.6 14.4 C7 10.4 12.2 9.4 13.8 12.6 C16.4 10.4 20.2 12.4 19.2 15.2 C22.4 15.4 23 18.6 21.4 20.5 Z"/><path d="M8 17.6 L9.6 16 M14 17.8 L15.6 16.2"/>',
  heal:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  fortify:'<path d="M4.5 15 C4.5 8.6 7.8 4.8 12 4.8 C16.2 4.8 19.5 8.6 19.5 15 Z"/><path d="M2.8 15 H21.2"/><path d="M12 15 V19.5"/>',
  // the same helmet, cracked down the middle: a bishop's Strip
  strip:'<path d="M4.5 15 C4.5 8.6 7.8 4.8 12 4.8 C16.2 4.8 19.5 8.6 19.5 15 Z"/><path d="M2.8 15 H21.2"/><path d="M12.6 4.9 L10.6 8.6 L13.4 10.6 L11.2 15"/>',
  extract:'<path d="M12 3.5 C15.6 8 18 11 18 14.2 A6 6 0 0 1 6 14.2 C6 11 8.4 8 12 3.5 Z"/><path d="M9.5 14 C9.5 12.4 10.3 11.2 11.3 10.3"/>',
  meteor:'<path d="M5 4l6 7.5"/><path d="M10 3.5l3 5.5"/><path d="M14.5 4l1.8 3.6"/><circle cx="14.5" cy="15" r="4.6"/>',
  // the six upgrades (js/utils/upgrades.js): a sword, a heart with a plus, a course of bricks, a pickaxe, a long arrow, a spyglass
  attackUp:'<path d="M20 4 L9 15"/><path d="M20 4 L19.5 8 L11 16.5 L7.5 13 L16 4.5 Z"/><path d="M5.5 12.5 L11.5 18.5"/><path d="M8.2 15.8 L4 20"/>',
  healthUp:'<path d="M12 20 C5 15 3.5 11.5 3.5 8.8 A4.3 4.3 0 0 1 12 7.4 A4.3 4.3 0 0 1 20.5 8.8 C20.5 11.5 19 15 12 20 Z"/><path d="M12 9.8v5.4M9.3 12.5h5.4"/>',
  masonry:'<path d="M3.5 6h17v12h-17z"/><path d="M3.5 12h17M12 6v6M8 12v6M16 12v6"/>',
  doubleMove:'<path d="M7 20 V8 M3 11.5 L7 5 L11 11.5"/><path d="M17 20 V8 M13 11.5 L17 5 L21 11.5"/>',
  deepMine:'<path d="M4 7.5 C9 3.5 16 4.5 20.5 12"/><path d="M14 7 L5 20"/><path d="M14 20 L16 16 L19 15.5 L21.5 20 Z"/>',
  longStride:'<path d="M4 20 L19 5"/><path d="M12 4.5 H19.5 V12"/><path d="M4 13v7h7"/>',
  farSight:'<path d="M2.5 15.5 L7 12.5 L9.5 16.5 L5 19.5 Z"/><path d="M7 12.5 L13 8.3 L16.2 13.2 L9.5 16.5"/><path d="M12.5 7.5 L18.5 3.5 L22 9.5 L16.5 13.5 Z"/>',
  // the helmet broken at speed, once the skill tree's Swift Strip
  swiftStrip:'<path d="M8.5 15 C8.5 9.5 11 6 15 6 C19 6 21 9.5 21 15"/><path d="M7.5 16.5 H13 M17 16.5 H22"/><path d="M15.4 6 L13.4 9.4 L16.4 11.6 L14 16"/><path d="M2.5 8h4M2 12h4M2.5 16h2.5"/>',
  // Pip's Powers (js/utils/hero-moves.js): the two stances, a thrust through, a swing, a push, a crash, a blink
  stancePlus:'<path d="M12 3v18M3 12h18"/><path d="M9.5 5.5 L12 3 L14.5 5.5M9.5 18.5 L12 21 L14.5 18.5M5.5 9.5 L3 12 L5.5 14.5M18.5 9.5 L21 12 L18.5 14.5"/>',
  stanceX:'<path d="M5 5l14 14M19 5L5 19"/><path d="M5 9V5h4M15 5h4v4M19 15v4h-4M9 19H5v-4"/>',
  pierce:'<path d="M4 20 L20 4"/><path d="M14 4h6v6"/><circle cx="8" cy="9" r="2"/><circle cx="15" cy="16" r="2"/>',
  cleave:'<path d="M4 15 C5 7 14 3 20 7"/><path d="M16.5 4.5 L20 7 L17.5 10.5"/><circle cx="12" cy="16.5" r="3"/>',
  smash:'<path d="M3 12h9"/><path d="M8.5 8 L12.5 12 L8.5 16"/><rect x="15" y="7" width="6" height="10" rx="1.5"/>',
  crash:'<path d="M12 3l2 5 5-2-2 5 5 1-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-1-2-5 5 2z"/>',
  whirl:'<circle cx="12" cy="12" r="2.6"/><path d="M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M21 12l-2.6-2.4M21 12l2-2.8M3 12l2.6 2.4M3 12l-2 2.8"/><path d="M7.2 7.2a6.8 6.8 0 0 1 4.8-1.6M16.8 16.8a6.8 6.8 0 0 1-4.8 1.6"/>',
  blink:'<circle cx="6" cy="17" r="2.6" stroke-dasharray="2.4 2"/><path d="M8.5 14 C10 9 12 8 15 8"/><path d="M18.5 3.5l1.2 3.3 3.3 1.2-3.3 1.2-1.2 3.3-1.2-3.3L14 8l3.3-1.2z"/>',
  // a coin, on the skill tree's Gold skills (js/utils/skills.js)
  coin:'<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.8 10.2h4.4M9.8 13.8h4.4"/>',
  prev:'<path d="M14.5 6l-6 6 6 6"/>',
  next:'<path d="M9.5 6l6 6-6 6"/>',
};
// a button's contents: the icon, then its words
function uiLabel(icon,text){
  return (UI_ICONS[icon]?UI_LINE+UI_ICONS[icon]+'</svg>':'')+(text?'<span>'+text+'</span>':'');
}
function fillUiIcons(){
  document.querySelectorAll('[data-icon]').forEach(el=>{
    if(el.querySelector('svg'))return;
    el.innerHTML=uiLabel(el.dataset.icon,el.textContent.trim());
  });
}

function setStatus(t){
  syncTurnBanner();
  // the banner says whose turn it is; the line beside it says what to do with it
  if((t==="White's turn"||t==='Your turn')&&!over&&!trainingMode&&!watchOnly())t='Tap one of your pieces';
  document.getElementById('status').textContent=t;
}
// Whose turn it is, large in the middle of the top bar, with the turns played so far (#turn-counter) after it. "Your turn" or the enemy's wherever one side is
// yours; White's or Black's where both are (training) or neither is (AI vs AI).
function syncTurnBanner(){
  const el=document.getElementById('turn-banner'),who=document.getElementById('turn-who');if(!el||!who)return;
  let text,cls;
  if(over){text='Game over';cls='ended';}
  else if(rtOn())[text,cls]=rtBanner();
  else if(trainingMode||watchOnly()){
    text=SIDE_NAMES[turn]+"'s turn";cls={w:'white',b:'black',r:'red',u:'blue'}[turn];
  }else if(isMyTurn()&&(turnPlaying||!thinking)){text='Your turn';cls='mine';}
  else if(bigGame){text=SIDE_NAMES[turn]+"'s turn";cls={w:'white',b:'black',r:'red',u:'blue'}[turn];}   // whose of the two or three
  else{text=pvpActive?"Opponent's turn":"Enemy's turn";cls='enemy';}
  // online, the icon of whose turn it is (js/utils/player-icons.js), if they have one
  const icon=!pvpActive||over?null:pvpWatching()||(bigGame&&cls!=='mine')?(wrSides&&wrSides[turn]&&wrSides[turn].icon)||null:cls==='mine'?acctIcon||null:pvpOpponentIcon;
  if(who.textContent===text&&el.classList.contains(cls)&&(who.dataset.icon||null)===icon)return;
  withIcon(who,icon,text);if(icon)who.dataset.icon=icon;else delete who.dataset.icon;
  el.className=cls;
  void el.offsetWidth;el.classList.add('pop');   // restarts the pop on every change of turn
}
// `shared`: the other player may read it too, in an online game (sharedLog in js/state.js)
function addLog(msg,shared){
  logLines.push(msg);if(logLines.length>4)logLines.shift();
  if(shared&&pvpActive)sharedLog.push(msg);
  document.getElementById('log').textContent=logLines.join(' · ');
}

// the buttons that depend on the selected piece. render() calls this as well, so they change the moment
// a piece is tapped — before, they only caught up at the next turn, and a pawn tapped again on the
// spring showed no Extract button at all.
// is there any pair of mine ready to merge? (the Merge button only shows when there is)
function anyMergeReady(){
  const mc=myColor();
  for(let i=0;i<ROWS*COLS;i++){const p=pieces[i];if(p&&p.color===mc&&getDragDests(i).merge.size)return true;}
  return false;
}

// The action panel holds only what the piece in hand can do: the King's Spawn, a pawn's Fortify, the
// spring's Extract or a bishop's Scry, an order for anything that can move, and Merge when a pair is
// ready. Everything else is put away rather than shown greyed out. render() calls this as well, so the
// panel follows every tap.
const PIECE_BTNS=['btn-spawn','btn-fortify','btn-merge','btn-special','btn-stance','delay-box','btn-skip'];
function syncPieceButtons(){
  const locked=over||thinking||!isMyTurn();
  syncRestart(locked);
  const half=ordersOnly(turn);   // part of the turn spent on an order (ordersOnly): Ambush (another pawn) and Skip turn only
  // the King in spawn mode holds no selection of its own, but it is still the piece in hand
  const selIdx=pieceInHand();
  const sel=selIdx>=0?pieces[selIdx]:null;
  const fits=stepButtons();   // in the first battle, only the button its step needs
  const show=(id,on)=>{on=on&&fits(id);const b=document.getElementById(id);if(b)b.style.display=on?'':'none';return on?b:null;};  // a hidden button is handed back as null: there is nothing left to set on it
  renderUpgrades();
  document.getElementById('actions').classList.toggle('one-step',onlyStep()!==undefined);   // keeps its height while it is empty
  // in an AI vs AI match the panel belongs to the match controls
  document.getElementById('actions').classList.toggle('idle',watchOnly());
  if(watchOnly()){PIECE_BTNS.forEach(id=>show(id,false));return;}
  show('delay-box',true);   // its place is kept when there is nothing in it
  // Spawn is the King's, and comes out only while the King is the piece in hand. Playing on after the
  // King has fallen there is nobody left to mint a pawn, and some campaign levels give you no pawns at all.
  const hasKing=pieces.some(q=>q&&q.color===myColor()&&q.type==='king');
  const canSpawn=goldAllowed()&&hasKing&&!(campaignLevel&&!campaignLevel.allowSpawn);
  const kingUp=kingSelected||(!!sel&&sel.type==='king');
  const spawnBtn=show('btn-spawn',kingUp&&canSpawn);
  if(spawnBtn){
    spawnBtn.disabled=locked||half||spawnRemaining()<1;
    spawnBtn.innerHTML=uiLabel('spawn','Spawn')+(kingBuilds()?'':goldCost(1));
  }
  // Fortify is a plain pawn's — not one whose helmet a bishop stripped, which stays bare for good
  const fortBtn=show('btn-fortify',!!sel&&sel.type==='pawn'&&!sel.hero&&!sel.fortified&&!sel.stripped&&goldAllowed());
  if(fortBtn){
    fortBtn.disabled=locked||half||!canFortify(selIdx);
    fortBtn.innerHTML=uiLabel('fortify','Fortify')+goldCost(1);
  }
  // the piece's own action: a bishop scries, a Mage summons a meteor
  const scry=!!sel&&sel.type==='bishop',meteor=!!sel&&sel.type==='mage';
  const hero=sel&&sel.color===myColor()&&sel.hero;   // Pip's Powers (js/utils/hero-moves.js)
  const stBtn=show('btn-stance',!!hero&&(hero.whirl||hero.stance&&!hero.captain));
  if(stBtn&&hero.whirl){   // only on the stage of the swarm (js/utils/swarm.js)
    stBtn.disabled=locked||half||blinkMode||whirlWait(selIdx)>0;
    stBtn.innerHTML=powerLabel('whirl','Whirlwind',whirlWait(selIdx));
  }else if(stBtn){stBtn.disabled=locked||half;stBtn.innerHTML=uiLabel(sel.cross?'stanceX':'stancePlus',stanceLabel(sel));}
  const spBtn=show('btn-special',scry||meteor||(!!hero&&hero.blink));
  if(spBtn&&hero){
    spBtn.disabled=locked||half||blinkWait(selIdx)>0||!!pieces[selIdx].landed;
    spBtn.classList.toggle('active-mode',blinkMode);
    spBtn.innerHTML=blinkMode?uiLabel('blink','Pick a square'):powerLabel('blink','Blink',blinkWait(selIdx));
  }else if(spBtn){
    spBtn.disabled=locked||half||!((scry&&(sel.mana||0)>=2)||(meteor&&(sel.mana||0)>=METEOR_MANA));
    spBtn.classList.toggle('active-mode',!!scryMode||!!meteorMode);
    const label=scry?'Scry (2)':'Meteor ('+METEOR_MANA+')';
    spBtn.innerHTML=uiLabel(meteor?'meteor':'scry',meteorMode?'Pick a corner':scryMode?'Pick a square':label);
  }
  // a skill waiting for its target can be put away (cancelSkill in js/actions.js)
  show('btn-cancel',skillPending()&&!locked);
  // Ambush is a pawn's alone (canDelay in js/state.js), the same condition the on-board chooser uses
  const delayBtn=document.getElementById('btn-delay');
  if(delayBtn){
    delayBtn.style.display=(!!sel&&canDelay(selIdx)&&fits('btn-delay'))?'':'none';
    delayBtn.disabled=locked;
    delayBtn.classList.toggle('active-mode',orderTurns>0);
    delayBtn.innerHTML=uiLabel('ambush','Ambush: '+(orderTurns?'ON':'OFF'));
    delayBtn.title=orderTurns
      ?"This pawn lands after the enemy's turn and fires first. Press to move now instead"
      :"Press to have this pawn land after the enemy's turn and fire first, instead of moving now";
  }
  // Merge, when a pair is ready
  const mergeBtn=show('btn-merge',!(campaignLevel&&campaignLevel.noMerge)&&(sel?getDragDests(selIdx).merge.size>0:anyMergeReady()));
  if(mergeBtn){
    // a standing Ambush makes every command an order, and an order is a move or a strike
    mergeBtn.disabled=locked||half||orderTurns>0;
    mergeBtn.innerHTML=uiLabel('merge','Merge');
    mergeBtn.title=orderTurns>0?'Turn Ambush off to merge: an ambush is a move or a strike':'';
  }
  const skipBtn=show('btn-skip',true);
  if(skipBtn){
    skipBtn.disabled=locked;
    // in the sandbox both sides are yours, so the button says whose turn it is passing on
    skipBtn.innerHTML=uiLabel('skip',trainingMode?'End '+(turn==='w'?'White':'Black')+"'s turn":marching(turn)?'End turn':'Skip turn');
  }
  if(typeof syncSkillTip==='function')syncSkillTip();   // the guide's ring goes round a button that has just come up (js/utils/stage-guide.js)
}
function syncUI(){
  const locked=over||thinking||!isMyTurn();
  const tb0=document.getElementById('btn-target');if(tb0)tb0.disabled=locked;   // the rest belong to syncPieceButtons
  document.getElementById('btn-new').disabled=false;
  const tb=document.getElementById('btn-target');
  if(tb){tb.classList.toggle('active-mode',targetMode);}
  syncTurnBanner();
  syncPieceButtons();                      // the whole piece panel, Spawn and Merge included
  renderResources();
  updateViewportControls();
  if(typeof syncAutoPass==='function')syncAutoPass();   // js/utils/auto-pass.js
}

// ── RESOURCES ────────────────────────────────────────────────────────────────
// Gold pays for the pawns the King spawns and for fortifying pawns; Elixir, drawn from the springs,
// pays for the top tier.
const RES_GOLD='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.4" fill="#F5C443" stroke="#3A2614" stroke-width="2.3"/>'
  +'<circle cx="12" cy="12" r="5.2" fill="none" stroke="#3A2614" stroke-width="1.5" opacity=".5"/>'
  +'<ellipse cx="9" cy="8.4" rx="2" ry="1.2" fill="#fff" opacity=".6" transform="rotate(-28 9 8.4)"/></svg>';
const RES_ELIXIR='<svg viewBox="0 0 24 24"><path d="M12 2.4 C16.6 8 19 11.1 19 14.3 A7 7 0 0 1 5 14.3 C5 11.1 7.4 8 12 2.4 Z" '
  +'fill="#43C45A" stroke="#14351C" stroke-width="2.2" stroke-linejoin="round"/>'
  +'<path d="M9 13.4 C9 11.6 10 10 11.2 8.8" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".55"/></svg>';

// the engine's own numbers while two networks play each other, the game's otherwise
function goldCount(color){
  if(gameMode==='replay')return replayWatch.states[replayWatch.at].g[color==='w'?0:1];
  if(gameMode==='aivsai'&&aiVsAi&&typeof SemunEngine!=='undefined')return SemunEngine.spawnRemaining(aiVsAi.s,color);
  if(rtOn())return rtGold(color);
  if(pvpWatching())return wrGold[color]==null?GOLD_START:wrGold[color];
  // the training ground keeps both sides' books, so either colour can be asked for directly
  if(trainingMode){
    const used=(color==='w'?spawnHistory.length:blackSpawnHistory.length)+goldSpent[color];
    return Math.max(0,GOLD_START+(turnsOf(color)+mineTurns[color])/GOLD_TURNS-used);
  }
  return color===myColor()?spawnRemaining():blackSpawnRemaining();
}
// Elixir is what a pawn draws from a spring; a bishop's mana is its own heal charge and is not this.
function elixirCount(color){
  if(gameMode==='aivsai'&&aiVsAi&&aiVsAi.s.elixir)return aiVsAi.s.elixir[color]||0;
  return (typeof elixir!=='undefined'&&elixir[color])||0;
}
// The panel is a fixed width while the numbers grow (9.50, 10.33, +0.33), so the line is measured after
// every render: it shrinks a step at a time rather than be cut, and the names go before the numbers do.
// resizeBoard widens the panel first, wherever the window has width the board isn't using.
function fitResources(){
  const el=document.getElementById('resources');
  if(!el||!el.clientWidth)return;
  const base=Math.max(10,Math.floor((window.lastPf||10)*1.35));
  el.classList.remove('res-noname');
  let f=base;el.style.fontSize=f+'px';
  while(el.scrollWidth>el.clientWidth&&f>9){f--;el.style.fontSize=f+'px';}
  if(el.scrollWidth>el.clientWidth)el.classList.add('res-noname');
}

function renderResources(){
  const el=document.getElementById('resources');if(!el)return;
  const noGold=campaignLevel&&campaignLevel.allowSpawn===false;
  const both=(gameMode==='aivsai'&&aiVsAi)||gameMode==='replay'||trainingMode||pvpWatching();   // both sides are yours in the sandbox
  const sides=bigGame&&both?bigGame.order:both?['w','b']:[myColor()];
  // a line per resource: icon, name, count, and this turn's income beside each — Gold's grows, and lights
  // up, with every mine a pawn holds; Elixir's shows, lit, with every spring. The desktop panel stacks
  // the two lines; the phone strip puts them side by side on one line.
  const line=(cls,icon,name,text,note,boost)=>'<span class="res-chip '+cls+'">'+icon
    +'<span class="res-name">'+name+'</span><b>'+text+'</b>'
    +(note?'<span class="res-note'+(boost?' res-boost':'')+'">'+note+'</span>':'')+'</span>';
  el.classList.toggle('two-sides',!!both);el.classList.toggle('many-sides',sides.length>2);
  el.innerHTML=sides.map(color=>{
    const gold=noGold?'—':goldText(goldCount(color));
    const boost=!noGold&&minesHeld(color)>0;
    // only the springs that still have something in them pay this turn (a dry one shows in the badge on
    // the board, not as income here — heldTiles/springs in js/state.js)
    const paying=heldTiles(color,'spring').filter(i=>!springs[i]||springs[i].stock>0).length;
    return '<div class="res-side">'+(both?'<span class="res-team">'+SIDE_NAMES[color]+'</span>':'')
      +line('res-line-gold',RES_GOLD,'Gold',gold,noGold||(campaignLevel&&campaignLevel.spawnLimit)?'':'+'+goldRate(color).toFixed(2),boost)
      +line('res-line-elixir',RES_ELIXIR,'Elixir',goldText(elixirCount(color)),paying?'+'+goldText(paying*ELIXIR_RATE):'',!!paying)+'</div>';
  }).join('');
  fitResources();
  if(typeof renderStageGoal==='function')renderStageGoal();
}

// ── INTRO ────────────────────────────────────────────────────────────────────
// The title screen's menu, in order of importance: one gold button for what to do next, the three ways to
// play under it (Campaign on a first visit, Play vs AI, Multiplayer), and the tools in a small row (Tutorial
// once it has been played, AI vs AI, Replays). On a first visit the gold button is the tutorial; after that it
// is the campaign's next level, straight to its briefing (whose own button goes on to the whole list).
// Play vs AI's setup screen is showSpSetup()/hideSpSetup(), in js/game.js next to the state it reads and
// writes (spMapId, spDifficulty).

// a first visit: no tutorial ended yet, no campaign level won, no match against the AI started — so someone who
// already plays isn't sent back to the tutorial by this new menu
function introNewPlayer(){
  try{return !localStorage.getItem(TUTORIAL_DONE_STORE)&&!loadCampaignProgress().some(Boolean)
    &&!localStorage.getItem(VS_AI_STORE);}
  catch(e){return false;}
}
function renderIntroMenu(){
  const primary=document.getElementById('intro-primary');if(!primary)return;
  const fresh=introNewPlayer();
  let main,sub;
  if(fresh){main='📖 Learn to Play';sub='New here? Win your first battle in 2 minutes';}
  else{
    const next=campaignNextLevel(),progress=loadCampaignProgress();
    if(next<0){   // every level won: the list, with the stars still to get
      main='🏰 Campaign';sub='★ '+skillPoints()+' / '+3*campaignStages().length;
    }else{
      main=progress.some(Boolean)?'▶ Continue Campaign':'▶ Start Campaign';
      sub=levelLabel(next)+' · '+CAMPAIGN_LEVELS[next].name;
    }
  }
  primary.innerHTML='<span class="intro-main">'+main+'</span><span class="intro-sub">'+sub+'</span>';
  // the tutorial and the campaign each have a place of their own while the gold button isn't theirs
  document.getElementById('intro-campaign').style.display=fresh?'':'none';
  document.getElementById('intro-tutorial').style.display=fresh?'none':'';
  document.getElementById('intro-card').style.cssText='';   // hidden in the page until now, so no wrong button flashes up
}
function introPrimary(){
  if(introNewPlayer()){tutStartLesson('first');return;}   // straight into it: nothing to choose yet
  openCampaign();   // the campaign's page: how far you are, then a stage to pick
}

function showGameOver(result){
  const el=document.getElementById('game-over');
  const title=document.getElementById('go-title');
  const sub=document.getElementById('go-sub');
  if(!el)return;
  // campaign results swap in their own buttons; put the standard pair back, and offer to play the
  // board on where a plain game can carry on without the king that fell (keepPlaying in game.js)
  const btns=document.getElementById('go-buttons');
  const playOn=!campaignLevel&&!pvpActive&&gameMode!=='aivsai';
  if(btns)btns.innerHTML='<button class="go-btn primary" onclick="doRematch()">⚔ Rematch</button>'
    +(playOn?'<button class="go-btn secondary" onclick="keepPlaying()">▶ Play On</button>':'')
    +'<button class="go-btn secondary" onclick="goIntro()">↺ Main Menu</button>';
  title.className='';
  if(result==='win'){title.textContent='You Win!';title.classList.add('win');sub.textContent='Victory — your kingdom prevails';}
  else if(result==='lose'){title.textContent='You Lose';title.classList.add('lose');sub.textContent='Defeat — your king has fallen';}
  else{title.textContent='Draw';title.classList.add('draw');sub.textContent='';}
  replayAfterGame(result);   // its replay: watch, keep, share (js/utils/replay-view.js)
  el.classList.add('show');
}

function hideGameOver(){
  const el=document.getElementById('game-over');
  if(!replayWatching())document.getElementById('go-replay').classList.remove('show');
  if(el)el.classList.remove('show');
}

function doRematch(){
  hideGameOver();
  // PvP: the host deals the new board; a guest asks the host for one
  if(pvpActive){
    if(rtOn()){rtRematch();return;}
    if(pvpRole==='host'){initGame();broadcastState(null);}
    else if(conn&&conn.open)conn.send(JSON.stringify({type:'rematch'}));
    return;
  }
  initGame();
}

function goIntro(){
  replayLeave();replayDrop();   // a replay being watched, and the recording of a game being left
  hideGameOver();
  if(typeof isTutorialActive==='function'&&isTutorialActive())tutEnd();   // Menu in the tutorial ends it
  if(trainingMode)leaveTraining();
  if(typeof stopAiVsAi==='function')stopAiVsAi();
  // leaving to the menu ends a multiplayer match
  if(pvpActive){pvpActive=false;try{if(conn)conn.close();}catch(e){}}
  wrStopWatching();bigGame=null;pvpSetCheat(true);
  // reset board size if coming from campaign
  campaignLevel=null; campaignLevelId=-1;
  COLS=9; ROWS=9;
  document.getElementById('intro').classList.remove('hidden');
  renderIntroMenu();   // a level just won moves the gold Continue button on
  // (the difficulty row that used to be hidden here moved into the Single Player overlay, #sp-setup; the
  // leftover line threw on every Menu press from 2026-09-28 on, so none of the reset below ever ran)
  over=true; thinking=false;
  stopAnimalLoop();
  document.querySelectorAll('.animal-el').forEach(el=>el.remove());
  document.getElementById('thinking-dot').classList.remove('on');
  generateMap();
  titleTileData=tileData.slice();
  titleAnimals=animals.map(a=>({...a}));
  animals=[];
  resetView();
  render();
  resizeBoard();
}

// ── MENU BOXES ──────────────────────────────────────────────────────────────
// Every menu that opens in a box over the screen has a ✕ in its top right corner. It closes the menu outright,
// to whatever is under it, where a Back button goes up one step.
const MENUS=['sp-setup','campaign-select','camp','ending','briefing','tut-select','pvp-lobby','settings-modal','leave-ask','reset-ask','acct-box','icon-box','skill-tree','tut-clear','encyclopedia','comment','comments','players','replays','replay-share'];
function closeMenu(id){
  const el=document.getElementById(id);
  if(id==='skill-tree')hideSkillTree();
  else if(id==='settings-modal')el.style.display='none';
  else if(id!=='pvp-lobby')el.classList.remove('show');
  else if(el.classList.contains('show'))pvpLobbyClose();   // stops a search or a hosted room too
}
MENUS.forEach(id=>{
  const x=document.createElement('button');
  x.type='button';x.className='ui-btn menu-x';x.textContent='✕';x.title='Close';x.setAttribute('aria-label','Close');
  x.onclick=()=>closeMenu(id);
  document.getElementById(id).firstElementChild.append(x);
});

// ── LEAVING A GAME ──────────────────────────────────────────────────────────
// Menu and the logo ask once more while a game against the AI, a campaign level or an online match is being
// played. The tutorial, the training ground, AI vs AI, observing and a finished game have nothing to lose: straight out.
function gameToLose(){return !over&&!trainingMode&&!watchOnly()&&!isTutorialActive()&&!isOut(myColor());}
let leaveTo='menu';   // or 'campaign' or 'training'
const LEAVE_TEXTS=['This ends the match for your opponent too.','You will have to start this level again.','This game will be lost.','Your pieces leave the board, and the others play on.'];
function fitLeaveText(){keepSize(document.getElementById('leave-text'),'',LEAVE_TEXTS,(el,x)=>{el.textContent=x;});}   // js/utils/fit-size.js
// `to`: 'campaign' for the campaign's page, which a stage's button at the top of the panel leads to (the user, 2026-12-29)
function leaveToMenu(to){
  leaveTo=to==='campaign'||to==='training'?to:'menu';
  if(!gameToLose()){leaveNow();return;}
  document.getElementById('leave-go').textContent={campaign:'Campaign',training:'Training'}[leaveTo]||'Main menu';
  document.getElementById('leave-text').textContent=LEAVE_TEXTS[pvpActive&&bigGame?3:pvpActive?0:campaignLevel?1:2];
  document.getElementById('leave-ask').classList.add('show');
  fitLeaveText();
  document.getElementById('leave-stay').focus();
}
function leaveNow(){
  closeMenu('leave-ask');
  if(leaveTo==='campaign')goCampaign();
  else{goIntro();if(leaveTo==='training')startTraining();}
}
// Settings → Training (the user, 2026-12-29: off the main menu); from a game it asks first, as Menu does
function openTraining(){
  MENUS.forEach(closeMenu);
  if(!trainingMode)leaveToMenu('training');
}
function onStage(){return !!campaignLevel&&!isTutorialActive();}
function panelLeave(){leaveToMenu(onStage()?'campaign':'menu');}
// from a stage to the campaign's page, on the stage's own chapter
function goCampaign(){
  const c=chapterOf(campaignLevelId);
  goIntro();
  chapterOpen=c;showCampaignSelect();
}

// ── RESET PROGRESS ──────────────────────────────────────────────────────────
// Settings → Reset progress asks once more before anything is erased (progressReset, js/utils/progress.js).
const RESET_WHAT='This erases your campaign stars, your skill tree picks and the tutorial lessons you passed';
const RESET_TEXTS={
  account:RESET_WHAT+', on every device you sign in on. It can’t be undone.',
  guest:RESET_WHAT+' in this browser. It can’t be undone.',
  signedOut:RESET_WHAT+' in this browser. Your account keeps its own: sign in first to erase that too.',
  busy:'Erasing…',done:'Your progress is erased. The campaign and the tutorial start from the beginning.',
  failed:'The match server didn’t erase your account’s progress, so nothing has changed. Try again later.'};
function resetSay(what){
  const el=id=>document.getElementById(id),over=what==='done'||what==='failed';
  el('reset-text').textContent=RESET_TEXTS[what];
  el('reset-title').textContent=what==='done'?'Progress reset':'Reset your progress?';
  el('reset-go').style.display=over?'none':'';
  el('reset-keep').textContent=over?'Close':'Keep it';
  el('reset-go').disabled=el('reset-keep').disabled=what==='busy';
  fitResetText();
}
function fitResetText(){keepSize(document.getElementById('reset-text'),'',Object.values(RESET_TEXTS),(e,x)=>{e.textContent=x;});}   // js/utils/fit-size.js
function resetAsk(){
  let owned=false; try{ owned=!!localStorage.getItem(PROGRESS_OWNER); }catch(e){}
  document.getElementById('reset-ask').classList.add('show');
  resetSay(acctUser?'account':owned?'signedOut':'guest');
  document.getElementById('reset-keep').focus();
}
async function resetNow(){ resetSay('busy'); resetSay(await progressReset()?'done':'failed'); }

// ── RESTART ─────────────────────────────────────────────────────────────────
// A campaign level again from its first turn. Offered on your own turn only: while a volley or the enemy's turn
// plays out, its timers are still to land on the board, and would land on the new one. It doesn't ask first.
// (The card at the end of a level has its own Retry.)
function syncRestart(locked){
  const b=document.getElementById('btn-restart');if(!b)return;
  b.style.display=campaignLevel&&!isTutorialActive()?'':'none';
  b.disabled=locked;
  syncUndo();
  // Menu is the way back to the campaign's page while a stage is played; the logo still leads to the main menu
  const m=document.getElementById('btn-new'),name=onStage()?'Campaign':'Menu';
  if(m&&m.textContent.trim()!==name)m.innerHTML=uiLabel('menu',name);
}
function restartLevel(){
  if(!campaignLevel||isTutorialActive()||over||thinking||!isMyTurn())return;
  closeKingChooser();closePieceChooser();
  const bc=document.getElementById('bishop-choice');if(bc)bc.remove();
  scryMode=false;meteorMode=false;blinkMode=false;orderTurns=0;
  startCampaignLevel(campaignLevelId);
}
document.addEventListener('keydown',e=>{   // Esc keeps playing, and does nothing else on the board behind
  const ask=document.getElementById('leave-ask');
  if(!ask.classList.contains('show'))return;
  if(e.key==='Escape')closeMenu('leave-ask');
  if(e.key!=='Enter'&&e.key!==' '&&e.key!=='Tab'){e.preventDefault();e.stopPropagation();}
},true);

// ── THE LOGO ────────────────────────────────────────────────────────────────
// Clicking SemunCraft goes back to the main menu from anywhere: the top bar's logo in a game, the big one on
// the title screen while a menu is open over it, and the small one (#logo-home) that stands in the corner
// then, as the menu's box can cover the big one. Whatever is open closes first.
const LOGO_OVERLAYS=[...MENUS,'game-over'];
function logoHome(){
  MENUS.forEach(closeMenu);
  closeKingChooser();closePieceChooser();
  const bc=document.getElementById('bishop-choice');if(bc)bc.remove();
  if(document.getElementById('intro').classList.contains('hidden'))leaveToMenu();
}
// An open screen dims the whole window and lies over the logo, which still shows through: a click on its dim
// part (not on its box) where the logo is counts as a click on the logo
document.addEventListener('click',e=>{
  if(!LOGO_OVERLAYS.includes(e.target.id))return;
  const inGame=document.getElementById('intro').classList.contains('hidden');
  const r=document.querySelector(inGame?'#logo-btn':'#intro-title .title-main').getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
  e.stopPropagation();logoHome();
},true);

// ── FLOATING MESSAGE (temporary text near a board tile) ─────────────────────
function showFloatingMessage(text,tileIdx,opts){
  const el=sqElAt(tileIdx);
  let cx,cy;
  if(el){
    const r=el.getBoundingClientRect();
    cx=r.left+r.width/2;
    cy=r.top+r.height/2+(opts&&opts.below?r.height*.85:0);
  }else{
    const center=sqCenter(tileIdx);
    cx=center.x;cy=center.y;
  }
  const msg=document.createElement('div');
  msg.textContent=text;
  msg.style.cssText='position:fixed;pointer-events:none;z-index:900;left:'+cx+'px;top:'+cy+'px;'
    +'transform:translate(-50%,-50%);'
    +'padding:6px 14px;background:rgba(20,10,5,.92);border:2px solid #e05020;border-radius:6px;'
    +'color:#ffe8c0;font-family:var(--ui-font);font-size:14px;letter-spacing:.05em;'
    +'box-shadow:0 4px 14px rgba(0,0,0,.75),0 0 12px rgba(255,100,40,.4);'
    +'width:max-content;max-width:min(214px,calc(100vw - 12px));box-sizing:border-box;text-align:center;text-wrap:balance;'
    +'animation:floatMsg 1.6s ease-out forwards;';
  document.body.appendChild(msg);
  const half=msg.offsetWidth/2+6;   // never past the edge of the screen
  if(half>6)msg.style.left=Math.max(half,Math.min(innerWidth-half,cx))+'px';
  setTimeout(()=>msg.remove(),1700);
}

// ── FOG OF WAR TOGGLE ────────────────────────────────────────────────────────
function toggleMapCheat(){
  if(pvpNoCheat)return;   // the room's host turned it off (js/pvp.js)
  mapCheat=!mapCheat;
  if(mapCheat&&cheatCosts())campaignCheated=true;   // the third star is gone (js/utils/undo.js)
  syncCheat();syncUndo();
  render(); renderMinimap();
}

// ── VIEWPORT (zoom + pan + minimap) ──────────────────────────────────────────
// the arrows slide the view by one square
function panView(dr,dc){
  const before=[boardPanX,boardPanY];
  [boardPanX,boardPanY]=clampPan(boardZoom,boardPanX-dc*sqPx,boardPanY-dr*sqPx);
  if(boardPanX===before[0]&&boardPanY===before[1])return false;
  applyBoardView(true);updateViewportControls();
  return true;
}

// zoom by a factor, keeping the point under (px,py) — the frame's centre by default — where it is
function zoomBy(f,px,py){
  const clip=document.getElementById('board-clip');
  if(!clip)return;
  const r=clip.getBoundingClientRect();
  const zoom=Math.max(1,Math.min(BOARD_ZOOM_MAX,boardZoom*f));
  if(Math.abs(zoom-boardZoom)<1e-4)return;
  const cx=(px===undefined?r.width/2:px-r.left),cy=(py===undefined?r.height/2:py-r.top);
  const k=zoom/boardZoom;
  const[panX,panY]=clampPan(zoom,cx-(cx-boardPanX)*k,cy-(cy-boardPanY)*k);
  commitBoardView(zoom,panX,panY);
}
function zoomIn(){zoomBy(1.4);}
function zoomOut(){zoomBy(1/1.4);}

// hold-to-pan
let panHoldTimer=null, panHoldInterval=null;
function startPanHold(dr,dc){
  panView(dr,dc);
  panHoldTimer=setTimeout(()=>{
    panHoldInterval=setInterval(()=>{if(!panView(dr,dc))stopPanHold();},150);
  },350);
}
function stopPanHold(){
  if(panHoldTimer){clearTimeout(panHoldTimer);panHoldTimer=null;}
  if(panHoldInterval){clearInterval(panHoldInterval);panHoldInterval=null;}
}

function updateViewportControls(){
  // update arrow button visibility based on pan availability
  const arN=document.getElementById('pan-n'),arS=document.getElementById('pan-s'),
        arW=document.getElementById('pan-w'),arE=document.getElementById('pan-e');
  if(arN)arN.style.display=canPanN()?'block':'none';
  if(arS)arS.style.display=canPanS()?'block':'none';
  if(arW)arW.style.display=canPanW()?'block':'none';
  if(arE)arE.style.display=canPanE()?'block':'none';
  renderMinimap();
  // zoom buttons
  const zi=document.getElementById('btn-zoom-in'),zo=document.getElementById('btn-zoom-out');
  if(zi)zi.disabled=boardZoom>=BOARD_ZOOM_MAX-1e-3;
  if(zo)zo.disabled=boardZoom<=1+1e-3;
}

// simple rgb darken helper for obstacles: returns a darker shade of #rrggbb
function mmDarken(hex,amt){
  const m=hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if(!m)return hex;
  const r=Math.max(0,Math.floor(parseInt(m[1],16)*amt));
  const g=Math.max(0,Math.floor(parseInt(m[2],16)*amt));
  const b=Math.max(0,Math.floor(parseInt(m[3],16)*amt));
  return 'rgb('+r+','+g+','+b+')';
}

// the minimap in the right panel, and on phones (where that panel is hidden) a small one in the
// board's bottom-left corner while the board is zoomed in, both showing where the view sits
function renderMinimap(){
  const rp=document.getElementById('right-panel');
  const availW=rp?Math.max(60,rp.clientWidth-12):96;
  const panel=document.getElementById('minimap');
  // no taller than what the rest of the panel leaves it, on a short screen
  const rest=rp?[...rp.children].reduce((n,e)=>n+(e===panel||!e.offsetHeight?0:e.offsetHeight+5),34):0;
  const maxH=rp?Math.max(60,Math.min(Math.floor(rp.clientHeight*0.28),rp.clientHeight-rest)):150;
  if(panel)drawMinimap(panel,Math.max(4,Math.min(Math.floor(availW/COLS),Math.floor(maxH/ROWS))));
  const corner=document.getElementById('minimap-mobile');
  if(corner){
    // wherever the panel's minimap can't be seen, and always: the strip of buttons it sits in must
    // not change size when the board is zoomed
    const show=!panel||panel.offsetParent===null;
    corner.style.display=show?'grid':'none';
    // the strip the map sits in makes room for it at its left
    const rp=document.getElementById('right-panel');
    if(rp)rp.classList.toggle('with-map',show);
    if(show)drawMinimap(corner,Math.max(3,Math.floor(Math.min(84/COLS,84/ROWS))));
  }
}

function drawMinimap(mm,cell){
  mm.innerHTML='';
  mm.style.width=(cell*COLS)+'px';
  mm.style.height=(cell*ROWS)+'px';
  mm.style.gridTemplateColumns='repeat('+COLS+','+cell+'px)';
  // use theme colors to match the main board
  const thm=boardLook();
  const lt=thm.lt, dk=thm.dk;
  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS;c++){
      const i=idx(r,c);
      const d=document.createElement('div');
      d.className='mm-cell';
      d.style.width=cell+'px';d.style.height=cell+'px';
      d.style.position='relative';
      const isLt=(r+c)%2===0;
      // fog of war: 3 states
      const vis=tileVisibility(i);
      if(vis==='unknown'){
        // the same grey as the board's fog
        d.style.background=fogStyle().solid;
        mm.appendChild(d);
        continue;
      }
      if(vis==='explored'){
        // partial fog on minimap: show terrain underneath with a gray overlay
        d.style.background=isLt?lt:dk;
        if(isTileBlocked(i)){
          const t=tileData[i];
          const tileKey=(t==='sandstone-spawner')?'sandstone':t;
          const info=thm.tiles&&thm.tiles[tileKey];
          if(info&&info.icon){
            const ic=document.createElement('div');
            ic.style.cssText='position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:'+Math.max(6,Math.floor(cell*0.85))+'px;line-height:1;pointer-events:none;opacity:.7;';
            ic.textContent=info.icon;
            d.appendChild(ic);
          }
        }
        // partial fog overlay: the board's veil
        const overlay=document.createElement('div');
        overlay.style.cssText='position:absolute;inset:0;background:'+fogStyle().veil+';pointer-events:none;';
        d.appendChild(overlay);
        mm.appendChild(d);
        continue;
      }
      // base: theme light/dark
      d.style.background=isLt?lt:dk;
      // obstacle: overlay a small icon
      if(isTileBlocked(i)){
        const t=tileData[i];
        const tileKey=(t==='sandstone-spawner')?'sandstone':t;
        const info=thm.tiles&&thm.tiles[tileKey];
        if(info&&info.icon){
          const ic=document.createElement('div');
          ic.style.cssText='position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:'+Math.max(6,Math.floor(cell*0.85))+'px;line-height:1;pointer-events:none;';
          ic.textContent=info.icon;
          d.appendChild(ic);
        }else{
          d.style.background=t==='sea'?'#123A70':mmDarken(dk,0.45);
        }
      }
      // piece dot
      const p=pieces[i];
      // an enemy hidden in undergrowth stays off the minimap too
      if(p&&!hiddenFromView(i,myColor())){
        const dot=document.createElement('div');
        dot.style.cssText='width:60%;height:60%;border-radius:50%;margin:20% auto;background:'+(SIDE_DOTS[p.color]||SIDE_DOTS.b)+';';
        d.appendChild(dot);
      }
      mm.appendChild(d);
    }
  }
  // the field of view as one box, which follows the board's smooth zoom
  if(boardZoom>1.01){
    const v=viewRect(),box=document.createElement('div');
    box.className='mm-view';
    box.style.cssText='position:absolute;pointer-events:none;border:1.5px solid rgba(220,250,110,.95);'
      +'border-radius:2px;box-shadow:0 0 0 1px rgba(0,0,0,.45),0 0 6px rgba(200,240,80,.35);'
      +'background:rgba(220,250,110,.14);'
      +'left:'+(2+v.c0*cell)+'px;top:'+(2+v.r0*cell)+'px;'
      +'width:'+(v.cols*cell)+'px;height:'+(v.rows*cell)+'px;';
    mm.appendChild(box);
  }
}

// tapping a minimap centres the view there
function minimapTap(e,mm){
  if(boardZoom<=1.01)return;
  e.preventDefault();e.stopPropagation();
  const r=mm.getBoundingClientRect();
  const u=(e.clientX-r.left-2)/Math.max(1,r.width-4),w=(e.clientY-r.top-2)/Math.max(1,r.height-4);
  const clip=document.getElementById('board-clip').getBoundingClientRect();
  [boardPanX,boardPanY]=clampPan(boardZoom,clip.width/2-u*COLS*sqPx,clip.height/2-w*ROWS*sqPx);
  applyBoardView();updateViewportControls();
}
