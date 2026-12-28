// ── FRIENDS ──────────────────────────────────────────────────────────────────
// For signed-in players (js/account.js): the lobby's 👥 Friends screen and the invite that pops up
// over the game. The match server keeps the list (server/utils/friends.js) and sends it whole at
// every change over a line of its own, open while the game is: that open line is what shows a player
// as online, and what an invite arrives by. It says what this page may send (server/utils/players.js).
// An invite is an ordinary room (pvpInvite in js/pvp.js) whose code goes to the friend by that line.
// A friend's link (?friend=NAME) opens the screen with the name filled in.
let frWs=null,frList=null,frRetry=null,frTries=0,frGen=0;
let frBusySent=false;
let frAsked=null;      // the invite you have out: {name, code}
let frInvite=null;     // the invite on your screen: {name, code}
let frLinkName='';     // a friend link's name, until the screen has shown it
let frWanted=false;    // 👥 Friends was pressed before sign-in was finished: it opens as soon as it is

function frOn(){ return acctState==='in'; }

// ── THE LINE ─────────────────────────────────────────────────────────────────
// open while signed in with a name, closed otherwise (called whenever sign-in changes)
function frSync(){
  if(frOn()){ if(!frWs)frConnect(); }
  else frClose();
  frRender();
  if(frOn()&&(frLinkName||frWanted)&&pvpLobbyShown()&&pvpViewShown('pvp-home'))frOpen();
}
function pvpLobbyShown(){ return document.getElementById('pvp-lobby').classList.contains('show'); }
function frConnect(){
  clearTimeout(frRetry);
  const gen=++frGen;
  acctProtocols().then(protocols=>{
    if(gen!==frGen||frWs||!frOn())return;
    let ws;
    try{ ws=new WebSocket(onlineServer()+'/me/live',protocols); }catch(e){ return; }
    frWs=ws; frBusySent=false;
    const ping=setInterval(()=>{ if(ws.readyState===1)ws.send('ping'); },25000);
    ws.onmessage=e=>{
      if(ws!==frWs||e.data==='pong')return;
      let msg; try{ msg=JSON.parse(e.data); }catch(err){ return; }
      if(msg.type==='srv')frEvent(msg);
    };
    ws.onclose=()=>{
      clearInterval(ping);
      if(ws!==frWs)return;
      frWs=null; frList=null; frHideInvite(); frRender();
      // dropped (a sleeping phone, a server update): again shortly, then less and less often
      if(frOn())frRetry=setTimeout(frConnect,Math.min(60000,3000*2**frTries++));
    };
  });
}
function frClose(){
  clearTimeout(frRetry); frGen++; frTries=0;
  const ws=frWs; frWs=null; frList=null; frAsked=null; frHideInvite();
  if(ws)try{ ws.close(1000); }catch(e){}
}
function frSend(msg){
  if(!frWs||frWs.readyState!==1)return false;
  frWs.send(JSON.stringify(msg));
  return true;
}
// back on screen or back online: don't wait for the next try
function frWake(){ if(frOn()&&!frWs&&document.visibilityState==='visible'){ frTries=0; frConnect(); } }
document.addEventListener('visibilitychange',frWake);
window.addEventListener('online',frWake);

function frEvent(ev){
  if(ev.event==='replay'||ev.event==='result'&&ev.action==='replay'){ replayFriendEvent(ev); return; }   // js/utils/replay-view.js
  if(ev.event==='friends'){
    const first=!frList;
    frList=ev; frTries=0;
    if(first){ frSyncBusy(); if(frAsked)frSend({type:'invite',name:frAsked.name,code:frAsked.code}); }   // the line had dropped
    frRender();
  }
  else if(ev.event==='result')frResult(ev);
  else if(ev.event==='invite')frShowInvite(ev);
  else if(ev.event==='uninvited'){ if(frInvite&&frInvite.code===ev.code)frHideInvite(); }
  else if(ev.event==='declined'&&frAsked){
    frAsked=null;
    setPvpLobbyStatus(ev.name+' can’t play right now.',PVP_ERROR);
  }
}
// in an online match a friend shows as playing, and can't be invited (called as matches begin and end)
function frSyncBusy(){
  if(pvpActive)frHideInvite();
  if(pvpActive!==frBusySent&&frSend({type:'busy',busy:pvpActive}))frBusySent=pvpActive;
}

