// ── REPLAYS: THE LIST, THE VIEWER AND SHARING ────────────────────────────────
// 🎞 Replays on the title screen lists the games on this device (js/utils/replay-store.js); the end of a regular game
// offers the one just played (#go-replay). Watching puts each recorded board on the real one, as gameMode 'replay':
// both sides' pieces and Gold are shown, nothing can be played, and leaving puts everything back as it was, so a
// finished game's result, or an online opponent's rematch, is still there.
let replayWatch=null;    // {r, states, at, playing, timer, back, held}
let replaySpeed=1;
const REPLAY_SPEEDS=[1,2,4],REPLAY_PAUSE=750;
function replayWatching(){return !!replayWatch;}
const replaySideName=(r,c)=>(c==='w'?r.w:r.b);
function replayResult(r){return r.win==='d'?'No winner':replaySideName(r,r.win)+' won';}

// ── WATCHING ─────────────────────────────────────────────────────────────────
// `from`: where to go back to: 'end' (the result card), 'list' or 'intro'
function replayWatchStart(r,from){
  const states=replayStates(r);
  if(replayWatch)replayLeave();
  document.getElementById('game-over').classList.remove('show');MENUS.forEach(closeMenu);closeKingChooser();closePieceChooser();closeUpgradeCard();
  const was=[pieces,tileData,COLS,ROWS,mapTheme,turn,over,thinking,turnPlaying,whiteTargets,blackTargets,scans,meteors,flareTiles,elixir,springs,upgrades,research,
    mapCheat,exploredTiles,gameMode,pvpActive,blackLastFrom,blackLastTo,logLines,boardZoom,boardPanX,boardPanY],says=document.getElementById('status').textContent,turnText=document.getElementById('turn-counter').textContent;
  replayWatch={r,states,at:0,playing:true,timer:null,from,held:[],back(){
    [pieces,tileData,COLS,ROWS,mapTheme,turn,over,thinking,turnPlaying,whiteTargets,blackTargets,scans,meteors,flareTiles,elixir,springs,upgrades,research,
      mapCheat,exploredTiles,gameMode,pvpActive,blackLastFrom,blackLastTo,logLines,boardZoom,boardPanX,boardPanY]=was;
    document.getElementById('status').textContent=says;document.getElementById('turn-counter').textContent=turnText;
    document.getElementById('log').textContent=logLines.join(' · ');
  }};
  campaignLevel=null;campaignLevelId=-1;
  selectedPieces=new Set();kingSelected=false;targetMode=false;targetSrc=-1;
  whiteTargets={};blackTargets={};blackLastFrom=blackLastTo=-1;logLines=[];document.getElementById('log').textContent='';
  gameMode='replay';pvpActive=false;mapCheat=true;exploredTiles=new Set();turnPlaying=false;
  COLS=r.cols;ROWS=r.rows;tileData=r.tiles.slice();mapTheme=r.theme;setBodyTheme(r.theme);
  document.getElementById('intro').classList.add('hidden');
  replayControls(true);
  resetView();
  replayShow(0);
  resizeBoard();render();
  replayNext(REPLAY_PAUSE);
}
// puts back what was on screen before. True if a replay was on
function replayLeave(){
  const w=replayWatch;if(!w)return false;
  clearTimeout(w.timer);replayWatch=null;
  replayControls(false);
  w.back();
  setBodyTheme(mapTheme);
  resizeBoard();render();syncUI();
  w.held.forEach(f=>f());
  return true;
}
function replayClose(){
  const w=replayWatch;if(!w)return;
  replayLeave();
  if(w.from==='end'){if(replayMark)replayMark(!!w.kept);document.getElementById('game-over').classList.add('show');return;}
  goIntro();
  if(w.from==='list')openReplays();else if(w.from==='matches')openMatches();
}
// the match server's news (the opponent went) waits until the replay is closed
function replayHold(f){if(!replayWatch)return false;replayWatch.held.push(f);return true;}

