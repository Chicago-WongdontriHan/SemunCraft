// Games of 3 and 4 online: a page for each player and one observer, exchanging the real messages (js/pvp.js,
// js/utils/big-game.js) through a stand-in for the match server's room.
//   node tests/big-game.test.js
const {loadOriginalGame}=require('./original-game.js');
let failures=0,checks=0;
const same=(what,got,want)=>{checks++;const g=JSON.stringify(got),w=JSON.stringify(want);if(g===w)return;failures++;console.log('  FAIL '+what+': '+String(g).slice(0,300)+', should be '+String(w).slice(0,300));};
function seeded(n){return()=>{n=(n*1103515245+12345)%2147483648;return n/2147483648;};}

function table(teams,seed){
  const seats=Object.keys(teams),ids=[...seats,'watch'],G={},box=[];let quiet=false;
  for(const id of ids){
    const g=G[id]=loadOriginalGame({random:seeded(seed+ids.indexOf(id))});
    g.ctx.__out=m=>{if(!quiet)box.push([id,m]);};
    g.run('var __c={open:true,send:__out};conn=__c;campaignLevel=null;titleTileData=null;pvpDealtMap={theme:"'+['forest','jungle','desert','ocean'][seed%4]+'"};'
      +'var __ended=[];function dropHand(){} showGameOver=r=>__ended.push(r);function wrGameOver(c){__ended.push("watch "+c);}function wrTake(){}'
      +'bigSet('+JSON.stringify({teams,seat:id})+');pvpRole="'+(id==='w'?'host':id==='watch'?'watch':'guest')+'";pvpActive=true;startGame("pvp");'+(id==='watch'?'mapCheat=true;':''));
  }
  const here=new Set(ids);
  const deliver=()=>{let n=0;while(box.length&&n++<500){const[from,m]=box.shift();if(!here.has(from))continue;
    for(const id of here)if(id!==from){G[id].ctx.__m=m;G[id].run('onPeerData(__m)');G[id].flush();}}};
  G.w.run('broadcastState(null)');deliver();
  const T={G,seats,here,deliver,act:(c,code)=>{G[c].run(code);G[c].flush();deliver();},turn:()=>G.w.get('turn'),
    // the server's word that a player has gone; `late`: a board they sent is still on its way
    leave:c=>{here.delete(c);for(const id of here){G[id].run('pvpInGame({event:"left",seat:"'+c+'",name:"x"})');G[id].flush();}deliver();},
    // every page left shows one and the same game
    agree:what=>{const see=id=>{const g=G[id];return [g.get('pieces').map(p=>p?p.color+p.type+p.hp+(p.fortified?'f':''):'').join(),g.get('turn'),g.get('over'),g.run('bigGame.out.slice().sort().join()'),g.run('tileData.join()')];};
      const [first,...rest]=[...here];const want=see(first);for(const id of rest)same(what+' ('+id+' as '+first+')',see(id),want);},
    lay:code=>{for(const id of here)G[id].run('tileData=tileData.map(()=>"");pieces=pieces.map(()=>null);bigGame.order.forEach(c=>{pieces[idx(...bigSeats(bigGame.order.length)[c].at)]={type:"king",color:c,hp:5,maxHp:5};});'+code);}};
  return T;
}
const FFA4={w:1,b:2,r:3,u:4},TWO={w:1,b:2,r:1,u:2},FFA3={w:1,b:2,r:3};
const RANDOM_TURN=`(()=>{const mine=[];pieces.forEach((p,i)=>{if(p&&p.color===myColor())mine.push(i);});
  if(Math.random()<.25&&spawnRemaining()>=1){doSpawn();if(!isMyTurn()||thinking)return;}
  let best=null,far=1e9;   // toward the nearest enemy, mostly
  for(let k=0;k<12;k++){const i=mine[Math.floor(Math.random()*mine.length)],d=getDragDests(i),m=[...d.attack,...d.merge,...d.move];if(!m.length)continue;
    const to=m[Math.floor(Math.random()*m.length)],n=d.attack.has(to)?-1:pieces[i].type==='king'?50:Math.min(...pieces.map((q,j)=>isFoe(q,myColor())?cheb(j,to)*(q.type==='king'?1:2):99))+Math.random()*3;
    if(n<far){far=n;best=[i,to,d];}}
  if(best){executeDrop(...best);if(!isMyTurn()||thinking||over)return;}
  doSkip();})()`;