// ── THE FRIENDS SCREEN ───────────────────────────────────────────────────────
function frOpen(msg,col){
  if(!frOn()){
    // what is still missing, said and shown where it is done: the account row, at the top of the lobby
    // (the status line under the buttons can be scrolled out of sight)
    frWanted=true;
    if(acctState==='unavailable'&&acctUser)acctChanged(acctUser);   // the server didn't answer before: ask again
    else acctRender(acctState==='loading'?'Checking sign-in… your friends open in a moment.'
      :acctState==='unavailable'?'Friends aren’t available right now.'
      :acctState==='naming'?'One more step: type your ID and press Save. Your friends open after that.'
      :'Sign in with Google here first. Your friends open after that.',acctState!=='loading');
    document.getElementById('pvp-acct').scrollIntoView({block:'center'});
    if(acctState==='naming')document.getElementById('pvp-claim-input').focus({preventScroll:true});
    return;
  }
  frWanted=false;
  pvpShowView('pvp-friends');
  setPvpLobbyStatus(msg||'',col);
  if(frLinkName){
    document.getElementById('fr-add-input').value=frLinkName;
    setPvpLobbyStatus('Tap Add to ask '+frLinkName+' to be your friend.','#90e040');
    frLinkName='';
  }
  frRender();
}
// what an answer means, in words
const FR_ERRORS={
  unknown:n=>n?'No player is called '+n+'. Check the spelling; guests can’t be added.':'Type your friend’s ID.',
  self:()=>'That’s you!',
  already:n=>n+' is already your friend.',
  wait:n=>n+' turned down your request. You can ask again in a week, or they can ask you.',
  full:()=>'Your friends list or your sent requests are full.',
  theirfull:n=>n+' can’t take more friends right now.',
  gone:()=>'That has already changed.',
  notfriends:n=>n+' is no longer on your friends list.',
};
function frAdd(){
  const name=pvpCleanName(document.getElementById('fr-add-input').value);
  if(!name)setPvpLobbyStatus(FR_ERRORS.unknown(''),PVP_ERROR);
  else frDo('add',name);
}
function frDo(type,name){
  if(!frSend({type,name}))setPvpLobbyStatus('Not connected right now. Trying again…',PVP_ERROR);
}
function frRemove(name){
  if(confirm('Remove '+name+' from your friends?\n\nYou also leave their list.'))frDo('remove',name);
}
function frResult(ev){
  if(ev.action==='invite'){ frInviteResult(ev); return; }
  if(!pvpViewShown('pvp-friends'))return;
  if(ev.error){ setPvpLobbyStatus(FR_ERRORS[ev.error]?FR_ERRORS[ev.error](ev.name):'That didn’t work.',PVP_ERROR); return; }
  if(ev.action==='add')document.getElementById('fr-add-input').value='';
  setPvpLobbyStatus(ev.state==='friends'?ev.name+' is now your friend.':ev.state==='pending'?'Request sent to '+ev.name+'.':'',ev.state==='none'?'':'#90e040');
}
function frEl(tag,cls,text){ const el=document.createElement(tag); el.className=cls; if(text!==undefined)el.textContent=text; return el; }
function frButton(text,onclick,cls,label){
  const b=frEl('button','pvp-lobby-btn '+(cls||''),text);
  b.onclick=onclick; if(label){ b.title=label; b.setAttribute('aria-label',label); }
  return b;
}
function frRow(name,note,buttons,status){   // with the player's icon, if they picked one
  const row=frEl('div','fr-row'),who=frEl('div','fr-who');
  const line=frEl('div','fr-name');
  if(status)line.append(frEl('span','fr-dot '+status));
  line.append(name);
  who.append(line,frEl('div','fr-note',note));
  const icon=playerIcon(frList&&frList.icons&&frList.icons[name]);
  if(icon)row.append(icon);
  row.append(who,...buttons);
  return row;
}
const FR_STATUS={online:['Online',0],playing:['In a match',1],offline:['Offline',2]};
// the list, and the count on the lobby's 👥 Friends button
function frRender(){
  replayFriendsChanged();
  const button=document.getElementById('pvp-friends-btn');
  button.style.display=acctState==='off'?'none':'';
  const list=frList||{friends:[],incoming:[],outgoing:[]};
  const online=list.friends.filter(f=>f.status!=='offline').length,asks=list.incoming.length;
  document.getElementById('pvp-friends-sub').textContent=acctState==='naming'?'Save your ID to use it'
    :!frOn()?'Sign in to keep a list and invite them'
    :[asks?asks+(asks>1?' new requests':' new request'):'',online+' online'].filter(Boolean).join(' · ');
  button.classList.toggle('fr-news',asks>0);
  if(!pvpViewShown('pvp-friends'))return;
  if(!frOn()){ pvpShowHome('You are signed out.'); return; }
  const box=document.getElementById('fr-list');
  box.textContent='';
  if(!frList){ box.append(frEl('div','pvp-room-empty','Connecting…')); return; }
  const group=(title,rows)=>{ if(rows.length)box.append(frEl('div','pvp-lbl',title),...rows); };
  group('Requests',list.incoming.map(n=>frRow(n,'wants to be your friend',
    [frButton('Accept',()=>frDo('accept',n),'gold'),frButton('Decline',()=>frDo('remove',n))])));
  const sorted=[...list.friends].sort((a,b)=>FR_STATUS[a.status][1]-FR_STATUS[b.status][1]);
  group('Friends',sorted.map(f=>frRow(f.name,FR_STATUS[f.status][0],[
    ...(f.status==='playing'?[]:[frButton(f.status==='online'?'Invite':'Send link',()=>frAsk(f.name),f.status==='online'?'gold':'')]),
    frButton('✕',()=>frRemove(f.name),'fr-x','Remove '+f.name)],f.status)));
  group('Sent',list.outgoing.map(n=>frRow(n,'hasn’t answered yet',[frButton('Cancel',()=>frDo('remove',n))])));
  if(!box.children.length)box.append(frEl('div','pvp-room-empty','No friends here yet. Add one by their ID, or send them your friend link.'));
}

