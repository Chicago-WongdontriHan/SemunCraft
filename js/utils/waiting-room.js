// ── THE WAITING ROOM ─────────────────────────────────────────────────────────
// A hosted room (Open Rooms, an invite) opens as a waiting room (the user, 2026-12-28: "maybe waiting room just like
// starcraft 2"): a player's seat a side and any number of observers, each picking where to sit, until the host starts
// the match. Whoever comes after that observes: the whole board, no fog, nothing to press. The match server keeps who
// sits where (server/utils/waiting-room.js) and sends the room whole at every change ('lobby'); a server from before
// waiting rooms sends none, and its rooms begin by themselves as they used to (js/pvp.js).
let wrRoom=null;       // the room this page is in, as last sent; null outside one
let wrSides=null;      // the match's players by side: {w:{name,account,icon},b:...}
let wrGold={w:null,b:null};   // each side's Gold as its own page last said (observers only)
const WR_SIDE={w:'White',b:'Black'};
function wrName(side){return (wrSides&&wrSides[side]&&wrSides[side].name)||WR_SIDE[side];}

// the server's word on the room; true if the event was the waiting room's
function wrEvent(ev){
  if(ev.event==='lobby'){
    const first=!wrRoom;
    wrRoom=ev;wrTellList();
    if(!pvpActive&&!ev.started)wrShow(first);
    return true;
  }
  if(ev.event==='hostleft'){
    const from=pvpBackTo,msg=(ev.name||'The host')+' closed the room.';
    onlineClose();
    if(from==='rooms')pvpOpenRooms(msg,PVP_ERROR);else if(from==='friends')frOpen(msg,PVP_ERROR);else pvpShowHome(msg,PVP_ERROR);
    return true;
  }
  return false;
}
function wrSend(msg){if(onlineWs&&onlineWs.readyState===1)onlineWs.send(JSON.stringify(msg));}
function wrMe(){return wrRoom&&wrRoom.members.find(m=>m.id===wrRoom.you);}
// Open Rooms shows how the room stands, on the host's word (pvpListing in js/pvp.js)
function wrTellList(){
  if(!wrRoom||!pvpListing||pvpListing.readyState!==1)return;
  const watching=wrRoom.members.filter(m=>m.seat==='watch').length;
  pvpListing.send(JSON.stringify({type:'status',players:wrRoom.members.length-watching,watching,playing:wrRoom.started}));
}

// ── THE SCREEN ───────────────────────────────────────────────────────────────
function wrPerson(m){
  const el=frEl('div','wr-person'+(m.id===wrRoom.you?' me':''));
  withIcon(el,m.icon,pvpMarkedName(m.name,m.account));
  if(m.host)el.append(frEl('span','wr-tag','Host'));
  if(m.id===wrRoom.you)el.append(frEl('span','wr-tag','You'));
  return el;
}
function wrShow(first){
  const el=id=>document.getElementById(id),r=wrRoom,me=wrMe();
  if(first||!pvpViewShown('pvp-waiting'))pvpShowView('pvp-waiting');
  pvpInviteCode=r.code;
  el('wr-title').textContent=(r.locked?'🔒 ':'')+r.title;
  el('wr-code').textContent=r.code;
  const map={theme:r.theme,name:r.map,blocked:r.blocked};
  el('wr-map').replaceChildren(mapPicture(map));
  el('wr-about').textContent=pvpMapLabel(map)+turnClockLabel(r.timer);
  const move=(seat,text)=>{const b=frButton(text,()=>wrSend({type:'seat',seat}),'wr-move');return b;};
  el('wr-seats').replaceChildren(...r.seats.map(side=>{
    const m=r.members.find(x=>x.seat===side),row=frEl('div','wr-seat '+side+(m?'':' empty'));
    row.append(frEl('span','wr-side',WR_SIDE[side]),m?wrPerson(m):frEl('div','wr-person','Open seat'));
    if(!m)row.append(move(side,me.seat==='watch'?'Play':'Sit here'));
    return row;
  }));
  const watching=r.members.filter(m=>m.seat==='watch');
  el('wr-watch-label').textContent='Observers · '+watching.length;
  el('wr-watchers').replaceChildren(...(watching.length?watching.map(wrPerson):[frEl('div','pvp-room-empty','Nobody is observing')]));
  el('wr-watch-btn').disabled=me.seat==='watch';
  const ready=r.seats.every(s=>r.members.some(m=>m.seat===s)),host=r.members.find(m=>m.host),start=el('wr-start');
  start.style.display=me.host?'':'none';start.disabled=!ready;
  setPvpLobbyStatus(!ready?'Waiting for a player to take the open seat.':me.host?'Both seats are taken. Start when everyone is ready.':'Waiting for '+(host?host.name:'the host')+' to start the match.');
}

// ── OBSERVING ────────────────────────────────────────────────────────────────
// the match has begun for this page as an observer (pvpBegin): everything in sight; what only a player can press is
// put away (body.watching)
function wrWatch(){
  wrGold={w:null,b:null};
  mapCheat=true;
  document.body.classList.add('watching');
  setStatus('You are observing · '+wrName('w')+' vs '+wrName('b'));
  resizeBoard();render();syncUI();
}
function wrStopWatching(){document.body.classList.remove('watching');if(pvpWatching())pvpRole=null;}
// what a side's own page says of itself with each board (broadcastState), which no other page can count
function wrTake(msg){
  if(+msg.tn===0)wrGold={w:null,b:null};   // a new game
  if(msg.by&&msg.gd!==undefined)wrGold[msg.by]=msg.gd;
  if(msg.tn!==undefined)document.getElementById('turn-counter').textContent='Turn '+msg.tn;
  if(!msg.over)mapCheat=true;
}
function wrTurnText(){return (turnClockNote?turnClockNote+' · ':'')+wrName(turn)+'’s turn ('+WR_SIDE[turn]+')';}
// the result as an observer sees it: who won, and nothing to press but the menu
function wrGameOver(winner,why){
  showGameOver('draw');
  const title=document.getElementById('go-title');
  title.textContent=winner?wrName(winner)+' wins!':'Match over';title.className=winner?'win':'draw';
  document.getElementById('go-sub').textContent=why||(winner?WR_SIDE[winner]+' takes the king':'');
  document.getElementById('go-buttons').innerHTML='<button class="go-btn primary" onclick="hideGameOver()">'+(winner?'Keep observing':'See the board')+'</button>'
    +'<button class="go-btn secondary" onclick="goIntro()">↺ Main Menu</button>';
}
