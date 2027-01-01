// ── TUTORIAL ─────────────────────────────────────────────────────────────────
// Learn to Play: one short first battle, then the Advanced Tutorials (called Practice for a few hours; the user, 2027-01-01), a small board for each thing worth trying, in any order.
// The lessons are written in js/utils/lessons.js, in the same shape as a campaign level (js/campaign.js), and played
// through the campaign's own loader (setupLevel) and win check (checkCampaignWin, which asks a challenge's `judge`
// first), so they run on the game's real rules and nothing in the rules knows about the tutorial.
//
// A lesson's first stage is guided: a few steps, each finished by something the player does (its `done`, read off the
// board every 200 ms), said on the board beside what to tap by the campaign's own guide (js/utils/stage-guide.js,
// through tutGuideNow). Some have a second, a challenge: a small puzzle with a turn limit, played only when picked.
//
// Black is played by tutBlackTurn below: a piece holds and fires (the default), walks at your nearest piece (`hunt`) or
// at your King (`march`), one piece a turn; a `dummy` is a target that never fires, and a `pace` pawn only walks to and
// fro at the back, slowly, so that the enemy's turn can be seen passing.

const TUTORIAL_DONE_STORE='semuncraft-tutorial-done';      // the title screen stops putting the tutorial first
const TUTORIAL_PASSED_STORE='semuncraft-tutorial-passed';  // {lessonId: true} for each one done, {lessonId-won: true} for each challenge

// ── RUNNING A LESSON ─────────────────────────────────────────────────────────
let tutLesson=null;     // the lesson being played
let tutStage=0;         // 0 its guided board, 1 its challenge
let tutPrompt=0;        // which prompt of a guided stage
let tutState='play';    // 'play', 'done' (the guided board finished), 'won' or 'lost' (a challenge decided)
let tutFails=0;         // challenges failed in a row: the second try shows the hint
let tutEvents=[];       // what the player did this stage: {type, info, piece, turn, n}
let tutPromptFrom=0;    // the event count and turn the current prompt began at
let tutPromptTurn=0,tutPromptAt=Date.now();
let tutTurnSeen=0;      // the White turn whose start has been fully played out (tutWhiteTurn)
let tutLastAct=0;       // when the player last did something (a merge ends its turn 0.7 s later)
let tutTimer=null;

function tutPassed(){try{return JSON.parse(localStorage.getItem(TUTORIAL_PASSED_STORE)||'{}')||{};}catch(e){return {};}}
function tutMarkPassed(id){const p=tutPassed();p[id]=true;try{localStorage.setItem(TUTORIAL_PASSED_STORE,JSON.stringify(p));}catch(e){}
  if(typeof progressEarned==='function')progressEarned();   // onto the account, when signed in (js/utils/progress.js)
}
function tutStageDef(){return tutLesson?tutLesson.stages[tutStage]:null;}
// your turn has settled: nothing is moving, the enemy has played, and your last action has finished
function tutReady(){return !over&&!thinking&&whiteTurnCount===tutTurnSeen&&Date.now()-tutLastAct>900;}

function tutStartLesson(id,stage=0){
  const l=TUT_LESSONS.find(x=>x.id===id);if(!l)return;
  const seen=tutTry();   // the film that has just played
  tutHideList();
  hideGameOver();
  if(trainingMode&&typeof leaveTraining==='function')leaveTraining();
  if(typeof stopAiVsAi==='function'&&gameMode==='aivsai')stopAiVsAi();
  document.getElementById('intro').classList.add('hidden');
  document.getElementById('tutorial-overlay').classList.add('show');
  tutLesson=l;tutStage=l.stages[stage]?stage:0;tutFails=0;
  tutLoadStage();
  const show=tutStageDef().before;if(show&&!(seen&&seen.id===id)){showMergeFilm(show,()=>tutAskTry(show));syncSkillTip();}   // not again on Restart
  if(!tutTimer)tutTimer=setInterval(tutPoll,200);
}

