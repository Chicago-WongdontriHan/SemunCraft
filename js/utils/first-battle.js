// ── THE FIRST BATTLE SHOWS ONE MOVE AT A TIME ────────────────────────────────
// In Your First Battle a piece in hand shows only what the step asks for, and only that can be done (the user,
// 2027-01-01: "show only the intended move ... it shows all options to move and merge to knight already, which makes the
// screen too busy"). The Advanced Tutorials and the campaign show everything.

// The step being asked for; null while there is none to act on (a turn playing out, the goal being said); undefined where
// nothing is held back: any other game, and a battle that went another way, so that nobody is ever stuck.
function onlyStep(){
  if(!isTutorialActive()||!tutLesson||tutLesson.id!=='first'||tutState!=='play'||over)return undefined;
  const s=guideNow();
  if(!s||s.do==='show')return null;
  return s.do==='tip'||s.do==='spawn'&&spawnSquare(s.from)<0?undefined:s;
}
// where piece i may go: getDragDests, less whatever the step does not ask for
function stepDests(i){
  const d=getDragDests(i),s=onlyStep();
  if(s===undefined)return d;
  const out={};
  for(const k in d)out[k]=d[k] instanceof Set?new Set(s&&s.from===i&&s.do===k&&d[k].has(s.to)?[s.to]:[]):d[k];
  return out;
}
// may piece i be picked up?
function stepHolds(i){const s=onlyStep();return s===undefined||!!s&&s.from===i;}
// may the King's new pawn go on square i?
function stepSpawns(i){const s=onlyStep();return s===undefined||!!s&&s.do==='spawn'&&i===spawnSquare(s.from);}
// the one button the step needs, in the panel or over the piece
const STEP_BTNS={spawn:'btn-spawn',fortify:'btn-fortify',skip:'btn-skip'};
function stepButtons(){
  const s=onlyStep();
  return id=>s===undefined||id==='delay-box'||!!s&&STEP_BTNS[s.do]===id;
}
function stepChips(i,list){
  const s=onlyStep();
  return s===undefined?list:s&&s.do==='fortify'&&s.from===i?list.filter(c=>c.icon==='fortify'):[];
}
// a step has come up or gone: the buttons follow, and a piece it does not ask for is put down (tutPoll in js/tutorial.js)
function stepRedraw(){
  if(!tutLesson||tutLesson.id!=='first'||dragging)return;
  const held=pieceInHand();
  if(held>=0&&onlyStep()&&!stepHolds(held)){kingSelected=false;selectedPieces=new Set();}
  render();
}
