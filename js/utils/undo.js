// ── UNDO, AND WHAT IT COSTS (campaign stages only) ───────────────────────────
// The Undo button takes back your last move and the enemy's answer to it, as often as you like, back to the stage's
// first turn; the card of a lost stage has one too (the user, 2026-12-29). A stage where it was used gives two stars at
// most, and so does one that starts with Map Cheat off where it was switched on (campaignAssist in js/campaign.js).
// A copy of the whole game is kept at the start of each of your turns. State that a rule adds to a piece, as plain
// data, is copied with it; a new global has to be added to undoState and undoLoad.
let undoStack=[];

function undoOn(){return !!campaignLevel&&!isTutorialActive();}
function undoState(){
  return {pieces,tileData,whiteTurnCount,blackTurnCount,spawnHistory,blackSpawnHistory,movedThisTurn,blackMovedThisTurn,
    elixir,mineTurns,goldSpent,upgrades,research,springs,orderLeft,whiteTargets,blackTargets,blackLastFrom,blackLastTo,
    blackHitBy,blackActed,scans,meteors,flareTiles,exploredTiles,movedGroup,logLines,
    campaignLost,campaignKingHit,campaignEntered,campaignWave,campaignHint};
}
function undoLoad(s){
  ({pieces,tileData,whiteTurnCount,blackTurnCount,spawnHistory,blackSpawnHistory,movedThisTurn,blackMovedThisTurn,
    elixir,mineTurns,goldSpent,upgrades,research,springs,orderLeft,whiteTargets,blackTargets,blackLastFrom,blackLastTo,
    blackHitBy,blackActed,scans,meteors,flareTiles,exploredTiles,movedGroup,logLines,
    campaignLost,campaignKingHit,campaignEntered,campaignWave,campaignHint}=s);
}
// your turn begins: remember it (startCampaignLevel, and beginWhiteTurn in js/game.js)
function undoMark(){if(undoOn()&&!over)undoStack.push(structuredClone(undoState()));}
function undoReset(){undoStack=[];}
// what you can have changed since your turn began without ending it: a target picked, a pawn ordered
function undoMoment(s){return JSON.stringify([s.pieces,s.whiteTargets,s.orderLeft,s.scans,s.meteors,s.elixir,s.goldSpent,s.spawnHistory.length]);}
function undoChanged(){return !!undoStack.length&&undoMoment(undoState())!==undoMoment(undoStack[undoStack.length-1]);}
function undoReady(){return undoOn()&&!over&&!thinking&&isMyTurn()&&(undoStack.length>1||undoChanged());}

function undoLast(){
  if(!undoOn()||!undoStack.length||(!over&&!undoReady()))return;
  // this turn's start, when something was done since; otherwise the start of the turn before
  if(!undoChanged()&&undoStack.length>1)undoStack.pop();
  closeKingChooser();closePieceChooser();
  const bc=document.getElementById('bishop-choice');if(bc)bc.remove();
  undoLoad(structuredClone(undoStack[undoStack.length-1]));
  turn='w';over=false;thinking=false;turnPlaying=false;campaignUndone=true;campaignDefeat='';
  scryMode=false;meteorMode=false;blinkMode=false;orderTurns=0;targetMode=false;targetSrc=-1;kingSelected=false;kingRecruit=null;selectedPieces=new Set();
  document.getElementById('thinking-dot').classList.remove('on');
  document.getElementById('turn-counter').textContent='Turn '+turnCountText();
  document.getElementById('log').textContent=logLines.join(' · ');
  SFX.select();syncUI();render();
  setStatus(waveStatus()||campaignHint||'Move taken back');
}
// the button, beside Restart, while a campaign stage is played (syncRestart in js/ui.js)
function syncUndo(){
  const b=document.getElementById('btn-undo');if(!b)return;
  b.style.display=undoOn()?'':'none';
  b.disabled=!undoReady();
  b.innerHTML=uiLabel('undo','Undo')+(undoOn()&&!campaignUndone?starCost():'');
  b.title='Take back your last move and the enemy\'s answer. A stage won with Undo gives two stars at most.';
}
// on a button that costs the third star, until it has been used; Normal has no third star to lose
function starCost(){return campaignLevel.easy||campaignAssist()?'':'<small class="star-cost" title="Two stars at most once used">max ★★</small>';}

// ── MAP CHEAT ────────────────────────────────────────────────────────────────
// Free where a stage starts with it on. Where it starts off (`mapCheatDefault:false`), switching it on costs the third star.
function cheatCosts(){return undoOn()&&campaignLevel.mapCheatDefault===false;}
function syncCheat(){
  const b=document.getElementById('btn-mapcheat');if(!b)return;
  b.innerHTML=uiLabel('map','Map Cheat: '+(mapCheat?'ON':'OFF'))+(cheatCosts()&&!campaignCheated?starCost():'');
}