// lays the current stage's board out through the campaign's loader, then gives the pieces what a level
// can't say (wounds, helmets, mana, the scripted enemy) and resets the turn's own state
function tutLoadStage(){
  const st=tutStageDef();if(!st)return;
  tutHideCleared();
  const b=st.board||{},ck=st.check||null;
  const lv={name:tutLesson.title,desc:tutTitle(),cols:b.cols||5,rows:b.rows||5,theme:b.theme||'forest',
    obstacles:b.obstacles||[],tiles:b.tiles||[],white:st.white||[],black:st.black||[],
    allowSpawn:b.gold!=null,gold:b.gold!=null?b.gold:null,elixir:b.elixir||0,upgrades:b.upgrades,upgradePick:b.upgradePick,mapCheatDefault:!b.fog,
    winType:ck?(ck.winType||'destroy_all'):'guided',judge:ck?()=>tutJudge(ck):null};
  campaignLevel=lv;campaignLevelId=-1;
  over=true;thinking=false;
  closeKingChooser();closePieceChooser();closeUpgradeCard();
  const bc=document.getElementById('bishop-choice');if(bc)bc.remove();
  scryMode=false;meteorMode=false;blinkMode=false;targetMode=false;targetSrc=-1;scrySrc=-1;meteorSrc=-1;
  setupLevel(lv);
  gameMode='tutorial';difficulty='tutorial';
  (b.has||[]).forEach(h=>{
    const[id,piece]=[].concat(h);
    upgrades.w[id]=piece||true;
    if(id==='health')pieces.forEach(p=>{if(p&&p.color==='w'&&p.type===piece){p.maxHp++;p.hp++;}});   // as tickResearch does
  });
  orderTurns=0;movedGroup=[];blackActed=new Set();blackLastFrom=-1;blackLastTo=-1;
  [['w',lv.white],['b',lv.black]].forEach(([color,list])=>list.forEach(pd=>{
    const p=pieces[idx(pd.r,pd.c)];if(!p)return;
    if(pd.fortified){p.fortified=true;p.hp=p.maxHp=FORTIFIED_HP;}
    if(pd.hp!=null)p.hp=pd.hp;
    if(pd.mana!=null)p.mana=pd.mana;
    if(pd.first===false)p.firstMove=false;
    if(pd.dummy)p.dummy=true;
    if(pd.ai)p.tutAi=pd.ai;
  }));
  if(b.scarecrows)for(let i=0;i<(b.scarecrows===true?ROWS:b.scarecrows)*COLS;i++)   // true: the whole board; a number: that many rows from the top
    if(!pieces[i]&&!isTileBlocked(i))pieces[i]={type:'scarecrow',color:NEUTRAL,hp:STATS.scarecrow.hp,maxHp:STATS.scarecrow.maxHp};
  tutState='play';tutPrompt=0;tutEvents=[];tutPromptFrom=0;tutPromptTurn=whiteTurnCount,tutPromptAt=Date.now();
  tutTurnSeen=whiteTurnCount;tutLastAct=0;
  resetView();syncUI();render();resizeBoard();render();
  setStatus(ck?'Challenge — '+st.title:"White's turn");
  tutRenderCard();
  tutSaid='';syncSkillTip();
}
function tutTitle(){const st=tutStageDef();return st&&st.title||tutLesson.title;}

// a challenge's own verdict, then its turn limit. The limit is kept off the level (its turnLimit) and read once
// White's volley is over, as Black's turn begins (runBlack in js/game.js sets `thinking` just before it
// asks). It was written so while the campaign's win check still called a level lost at the first kill of
// its last turn; since 2026-12-06 a kill asks checkCampaignWin(true), which leaves the deadline alone.
function tutJudge(ck){
  if(ck.judge){const r=ck.judge();if(r)return r;}
  if(ck.turnLimit&&whiteTurnCount>=ck.turnLimit&&thinking&&!turnPlaying){campaignDefeat='Out of turns';return 'lose';}
  return null;
}