function replayAreas(list,head){return list.map(a=>({color:a[0],turns:head===2?a[1]:1,tiles:a.slice(head)}));}
function replayShow(k){
  const w=replayWatch,s=w.states[k];w.at=k;
  pieces=s.cells.map(x=>x?replayUnpiece(x):null);
  turn=s.t;over=k===w.states.length-1;thinking=true;
  elixir={w:s.e[0],b:s.e[1]};
  springs={};tileData.forEach((t,i)=>{if(t==='spring')springs[i]={stock:s.s[i]===undefined?SPRING_CAP:s.s[i],cooldown:SPRING_REFILL};});
  upgrades={w:{...s.u.w},b:{...s.u.b}};research={w:s.r.w&&{...s.r.w},b:s.r.b&&{...s.r.b}};
  meteors=replayAreas(s.m,2);flareTiles=replayAreas(s.f,1);scans=replayAreas(s.k,1);
  document.getElementById('turn-counter').textContent='Turn '+s.n;
  setStatus(over?replayResult(w.r):'White: '+w.r.w+' vs Black: '+w.r.b);
  syncUI();render();
  replaySync();
}
// what one frame did to the board, for its animation: the piece that walked, new ones, and those that fell
function replayChange(a,b){
  const gone=[],came=[],hurt=[],healed=[],kind=x=>x.replace(/^(.)\d+\/(\d+)(f?).*/,'$1$2$3');
  b.cells.forEach((x,i)=>{
    const y=a.cells[i];if(x===y)return;
    const p=y&&replayUnpiece(y),q=x&&replayUnpiece(x);
    if(p&&q&&p.type===q.type&&p.color===q.color){if(q.hp<p.hp)hurt.push(i);else if(q.hp>p.hp)healed.push(i);return;}
    if(p)gone.push({i,p,k:kind(y)});
    if(q)came.push({i,p:q,k:kind(x)});
  });
  const walked=[];
  for(const c of came.slice()){const g=gone.find(g=>g.k===c.k);if(g){walked.push({from:g.i,to:c.i,p:c.p});gone.splice(gone.indexOf(g),1);came.splice(came.indexOf(c),1);}}
  // where a new piece of its side appears, the pieces gone were merged into it
  const merged=came.filter(c=>c.p.type!=='pawn'&&gone.some(g=>g.p.color===c.p.color));
  const fell=gone.filter(g=>!merged.some(c=>c.p.color===g.p.color));
  return {walked,merged,born:came.filter(c=>!merged.includes(c)),fell,hurt,healed};
}
function replayStep(){
  const w=replayWatch;if(!w)return;
  if(w.at>=w.states.length-1){w.playing=false;replaySync();return;}
  const a=w.states[w.at],b=w.states[w.at+1],ch=replayChange(a,b),slow=replaySpeed<=2,k=w.at;
  const still=()=>replayWatch===w&&w.at===k&&w.moving;   // not left, jumped or paused meanwhile
  w.moving=true;
  const land=()=>{
    if(!still())return;
    w.moving=false;
    replayShow(k+1);
    if(slow){
      ch.hurt.forEach(i=>flashSq(i,'hit-flash'));ch.healed.forEach(i=>flashSq(i,'heal-flash'));
      ch.born.forEach(c=>spawnFlash(c.i));ch.merged.forEach(c=>mergeFlash(c.i));
      ch.fell.forEach(g=>{showDeath(g.i,g.p.color,g.p.type);SFX.fall(g.p.type);});
      if(ch.merged.length)SFX.arrive(ch.merged[0].p.type);
      else if(ch.born.length)SFX.arrive(ch.born[0].p.type);
      else if(ch.walked.length)SFX.move();
    }
    if(w.playing)replayNext(REPLAY_PAUSE);
  };
  if(!slow){land();return;}
  const falls=replayAreas(a.m.filter(m=>m[1]<=1&&!b.m.some(n=>n.slice(2).join()===m.slice(2).join())),2).map(m=>m.tiles);
  const walk=()=>{
    const m=ch.walked[0];
    if(m&&!b.x)animatePieceMove(m.from,m.to,m.p.type,m.p.color,m.p.color==='b',land,(m.p.type==='knight'?300:240)/replaySpeed);else land();
  };
  const shots=(b.x||[]).filter(([from])=>pieces[from]);
  if(falls.length)meteorFall(falls,land,METEOR_FALL_MS/replaySpeed);
  else if(shots.length){
    let left=shots.length,done=false;
    const end=()=>{if(!done){done=true;walk();}};
    shots.forEach(([from,to,heal])=>attackAnim(from,to,heal?'heal':pieces[from].type,()=>{if(--left<=0)end();}));
    setTimeout(end,1500);
  }else walk();
}
function replayNext(ms){const w=replayWatch;clearTimeout(w.timer);w.timer=setTimeout(replayStep,ms/replaySpeed);}

