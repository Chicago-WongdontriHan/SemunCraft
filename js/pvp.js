// ── ONLINE MULTIPLAYER ───────────────────────────────────────────────────────
// Two players on any devices and networks meet through the match server (server/, a Cloudflare
// Worker reached over a WebSocket): Find Match pairs whoever is searching; Invite a Friend makes a
// 5-letter game code and a link to send, and the code box (or opening the link) joins that game.
// The server only seats the two and passes their messages along. The host plays White and deals
// the board on its lobby map; after each turn the mover sends the whole state (broadcastState), and
// the other side adopts it (onPeerData), as when the two browsers were linked directly (PeerJS,
// replaced 2026-12-06 because direct links failed between some networks).
// MATCH_SERVER is the deployed Worker; ?server=ws://127.0.0.1:8787 on the page's link uses a local
// one (`wrangler dev` in server/).
const MATCH_SERVER='wss://semuncraft-match.codefinishalarm.workers.dev';

function myColor(){ if(trainingMode)return turn; if(!pvpActive)return 'w'; return pvpRole==='host'?'w':'b'; }
function isMyTurn(){ return turn===myColor(); }
function broadcastState(winner){ if(!pvpActive||!conn||!conn.open)return; conn.send(JSON.stringify({type:'state',pieces,turn,over,winner:winner||null,wt:whiteTargets,bt:blackTargets,blf:blackLastFrom,blt:blackLastTo,tiles:tileData,theme:mapTheme,log:logLines,el:elixir,mt:mineTurns,gs:goldSpent,ol:orderLeft,sp:springs})); }

function onPeerData(raw){
  const msg=JSON.parse(raw);
  // guest pressed Rematch: the host deals a fresh board
  if(msg.type==='rematch'){ if(pvpRole==='host'){hideGameOver();initGame();broadcastState(null);} return; }
  if(msg.type!=='state')return;
  const wasOver=over;
  pieces=msg.pieces.map(p=>p?{...p}:null); turn=msg.turn; over=msg.over; whiteTargets=msg.wt||{}; blackTargets=msg.bt||{}; blackLastFrom=msg.blf||-1; blackLastTo=msg.blt||-1;
  // the host owns the map: adopt its terrain and theme
  if(msg.el)elixir=msg.el; if(msg.mt)mineTurns=msg.mt; if(msg.gs)goldSpent=msg.gs; if(msg.ol)orderLeft=msg.ol; if(msg.sp)springs=msg.sp;
  if(msg.tiles)tileData=msg.tiles.slice();
  if(msg.theme&&msg.theme!==mapTheme){mapTheme=msg.theme;setBodyTheme(mapTheme);resizeBoard();}
  if(msg.log){logLines=msg.log.slice(-4);document.getElementById('log').textContent=logLines.join(' · ');}
  if(over){
    render(); syncUI();
    setStatus(msg.winner==='w'?'White wins! ♔':'Black wins! ♚');
    if(!wasOver){const won=msg.winner===myColor();if(won)SFX.win();else SFX.lose();setTimeout(()=>showGameOver(won?'win':'lose'),600);}
    return;
  }
  hideGameOver(); // a new board (rematch) closes the result screen
  if(isMyTurn())turnUpkeep();
  render(); syncUI();
  setStatus(isMyTurn()?'Your turn':'Opponent turn...');
}

// ── CONNECTION ───────────────────────────────────────────────────────────────
// one WebSocket at a time: to the Matchmaker while searching, then to the game's Room. Messages
// {type:'srv'} are the server's own (waiting, matched, joined, start, left, full, notfound, taken),
// passed to the step's handler with a last 'closed' when the line drops; the rest are the game's.
let onlineWs=null,onlinePing=null,onlineTimers=[];
function onlineServer(){ return (new URLSearchParams(location.search).get('server')||MATCH_SERVER).replace(/\/$/,''); }
function onlineOpen(path,onEvent){
  onlineClose();
  let ws;
  try{ ws=new WebSocket(onlineServer()+path); }catch(e){ setTimeout(()=>onEvent({type:'srv',event:'closed',opened:false}),0); return; }
  onlineWs=ws;
  let opened=false;
  ws.onopen=()=>{ opened=true; onlinePing=setInterval(()=>{ if(ws.readyState===1)ws.send('ping'); },25000); };
  ws.onmessage=e=>{
    if(ws!==onlineWs||e.data==='pong')return;
    let msg; try{ msg=JSON.parse(e.data); }catch(err){ return; }
    if(msg.type==='srv')onEvent(msg);else onPeerData(e.data);
  };
  ws.onclose=()=>{ if(ws!==onlineWs)return; clearInterval(onlinePing); onlineWs=null; onEvent({type:'srv',event:'closed',opened}); };
}
function onlineClose(){
  const ws=onlineWs; onlineWs=null; clearInterval(onlinePing);
  onlineTimers.forEach(clearTimeout); onlineTimers.forEach(clearInterval); onlineTimers=[];
  if(ws)try{ ws.close(1000); }catch(e){}
}
// what the game sends and closes through (broadcastState, doRematch, goIntro): the open line
const ONLINE_CONN={
  get open(){ return !!onlineWs&&onlineWs.readyState===1; },
  send(s){ if(this.open)onlineWs.send(s); },
  close(){ onlineClose(); },
};