// your friend link: it opens this screen with your name filled in
function frShareLink(){
  const u=new URL(location.href),server=u.searchParams.get('server');
  u.search='';u.hash='';
  if(server)u.searchParams.set('server',server);
  u.searchParams.set('friend',acctName);
  const url=u.toString();
  if(navigator.share){ navigator.share({title:'SemunCraft',text:'Add me as a friend on SemunCraft: '+acctName,url}).catch(()=>{}); return; }
  const done=()=>setPvpLobbyStatus('Friend link copied. Paste it to your friend.','#90e040');
  const manual=()=>setPvpLobbyStatus('Tell your friend your ID: '+acctName);
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(done,manual);
  else manual();
}
// run once the page is up: a friend link opens the lobby (sign-in may take a moment: frSync goes on)
function frFromLink(){
  const params=new URLSearchParams(location.search),name=pvpCleanName(params.get('friend'));
  if(!params.has('friend'))return;
  params.delete('friend');
  history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+location.hash);
  if(acctState==='off'||!name)return;
  frLinkName=name;
  showPvpLobby();
  if(frOn())frOpen();
  else setPvpLobbyStatus('Sign in to add '+name+' as a friend.');
}

// ── INVITING ─────────────────────────────────────────────────────────────────
// a friend online is asked on their screen; for one who isn't, the room's link is there to send
function frAsk(name){
  const f=frList&&frList.friends.find(x=>x.name===name);
  if(f)pvpInvite({name,online:f.status==='online'});
}
// the room is ready (pvpInvite): ask them into it
function frRoomReady(name,code){
  frAsked={name,code};
  if(!frSend({type:'invite',name,code}))frInviteResult({name,error:'offline'});
}
function frInviteResult(ev){
  if(!frAsked)return;
  if(!ev.error){ setPvpLobbyStatus(ev.name+' has your invite. Waiting for them to join… Keep this screen open.'); return; }
  frAsked=null;
  document.getElementById('pvp-invite').style.display='';
  setPvpLobbyStatus(ev.error==='playing'?ev.name+' is in a match right now. You can send them the link for afterwards.'
    :ev.error==='notfriends'?FR_ERRORS.notfriends(ev.name)
    :ev.name+' isn’t online right now. Send them the link instead; this screen waits for them.',ev.error==='notfriends'?PVP_ERROR:'');
}
// the room's line closed (✕ Back, another choice): the invite goes with it
function frWithdraw(){ if(frAsked){ frAsked=null; frSend({type:'uninvite'}); } }

// ── BEING INVITED ────────────────────────────────────────────────────────────
// over whatever is on screen, without taking the keyboard: Join leaves a game being played, and says so
function frShowInvite(ev){
  if(pvpActive)return;
  frInvite={name:ev.name,code:ev.code};
  withIcon(document.getElementById('fr-invite-text'),ev.icon,ev.name+' invites you to play');
  const inGame=document.getElementById('intro').classList.contains('hidden')&&gameToLose();
  document.getElementById('fr-invite-note').textContent=inGame?'Joining ends the game you are playing.':'';
  document.getElementById('fr-invite').classList.add('show');
  SFX.newborn();
}
function frHideInvite(){
  frInvite=null;
  document.getElementById('fr-invite').classList.remove('show');
}
function frAnswer(join){
  const inv=frInvite;
  if(!inv)return;
  frHideInvite();
  frSend({type:'answer',name:inv.name,code:inv.code,join});
  if(!join)return;
  MENUS.forEach(closeMenu);
  closeKingChooser();closePieceChooser();
  if(document.getElementById('intro').classList.contains('hidden'))goIntro();
  showPvpLobby();
  pvpJoinCode(inv.code,'friends',inv.name);
}