// ── its buttons, where the pieces' own are in a game ──
function replayControls(on){
  PIECE_BTNS.forEach(id=>{const b=document.getElementById(id);if(b)b.style.display=on?'none':'';});
  let box=document.getElementById('replay-controls');
  if(!on){if(box)box.remove();return;}
  if(box)return;
  box=document.createElement('div');box.id='replay-controls';
  box.innerHTML='<div id="rp-names"><span></span><small>vs</small><span></span></div>'
    +'<input type="range" id="rp-at" min="0" value="0" aria-label="Where in the game">'
    +'<div id="rp-row"><button class="act-btn" id="rp-back" aria-label="One step back" title="One step back">◀</button><button class="act-btn gold" id="rp-play"></button>'
    +'<button class="act-btn" id="rp-on" aria-label="One step on" title="One step on">▶</button></div>'
    +'<button class="act-btn" id="rp-speed"></button><button class="act-btn" id="rp-keep"></button><button class="act-btn" id="rp-share">Share</button><button class="act-btn" id="rp-close">Close</button>';
  document.getElementById('actions').append(box);
  const on_=(id,f)=>{document.getElementById(id).onclick=f;},r=replayWatch.r;
  const names=box.querySelectorAll('#rp-names span');names[0].textContent='♔ '+r.w;names[1].textContent='♚ '+r.b;
  const bar=document.getElementById('rp-at');bar.max=replayWatch.states.length-1;
  bar.oninput=()=>replayJump(+bar.value);
  on_('rp-back',()=>replayJump(replayWatch.at-1));
  on_('rp-on',()=>{const w=replayWatch;if(w.moving||w.at>=w.states.length-1)return;replayPause();replayStep();});
  on_('rp-play',()=>{
    const w=replayWatch;
    if(w.playing){replayPause();return;}
    if(w.at>=w.states.length-1)replayShow(0);
    w.playing=true;replaySync();if(!w.moving)replayNext(250);
  });
  on_('rp-speed',()=>{replaySpeed=REPLAY_SPEEDS[(REPLAY_SPEEDS.indexOf(replaySpeed)+1)%REPLAY_SPEEDS.length];replaySync();});
  on_('rp-keep',async()=>{const w=replayWatch;await replayToggleKeep(w.r);if(replayWatch===w)replaySync();});
  on_('rp-share',()=>{replayPause();openReplayShare(r);});
  on_('rp-close',replayClose);
  // other players' match (js/utils/match-replays.js): the developer only watches it
  if(replayWatch.from==='matches')document.getElementById('rp-keep').style.display=document.getElementById('rp-share').style.display='none';
}
function replayPause(){const w=replayWatch;w.playing=false;clearTimeout(w.timer);replaySync();}
function replayJump(k){
  const w=replayWatch;w.playing=false;w.moving=false;clearTimeout(w.timer);
  replayShow(Math.max(0,Math.min(w.states.length-1,k)));
}
async function replaySync(){
  const w=replayWatch,play=document.getElementById('rp-play');if(!w||!play)return;
  document.getElementById('rp-at').value=w.at;
  play.textContent=w.playing?'⏸ Pause':w.at>=w.states.length-1?'↺ Again':'▶ Play';
  document.getElementById('rp-back').disabled=w.at<=0;document.getElementById('rp-on').disabled=w.at>=w.states.length-1;
  document.getElementById('rp-speed').textContent='Speed '+replaySpeed+'×';
  document.getElementById('thinking-dot').classList.toggle('on',w.playing);
  if(w.kept===undefined){w.kept=false;const rec=await replayGet(w.r.id).catch(()=>null);w.kept=!!(rec&&rec.kept);}
  const keep=document.getElementById('rp-keep');if(keep&&replayWatch===w)keep.textContent=w.kept?'★ Kept':'☆ Keep';
}