// the card: what this is and how far along, with the ways out. A guided board's words are on the board (tutGuideNow);
// a challenge's are here
function tutRenderCard(){
  const st=tutStageDef();if(!st)return;
  const g=TUT_GROUPS.find(x=>x.id===tutLesson.group);
  document.getElementById('tut-step').textContent=(g?'Advanced · '+g.name:'Learn to Play')+(st.check?' · Challenge':'');
  document.getElementById('tut-title').textContent=tutTitle();
  const desc=document.getElementById('tut-desc'),hint=document.getElementById('tut-hint'),next=document.getElementById('tut-next');
  const over=tutState!=='play';
  desc.innerHTML=tutState==='lost'?'<b>Not this time:</b> '+(campaignDefeat||'your pieces are gone')+'.':over?'<b>Well done!</b>':st.check?st.check.text:st.goal?'<b>'+st.goal+'</b>':'';
  hint.innerHTML=st.check&&(tutState==='lost'||(!over&&tutFails>0))?'Hint: '+st.check.hint:over?'':st.check?tutTurnLine():tutStepLine(st);
  next.textContent=tutState==='lost'?'↺ Try again':over?tutNextLabel():'Skip ›';
  next.style.display=tutFirstWon()?'none':'';   // the Advanced Tutorials have their own button beside it
  next.classList.toggle('tut-primary',over);   // gold once there's somewhere to go
  document.getElementById('tut-campaign').style.display=tutFirstWon()?'':'none';
  requestAnimationFrame(()=>tutPositionCard());
}
// an opening is not counted as a step
function tutStepLine(st){
  const before=st.prompts.filter(p=>p.opening).length;
  return tutPrompt<before?'':'Step '+(tutPrompt-before+1)+' of '+(st.prompts.length-before);
}
function tutTurnLine(){
  const ck=tutStageDef().check;
  return ck.turnLimit?'Turn '+Math.min(whiteTurnCount+1,ck.turnLimit)+' of '+ck.turnLimit:'';
}
// what comes after this lesson in the Advanced Tutorials, page after page, or null
function tutNextLesson(){
  const all=TUT_GROUPS.flatMap(g=>g.lessons);
  return all[all.indexOf(tutLesson)+1]||null;
}
// the page it is on, when that is a new one
function tutNextPage(){const l=tutNextLesson();return l&&l.group!==tutLesson.group?TUT_GROUPS.find(g=>g.id===l.group):null;}
// a lesson about moves that has not been passed
function tutMovesLeft(){return TUT_GROUPS.find(g=>g.id==='moves').lessons.find(l=>!tutPassed()[l.id]);}
// a film has just shown some pieces: what comes next is trying them, from the first of them on (the user, 2027-01-01)
const TUT_TRY={basic:{id:'bishop',what:'bishop, queen, rook'},elixir:{id:'tower',what:'Siege Tower, Guardian, Paladin, Mage'}};
function tutTry(){const st=tutStageDef();return st&&st.film&&tutState==='done'?TUT_TRY[st.film]:null;}
function tutNextLabel(){const l=tutNextLesson();return tutTry()?'♛ Try These Pieces':l?'Next: '+l.title+' ›':'📖 Advanced Tutorials';}
// the card's first button: on to the next, or this challenge again
function tutPrimary(){tutWhenIdle(()=>{
  if(!tutLesson)return;
  if(tutState==='lost'){tutLoadStage();return;}
  if(tutTry()){tutStartLesson(tutTry().id);return;}
  const l=tutNextLesson();
  if(l)tutStartLesson(l.id);else tutShowMenu();
});}
function tutChallenge(){tutWhenIdle(()=>{if(tutLesson&&tutLesson.stages[1])tutStartLesson(tutLesson.id,1);});}
// the first battle is won: the campaign is what comes next
function tutFirstWon(){return !!tutLesson&&tutLesson.id==='first'&&tutState==='done';}
function tutToCampaign(){tutWhenIdle(()=>{
  goIntro();
  openCampaign();
});}
function tutRedo(){tutWhenIdle(()=>{if(tutLesson)tutLoadStage();});}

// While a turn is still being played out (the volley, Black's move, a merge's delayed end of turn), its
// timers are still to run, so the board isn't swapped from under them: a button pressed then does its job
// as soon as the turn has finished, and a second press meanwhile is dropped.
let tutQueued=null;
function tutBusy(){
  if(!tutLesson)return false;
  if(over)return Date.now()-tutLastAct<900&&tutState==='play';
  return thinking||whiteTurnCount!==tutTurnSeen||Date.now()-tutLastAct<900;
}
function tutWhenIdle(fn){
  if(tutQueued)return;
  if(!tutBusy()){fn();return;}
  tutQueued=setInterval(()=>{if(tutBusy())return;clearInterval(tutQueued);tutQueued=null;fn();},150);
}

