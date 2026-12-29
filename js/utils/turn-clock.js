// ── THE TURN CLOCK ───────────────────────────────────────────────────────────
// Online games give each turn a limit (45 seconds in Find Match; a host may pick 90 or none), so nobody is
// left waiting on a player who has walked away. The match server keeps the time (server/utils/turn-clock.js) and
// this page only shows it: in the turn banner, red with a tick for your last 10 seconds. When the server says
// your time is up the page skips your turn, so your pieces still fire; three in a row lose the game.
const TURN_CLOCK_CHOICES=[[0,'Off'],[45,'45 s'],[90,'90 s']], TURN_CLOCK_LOW=10;
let turnClock=null;       // {turn, end}: whose turn is timed, and when it runs out by this page's own time
let turnClockTicked=0;    // the last second that ticked
let turnClockNote='';     // "Ana ran out of time (1 of 3)", on the status line until the next turn passes

// the server's word on it (onlineConnect in js/pvp.js); true if the event was the clock's
function turnClockEvent(ev){
  if(ev.event==='clock'){
    turnClock=ev.turn&&ev.left!==null?{turn:ev.turn,end:performance.now()+ev.left}:null;turnClockTicked=0;
    turnClockShow();
  }else if(ev.event==='timeup')turnClockUp(ev);
  else if(ev.event==='forfeit')turnClockForfeit(ev.loser);
  else return false;
  return true;
}
function turnClockShow(){
  const el=document.getElementById('turn-clock');if(!el)return;
  const on=!!turnClock&&pvpActive&&!over&&turnClock.turn===turn;
  el.style.display=on?'':'none';
  document.getElementById('turn-banner').classList.toggle('timed',on);
  if(!on)return;
  const left=Math.max(0,Math.ceil((turnClock.end-performance.now())/1000)),low=left<=TURN_CLOCK_LOW;
  el.textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  el.classList.toggle('low',low);
  if(low&&left>0&&left!==turnClockTicked&&isMyTurn()&&!thinking){turnClockTicked=left;SFX.tick();}
}
setInterval(turnClockShow,250);

// you have played (endTurn in js/game.js): the clock stops while your pieces fire
let turnClockSkipping=false;
function turnClockActed(){
  if(!pvpActive||!conn||!conn.open)return;
  conn.send(JSON.stringify({type:'acted',skipped:turnClockSkipping}));
  turnClockSkipping=false;turnClock=null;turnClockNote='';
  turnClockShow();
}
function turnClockUp(ev){
  if(!pvpActive||over)return;
  const count=' ('+ev.missed+' of '+ev.of+')';
  if(pvpWatching()){ turnClockNote=wrName(ev.turn)+' ran out of time'+count; setStatus(pvpWaitText()); return; }
  if(ev.turn!==myColor()){
    turnClockNote=(bigGame?wrName(ev.turn):pvpOpponent||'Your opponent')+' ran out of time'+count;
    if(!isMyTurn())setStatus(pvpWaitText());
    return;
  }
  if(thinking||!isMyTurn())return;   // already played: the move crossed the server's word on the line
  // nothing more can be started; what had been (a merge ends its turn a moment later) is let finish first
  const turns=whiteTurnCount;
  if(dragging)endDrag();
  dropHand();thinking=true;render();syncUI();
  setStatus('Time is up');
  setTimeout(()=>{
    if(!pvpActive||over||!isMyTurn()||whiteTurnCount!==turns)return;
    thinking=false;turnClockSkipping=true;
    doSkip();
    turnClockNote='Time ran out, turn skipped'+count+(ev.missed===ev.of-1?': miss one more and you '+(bigGame?'are out':'lose'):'');
    if(!isMyTurn())setStatus(pvpWaitText());
  },1000);
}
function turnClockForfeit(loser){
  if(!pvpActive||over)return;
  if(bigGame){ turnClock=null;turnClockNote='';bigDrop(loser,' ran out of time three turns in a row',false); return; }
  const won=loser!==myColor();
  over=true;thinking=false;turnPlaying=false;turnClock=null;turnClockNote='';
  if(dragging)endDrag();
  dropHand();render();syncUI();
  if(pvpWatching()){ const why=wrName(loser)+' ran out of time three turns in a row'; setStatus(why); wrGameOver(loser==='w'?'b':'w',why); return; }
  (won?SFX.win:SFX.lose)();
  const why=won?(pvpOpponent||'Your opponent')+' ran out of time three turns in a row':'You ran out of time three turns in a row';
  setStatus(why);showGameOver(won?'win':'lose');
  document.getElementById('go-sub').textContent=why;
}

// ── A HOST'S CHOICE ──────────────────────────────────────────────────────────
// for Host a Room and invites, on the lobby's home screen and in the room's form; kept on this device
const TURN_CLOCK_STORE='semuncraft-turn-timer';
let turnClockChoice=45;
try{ const n=Number(localStorage.getItem(TURN_CLOCK_STORE)||45); if(TURN_CLOCK_CHOICES.some(c=>c[0]===n))turnClockChoice=n; }catch(e){}
function turnClockPick(secs){
  turnClockChoice=secs;
  try{ localStorage.setItem(TURN_CLOCK_STORE,secs); }catch(e){}
  turnClockChoices();
}
function turnClockChoices(){
  document.querySelectorAll('.turn-clock-pick').forEach(box=>box.replaceChildren(...TURN_CLOCK_CHOICES.map(([secs,label])=>{
    const b=document.createElement('button');
    b.className='pvp-lobby-btn'+(secs===turnClockChoice?' gold':'');
    b.textContent=label;b.setAttribute('aria-pressed',secs===turnClockChoice);
    b.onclick=()=>turnClockPick(secs);
    return b;
  })));
}
function turnClockQuery(){ return '&timer='+turnClockChoice; }
// on Open Rooms, for a room that says
function turnClockLabel(secs){ return secs==null?'':secs?' · ⏱ '+secs+' s':' · no timer'; }