// ── KEEPING ──────────────────────────────────────────────────────────────────
const REPLAY_FULL='You keep '+REPLAY_KEPT+' replays already. Un-keep one first.';
let replayNoteTimer=null;
// a word over whatever is on screen
function replayNote(text){
  let el=document.getElementById('replay-note');
  if(!el){el=document.createElement('div');el.id='replay-note';el.setAttribute('role','status');document.body.append(el);}
  el.textContent=text;el.classList.add('show');
  clearTimeout(replayNoteTimer);replayNoteTimer=setTimeout(()=>el.classList.remove('show'),3200);
}
// marks it, or takes the mark off; one from a link isn't on this device until it is kept. Returns whether it is kept now
async function replayToggleKeep(r){
  let kept=false;
  try{
    const rec=await replayGet(r.id),on=!(rec&&rec.kept);
    kept=!on;
    if(on&&(await replayAll()).filter(x=>x.kept).length>=REPLAY_KEPT)replayNote(REPLAY_FULL);
    else{
      if(rec)await replayKeep(r.id,on);else await replaySave(r,true);
      kept=on;replayNote(on?'Kept. Find it under Replays on the main menu.':'No longer kept: it goes when '+REPLAY_RECENT+' newer games are saved.');
    }
  }catch(e){replayNote('This browser can’t save replays.');}
  if(replayWatch&&replayWatch.r.id===r.id)replayWatch.kept=kept;
  if(document.getElementById('replays').classList.contains('show'))renderReplays();
  return kept;
}

// ── AFTER A GAME ─────────────────────────────────────────────────────────────
// showGameOver (js/ui.js) calls this: the game is saved, and the row under the result's buttons offers it
function replayAfterGame(result){
  const row=document.getElementById('go-replay');if(!row)return;
  const ended=replayFinish(result),r=ended||(replayRec&&replayRec.replay);
  if(ended)matchSaveSend(ended);   // an online match, for the developer (js/utils/match-replays.js)
  row.classList.toggle('show',!!r);if(!r)return;
  const watch=document.getElementById('go-watch'),keep=document.getElementById('go-keep'),share=document.getElementById('go-share');
  const mark=on=>{keep.textContent=on?'★ Kept':'☆ Keep replay';};
  mark(false);
  const saved=replaySave(r).then(rec=>mark(rec.kept),()=>replayNote('This browser can’t save replays.'));
  watch.onclick=()=>replayWatchStart(replayCheck(r),'end');
  keep.onclick=async()=>{await saved;mark(await replayToggleKeep(r));};
  share.onclick=()=>openReplayShare(r);
  replayMark=mark;
}
let replayMark=null;   // the result card's Keep button follows one kept in the viewer