// what a step's `done` and the guide read
function tutNow(){return{ev:t=>tutEvents.slice(tutPromptFrom).filter(e=>e.type===t),turns:whiteTurnCount-tutPromptTurn,ms:Date.now()-tutPromptAt,ready:tutReady()};}
// every 200 ms: a step finished, the turn line, and the guide's words where nothing else would redraw them (a turn that
// has just settled, a pick on an upgrade's card)
let tutSaid='';
function tutPoll(){
  tutWatch();
  if(!tutLesson||!isTutorialActive())return;
  const st=tutStageDef();if(!st)return;
  if(tutState==='play'&&!st.check){
    const pr=st.prompts[tutPrompt];
    if(pr&&pr.done(tutNow())){
      tutPrompt++;tutPromptFrom=tutEvents.length;tutPromptTurn=whiteTurnCount,tutPromptAt=Date.now();
      if(tutPrompt>=st.prompts.length)tutDone();else tutRenderCard();
    }
  }else if(tutState==='play'&&st.check&&!tutFails){
    const h=document.getElementById('tut-hint'),t=tutTurnLine();if(h&&h.textContent!==t)h.textContent=t;
  }
  const s=guideNow(),tap=s&&guideTap(s),said=s?[s.text,tap&&tap.say,tap&&typeof tap.at!=='object'?tap.at:''].join('|'):'';
  if(said!==tutSaid){tutSaid=said;stepRedraw();syncSkillTip();}
}
// the guided board is finished
function tutDone(){
  tutState='done';SFX.win();tutMarkPassed(tutLesson.id);
  tutRenderCard();
  if(!tutStageDef().film){tutShowResult();return;}
  clearTimeout(tutClearTimer);
  tutClearTimer=setTimeout(()=>{const st=tutStageDef();if(st&&st.film&&tutState==='done')showMergeFilm(st.film,()=>tutShowResult(0));},1100);
}
// the part of the page a guided board asks to watch, lit while it is played (`watch` in js/utils/lessons.js)
function tutWatch(){
  const st=tutStageDef(),at=st&&!st.check&&st.watch;
  document.querySelectorAll('.tut-watch').forEach(e=>{if(!at||!e.matches(at))e.classList.remove('tut-watch');});
  if(at)document.querySelector(at).classList.add('tut-watch');
}
// the step to show on the board now (guideNow in js/utils/stage-guide.js), or null
function tutGuideNow(){
  const st=tutStageDef();
  if(!st||st.check||tutState!=='play'||!tutReady()||filmOpen()||tutAsking()||document.getElementById('tut-select').classList.contains('show'))return null;
  const pr=st.prompts[tutPrompt];
  if(!pr||pr.done(tutNow()))return null;
  return pr.guide()||{do:'tip',text:'That went another way. Press ↺ Restart to try again.'};
}

// what the player did (js/actions.js calls this from every action): the prompts read it back
function tutCheckAction(type,info){
  if(!tutLesson)return;
  const from=info&&info.from!=null?info.from:info&&info.at!=null?info.at:-1;
  tutEvents.push({type,info:info||{},piece:from>=0&&pieces[from]?pieces[from].type:null,turn:whiteTurnCount,n:tutEvents.length});
  tutLastAct=Date.now();
}
// any touch, for a step that only asks to be read
document.addEventListener('pointerdown',()=>{if(tutLesson&&tutState==='play')tutEvents.push({type:'tap',info:{},piece:null,turn:whiteTurnCount,n:tutEvents.length});},true);
// startWhiteTurn (js/game.js) has played the start of White's turn out: orders landed, meteors fell
function tutWhiteTurn(){tutTurnSeen=whiteTurnCount;}

// a stage's level was decided (handleCampaignEnd in js/campaign.js): a challenge won or lost, or a guided
// board whose enemy King fell or whose pieces were all lost. A call left over from a board since replaced finds nothing decided.
function tutLevelEnd(result){
  if(!tutLesson||tutState==='won'||tutState==='lost')return;
  const r=checkCampaignWin();
  if(!r&&!over)return;
  over=true;thinking=false;
  const st=tutStageDef();result=r||result;
  if(result==='win'){
    if(!st.check){syncUI();render();tutDone();return;}
    tutState='won';tutFails=0;SFX.win();tutMarkPassed(tutLesson.id+'-won');
  }else{
    tutState='lost';SFX.lose();
    if(st.check)tutFails++;
  }
  syncUI();render();tutRenderCard();
  tutShowResult();
}