// ── LOBBY ────────────────────────────────────────────────────────────────────
// the ground a game you host is played on: the lobby's own Map row; a guest plays on the host's
// (onPeerData's msg.theme)
let pvpTheme='forest',pvpInviteCode='';
function pvpSelectTheme(theme){
  pvpTheme=theme;
  document.querySelectorAll('#pvp-theme-row .map-btn').forEach(b=>b.classList.toggle('sel-map',b.dataset.theme===theme));
}
function showPvpLobby(){
  pvpSelectTheme(pvpTheme);
  pvpShowHome();
  document.getElementById('pvp-lobby').classList.add('show');
}
function pvpLobbyClose(){
  onlineClose();
  document.getElementById('pvp-lobby').classList.remove('show');
}
// ✕ Back: from a search or an invite to the lobby's choices; from the choices out
function pvpLobbyBack(){
  if(document.getElementById('pvp-wait').style.display!=='none'){ onlineClose(); pvpShowHome(); }
  else pvpLobbyClose();
}
function pvpShowHome(msg,col){
  document.getElementById('pvp-home').style.display='';
  document.getElementById('pvp-wait').style.display='none';
  setPvpLobbyStatus(msg||'',col);
}
function pvpShowWait(title,invite){
  document.getElementById('pvp-home').style.display='none';
  document.getElementById('pvp-wait').style.display='';
  document.getElementById('pvp-wait-title').textContent=title;
  document.getElementById('pvp-invite').style.display=invite?'':'none';
  setPvpLobbyStatus('Connecting…');
}
function setPvpLobbyStatus(msg,col){
  const el=document.getElementById('pvp-lobby-status');
  if(el){ el.textContent=msg; el.style.color=col||''; }
}
const PVP_ERROR='#e07050';
function pvpNoServer(opened){
  pvpShowHome(opened?'The connection to the match server dropped. Try again.':'Couldn\'t reach the match server. Check your internet connection.',PVP_ERROR);
}