// turn order and who is with whom
{
  const T=table(TWO,1),g=T.G.w;
  same('2 against 2 takes turns',g.run('turnOrder({w:1,b:1,r:2,u:2}).join("")'),'wrbu');
  same('1 against 3',g.run('turnOrder({w:1,b:2,r:2,u:2}).join("")'),'wbru');
  same('1, 1 and 2',g.run('turnOrder({w:1,b:2,r:3,u:3}).join("")'),'wbru');
  same('teams',[g.run('sameTeam("w","r")'),g.run('sameTeam("w","b")'),g.run('isFoe({color:"r"},"w")'),g.run('isFoe({color:"b"},"w")')],[true,false,false,true]);
  same('two players keep the old rules',g.run('(()=>{const k=bigGame;bigGame=null;const r=[nextSide("w"),nextSide("b"),pawnForward("w"),pawnForward("b"),sameTeam("w","r")];bigGame=k;return r;})()'),['b','w',-1,1,false]);
}
// the maps: fair, open and with everything on them
for(const teams of [FFA3,FFA4])for(let seed=1;seed<=8;seed++){
  const g=table(teams,seed).G.w,n=Object.keys(teams).length,what=n+' players, map '+seed;
  same(what+' has its size',g.run('[COLS,ROWS,tileData.length].join()'),n===3?'11,11,121':'13,13,169');
  same(what+' mines and springs',g.run('[tileData.filter(t=>t==="mine").length,tileData.filter(t=>t==="spring").length].join()'),(n+1)+','+n);
  same(what+' Kings are equally far apart',g.run('(()=>{const k=bigGame.order.map(kingOf),d=new Set();k.forEach(a=>k.forEach(b=>{if(a!==b)d.add(cheb(a,b));}));return d.size;})()'),1);
  same(what+' is the same for all',g.run(n===4?'tileData.every((t,i)=>tileData[idx(COL(i),12-ROW(i))]===t)':'tileData.every((t,i)=>{const m=tileData[idx(ROW(i),10-COL(i))];return m===t||(RESOURCE_TILES[m]&&RESOURCE_TILES[t]);})'),true);
  same(what+' starts each with three pawns',g.run('bigGame.order.map(c=>pieces.filter((p,i)=>p&&p.color===c&&p.type==="pawn"&&!isTileBlocked(i)).length).join("")'),'3'.repeat(n));
  same(what+' is not bare',g.run('tileData.filter((t,i)=>isTileBlocked(i)).length>='+n*2),true);
}
// teammates: shared sight, and no harm
{
  const T=table(TWO,1);
  T.lay('pieces[idx(6,6)]={type:"siege",color:"w",hp:5,maxHp:5};pieces[idx(3,6)]={type:"rook",color:"b",hp:9,maxHp:9};pieces[idx(3,7)]={type:"knight",color:"r",hp:3,maxHp:3};pieces[idx(3,5)]={type:"knight",color:"w",hp:3,maxHp:3};');
  same('a teammate lights the board',T.G.w.run('[visibleTo(idx(2,2),"w"),visibleTo(idx(2,2),"b"),visibleTo(idx(11,10),"w")].join()'),'true,false,false');
  T.act('w','doSkip()');
  same('a Siege’s burst spares a teammate, not its own',[T.G.b.run('pieces[idx(3,6)].hp'),T.G.b.run('pieces[idx(3,7)].hp'),T.G.b.run('pieces[idx(3,5)].hp')],[7,3,2]);
  T.agree('after the shot');
  T.lay('pieces[idx(5,5)]={type:"pawn",color:"w",hp:2,maxHp:2};pieces[idx(4,4)]={type:"pawn",color:"r",hp:2,maxHp:2};turn="w";');
  same('no piece can attack a teammate or merge with it',T.G.w.run('(()=>{const d=getDragDests(idx(5,5));return [d.attack.size,d.merge.size].join();})()'),'0,0');
}
// a King falls: his side is out, the others play on, in both orders
{
  const T=table(FFA4,2);
  T.lay('pieces[idx(1,11)].hp=1;pieces[idx(3,11)]={type:"rook",color:"w",hp:4,maxHp:4};pieces[idx(1,8)]={type:"bishop",color:"b",hp:3,maxHp:3};');
  T.act('w','doSkip()');T.agree('Black’s King fell');
  same('Black is out and gone, and Red plays',[T.G.u.run('bigGame.out.join()'),T.G.u.run('pieces.some(p=>p&&p.color==="b")'),T.turn(),T.G.w.get('over')],['b',false,'r',false]);
  same('Black, on their own, sees the whole board now',[T.G.b.get('mapCheat'),T.G.u.get('mapCheat')],[true,false]);
  T.leave('b');T.agree('an onlooker left');same('nothing else changes',[T.turn(),T.G.w.get('over')],['r',false]);
  T.leave('r');T.agree('Red left on their turn');same('Blue takes over',[T.turn(),T.G.u.run('isMyTurn()')],['u',true]);
  T.act('u','doSkip()');same('and White follows',T.turn(),'w');T.agree('two left');
  T.leave('w');same('the last one has won',[T.G.u.get('over'),T.G.u.run('__ended.join()'),T.G.watch.run('__ended.join()')],[true,'win','watch u']);
}
// a player gone while another's turn is on its way to them
{
  const T=table(FFA3,3);
  T.here.delete('b');   // the server has told nobody yet: White's turn goes to Black
  T.G.w.run('doSkip()');T.G.w.flush();
  for(const id of T.here){if(id==='w')continue;T.G[id].run('pvpInGame({event:"left",seat:"b",name:"x"})');T.G[id].flush();}   // the others hear of it before White's board
  T.deliver();T.G.w.run('pvpInGame({event:"left",seat:"b",name:"x"})');T.G.w.flush();T.deliver();
  T.agree('crossing messages');same('Red plays',[T.turn(),T.G.r.run('isMyTurn()')],['r',true]);
}
// three turns missed puts one out, not the game
{
  const T=table(TWO,4);
  for(const id of T.here){T.G[id].run('var turnClockSkipping;bigDrop("w"," ran out of time",false)');T.G[id].flush();}T.deliver();
  T.agree('White timed out');same('their teammate plays on',[T.turn(),T.G.r.get('over'),T.G.w.get('mapCheat')],['b',false,false]);
}
// a rematch starts everything afresh, for all
{
  const T=table(TWO,5);
  T.lay('pieces[idx(1,11)].hp=1;pieces[idx(3,11)]={type:"rook",color:"w",hp:4,maxHp:4};pieces[idx(11,11)].hp=1;pieces[idx(11,9)]={type:"rook",color:"w",hp:4,maxHp:4};');
  T.act('w','doSkip()');
  same('the team has won',T.seats.map(c=>T.G[c].run('__ended.join()')),['win','lose','win','lose']);
  T.act('w','initGame();broadcastState(null)');T.agree('rematch');
  same('nobody is out',[T.G.b.run('bigGame.out.length'),T.G.b.get('over'),T.G.b.run('spawnRemaining()'),T.G.u.get('mapCheat')],[0,false,8,false]);
}
// a delayed order that takes a King at the head of the turn (online with two as well)
{
  const G={w:loadOriginalGame(),b:loadOriginalGame()},box=[];
  for(const c of ['w','b']){const g=G[c];g.ctx.__out=m=>box.push([c,m]);g.run('var __c={open:true,send:__out};conn=__c;var __ended=[];showGameOver=r=>__ended.push(r);gameMode="pvp";pvpActive=true;pvpRole="'+(c==='w'?'host':'guest')+'";initGame();');}
  const deliver=()=>{while(box.length){const[c,m]=box.shift(),o=G[c==='w'?'b':'w'];o.ctx.__m=m;o.run('onPeerData(__m)');o.flush();}};
  G.b.run('turn="b";tileData=tileData.map(()=>"");pieces=pieces.map(()=>null);pieces[0]={type:"king",color:"b",hp:1,maxHp:5};pieces[80]={type:"king",color:"w",hp:5,maxHp:5};pieces[20]={type:"pawn",color:"w",hp:2,maxHp:2,order:{to:10,turns:1}};pieces[10]=pieces[0];pieces[0]=null;blackTargets={};doSkip()');
  G.b.flush();deliver();
  same('two players: an order takes the King and both are told',[G.w.get('over'),G.w.run('__ended.join()'),G.b.run('__ended.join()')],[true,'win','lose']);
}
// whole games of random play: every page the same after every turn, and each comes to an end
let finished=0;
const games=[[FFA3,11],[FFA4,12],[TWO,13],[{w:1,b:2,r:2,u:2},14],[{w:1,b:2,r:3,u:3},15],[FFA3,16]];
for(const [teams,seed] of games){
  const T=table(teams,seed),bad=failures;let k=0;
  for(;k<900&&!T.G.w.get('over')&&failures===bad;k++){
    const c=T.turn();
    if(k===60&&seed===12)T.leave(c==='r'?'u':'r');
    const now=T.turn();T.act(now,RANDOM_TURN);
    if(T.turn()===now&&!T.G.w.get('over')){same('the turn passes (game '+seed+', turn '+k+')',T.turn(),'another');break;}
    T.agree('game '+seed+', turn '+k);
  }
  if(T.G.w.get('over')){finished++;const left=T.G.w.run('bigTeamsLeft().length');same('game '+seed+' ends with one team',left<=1,true);}
  if(process.env.SHOW)console.log('game '+seed,k+' turns',T.G.w.get('over')?'over':'still on');
}
same('random games come to an end',finished>=games.length/2,true);
console.log(failures?failures+' failures':'all '+checks+' big-game checks passed');
process.exitCode=failures?1:0;