// ── A BOARD CLEARED OR FAILED ────────────────────────────────────────────────
// A box asks what is next: after the first battle the campaign, or the Advanced Tutorials; after one of those the next one, its
// challenge, or the list; after a failed challenge, the reason and the hint, to try again. There is nothing to read on
// it but that. It waits a moment, so the last shot is seen. ✕ closes it onto the finished board.
let tutClearTimer=null;
function tutShowResult(wait=900){
  clearTimeout(tutClearTimer);
  tutClearTimer=setTimeout(()=>{
    const st=tutStageDef();
    if(!st||tutState==='play'||document.getElementById('tut-select').classList.contains('show'))return;
    const lost=tutState==='lost',first=tutFirstWon(),at=id=>document.getElementById('tut-clear-'+id);
    at('title').textContent=lost?'Not this time':first?'You won!':st.check?'Challenge won!':'Well done!';
    at('stage').textContent=tutTitle();
    at('text').innerHTML=tutResultText(st,lost,campaignDefeat);at('text').style.display=at('text').innerHTML?'':'none';
    at('next').textContent=lost?'↺ Try again':tutNextLabel();
    if(tutTry())at('next').insertAdjacentHTML('beforeend','<small>'+(first?'Advanced Tutorials: ':'')+tutTry().what+'</small>');
    else if(!lost&&tutNextPage())at('next').insertAdjacentHTML('beforeend','<small>'+tutNextPage().name+': '+tutNextPage().sub+'</small>');
    at('moves').style.display='none';
    at('next').className='go-btn '+(first?'secondary':'primary');
    at('campaign').style.display=first?'':'none';at('campaign').className='go-btn primary';
    at('challenge').style.display=tutState==='done'&&tutLesson.stages[1]?'':'none';
    at('menu').textContent=first?'☰ Main menu':'📖 Tutorials';
    document.getElementById('tut-clear').classList.remove('ask');document.getElementById('tut-clear').classList.toggle('lost',lost);
    document.getElementById('tut-clear').classList.add('show');tutFitClear();
    at(first?'campaign':'next').focus({preventScroll:true});
  },wait);
}
function tutResultText(st,lost,defeat){
  return lost?(defeat||'Your pieces are gone').replace(/\.?$/,'.')+(st.check?'<br><span class="tut-clear-hint">Hint: '+st.check.hint+'</span>':''):st.outro||'';
}
// after the film that opens a lesson: try its pieces, or something else (the user, 2027-01-01). ✕ is trying them too
function tutAsking(){return document.getElementById('tut-clear').matches('.ask.show');}
function tutAskTry(film){
  const at=id=>document.getElementById('tut-clear-'+id);
  at('title').textContent=FILMS[film].title;at('stage').textContent='Advanced Tutorials';
  at('text').textContent='Try these pieces yourself?';at('text').style.display='';
  at('next').innerHTML='♛ Try These Pieces<small>'+TUT_TRY[film].what+'</small>';at('next').className='go-btn primary';
  at('campaign').style.display='';at('campaign').className='go-btn secondary';at('challenge').style.display='none';
  at('moves').style.display=tutMovesLeft()?'':'none';
  at('menu').textContent='📖 Tutorials';
  document.getElementById('tut-clear').classList.remove('lost');
  document.getElementById('tut-clear').classList.add('ask','show');tutFitClear();
  at('next').focus({preventScroll:true});
}
// one size for every board's box, cleared or failed (js/utils/fit-size.js)
const TUT_LONG_DEFEAT='He shot your King first: one shot a turn is too slow';   // about the longest there is
function tutFitClear(){
  const box=document.getElementById('tut-clear'),lost=box.classList.contains('lost'),shown=id=>document.getElementById('tut-clear-'+id).style.display;
  keepSize(document.getElementById('tut-clear-box'),[tutAsking(),lost,shown('campaign'),shown('challenge'),shown('moves')].join(),
    ()=>tutAsking()?[document.getElementById('tut-clear-text').textContent]:lost?TUT_LESSONS.flatMap(l=>l.stages.map(st=>tutResultText(st,true,TUT_LONG_DEFEAT))):[tutResultText(tutStageDef(),false)],
    (b,x)=>{const t=b.querySelector('#tut-clear-text');t.innerHTML=x;t.style.display=x?'':'none';});
}
function tutHideCleared(){clearTimeout(tutClearTimer);document.getElementById('tut-clear').classList.remove('show','ask');}
function tutClearedPick(what){
  const first=tutLesson&&tutLesson.id==='first',ask=tutAsking();
  tutHideCleared();
  if(ask&&what==='next')return;   // the board is waiting
  if(what==='next')tutPrimary();else if(what==='campaign')tutToCampaign();else if(what==='challenge')tutChallenge();else if(what==='moves')tutWhenIdle(()=>tutStartLesson((tutMovesLeft()||TUT_GROUPS[1].lessons[0]).id));
  else if(what==='again')tutRedo();else if(first)tutLeave();else tutShowList();
}

