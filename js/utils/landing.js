// ── A PIECE THAT CAME IN BY ORDER ────────────────────────────────────────────
// It fires as it lands, before its player can do anything that turn, and doesn't move or merge again until the next (the
// user, 2026-12-29: "after delayed movement happens, the piece should attack immediately before the players start to
// make any action on that turn", "then the pawn cannot move again on the same turn delayed order executed"). It may still
// be given its next order. Nobody merges into it either that turn: a Knight's
// jump-merge plays on, and the enemy King's new piece went on in the turn its pawn had landed (until 2026-12-29).
// Before the rule it fired at the end of that turn, and could walk on. The shot is its one shot of the
// turn (`rolled`, heldFire in js/game.js); with nobody in reach as it lands, it may still fire at the end.
// `landed` marks it from runOrders (js/game.js) to the end of the turn. A Siege Tower's roll is not marked: it holds
// its fire for that turn, and moves only by order anyway. Mirrored by landingShots in js/engine.js.
// what it can still do, for the one tapped: only a pawn that may be ordered on has its Ambush left
function landedMsg(i){return canDelay(i)?'Can’t move this turn, but can set an Ambush':'Can’t move this turn';}
// on the piece itself as well, until its turn ends (the user, 2027-01-01: "when ambush movement executed, add an
// indication that that pawn cannot take more orders"): a crossed-out arrow in its corner. It was a lock for some hours,
// which read as if the pawn could do nothing at all, its next Ambush included ("Swap the lock")
const LANDED_BADGE='<svg viewBox="0 0 24 24" width="100%" height="100%"><circle cx="12" cy="12" r="10.4" fill="#FFF3D6" stroke="#2A1A08" stroke-width="1.6"/>'
  +'<path d="M12 3.6 L18.6 11 H14.6 V19.4 H9.4 V11 H5.4 Z" fill="#2A1A08"/>'
  +'<path d="M4.6 4.6 L19.4 19.4" stroke="#FFF3D6" stroke-width="4.6"/><path d="M4.7 4.7 L19.3 19.3" stroke="#E0402E" stroke-width="2.6"/><circle cx="12" cy="12" r="10.2" fill="none" stroke="#E0402E" stroke-width="2.2"/></svg>';
function landedBadge(){
  const b=document.createElement('div'),s=Math.max(18,Math.floor(sqPx*.38))+'px';
  b.className='landed-badge';b.style.width=b.style.height=s;b.innerHTML=LANDED_BADGE;
  return b;
}
const LANDING_MS=230;   // the slide onto its square (animatePieceMove) is seen out first
function landingActs(color){
  const acts=computeActions(color,p=>p.landed&&!p.rolled);
  for(const a of acts)pieces[a.attacker].rolled=true;
  return acts;
}
// the head of `color`'s turn: nobody can act until these shots have landed, then `then` runs; with none, at once
function landingShots(color,then){
  const acts=over?[]:landingActs(color);
  if(!acts.length){then();return;}
  if(fastPlay()){applyActions(acts,color);then();return;}
  const board=pieces,was=thinking,played=turnPlaying;
  thinking=true;turnPlaying=color!=='b'||pvpActive||trainingMode;   // (replaySide reads whose turn it is from these)
  render();syncUI();setStatus('Attacking...');
  setTimeout(()=>{
    if(pieces!==board)return;   // a new game was begun meanwhile
    executeActions(acts,color,()=>{
      if(pieces!==board)return;
      thinking=was;turnPlaying=played;
      then();
    });
  },LANDING_MS);
}
function landedClear(color){for(const p of pieces)if(p&&p.color===color){delete p.landed;delete p.marched;}}   // (marched: js/utils/double-march.js)
