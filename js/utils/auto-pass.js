// ── A TURN WITH NOTHING LEFT IN IT ───────────────────────────────────────────
// It ends by itself (the user, 2027-01-01: "I have to press finish turn even if I don't have any turn or piece left.
// just let it automatically finish turn. also, similar issue when I use ambush"). Most often that is a pawn which has
// just landed from an ambush and has nobody beside it to play instead: it fired as it landed and can't move again. All
// it could still do is set the next ambush, and that doesn't hold the turn open.
// It is the Skip button pressed for the player, so the rules (js/engine.js) know nothing of it. Not in real time, where
// there are no turns, nor in the training ground, nor on a guided lesson, whose steps say when to end the turn.
const PASS_WAIT=650;   // ms: the landing and its shot are seen first
let passTimer=0;
// whether piece i of the side at this seat can still do something this turn
function canStillAct(i){
  const p=pieces[i];
  if(!p.landed){
    const d=getDragDests(i);
    if(d.move.size)return true;
    if(!marching(p.color)&&(d.attack.size||d.heal.size||(d.merge.size&&!(campaignLevel&&campaignLevel.noMerge))))return true;
  }
  if(marching(p.color))return false;
  if(p.type==='siege')return true;   // it can roll, or come apart
  if(p.type==='king'&&goldAllowed()&&spawnRemaining()>=1&&spawnSquare(i)>=0)return true;
  return pieceOptions(i).some(o=>o.enabled&&!(p.landed&&(o.icon==='ambush'||(/^stance/.test(o.icon)&&!stanceHelps(i)))));
}
// Pip has landed: would striking the other way reach anyone, if the shot of the turn is still to come?
function stanceHelps(i){
  const p=pieces[i];if(p.rolled)return false;
  p.cross=!p.cross;
  try{return fireRange(i).some(j=>isFoe(pieces[j],p.color)&&(mapCheat||isTileVisible(j)));}finally{p.cross=!p.cross;}
}
function nothingLeft(){
  const mc=myColor();let own=0;
  for(let i=0;i<pieces.length;i++)if(pieces[i]&&pieces[i].color===mc){own++;if(canStillAct(i))return false;}
  return own>0&&(marching(mc)||!Object.keys(UPGRADES).some(id=>!researchBlock(id)));
}
function passReady(){
  return !over&&!thinking&&!dragging&&isMyTurn()&&!watchOnly()&&!trainingMode&&!rtOn()
    &&!(isTutorialActive()&&!tutStageDef().check)&&nothingLeft();
}
// called by syncUI (js/ui.js)
function syncAutoPass(){
  if(passTimer||!passReady())return;
  const board=pieces,when=whiteTurnCount;
  passTimer=setTimeout(()=>{
    passTimer=0;
    if(pieces!==board||whiteTurnCount!==when){syncAutoPass();return;}   // another game, or another turn, by now
    if(!passReady())return;
    if(undoOn()&&undoStack.length>1&&!undoChanged())undoStack.pop();   // Undo goes back to a turn with something in it
    setStatus('Nothing left to do: the turn ends');
    doSkip();
  },PASS_WAIT);
}
