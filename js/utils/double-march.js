// ── DOUBLE MARCH ─────────────────────────────────────────────────────────────
// The upgrade that lets a side move two pieces a turn (the user, 2026-12-29: "add an upgrade where it allows to move two
// pieces a turn", "also as a skill in the campaign"). After a plain move the turn goes on, and what is left of it is one
// more plain move, by another piece, or Skip turn: no merge, spawn, order, strike or skill (ordersOnly in js/state.js closes
// those). `marched` marks the first piece until the turn ends (landedClear), and `rolled` holds its fire, as the
// second's move holds its own. Mirrored by marching and marchesOn in js/engine.js. Not in real-time games, where the
// clock says how often a side moves.
const MARCH_MSG='Move another piece, or end the turn';
function marching(color){return pieces.some(p=>p&&p.color===color&&p.marched);}
// called as a move ends on i (dropMove in js/actions.js): true if the turn goes on
function marchOn(i){
  const p=pieces[i],c=p.color;
  if(!hasUpgrade(c,'doubleMove')||marching(c)||!pieces.some((q,k)=>q&&q.color===c&&k!==i&&getDragDests(k).move.size))return false;
  p.marched=p.rolled=true;movedThisTurn=-1;
  thinking=false;turnPlaying=false;selectedPieces=new Set();kingSelected=false;
  render();syncUI();setStatus(MARCH_MSG);
  if(trainingMode&&typeof trainAfterPass==='function')trainAfterPass();   // the AI may be playing this side
  return true;
}
