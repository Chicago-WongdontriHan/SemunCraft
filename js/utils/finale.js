// ── THE LAST STAGE, IN THE BROWSER ───────────────────────────────────────────
// The Mirror Citadel (`finale` on a level): the walls that turn, the Mirror King's spells, and his mirror breaking. The
// rules are in js/utils/finale-rules.js, and js/engine.js (finaleHead) does the same in the same order; how it all looks
// and sounds is in js/utils/finale-art.js.
const finaleHere=()=>campaignLevel&&campaignLevel.finale||null;
const finaleBegun=()=>SemunFinale.begun(campaignLevel,campaignWave);
// the King while he still has spells in store; a monster has its own box
function finaleCaster(){const k=finaleHere()&&!finaleBegun()?SemunFinale.casterAt(pieces,finaleHere()):-1;return k<0?null:{at:k,p:pieces[k],m:pieces[k].magic||{phase:0,wait:finaleHere().first||1,marks:[],rise:[]}};}

const finaleWho=()=>finaleHere().who||'The Mirror King';

// the head of Black's turn
function finaleAct(){
  const f=finaleHere(),board=pieces,wall=themeObstacle(mapTheme),v=bossView();
  const turned=SemunFinale.walls(v,f,blackTurnCount,i=>tileData[i]===wall);
  for(const[i,up]of turned)tileData[i]=up?wall:'';
  if(turned.length){addLog(f.hp?'The mirror walls turn':'The barriers change sides');render();if(typeof wallsTurnFx==='function')wallsTurnFx(turned);}
  if(finaleBegun()){bossAct(()=>finishBlackTurn());return;}
  if(SemunFinale.due(campaignLevel,campaignWave,pieces)){
    const go=()=>{if(pieces===board)finaleShatter();};
    if(typeof finaleScene==='function')finaleScene(go);else go();
    return;
  }
  const k=SemunFinale.casterAt(pieces,f),who=finaleWho(),{struck,hits}=SemunFinale.strike(v,k);
  const land=()=>{
    if(pieces!==board)return;
    bossHits(hits,who+(f.hp?'’s magic':''));
    if(over){finishBlackTurn();return;}
    const did=SemunFinale.cast(v,k,f,()=>Object.assign(freshPiece('knight','b'),{rolled:true}));
    if(did.came.length){campaignEntered+=did.came.length;addLog(did.came.length>1?did.came.length+' knights come in':'A knight comes in');SFX.arrive('knight');}
    if(did.cast)addLog(who+': '+did.cast.name);
    render();did.came.forEach(spawnFlash);
    if(did.cast&&typeof spellFx==='function')spellFx(k);
    setTimeout(()=>{if(pieces===board)aiActRest();},did.cast||did.came.length?320:0);
  };
  if(struck.length)bossStrikeFx(k,struck,land);else land();
}
// his mirror breaks: the Court shatters, his pawns come over, and he stands up himself. That is Black's turn
function finaleShatter(){
  const did=SemunFinale.shatter(bossView(),campaignLevel.finale,()=>freshPiece('pawn','w'));
  campaignWave=1;meteors=meteors.filter(m=>m.color!=='b');
  SemunFinale.clean(whiteTargets,pieces);blackTargets={};
  addLog('The mirror breaks. '+(did.turned.length+did.came.length)+' pawns come over to you');
  render();
  [...did.turned,...did.came].forEach(spawnFlash);
  if(typeof bossRoar==='function')bossRoar(did.at);
  if(typeof finaleBreakFx==='function')finaleBreakFx(did);
  setTimeout(()=>finishBlackTurn(),600);
}

// ── lost in the second half ──────────────────────────────────────────────────
// The fight against him can be taken up again from where he stood up, as the first half is long: the Undo copy of that
// turn (js/utils/undo.js) is what it goes back to, and unlike Undo it costs no star.
function finaleSecond(){return typeof undoStack!=='undefined'&&finaleHere()?undoStack.findIndex(s=>s.campaignWave>0):-1;}
function finaleAgain(){
  const at=finaleSecond(),undone=campaignUndone;
  if(at<0)return;
  undoStack.length=at+1;
  hideGameOver();undoLast();
  campaignUndone=undone;syncUI();
  setStatus('The Mirror King stands before you');
}

// the status line on White's turns
function finaleStatus(){
  const c=finaleCaster();if(!c)return '';
  const due=c.m.marks[0],known=SemunFinale.spells(finaleHere()),spell=k=>known[(c.m.phase+k)%known.length].name;
  if(due)return spell(known.length-1)+(due.turns===1?' lands after this turn':' lands in '+due.turns+' turns');
  if(c.m.rise.length)return 'Knights come in on the marked squares after this turn';
  return '';
}