// ── BLACK'S TURN IN A LESSON ─────────────────────────────────────────────────
// One piece moves a turn: of the pieces that walk (`hunt` at your nearest piece, `march` at your King) and
// have nothing of yours in reach, the one farthest from its goal steps a square nearer, so a line of them
// arrives together. A piece with something to shoot stays and fires, as every other piece does.
// a pacing pawn's step, from its first square to the next and back, slow enough to be seen: false with none to take
function tutPace(){
  const i=tB().find(k=>pieces[k].tutAi==='pace');if(i===undefined)return false;
  const p=pieces[i];if(p.tutHome===undefined)p.tutHome=i;
  const to=i===p.tutHome?i+1:p.tutHome;
  if(pieces[to]||isTileBlocked(to))return false;
  setStatus('Enemy’s turn: his pawn moves');
  setTimeout(()=>{
    if(pieces[i]!==p||!tutLesson)return;   // the board has been replaced
    pieces[to]=p;pieces[i]=null;p.firstMove=false;
    blackLastFrom=i;blackLastTo=to;blackMovedThisTurn=to;
    render();
    animatePieceMove(i,to,pieceArt(p),'b',true,()=>{},600);
    setTimeout(()=>{if(tutLesson&&pieces[to]===p)finishBlackTurn();},1100);
  },500);
  return true;
}
function tutBlackTurn(){
  const movers=[];
  for(let i=0;i<ROWS*COLS;i++){
    const p=pieces[i];
    if(!p||p.color!=='b'||p.dummy||(p.tutAi!=='hunt'&&p.tutAi!=='march'))continue;
    if([...getDragDests(i).attack].some(j=>pieces[j]&&pieces[j].color==='w'))continue;
    const goal=tutGoalFor(i,p);if(goal<0)continue;
    const strike=p.type==='pawn'?pawnStrikeStep(i,goal):-1;   // a pawn has to stand diagonally beside what it hits
    const step=strike>=0?strike:tutStepToward(i,goal);if(step<0)continue;
    movers.push({i,step,d:cheb(i,goal)});
  }
  if(!movers.length){if(!tutPace())setTimeout(finishBlackTurn,250);return;}
  movers.sort((a,b)=>b.d-a.d||a.i-b.i);
  const{i,step}=movers[0],p=pieces[i];
  pieces[step]=p;pieces[i]=null;
  if(p.type==='pawn')p.firstMove=false;
  blackLastFrom=i;blackLastTo=step;blackMovedThisTurn=step;
  render();
  animatePieceMove(i,step,pieceArt(p),'b',true,()=>{},180);
  setTimeout(finishBlackTurn,280);
}
function tutGoalFor(i,p){
  if(p.tutAi==='march'){const k=tW('king')[0];if(k!==undefined)return k;}
  let best=-1,bd=99;
  for(const j of tW()){const d=cheb(i,j);if(d<bd){bd=d;best=j;}}
  return best;
}
// a square nearer the goal, straight ahead where there's a choice; none if every step leads away
function tutStepToward(i,goal){
  const man=j=>Math.abs(ROW(j)-ROW(goal))+Math.abs(COL(j)-COL(goal));
  const d0=cheb(i,goal),m0=man(i);
  let best=-1,bs=null;
  for(const j of adj8(i)){
    if(pieces[j]||isTileBlocked(j))continue;
    const d=cheb(j,goal),m=man(j);
    if(d>d0||(d===d0&&m>=m0))continue;
    const sc=[d,m,Math.abs(COL(j)-COL(i))];
    if(!bs||sc[0]<bs[0]||(sc[0]===bs[0]&&(sc[1]<bs[1]||(sc[1]===bs[1]&&sc[2]<bs[2])))){best=j;bs=sc;}
  }
  return best;
}

