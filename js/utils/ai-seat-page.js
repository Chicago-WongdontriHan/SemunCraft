// ── AN AI'S OWN PAGE ─────────────────────────────────────────────────────────
// An AI in an online room is a page like any player's, with nothing to see or hear: a hidden frame that the player who
// added it holds (js/utils/ai-seats.js). It loads the game's rules, the match's messages (js/pvp.js) and the AIs, joins
// the room by its code, and plays its turns (aiSeatTurn in js/utils/ai-seat.js). This file is loaded first, so that what
// the rules call of the screen and the sound is here to be called; aiSeatPageStart runs last.
var bgmPlaying=false,bgmPaused=true,bgmVol=0,sfxVol=0,audioCtx=null,boxSelecting=false,boxMouseDownOnEmpty=false,frAsked=null,wrRoom=null,wrSides=null;
const SFX=new Proxy({},{get:()=>function(){}});
const aiSeatEls={};
document.getElementById=id=>aiSeatEls[id]||(aiSeatEls[id]=document.createElement('div'));   // one to write to, for whatever is asked for
window.requestAnimationFrame=fn=>setTimeout(()=>fn(performance.now()),16);   // a hidden frame is never drawn
function startBgm(){} function stopBgm(){}
function pieceSVG(){return '';} function pieceArt(p){return p.type;} function uiLabel(icon,text){return text||'';} function fillUiIcons(){}
function render(){} function sqElAt(){return document.createElement('div');} function flashSq(){} function spawnFlash(){} function mergeFlash(){}
function setStatus(){} function addLog(){} function syncUI(){} function showGameOver(){} function hideGameOver(){}
function showFloatingMessage(){} function renderMinimap(){} function updateViewportControls(){} function renderMergeGuide(){} function goIntro(){}
function isTutorialActive(){return false;} function tutCheckAction(){} function tutHighlightPiece(){}
function tutBlackTurn(){} function tutWhiteTurn(){} function tutLevelEnd(){}
function syncTurnBanner(){} function replayReceived(){} function replayShots(){} function clearBoxSelect(){} function resizeBoard(){} function endDrag(){dragging=false;}
function bossRoar(){} function renderBossBox(){} function bossStrikeFx(at,struck,cb){setTimeout(cb,300);}
function frSyncBusy(){} function frWithdraw(){} function wrWatch(){} function wrTake(){} function wrGameOver(){}
function wrName(c){return (wrSides&&wrSides[c]&&wrSides[c].name)||SIDE_NAMES[c];} function wrTurnText(){return '';}
function acctProtocols(){return Promise.resolve(['semuncraft']);}

// the room as it stands. An AI that has lost its seat, or that nobody is there to play with, goes
function wrEvent(ev){
  if(ev.event==='lobby'){
    wrRoom=ev;
    const me=ev.members.find(m=>m.id===ev.you);
    if(!me||me.seat==='watch'||ev.members.every(m=>m.ai))aiSeatPageEnd();
    return true;
  }
  if(ev.event==='hostleft'||ev.event==='removed'){aiSeatPageEnd();return true;}
  return false;
}
let aiSeatDone=()=>{};
function aiSeatPageEnd(){pvpActive=false;onlineClose();aiSeatDone();}

// motion takes no time here but what the turn's own steps wait for
function aiSeatStill(){
  sqCenter=()=>({x:0,y:0,sx:0,sy:0});attackAnim=(a,t,type,cb)=>setTimeout(cb,60);emojiAnim=(e,ax,ay,tx,ty,arc,dur,cb)=>setTimeout(cb,60);
  showDeath=()=>{};animatePieceMove=(from,to,type,color,isBlack,cb)=>setTimeout(cb,60);meteorFall=(boxes,cb)=>setTimeout(cb,60);
  renderUpgrades=closeUpgradeCard=dropHand=startAnimalLoop=stopAnimalLoop=renderAnimalOverlay=()=>{};
  rtShow=rtRing=rtStatus=()=>{};
}
// {code, seat, level, by, password, server}; `done` is called once this AI has left the room
function aiSeatPageStart(cfg,done){
  aiSeatDone=done;
  aiSeatStill();
  onlineServer=()=>cfg.server;
  // its network, or Master's code; if a network can't be loaded, Master plays instead
  let level=cfg.level,ready=false;
  const net=NETAI_LEVELS[level].model;
  (net?netAiLoadModel(net):netAiLoadCode()).catch(()=>{level='master';return netAiLoadCode();}).then(()=>{ready=true;},()=>{});
  onlineOpen('/room/'+cfg.code+'?role=guest&ai='+cfg.level+'&seat='+cfg.seat+'&by='+cfg.by+(cfg.password?'&pw='+encodeURIComponent(cfg.password):''),ev=>{
    if(ev.event==='start')pvpBegin(ev);
    else if(ev.event==='left'&&bigGame&&pvpActive)pvpInGame(ev);
    else if(['left','closed','full','notfound','password','error'].includes(ev.event))aiSeatPageEnd();
  });
  // its turn begins a moment after it comes, so that the board can be followed; one that stalls is passed
  let began=0,played=-1;
  let soon=0;
  setInterval(()=>{
    if(rtOn()){   // in real time: a moment after it may move again
      if(!ready||over||!rtReady()||isOut(myColor())){soon=0;return;}
      const t=Date.now();soon=soon||t+300+Math.random()*1500;
      if(t>=soon){soon=0;if(rt.refused>1)doSkip();else aiSeatTurn(level);}
      return;
    }
    if(!pvpActive||over||!isMyTurn()||isOut(myColor())){began=0;played=-1;return;}
    if(thinking)return;
    const now=Date.now();began=began||now;
    if(played===whiteTurnCount){if(now-began>15000){began=now;doSkip();}return;}
    if(!ready||now-began<900)return;
    played=whiteTurnCount;aiSeatTurn(level);
  },300);
}