// ── THE LIST ─────────────────────────────────────────────────────────────────
let replayTab='recent',replayList=[],replayAsk='';
async function openReplays(tab){
  if(tab)replayTab=tab;
  replayAsk='';
  document.getElementById('replays').classList.add('show');
  await renderReplays();
}
const replayWhen=at=>new Date(at).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
async function renderReplays(){
  replayList=await replayAll().catch(()=>[]);
  const kept=replayList.filter(r=>r.kept),recent=replayList.filter(r=>!r.kept),inbox=replayServed()?frList.replays:[];
  if(replayTab==='friends'&&!replayServed())replayTab='recent';
  const tabs=[['recent','Latest '+recent.length+'/'+REPLAY_RECENT],['kept','★ Kept '+kept.length+'/'+REPLAY_KEPT]];
  if(replayServed())tabs.push(['friends','From friends'+(inbox.length?' '+inbox.length:'')]);
  document.getElementById('replay-tabs').replaceChildren(...tabs.map(([id,text])=>{
    const b=frEl('button','ency-tab',text);b.type='button';b.setAttribute('role','tab');b.setAttribute('aria-selected',id===replayTab);
    b.onclick=()=>{replayTab=id;replayAsk='';document.getElementById('replay-page').scrollTop=0;renderReplays();};return b;}));
  const page=document.getElementById('replay-page');
  const rows=replayTab==='friends'?inbox.map(replayFriendRow):(replayTab==='kept'?kept:recent).map(replayRow);
  page.replaceChildren(...rows.length?rows:[frEl('p','replay-empty',{
    recent:'No games here yet. Your next game against the AI or online is saved here by itself, up to the latest '+REPLAY_RECENT+'.',
    kept:'Tap ☆ on a replay to keep it here. You can keep '+REPLAY_KEPT+'.',
    friends:'Nothing yet. When a friend sends you a replay, it is here.'}[replayTab])]);
}
function replayButton(text,label,onclick,cls){
  const b=frEl('button','act-btn '+(cls||''),text);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=onclick;return b;
}
function replayRow(rec){
  const row=frEl('div','replay-row'),words=frEl('div','replay-words');
  words.append(frEl('b','',rec.w+' vs '+rec.b),frEl('small','',(PVP_THEME_ICONS[rec.theme]||'')+' '+replayResult(rec)+' · '+rec.turns+(rec.turns===1?' turn':' turns')+' · '+replayWhen(rec.at)));
  const btns=frEl('div','replay-btns');
  const open=async f=>{const r=await replayUnpack(rec.data);if(r)f(r);else replayNote('This replay can’t be read.');};
  if(replayAsk===rec.id)btns.append(replayButton('Delete','Delete this replay',async()=>{await replayDelete(rec.id);renderReplays();}),
    replayButton('Leave it','Don’t delete it',()=>{replayAsk='';renderReplays();},'gold'));
  else btns.append(replayButton('▶ Watch','Watch',()=>open(r=>replayWatchStart(r,'list')),'gold'),
    replayButton(rec.kept?'★':'☆',rec.kept?'Kept: tap to stop keeping it':'Keep it',()=>replayToggleKeep(rec)),
    replayButton('Share','Share',()=>open(openReplayShare)),
    replayButton('✕','Delete',()=>{replayAsk=rec.id;renderReplays();}));
  row.append(words,btns);
  return row;
}
// one a friend sent: {code, name, at}, still on the match server
function replayFriendRow(m){
  const row=frEl('div','replay-row'),words=frEl('div','replay-words'),btns=frEl('div','replay-btns');
  words.append(frEl('b','','From '+m.name),frEl('small','',replayWhen(m.at)));
  btns.append(replayButton('▶ Watch','Watch',()=>replayOpenCode(m.code,'list'),'gold'),
    replayButton('✕','Take it off this list',()=>{frSend({type:'replay-drop',code:m.code});}));
  row.append(words,btns);
  return row;
}

