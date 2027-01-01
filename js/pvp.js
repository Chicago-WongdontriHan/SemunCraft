// ── ONLINE MULTIPLAYER ───────────────────────────────────────────────────────
// Two players on any devices and networks meet through the match server (server/, a Cloudflare
// Worker reached over a WebSocket): Find Match pairs whoever is searching; Open Rooms lists the
// public rooms, each under its title with a lock if it has a password, to pick from (or host one of
// your own); Invite
// a Friend makes a 5-letter game code and a link to send, and the code box (or opening the link)
// joins that game. Each player's name is told to the other: a guest's (Your name, kept on this
// device), or a signed-in player's account name (Sign in with Google, js/account.js), marked ✓.
// Signed-in players also keep Friends to invite (js/utils/friends.js).
// The server only seats the two and passes their messages along. The host plays White and deals
// the board on its lobby map; after each turn the mover sends the whole state (broadcastState), and
// the other side adopts it (onPeerData), as when the two browsers were linked directly (PeerJS,
// replaced 2026-12-06 because direct links failed between some networks).
// MATCH_SERVER is the deployed Worker; ?server=ws://127.0.0.1:8787 on the page's link uses a local
// one (`wrangler dev` in server/).
const MATCH_SERVER='wss://semuncraft-match.semuncraft.workers.dev';

// an observer (js/utils/waiting-room.js) looks on from White's side and never has a turn
function myColor(){ if(trainingMode)return turn; if(!pvpActive)return 'w'; if(bigGame)return bigGame.me; return pvpRole==='guest'?'b':'w'; }
function pvpWatching(){ return pvpRole==='watch'; }
// a room whose host turned Map Cheat off (the user, 2026-12-29): its players have no button for it, observers see all anyway
function pvpSetCheat(on){ pvpNoCheat=!on; document.body.classList.toggle('no-cheat',!on); }
function isMyTurn(){ return !pvpWatching()&&(rtOn()?!isOut(myColor()):turn===myColor()); }   // in real time (js/utils/realtime.js) it always is
// the whole board as it goes to the others, and to an observer who comes later
function stateMessage(winner){ return {type:'state',by:myColor(),gd:spawnRemaining(),tn:turnCountText(),pieces,turn,over,winner:winner||null,wt:whiteTargets,bt:blackTargets,blf:blackLastFrom,blt:blackLastTo,tiles:tileData,theme:mapTheme,log:sharedLog,el:elixir,mt:mineTurns,gs:goldSpent,ol:orderLeft,sp:springs,up:upgrades,rs:research,mm:meteors,fl:flareTiles,ht:meteorFell||undefined,rp:typeof replayToSend==='function'?replayToSend():undefined,...bigSay()}; }
function broadcastState(winner){ if(!pvpActive||pvpWatching()||!conn||!conn.open)return; conn.send(JSON.stringify(stateMessage(winner))); sharedLog=[]; meteorFell=null; }