// Find Match: wait until someone else searches, then meet them in the room the server names
function pvpFindMatch(){
  pvpShowWait('Searching for an opponent…',false);
  const t0=Date.now();
  onlineOpen('/match',ev=>{
    if(ev.event==='waiting'){
      const tick=()=>{ const s=Math.floor((Date.now()-t0)/1000); setPvpLobbyStatus('Waiting for another player to press Find Match · '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')); };
      tick(); onlineTimers.push(setInterval(tick,1000));
    }else if(ev.event==='matched')pvpEnterRoom(ev.code,ev.role);
    else if(ev.event==='closed')pvpNoServer(ev.opened);
  });
}
function pvpEnterRoom(code,role){
  pvpShowWait('Opponent found!',false);
  onlineOpen('/room/'+code+'?role='+role+'&wait=1',ev=>{
    if(ev.event==='start')pvpBegin(ev.role);
    else if(ev.event==='closed'&&!pvpActive)pvpNoServer(ev.opened);
    else pvpInGame(ev);
  });
  setPvpLobbyStatus('Connecting to the game…');
  // the other player never came (closed the page as they were paired): look for someone else
  onlineTimers.push(setTimeout(()=>{ if(!pvpActive)pvpFindMatch(); },15000));
}

// Invite a Friend: the server makes a game code; the friend opens the link or types the code
function pvpInvite(){
  pvpShowWait('Invite a friend',true);
  document.getElementById('pvp-code').textContent='·····';
  document.getElementById('pvp-link').textContent='';
  onlineOpen('/room/new',ev=>{
    if(ev.event==='joined'){
      pvpInviteCode=ev.code;
      document.getElementById('pvp-code').textContent=ev.code;
      document.getElementById('pvp-link').textContent=pvpInviteLink(ev.code);
      setPvpLobbyStatus('Waiting for your friend to join… Keep this screen open.');
    }else if(ev.event==='taken')pvpInvite();   // a code already in use: draw another
    else if(ev.event==='start')pvpBegin(ev.role);
    else if(ev.event==='closed'&&!pvpActive)pvpNoServer(ev.opened);
    else pvpInGame(ev);
  });
}
function pvpInviteLink(code){
  const u=new URL(location.href),server=u.searchParams.get('server');
  u.search='';u.hash='';
  if(server)u.searchParams.set('server',server);
  u.searchParams.set('room',code);
  return u.toString();
}
// the phone's share sheet where there is one (Messages, WhatsApp…), else the clipboard
function pvpShareInvite(){
  if(!pvpInviteCode)return;
  const url=pvpInviteLink(pvpInviteCode);
  if(navigator.share){
    navigator.share({title:'SemunCraft',text:'Play SemunCraft with me! Game code '+pvpInviteCode,url}).catch(()=>{});
    return;
  }
  pvpCopyInvite();
}
function pvpCopyInvite(){
  if(!pvpInviteCode)return;
  const url=pvpInviteLink(pvpInviteCode);
  const done=()=>setPvpLobbyStatus('Link copied. Paste it to your friend; this screen waits for them.','#90e040');
  const manual=()=>setPvpLobbyStatus('Copy the link above by hand.',PVP_ERROR);
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(done,manual);
  else manual();
}

// a friend's code, typed or from a link
function pvpJoinTyped(){
  pvpJoinCode(document.getElementById('pvp-code-input').value);
}
function pvpJoinCode(raw){
  const code=String(raw||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(!/^[A-HJKMNP-Z2-9]{5}$/.test(code)){ setPvpLobbyStatus('A game code is 5 letters and numbers, like K7QX2.',PVP_ERROR); return; }
  pvpShowWait('Joining game '+code+'…',false);
  onlineOpen('/room/'+code+'?role=guest',ev=>{
    if(ev.event==='start')pvpBegin(ev.role);
    else if(ev.event==='notfound'){ onlineClose(); pvpShowHome('No game is waiting with code '+code+'. Check it with your friend; their invite screen must stay open.',PVP_ERROR); }
    else if(ev.event==='full'){ onlineClose(); pvpShowHome('Game '+code+' already has two players.',PVP_ERROR); }
    else if(ev.event==='closed'&&!pvpActive)pvpNoServer(ev.opened);
    else pvpInGame(ev);
  });
}
// opening an invite link (?room=CODE) goes straight to joining that game; run once the page is up
function pvpJoinFromLink(){
  const params=new URLSearchParams(location.search),code=params.get('room');
  if(!code)return;
  params.delete('room');   // a reload later shouldn't try the old game again
  history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+location.hash);
  showPvpLobby();
  document.getElementById('pvp-code-input').value=code.toUpperCase();
  pvpJoinCode(code);
}

// ── THE MATCH ────────────────────────────────────────────────────────────────
// both players are in: the host deals the board on its map and sends it; the guest waits for it
function pvpBegin(role){
  onlineTimers.forEach(clearTimeout); onlineTimers.forEach(clearInterval); onlineTimers=[];
  pvpRole=role; pvpActive=true; conn=ONLINE_CONN;
  document.getElementById('pvp-lobby').classList.remove('show');
  if(role==='host'){ mapTheme=pvpTheme; setBodyTheme(pvpTheme); }   // initGame deals a fresh board on it
  startGame('pvp');
  if(role==='host')broadcastState(null);
  setStatus(role==='host'?'You play White · your turn':'You play Black · waiting for White');
}
// the other player went, or the line did: the match is over
function pvpInGame(ev){
  if(!pvpActive)return;
  if(ev.event==='left')pvpMatchEnded('Your opponent left the game.',true);
  else if(ev.event==='closed')pvpMatchEnded('The connection to the match server was lost.',false);
}
function pvpMatchEnded(why,theyLeft){
  const wasOver=over;
  pvpActive=false; onlineClose();
  over=true; setStatus(why); render(); syncUI();
  if(!wasOver)showGameOver(theyLeft?'win':'draw');
  document.getElementById('game-over').classList.add('show');
  if(!wasOver&&!theyLeft)document.getElementById('go-title').textContent='Disconnected';
  document.getElementById('go-sub').textContent=why;
  document.getElementById('go-buttons').innerHTML='<button class="go-btn primary" onclick="goIntro();showPvpLobby()">⚡ New Match</button>'
    +'<button class="go-btn secondary" onclick="goIntro()">↺ Main Menu</button>';
}