// ── THE MARKS AND THE CARD ────────────────────────────────────────────────────
// a stage with `reach` marks every square that piece can hit (render in js/render.js asks, square by square)
function tutReachAt(i){
  const st=tutLesson&&isTutorialActive()?tutStageDef():null;
  if(!st||!st.reach)return false;
  const s=tW(st.reach)[0];
  return s!=null&&fireRange(s).includes(i);
}
// The card lies over the left panel's piece cards, under its Gold and Elixir, which the lessons talk about, so it
// covers none of the board, which a lesson uses right up to its corners; with no room there it sits at the top
// left, under the top bar and the Gold and Elixir (the logo stays clickable), and on a phone held upright
// the CSS puts it at the bottom, under the buttons
function tutPositionCard(){
  const card=document.getElementById('tut-card');
  if(!card)return;
  const s=card.style;
  s.top=s.left=s.bottom=s.right=s.width=s.minWidth=s.maxHeight=s.minHeight=s.overflowY='';card.classList.remove('tut-docked');
  card.querySelectorAll('p,.tut-hint').forEach(e=>e.style.fontSize='');
  const isMobilePortrait=window.innerWidth<=1024&&window.innerHeight>window.innerWidth;
  if(isMobilePortrait){   // never over the buttons: what doesn't fit under them scrolls
    s.maxHeight=Math.max(110,window.innerHeight-document.getElementById('right-panel').getBoundingClientRect().bottom-10)+'px';
    tutFitCard(card);
    return;
  }
  const lp=document.getElementById('left-panel'),r=lp&&lp.getBoundingClientRect();
  const under=Math.max(document.getElementById('top-bar').getBoundingClientRect().bottom,document.getElementById('resources').getBoundingClientRect().bottom)+6;
  if(r&&r.width>=200&&r.height>=300&&getComputedStyle(lp).visibility!=='hidden'){
    s.left=r.left+'px';s.top=under+'px';s.width=r.width+'px';s.maxHeight=(r.bottom-under)+'px';s.overflowY='auto';
    card.classList.add('tut-docked');tutFitText(card);tutFitCard(card,true);
  }else{   // a phone on its side: beside the board where there is room for it
    const room=document.getElementById('board-clip').getBoundingClientRect().left-18;
    s.top=under+'px';s.left='12px';s.maxHeight=(window.innerHeight-under-6)+'px';s.overflowY='auto';
    card.classList.add('tut-docked');
    if(room>=150&&room<card.offsetWidth){s.width=s.minWidth=room+'px';}
    tutFitCard(card);
  }
}
// One size for the card through every step of a guided board, and one through every challenge (js/utils/fit-size.js), its
// buttons at the bottom of it. On a big screen a long text shrinks until the card needs no scrolling; it starts each time from
// the full size resizeBoard gave the card.
function tutFitCard(card,shrink){
  const at=(c,id)=>c.querySelector('#tut-'+id),ck=!!tutStageDef().check;
  keepSize(card,[card.style.maxHeight,card.style.fontSize,card.className,ck,at(card,'campaign').style.display].join(),
    ()=>TUT_LESSONS.flatMap(l=>l.stages.filter(st=>!!st.check===ck).flatMap(st=>!ck?[[l.title,'<b>Well done!</b>',''],[l.title,st.goal?'<b>'+st.goal+'</b>':'','Step 1 of 6']]
      :[[st.title,st.check.text,'Hint: '+st.check.hint],[st.title,'<b>Not this time:</b> '+TUT_LONG_DEFEAT+'.','Hint: '+st.check.hint]])),
    (c,[title,text,hint])=>{at(c,'title').textContent=title;at(c,'desc').innerHTML=text;at(c,'hint').innerHTML=hint;if(shrink)tutFitText(c);});
}
function tutFitText(card){
  const full=parseFloat(card.style.fontSize)||13;
  for(let k=1;k>=.5;k-=.05){
    card.querySelectorAll('h3,p,.tut-hint,.tut-btn').forEach(e=>{
      e.style.fontSize=Math.max(11,Math.round(full*k*(e.tagName==='H3'?1.24:1)*10)/10)+'px';});
    if(card.scrollHeight<=card.clientHeight+1)break;
  }
}
window.addEventListener('resize',()=>requestAnimationFrame(()=>{if(isTutorialActive())tutPositionCard();}));   // after resizeBoard has laid the panels out