function onPeerData(raw){
  if(typeof replayLeave==='function')replayLeave();   // the last game's replay gives way to a rematch
  const msg=JSON.parse(raw);
  // guest pressed Rematch: the host deals a fresh board
  if(msg.rt||(rtOn()&&msg.type!=='state')){ rtData(msg); return; }
  if(msg.type==='rematch'){ if(pvpRole==='host'){hideGameOver();initGame();broadcastState(null);} return; }
  if(msg.type!=='state'||(pvpWatching()&&!pvpActive))return;
  if(msg.ht)meteorsSeenFalling(msg.ht,()=>takeState(msg)); else takeState(msg);
}
// the board and every side's holdings, as another page sent them
function pvpAdopt(msg){
  pieces=msg.pieces.map(p=>p?{...p}:null); turn=msg.turn; over=msg.over; whiteTargets=msg.wt||{}; blackTargets=msg.bt||{}; blackLastFrom=msg.blf||-1; blackLastTo=msg.blt||-1;
  // the host owns the map: adopt its terrain and theme
  if(msg.el)elixir=msg.el; if(msg.mt)mineTurns=msg.mt; if(msg.gs)goldSpent=msg.gs; if(msg.ol)orderLeft=msg.ol; if(msg.sp)springs=msg.sp;
  if(msg.mm)meteors=msg.mm; if(msg.fl)flareTiles=msg.fl;
  if(msg.up)upgrades=msg.up; if(msg.rs)research=msg.rs;
  if(msg.tiles)tileData=msg.tiles.slice();
  if(msg.theme&&msg.theme!==mapTheme){mapTheme=msg.theme;setBodyTheme(mapTheme);resizeBoard();}
}
// the other player's turn as it ended. A meteor either side has called goes with it (mm), since it is the player
// whose turn ends that lands the other's; without it a meteor never came down online (until 2026-12-27)
function takeState(msg){
  if(bigGame&&!(msg.gn>=bigGame.n))return;   // one from before a rematch
  const wasOver=over,foe=bigGame?msg.by:myColor()==='w'?'b':'w',upBefore=upgrades[foe],rsBefore=research[foe];
  pvpAdopt(msg);
  if(typeof replayReceived==='function')replayReceived(msg.rp,wasOver&&!over);   // the other's turn, for the replay (js/utils/replay-record.js)
  // only the fighting comes across (sharedLog): where the other player moved, spawned or merged stays theirs
  if(wasOver&&!over){   // a fresh board (a rematch): nothing is left of the last game
    logLines=[];scans=[];exploredTiles=new Set();movedThisTurn=-1;
    // nor its turns and spawns, which this page's Gold is counted from: until 2026-12-28 Black began a rematch with
    // the last game's Gold
    whiteTurnCount=blackTurnCount=0;spawnHistory=[];blackSpawnHistory=[];
    const tc=document.getElementById('turn-counter');if(tc)tc.textContent='Turn '+turnCountText();
  }
  const begin=bigGame?bigTake(msg):false;
  if(pvpWatching())wrTake(msg);
  if(!over&&!wasOver)tellPicks(foe,upBefore,rsBefore);
  if(msg.log)msg.log.forEach(line=>addLog(line));
  if(over&&bigGame){ bigFinish(false); return; }
  if(over){
    render(); syncUI();
    setStatus(msg.winner==='w'?'White wins! ♔':'Black wins! ♚');
    if(pvpWatching()){ if(!wasOver){ SFX.win(); setTimeout(()=>{ if(over&&pvpWatching())wrGameOver(msg.winner); },600); } }
    else if(!wasOver){const won=msg.winner===myColor();if(won)SFX.win();else SFX.lose();setTimeout(()=>showGameOver(won?'win':'lose'),600);}
    return;
  }
  hideGameOver(); // a new board (rematch) closes the result screen
  // your own Scry burns down here, at the head of your turn: it is never sent (the other player mustn't know what
  // you lit), so the page passing the turn, which ticks for the side taking over, has none of yours to tick
  if(begin){ bigBegin(); return; }
  if(isMyTurn()){
    if(bigGame){ bigMyTurn(pvpTurnOpen); return; }
    tickScans(turn);turnUpkeep();
    // an order that came due may have taken the other King (until 2026-12-29 neither page was told)
    landingShots(turn,()=>{ if(over)orderEndsGame(turn);else pvpTurnOpen(); });
    return;
  }
  pvpTurnOpen();
}
function pvpTurnOpen(){
  render(); syncUI();
  if(bigGame){ setStatus(bigStatus()); return; }
  setStatus(isMyTurn()?(turnClockNote||'Your turn'):pvpWaitText());
}
// the status line while the other player moves: their name, once the server has told it
let pvpOpponent='',pvpOpponentIcon=null;
function pvpWaitText(){ return pvpWatching()||bigGame?wrTurnText():(turnClockNote?turnClockNote+' · ':'')+(pvpOpponent?pvpOpponent+'’s turn…':'Opponent turn...'); }