// ── THE SHARE BOX ────────────────────────────────────────────────────────────
let replaySharing=null;   // {rec, url}
async function openReplayShare(r){
  const mine=replaySharing={rec:null,url:''};
  document.getElementById('replay-share').classList.add('show');
  document.getElementById('rs-what').textContent=r.w+' vs '+r.b+' · '+replayResult(r);
  replayShareSay('Preparing the link…');
  document.getElementById('rs-send').disabled=document.getElementById('rs-copy').disabled=true;
  renderReplayFriends();
  mine.rec=await replayRecord(r);
  mine.url=await replayLink(mine.rec);
  if(replaySharing!==mine)return;
  document.getElementById('rs-send').style.display=navigator.share?'':'none';
  document.getElementById('rs-send').disabled=document.getElementById('rs-copy').disabled=false;
  replayShareSay(mine.url.length>1500?'The link holds the whole game, so it is long. If an app cuts it, send the file instead.':'Anyone with the link can watch it.');
}
function replayShareSay(text,col){const el=document.getElementById('rs-say');el.textContent=text;el.style.color=col||'';}
function replaySendLink(){
  const s=replaySharing;if(!s||!s.url)return;
  navigator.share({title:'SemunCraft replay',text:'Watch this SemunCraft game: '+s.rec.w+' vs '+s.rec.b,url:s.url}).catch(()=>{});
}
function replayCopyLink(){
  const s=replaySharing;if(!s||!s.url)return;
  const no=()=>replayShareSay('Couldn’t copy it. Save the file instead.',PVP_ERROR);
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(s.url).then(()=>replayShareSay('Link copied. Paste it to your friend.','#90e040'),no);else no();
}
function replaySaveFile(){
  const s=replaySharing;if(!s||!s.rec)return;
  const url=URL.createObjectURL(new Blob([s.rec.data],{type:'text/plain'})),a=document.createElement('a');
  a.href=url;a.download='semuncraft-replay-'+new Date(s.rec.at).toISOString().slice(0,10)+'-'+s.rec.id.slice(-4)+'.txt';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  replayShareSay('File saved. Your friend opens it with Replays → Open a file.','#90e040');
}
async function replayOpenFile(input){
  const file=input.files[0];input.value='';
  if(!file)return;
  const r=file.size<=REPLAY_MAX_PACKED+100?await replayUnpack(await file.text()):null;
  if(r)replayWatchStart(r,'list');else replayNote('That file isn’t a SemunCraft replay.');
}
// your friends, to send it to inside the game; only once the match server can hold replays
function renderReplayFriends(){
  const box=document.getElementById('rs-friends'),on=replayServed();
  box.style.display=on?'':'none';document.getElementById('rs-box').classList.toggle('friends',on);if(!on)return;
  const friends=[...frList.friends].sort((a,b)=>FR_STATUS[a.status][1]-FR_STATUS[b.status][1]);
  box.replaceChildren(frEl('div','pvp-lbl','Send to a friend'),...friends.length?friends.map(f=>{
    const b=frEl('button','act-btn');b.type='button';b.append(frEl('span','fr-dot '+f.status),f.name);b.onclick=()=>replaySendTo(f.name);return b;
  }):[frEl('p','replay-empty','No friends on your list yet. Add them in Multiplayer → Friends.')]);
}
async function replaySendTo(name){
  const s=replaySharing;if(!s||!s.rec)return;
  replayShareSay('Sending to '+name+'…');
  const code=await replayUpload(s.rec);
  if(!code||!frSend({type:'replay',name,code}))replayShareSay('Couldn’t send it right now. Send the link instead.',PVP_ERROR);
}
// the server's answer, and a friend's replay arriving (frEvent, js/utils/friends.js)
function replayFriendEvent(ev){
  if(ev.event==='result')replayShareSay(ev.error?(ev.error==='notfriends'?FR_ERRORS.notfriends(ev.name):'Couldn’t send it to '+ev.name+'.'):'Sent to '+ev.name+'.',ev.error?PVP_ERROR:'#90e040');
  else if(!pvpActive&&!replayWatch)replayNote(ev.name+' sent you a replay. It is under Replays on the main menu.');
}
function replayFriendsChanged(){
  const n=replayServed()?frList.replays.length:0;
  const b=document.getElementById('intro-replays');if(b)b.textContent='🎞 Replays'+(n?' ('+n+')':'');
  if(document.getElementById('replays').classList.contains('show'))renderReplays();
  if(document.getElementById('replay-share').classList.contains('show'))renderReplayFriends();
}

// ── FROM A LINK ──────────────────────────────────────────────────────────────
async function replayOpenCode(code,from){
  const data=/^[A-Z2-9]{8}$/.test(code)?await replayFetch(code):null,r=data&&await replayUnpack(data);
  if(r)replayWatchStart(r,from);else replayNote('This replay is no longer there.');
}
async function replayOpenData(data){
  const r=await replayUnpack(data);
  if(!r){replayNote('This replay link is broken. Part of it may be missing.');return;}
  if(gameToLose()){replayNote('Finish your game first, then open the replay link again.');return;}
  if(!replayWatch&&!document.getElementById('intro').classList.contains('hidden'))replayWatchStart(r,'intro');
  else{goIntro();replayWatchStart(r,'intro');}
}
// ?replay=CODE or #replay=DATA, as the page opens (js/resize.js) or in one already open. True if there was one
function replayFromLink(){
  const params=new URLSearchParams(location.search),code=params.get('replay'),long=location.hash.startsWith('#replay=')?location.hash.slice(8):'';
  if(!code&&!long)return false;
  params.delete('replay');   // a reload later starts at the title screen
  history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+(long?'':location.hash));
  if(long)replayOpenData(long);else replayOpenCode(code.toUpperCase(),'intro');
  return true;
}
window.addEventListener('hashchange',replayFromLink);