// ── THE TUTORIAL'S MENU ──
// The first battle and the four pages of Advanced Tutorials (tutShowMenu: 📖 Tutorial on the title screen), then a page's boards
// (tutShowList; ☰ Tutorials on the card opens the page being played). Back goes up a step. A first visit's Learn to Play
// skips it all and starts the battle (introPrimary in js/ui.js).
function tutMenuRow(num,name,sub,tick,onclick){
  const b=document.createElement('div');
  b.className='campaign-level-btn';
  b.innerHTML=(num?'<div class="clb-num">'+num+'</div>':'')+'<div class="clb-info"><div class="clb-name">'+name+'</div>'
    +'<div class="clb-size">'+sub+'</div></div><div class="tut-tick">'+tick+'</div>';
  b.onclick=onclick;
  return b;
}
function tutOpenBox(title,rows,back){
  const box=document.getElementById('tut-lesson-list');if(!box)return;
  document.getElementById('tut-select-title').textContent=title;
  box.replaceChildren(...rows);
  document.getElementById('tut-select-back').onclick=back;
  document.getElementById('tut-select').classList.add('show');
}
function tutShowMenu(){
  const passed=tutPassed(),first=TUT_LESSONS[0];
  tutOpenBox('📖 Tutorial',[tutMenuRow('⚔',first.title,first.sub,passed[first.id]?'✓':'',()=>tutWhenIdle(()=>tutStartLesson(first.id))),
    ...TUT_GROUPS.map(g=>tutMenuRow(g.icon,'Advanced: '+g.name,g.sub,
      g.lessons.filter(l=>passed[l.id]).length+' / '+g.lessons.length,()=>tutShowList(g.id)))],tutHideList);
}
function tutShowList(id=tutLesson&&tutLesson.group){
  const g=TUT_GROUPS.find(x=>x.id===id),passed=tutPassed();
  if(!g){tutShowMenu();return;}
  const film=id==='pieces'?[tutMenuRow('▶','Film: Merging','Bishop, queen and rook','',()=>showMergeFilm('basic'))]
    :id==='elixir'?[tutMenuRow('▶','Film: Elixir Pieces','Merges that cost Elixir','',()=>showMergeFilm('elixir'))]:[];
  tutOpenBox('Advanced: '+g.name,[...film,...g.lessons.map(l=>{
    const b=tutMenuRow('',l.title,l.sub,passed[l.id]?'✓':'',()=>tutWhenIdle(()=>tutStartLesson(l.id)));
    if(l.stages[1]){
      const t=document.createElement('button');
      t.className='ui-btn tut-try';t.textContent=passed[l.id+'-won']?'Challenge ✓':'Challenge';t.setAttribute('aria-label','Challenge: '+l.stages[1].title);
      t.onclick=e=>{e.stopPropagation();tutWhenIdle(()=>tutStartLesson(l.id,1));};
      b.insertBefore(t,b.lastChild);
    }
    if(tutLesson===l)b.classList.add('tut-current');
    return b;
  })],tutShowMenu);
}
function tutHideList(){const el=document.getElementById('tut-select');if(el)el.classList.remove('show');}

// leaving, any way (✕ Leave, the panel's Menu, on to the campaign): the title screen stops putting the
// tutorial first (introNewPlayer in js/ui.js)
function tutLeave(){tutWhenIdle(goIntro);}
function tutEnd(){
  try{localStorage.setItem(TUTORIAL_DONE_STORE,'1');}catch(e){}
  if(typeof progressEarned==='function')progressEarned();
  document.getElementById('tutorial-overlay').classList.remove('show');
  tutHideList();tutHideCleared();closeMergeFilm(true);
  if(tutTimer){clearInterval(tutTimer);tutTimer=null;}
  if(tutQueued){clearInterval(tutQueued);tutQueued=null;}
  tutLesson=null;tutWatch();
  over=true;
  syncSkillTip();   // the guide's words go too
}

function isTutorialActive(){return document.getElementById('tutorial-overlay')?.classList.contains('show');}
