// ── AIs IN THE WAITING ROOM ──────────────────────────────────────────────────
// Any player in a waiting room can fill an empty seat with an AI: Easy, Medium, Hard or Master (the user, 2026-12-29).
// Each is a page of its own in a hidden frame here (js/utils/ai-seat-page.js), a player to everyone else and to the
// match server; it plays as long as the page that added it is open.
const AI_SEAT_SCRIPTS=['js/utils/ai-seat-page.js','js/constants.js','js/utils/boss-rules.js','js/utils/finale-rules.js','js/utils/press-goal.js','js/utils/hero-rules.js','js/utils/swarm-rules.js','js/utils/guard-rules.js','js/state.js','js/utils/big-game.js','js/utils/upgrades.js',
  'js/movement.js','js/utils/chess-moves.js','js/themes.js','js/maps.js','js/combat.js','js/utils/meteor.js','js/utils/landing.js','js/utils/double-march.js','js/animals.js','js/actions.js','js/utils/piece-chips.js','js/utils/skill-tip.js','js/utils/stage-guide.js','js/utils/new-guide.js','js/utils/skill-guide.js','js/campaign.js','js/utils/boss.js','js/utils/finale.js',
  'js/utils/hero-moves.js','js/utils/swarm.js','js/utils/guards.js','js/utils/chapters.js','js/utils/waves.js','js/utils/skills.js','js/utils/special-star.js','js/utils/easy.js','js/utils/hard.js','js/utils/turn-clock.js','js/utils/realtime.js','js/utils/realtime-queue.js',
  'js/pvp.js','js/ai.js','js/game.js','js/netai.js','js/utils/ai-seat.js'];
let aiSeatFrames=[];     // the AIs this page holds
let aiSeatPicking='';    // the empty seat whose AI is being chosen

// a page with nothing to see, running these scripts (an AI's; the referee's in js/utils/realtime.js)
// `start` is called with its window once all of them are there; if one could not be fetched, the page is loaded again
function hiddenPage(title,scripts,start){
  const frame=document.createElement('iframe'),v=NETAI_VERSION?'?v='+NETAI_VERSION:'';
  frame.style.display='none';frame.title=title;frame.setAttribute('aria-hidden','true');
  const page='<!DOCTYPE html><body>'+scripts.map(src=>'<script src="'+src+v+'" onerror="window.missing=true"><\/script>').join('')+'</body>';
  let tries=0;
  frame.onload=()=>{
    if(!frame.contentWindow.missing)start(frame.contentWindow);
    else if(++tries<5)setTimeout(()=>{if(frame.isConnected)frame.srcdoc=page;},500*tries);
  };
  frame.srcdoc=page;
  return frame;
}
function aiSeatAdd(seat,level){
  aiSeatPicking='';
  const code=wrRoom.code,by=wrRoom.you,password=new URLSearchParams(onlinePath.split('?')[1]).get('pw')||'';
  const frame=hiddenPage('AI player',AI_SEAT_SCRIPTS,page=>page.aiSeatPageStart({code,seat,level,by,password,server:onlineServer()},()=>setTimeout(()=>aiSeatDrop(frame),0)));
  aiSeatFrames.push(frame);
  document.body.append(frame);
  wrShow();
}
function aiSeatDrop(frame){aiSeatFrames=aiSeatFrames.filter(f=>f!==frame);frame.remove();}
// this page is leaving a room before its match: its AIs go too. From a match they play on, for the others there
function aiSeatsLeave(){
  aiSeatPicking='';
  if(wrRoom&&!wrRoom.started)aiSeatFrames.slice().forEach(aiSeatDrop);
}
// an empty seat's button, which once pressed becomes a ✕ and shows the four to choose from (aiSeatChoices); an AI's
// seat has one to send it away
function aiSeatControls(side,m){
  const r=wrRoom,me=wrMe();
  if(!r.ais)return [];   // a match server from before AIs
  if(m)return m.ai&&(me.host||m.by===r.you)?[frButton('Remove',()=>wrSend({type:'aiout',id:m.id}),'wr-move','Remove '+m.name)]:[];
  const on=aiSeatPicking===side;
  return [frButton(on?'✕':'Add AI',()=>{aiSeatPicking=on?'':side;wrShow();},'wr-move',on?'Cancel':'')];
}
function aiSeatChoices(side){
  const box=frEl('div','wr-ai-pick');
  box.append(...AI_SEAT_LEVELS.map(l=>frButton(l[0].toUpperCase()+l.slice(1),()=>aiSeatAdd(side,l),'wr-move')));
  return box;
}