// ── CONNECTION ───────────────────────────────────────────────────────────────
// one WebSocket at a time: to the Matchmaker while searching, then to the game's Room. Messages
// {type:'srv'} are the server's own (waiting, matched, joined, start, left, full, notfound, taken, password),
// passed to the step's handler with a last 'closed' when the line drops; the rest are the game's.
// A line offers the game's protocol and, for a signed-in player, their token (acctProtocols), found
// first; a line closed meanwhile (onlineGen moved on) is never opened.
let onlinePath='';   // what this page last asked the server for
let onlineWs=null,onlinePing=null,onlineTimers=[],onlineGen=0;
function onlineServer(){ return (new URLSearchParams(location.search).get('server')||MATCH_SERVER).replace(/\/$/,''); }
function onlineOpen(path,onEvent){
  onlineClose();
  onlinePath=path;
  const gen=onlineGen;
  acctProtocols().then(protocols=>{ if(gen===onlineGen)onlineConnect(path,onEvent,protocols); });
}
function onlineConnect(path,onEvent,protocols){
  let ws;
  if(path.startsWith('/room/'))path+='&clock=1&lobby=1&big=1&rt=1'+(typeof matchSaveQuery==='function'?matchSaveQuery():'');   // this page knows the turn clock, the waiting room, games of 3 and 4, and real time (js/utils)
  turnClock=null;turnClockNote='';
  try{ ws=new WebSocket(onlineServer()+path,protocols); }catch(e){ setTimeout(()=>onEvent({type:'srv',event:'closed',opened:false}),0); return; }
  onlineWs=ws;
  let opened=false;
  ws.onopen=()=>{ opened=true; onlinePing=setInterval(()=>{ if(ws.readyState===1)ws.send('ping'); },25000); };
  ws.onmessage=e=>{
    if(ws!==onlineWs||e.data==='pong')return;
    let msg; try{ msg=JSON.parse(e.data); }catch(err){ return; }
    if(msg.type==='srv'){ if(!turnClockEvent(msg)&&!rtEvent(msg)&&!wrEvent(msg))onEvent(msg); }else onPeerData(e.data);
  };
  ws.onclose=()=>{ if(ws!==onlineWs)return; clearInterval(onlinePing); onlineWs=null; onEvent({type:'srv',event:'closed',opened}); };
}
function onlineClose(){
  rtStop();
  pvpUnlist();   // a room on Open Rooms goes with its line
  if(typeof aiSeatsLeave==='function')aiSeatsLeave();   // and the AIs added to a room not yet begun (js/utils/ai-seats.js)
  wrRoom=null;
  frWithdraw();  // and an invite to a friend with its room
  frSyncBusy();
  onlineGen++;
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
// the map a game you host is played on, from the same maps as Play vs AI (js/maps.js), your own saved ones
// too: picked in Host a Room's form, or behind the home screen's Your map button for Find Match and invites,
// and kept on this device. initGame deals it (a Random one afresh each game), and the guest is sent the
// board (takeState), so a map only the host has works for both.
const PVP_MAP_STORE='semuncraft-room-map';
const PVP_THEME_ICONS={forest:'🌲',jungle:'🌴',desert:'🏜️',ocean:'🌊'};
let pvpMapId='random-forest',pvpInviteCode='';
try{ pvpMapId=localStorage.getItem(PVP_MAP_STORE)||pvpMapId; }catch(e){}
let pvpDealsMap=false;   // a match met through the lobby is on (pvpBegin)
let pvpDealtMap=null;    // a waiting room's map {theme,name,blocked}: White deals it, whoever hosts
function pvpSelectMap(id){
  pvpMapId=findMapById(id).id;   // Random Forest, if a saved map has been deleted since
  try{ localStorage.setItem(PVP_MAP_STORE,pvpMapId); }catch(e){}
  pvpShowMaps();
}
function pvpMapLabel(m){ return (PVP_THEME_ICONS[m.theme]||'')+' '+mapFullName(m); }
function pvpShowMaps(){
  const label=pvpMapLabel(findMapById(pvpMapId));
  document.querySelectorAll('.pvp-map-now').forEach(el=>{ el.textContent=label; });
  document.querySelectorAll('.pvp-map-list').forEach(list=>fillMapTiles(list,pvpMapId,pvpSelectMap));
}
function pvpPickMap(){ pvpSaveName(); pvpShowMaps(); pvpShowView('pvp-map'); setPvpLobbyStatus(''); }
function showPvpLobby(){
  acctLoad();   // Google sign-in's code, the first time (js/account.js)
  frWanted=false;
  acctToLobby();
  pvpSelectMap(pvpMapId);
  turnClockChoices();
  pvpShowHome();
  document.getElementById('pvp-lobby').classList.add('show');
}
function pvpLobbyClose(){
  onlineClose();
  document.getElementById('pvp-lobby').classList.remove('show');
}
// the lobby's screens: its choices (home), Open Rooms, the form for hosting one, your map, a room's password,
// and waiting (a search, an invite, a room of your own, a join). ✕ Back goes from waiting to where it
// began (from your own room to its form, to change it), from the form to Open Rooms, from a password
// to where the room was picked, from Open Rooms home, and from home out
const PVP_VIEWS=['pvp-home','pvp-friends','pvp-rooms','pvp-host','pvp-map','pvp-pass','pvp-wait','pvp-waiting'];
let pvpBackTo='home';
function pvpShowView(id){ for(const v of PVP_VIEWS)document.getElementById(v).style.display=v===id?'':'none'; }
function pvpViewShown(id){ return document.getElementById(id).style.display!=='none'; }
function pvpLobbyBack(){
  if(pvpViewShown('pvp-wait')||pvpViewShown('pvp-waiting')){
    onlineClose();
    if(pvpBackTo==='host')pvpShowHostForm(true);else if(pvpBackTo==='rooms')pvpOpenRooms();else if(pvpBackTo==='friends')frOpen();else pvpShowHome();
  }
  else if(pvpViewShown('pvp-host')){ if(onlineWs){ pvpShowView('pvp-rooms'); setPvpLobbyStatus(''); }else pvpOpenRooms(); }   // the list may still be open behind it
  else if(pvpViewShown('pvp-pass')){ onlineClose(); if(pvpPass&&pvpPass.from==='rooms')pvpOpenRooms();else pvpShowHome(); }
  else if(pvpViewShown('pvp-rooms')){ onlineClose(); pvpShowHome(); }
  else if(pvpViewShown('pvp-friends')||pvpViewShown('pvp-map'))pvpShowHome();
  else pvpLobbyClose();
}
function pvpShowHome(msg,col){
  pvpShowView('pvp-home');
  document.getElementById('pvp-name-input').value=pvpDeviceName();
  acctRender(); frRender(); matchSaveShown();
  setPvpLobbyStatus(msg||'',col);
}
function pvpShowWait(title,invite,backTo){
  pvpBackTo=backTo||'home';
  pvpShowView('pvp-wait');
  document.getElementById('pvp-wait-title').textContent=title;
  document.getElementById('pvp-invite').style.display=invite?'':'none';
  setPvpLobbyStatus('Connecting…');
}
// room for the longest line it says, so the lobby keeps its size (js/utils/fit-size.js)
const PVP_LONGEST=['Open Rooms is full right now. Your room is still open: a friend can join it with code ABCDE.',
  'WWWWWWWWWWWWWWWW isn’t online right now. Send them the link instead; this screen waits for them.',
  'Your room is on Open Rooms, hosted by WWWWWWWWWWWWWWWW on Random Forest (code ABCDE). Waiting for a player to pick it…'];
function fitPvpStatus(){keepSize(document.getElementById('pvp-lobby-status'),'',PVP_LONGEST,(el,x)=>{el.textContent=x;});}
function setPvpLobbyStatus(msg,col){
  const el=document.getElementById('pvp-lobby-status');
  if(el){ el.textContent=msg; el.style.color=col||''; fitPvpStatus(); if(msg&&col===PVP_ERROR)el.scrollIntoView({block:'nearest'}); }   // an error is never left out of sight
}
const PVP_ERROR='#e07050';
function pvpNoServerText(opened){
  return opened?'The connection to the match server dropped. Try again.':'Couldn\'t reach the match server. Check your internet connection.';
}
function pvpNoServer(opened){ pvpShowHome(pvpNoServerText(opened),PVP_ERROR); }

// Your name: what an opponent and Open Rooms show for you: a signed-in player's account name
// (acctPlayName, js/account.js), else the guest's name kept on this device, a "Player 123" until
// changed. Both are tidied as the server tidies them (cleanName in server/utils/protocol.js:
// letters, numbers, spaces and . _ ' -, at most 16).
const PVP_NAME_STORE='semuncraft-player-name';
function pvpCleanName(s){
  return String(s||'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu,'').replace(/\s+/g,' ').trim().slice(0,16).trim();
}
function pvpName(){ return acctPlayName()||pvpDeviceName(); }
function pvpDeviceName(){
  let name=''; try{ name=pvpCleanName(localStorage.getItem(PVP_NAME_STORE)); }catch(e){}
  if(!name){ name='Player '+(100+Math.floor(Math.random()*900)); try{ localStorage.setItem(PVP_NAME_STORE,name); }catch(e){} }
  return name;
}
// the box's name, kept (an empty or all-symbol box keeps the old one); every way in calls it first
function pvpSaveName(){
  const el=document.getElementById('pvp-name-input');
  const name=pvpCleanName(el.value);
  if(name)try{ localStorage.setItem(PVP_NAME_STORE,name); }catch(e){}
  el.value=pvpDeviceName();
}
// a name as others see it: ✓ for a signed-in account's, (guest) for a guest's (the server says which;
// unknown, from an older server, says nothing)
function pvpMarkedName(name,account){ return name+(account===true?' ✓':account===false?' (guest)':''); }
function pvpNameQuery(){ pvpSaveName(); return 'name='+encodeURIComponent(pvpName()); }

// ── OPEN ROOMS ───────────────────────────────────────────────────────────────
// the public rooms, kept up to date by the server while this screen is open: each a host waiting in
// a room with a title, 🔒 if it needs a password and 🔓 if not, with their name and map, longest
// waiting first. Tapping an open one joins it as a code would, a locked one asks its password first
// (pvpAskPassword); ＋ Host a Room opens the form for your own (pvpShowHostForm).
let pvpRooms=null,pvpRoomsAt=0;
function pvpOpenRooms(msg,col){
  pvpSaveName();
  pvpShowView('pvp-rooms');
  document.getElementById('pvp-host-sub').textContent='As '+pvpName()+' · a title, a map, a password if you like';
  pvpRooms=null; pvpRenderRooms();
  setPvpLobbyStatus(msg||'',col);
  onlineOpen('/rooms',ev=>{
    if(ev.event==='rooms'){ pvpRooms=ev.rooms||[]; pvpRoomsAt=Date.now(); pvpRenderRooms(); }
    else if(ev.event==='closed'){ pvpRooms=[]; pvpRenderRooms(); setPvpLobbyStatus(pvpNoServerText(ev.opened),PVP_ERROR); }
  });
  onlineTimers.push(setInterval(pvpRenderRooms,15000));   // the waiting times count on
}
// a listed room's map: its name and layout come with it (blocked: the obstacles' squares, none for a Random
// map); from a server or a host's page older than that, the theme is all there is
function pvpRoomMap(r){ return r.map?{theme:r.theme,name:r.map,blocked:r.blocked||null}:null; }
function pvpThemeLabel(theme){ return (PVP_THEME_ICONS[theme]||'')+' '+(THEMES[theme]?THEMES[theme].name:theme); }
function pvpRenderRooms(){
  const box=document.getElementById('pvp-room-list');
  box.textContent='';
  if(!pvpRooms||!pvpRooms.length){
    const empty=document.createElement('div');
    empty.className='pvp-room-empty';
    empty.textContent=!pvpRooms?'Looking for open rooms…':'No open rooms right now. Host one: it shows here for anyone to pick.';
    box.append(empty);
    return;
  }
  const since=Math.round((Date.now()-pvpRoomsAt)/1000);
  for(const r of pvpRooms){
    const row=document.createElement('button');
    row.className='pvp-lobby-btn pvp-room';
    const waited=r.waited+since,title=r.title||r.name+'’s room';
    const name=document.createElement('span'); name.className='pvp-room-name';
    const lock=document.createElement('span'); lock.className='pvp-room-lock';
    lock.textContent=r.locked?'🔒':'🔓'; lock.title=r.locked?'Needs a password':'Open to anyone';
    name.append(lock,title);
    const map=pvpRoomMap(r);
    if(map){ const pic=mapPicture(map); pic.classList.add('pvp-room-map'); row.append(pic); }
    row.append(name);
    for(const [cls,text] of [['pvp-room-meta',pvpMarkedName(r.name,r.account)+' · '+(map?pvpMapLabel(map):pvpThemeLabel(r.theme))+turnClockLabel(r.timer)+' · '+(r.playing?'playing now':r.seats?r.players+' of '+r.seats+' players':waited<60?'just opened':'waiting '+Math.floor(waited/60)+' min')+(r.watching?' · '+r.watching+' observing':'')],['pvp-room-go',r.playing||(r.seats&&r.players>=r.seats)?'Observe ›':'Play ›']]){
      const span=document.createElement('span'); span.className=cls; if(cls==='pvp-room-meta')withIcon(span,r.icon,text);else span.textContent=text; row.append(span);
    }
    row.onclick=()=>{ if(r.locked)pvpAskPassword(r.code,'rooms',r.name,title);else pvpJoinCode(r.code,'rooms',r.name,'',title); };
    box.append(row);
  }
}

// ＋ Host a Room: first its form (pvpShowHostForm): the room's title, filled with an example to keep
// or type over (or the last title of your own), an optional password, and the map. 🏛 Open the Room
// then makes the room, an invite's (/room/new, with the password: the server keeps it and checks a
// guest's, room.js), and a second line to the list (/rooms/host, with the title and whether it is
// locked) shows it on Open Rooms until that line closes: when the game starts, on ✕ Back, or when the
// page goes. The password itself never goes on the list.
const PVP_TITLE_STORE='semuncraft-room-title';
const PVP_TITLE_EXAMPLES=['Friendly match','All welcome','Beginners welcome','Quick game','Bring your best','A duel at dawn','Knights only','Siege of the north','Practice game','Elixir rush'];
// as the server tidies them (cleanTitle, cleanPassword in server/utils/protocol.js)
function pvpCleanTitle(s){
  return String(s||'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'!?,&#:()+-]/gu,'').replace(/\s+/g,' ').trim().slice(0,24).trim();
}
function pvpCleanPassword(s){ return String(s||'').trim().slice(0,16); }
// keep: back from your open room, with its title and password as they were
function pvpShowHostForm(keep){
  pvpSaveName();
  const titleBox=document.getElementById('pvp-title-input');
  if(!keep||!titleBox.value){
    let title=''; try{ title=pvpCleanTitle(localStorage.getItem(PVP_TITLE_STORE)); }catch(e){}
    titleBox.value=title||PVP_TITLE_EXAMPLES[Math.floor(Math.random()*PVP_TITLE_EXAMPLES.length)];
    document.getElementById('pvp-pass-input').value='';
  }
  pvpSelectMap(pvpMapId);
  pvpShowLock();
  pvpShowView('pvp-host');
  setPvpLobbyStatus('Hosted as '+pvpName()+'.');
}
// the button's line says who can join, as the password box fills or empties
function pvpShowLock(){
  const locked=!!pvpCleanPassword(document.getElementById('pvp-pass-input').value);
  document.getElementById('pvp-host-lock').textContent=locked?'🔒 Only players with the password can join':'🔓 Anyone can join';
}
let pvpListing=null;
function pvpHostRoom(){
  const nameQuery=pvpNameQuery(),name=pvpName();
  const titleBox=document.getElementById('pvp-title-input');
  const title=pvpCleanTitle(titleBox.value)||name+'’s room';
  titleBox.value=title;
  // a title of your own is offered again next time; an example kept gives way to another
  try{ if(PVP_TITLE_EXAMPLES.includes(title))localStorage.removeItem(PVP_TITLE_STORE);else localStorage.setItem(PVP_TITLE_STORE,title); }catch(e){}
  const password=pvpCleanPassword(document.getElementById('pvp-pass-input').value);
  pvpShowWait((password?'🔒 ':'🔓 ')+title,false,'host');
  onlineOpen('/room/new?'+nameQuery+turnClockQuery()+'&title='+encodeURIComponent(title)+pvpMapQuery()+(password?'&pw='+encodeURIComponent(password):''),ev=>{
    if(ev.event==='joined'){
      pvpList(ev.code,nameQuery+turnClockQuery()+'&title='+encodeURIComponent(title)+(password?'&locked=1':''));
      setPvpLobbyStatus('Your room is on Open Rooms, hosted by '+name+' on '+pvpMapLabel(findMapById(pvpMapId))+' (code '+ev.code+'). '
        +(password?'Only players you tell the password “'+password+'” can join. ':'Anyone can join. ')+'Waiting for someone to pick it… Keep this screen open.');
    }else if(ev.event==='taken')pvpHostRoom();   // a code already in use: draw another
    else if(ev.event==='start')pvpBegin(ev);
    else if(ev.event==='closed'&&!pvpActive){ pvpShowHostForm(true); setPvpLobbyStatus(pvpNoServerText(ev.opened),PVP_ERROR); }
    else pvpInGame(ev);
  });
}
// the room's line on Open Rooms: its code and map (name, theme and obstacles), and the host's name, title and lock (query),
// with the host's token when signed in (so the list shows their account's name), unless the room's
// own line has closed or its game begun meanwhile
function pvpList(code,query){
  pvpUnlist();
  const gen=onlineGen;
  acctProtocols().then(protocols=>{ if(gen===onlineGen&&(!pvpActive||wrRoom)&&!pvpListing)pvpListOpen(code,query,protocols); });
}
// your map as the server is told it: its name, theme and obstacles' squares (none for a Random one)
function pvpMapQuery(){
  const m=findMapById(pvpMapId);
  return '&theme='+m.theme+'&map='+encodeURIComponent(mapFullName(m))+(m.blocked?'&blocked='+m.blocked.join('.'):'');
}
function pvpListOpen(code,query,protocols){
  let ws;
  try{ ws=new WebSocket(onlineServer()+'/rooms/host?code='+code+pvpMapQuery()+'&'+query,protocols); }catch(e){ return; }
  pvpListing=ws;
  let again=true;
  const ping=setInterval(()=>{ if(ws.readyState===1)ws.send('ping'); },25000);   // until the line closes
  ws.onopen=wrTellList;
  ws.onmessage=e=>{
    let msg; try{ msg=JSON.parse(e.data); }catch(err){ return; }
    if(msg.event==='busy'){ again=false; setPvpLobbyStatus('Open Rooms is full right now. Your room is still open: a friend can join it with code '+code+'.',PVP_ERROR); }
  };
  ws.onclose=()=>{
    clearInterval(ping);
    if(ws!==pvpListing)return;
    pvpListing=null;
    // dropped while still waiting (a network blip, a server update): show the room again shortly
    const waiting=()=>(!pvpActive||wrRoom)&&!pvpListing&&onlineWs&&onlineWs.readyState===1;
    if(again&&waiting())onlineTimers.push(setTimeout(()=>{ if(waiting())pvpList(code,query); },3000));
  };
}
function pvpUnlist(){
  const ws=pvpListing; pvpListing=null;
  if(ws)try{ ws.close(1000); }catch(e){}
}

// Find Match: wait until someone else searches, then meet them in the room the server names
function pvpFindMatch(){
  pvpSaveName();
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
  onlineOpen('/room/'+code+'?role='+role+'&wait=1&'+pvpNameQuery(),ev=>{
    if(ev.event==='start')pvpBegin(ev);
    else if(ev.event==='closed'&&!pvpActive)pvpNoServer(ev.opened);
    else pvpInGame(ev);
  });
  setPvpLobbyStatus('Connecting to the game…');
  // the other player never came (closed the page as they were paired): look for someone else
  onlineTimers.push(setTimeout(()=>{ if(!pvpActive)pvpFindMatch(); },15000));
}

// Invite a Friend: the server makes a game code; the friend opens the link or types the code. From the
// Friends screen (friend: {name, online}), one who is online is asked on their screen instead (frRoomReady)
function pvpInvite(friend){
  pvpShowWait(friend?'Inviting '+friend.name:'Invite a friend',!friend||!friend.online,friend?'friends':'home');
  document.getElementById('pvp-code').textContent='·····';
  document.getElementById('pvp-link').textContent='';
  onlineOpen('/room/new?'+pvpNameQuery()+turnClockQuery()+pvpMapQuery(),ev=>{
    if(ev.event==='joined'){
      pvpInviteCode=ev.code;
      document.getElementById('pvp-code').textContent=ev.code;
      document.getElementById('pvp-link').textContent=pvpInviteLink(ev.code);
      if(friend&&friend.online)frRoomReady(friend.name,ev.code);
      else setPvpLobbyStatus((friend?friend.name+' isn’t online: send them the link. ':'')+'Waiting for your friend to join… Keep this screen open.');
    }else if(ev.event==='taken')pvpInvite(friend);   // a code already in use: draw another
    else if(ev.event==='start')pvpBegin(ev);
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

// A room comes with a waiting room (js/utils/waiting-room.js) before its match; joining one being played observes it.
// a friend's code, typed or from a link, a friend's invite (from 'friends', with their name), or a room
// picked on Open Rooms (from 'rooms', with its host's name and its title), with its password if it has one: a refusal goes back to where it came from,
// and a room that wants a password (or another one) asks for it (pvpAskPassword)
function pvpJoinTyped(){
  pvpJoinCode(document.getElementById('pvp-code-input').value);
}
function pvpJoinCode(raw,from,hostName,password,title){
  const code=String(raw||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(!/^[A-HJKMNP-Z2-9]{5}$/.test(code)){ setPvpLobbyStatus('A game code is 5 letters and numbers, like K7QX2.',PVP_ERROR); return; }
  const picked=from==='rooms';
  const invited=from==='friends';
  const back=msg=>{ onlineClose(); if(picked)pvpOpenRooms(msg,PVP_ERROR);else if(invited)frOpen(msg,PVP_ERROR);else pvpShowHome(msg,PVP_ERROR); };
  const nameQuery=pvpNameQuery();
  pvpShowWait(picked?'Joining '+(title?'“'+title+'”':hostName+'’s room')+'…':invited?'Joining '+hostName+'…':'Joining game '+code+'…',false,from);
  onlineOpen('/room/'+code+'?role=guest&'+nameQuery+(password?'&pw='+encodeURIComponent(password):''),ev=>{
    if(ev.event==='start')pvpBegin(ev);
    else if(ev.event==='password')pvpAskPassword(code,from,hostName,title,ev.wrong);
    else if(ev.event==='notfound')back(picked?'That room has just closed. Pick another.':invited?hostName+' has stopped waiting. Invite them back?':'No game is waiting with code '+code+'. Check it with your friend; their invite screen must stay open.');
    else if(ev.event==='full')back(picked?'That room is full. Pick another.':'Game '+code+' is full.');
    else if(ev.event==='closed'&&!pvpActive){ if(picked)back(pvpNoServerText(ev.opened));else pvpNoServer(ev.opened); }
    else pvpInGame(ev);
  });
}
// a room with a password: its box, from Open Rooms' 🔒 or when a code's room turns out to have one;
// a wrong one keeps the box, with what was typed selected to type over
let pvpPass=null;
function pvpAskPassword(code,from,hostName,title,wrong){
  onlineClose();
  pvpPass={code,from,hostName,title};
  pvpShowView('pvp-pass');
  document.getElementById('pvp-pass-title').textContent='🔒 '+(title||'Game '+code);
  document.getElementById('pvp-pass-sub').textContent=(hostName?'Hosted by '+hostName+'. ':'')+'This room needs a password.';
  const box=document.getElementById('pvp-pass-try');
  if(!wrong)box.value='';
  setPvpLobbyStatus(wrong?'Wrong password. Check it with '+(hostName||'the host')+' and try again.':'',wrong?PVP_ERROR:'');
  box.focus(); if(wrong)box.select();
}
function pvpTryPassword(){
  const password=pvpCleanPassword(document.getElementById('pvp-pass-try').value);
  if(!password){ setPvpLobbyStatus('Type the room’s password.',PVP_ERROR); return; }
  pvpJoinCode(pvpPass.code,pvpPass.from,pvpPass.hostName,password,pvpPass.title);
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
// both players are in: the host deals the board on its map and sends it; the guest waits for it. A
// room on Open Rooms comes off the list now; the opponent's name is the server's (from 'start')
function pvpBegin(ev){
  const {role,opponent,opponentAccount,opponentIcon,sides,map}=ev;
  onlineTimers.forEach(clearTimeout); onlineTimers.forEach(clearInterval); onlineTimers=[];
  if(!wrRoom)pvpUnlist();   // a waiting room's stays, for observers
  wrSides=sides||null; pvpDealtMap=map||null;
  pvpOpponent=opponent||''; pvpOpponentIcon=opponentIcon||null;
  bigSet(ev); pvpSetCheat(ev.cheat!==false);
  if(typeof matchSaveBegin==='function')matchSaveBegin(ev);
  pvpRole=role; pvpActive=true; conn=ONLINE_CONN;
  frAsked=null; frSyncBusy();   // friends see you playing now
  document.getElementById('pvp-lobby').classList.remove('show');
  pvpDealsMap=true;   // initGame has the host deal its map
  rtBegin(ev);
  startGame('pvp');
  if(rt)rtDealt();
  if(role==='watch'){ wrWatch(); return; }
  if(rt){ rtTellStart(); return; }
  if(role==='host')broadcastState(null);
  if(bigGame){
    const mates=bigGame.order.filter(c=>c!==bigGame.me&&sameTeam(c,bigGame.me)).map(wrName);
    setStatus('You play '+SIDE_NAMES[bigGame.me]+(mates.length?' with '+mates.join(' and '):', on your own')+(isMyTurn()?' · your turn':' · '+wrTurnText()));
    return;
  }
  const vs=pvpOpponent?' vs '+pvpMarkedName(pvpOpponent,opponentAccount):'';
  setStatus(role==='host'?'You play White'+vs+' · your turn':'You play Black'+vs+' · waiting for White');
}
// the other player went, or the line did: the match is over
function pvpInGame(ev){
  if(typeof replayHold==='function'&&replayHold(()=>pvpInGame(ev)))return;   // while the last game's replay is watched
  if(!pvpActive)return;
  if(ev.event==='left'&&rtOn()&&bigGame)rtLeft(ev);
  else if(ev.event==='left'&&bigGame)bigDrop(ev.seat,' left the game',true);
  else if(ev.event==='left')pvpMatchEnded((ev.name||pvpOpponent||'Your opponent')+' left the game.',true);
  else if(ev.event==='closed')pvpMatchEnded('The connection to the match server was lost.',false);
}
function pvpMatchEnded(why,theyLeft){
  const wasOver=over;
  if(theyLeft&&typeof matchSaveHold==='function')matchSaveHold();   // the match still has to go up (js/utils/match-replays.js)
  pvpActive=false; onlineClose();
  over=true; setStatus(why); render(); syncUI();
  if(!wasOver)showGameOver(theyLeft?'win':'draw');
  document.getElementById('game-over').classList.add('show');
  if(!wasOver&&!theyLeft)document.getElementById('go-title').textContent='Disconnected';
  if(pvpWatching()){ wrGameOver(null,why); return; }
  document.getElementById('go-sub').textContent=why;
  document.getElementById('go-buttons').innerHTML='<button class="go-btn primary" onclick="goIntro();showPvpLobby()">⚡ New Match</button>'
    +'<button class="go-btn secondary" onclick="goIntro()">↺ Main Menu</button>';
}
