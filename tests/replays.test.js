// Replays: what is written down of a game, played back, is that game; both pages of an online game write the same one;
// a replay from anyone's link can't carry anything else in; and the match server's shared replays (server/utils/replays.js).
//   node tests/replays.test.js
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{loadOriginalGame}=require('./original-game.js');
let failures=0,checks=0;
const same=(what,got,want)=>{checks++;const g=JSON.stringify(got),w=JSON.stringify(want);if(g===w)return;failures++;console.log('  FAIL '+what+': '+String(g).slice(0,300)+', should be '+String(w).slice(0,300));};

function seeded(n){return()=>{n=(n*1103515245+12345)%2147483648;return n/2147483648;};}
// a page that also keeps every board it draws, to hold the replay against
function page(seed){
  const g=loadOriginalGame({random:seeded(seed),extraScripts:['js/utils/replay-record.js','js/utils/replay-store.js']});
  Object.assign(g.ctx,{TextEncoder,TextDecoder,CompressionStream,DecompressionStream,btoa,atob,Uint8Array});
  g.run(`function acctPlayName(){return null;} var __boards=[],__watching=false;function replayWatching(){return __watching;} function goldCount(c){return c===myColor()?spawnRemaining():blackSpawnRemaining();}
    render=function(){replayCapture();__boards.push(pieces.map(p=>p?replayPiece(p):'').join());};`);
  return g;
}
const RANDOM_TURN=`(()=>{const mine=[];pieces.forEach((p,i)=>{if(p&&p.color===myColor())mine.push(i);});
  for(let k=0;k<5;k++){const i=mine[Math.floor(Math.random()*mine.length)],d=getDragDests(i),m=[...(d.attack||[]),...(d.merge||[]),...(d.merge||[]),...(d.move||[])];
    if(m.length){executeDrop(i,m[Math.floor(Math.random()*m.length)],d);return;}}
  doSkip();})()`;
const sum='(()=>{const f=replayStates(replayCheck(replayRec.replay));return {last:f[f.length-1].cells.join(),all:f.map(s=>s.cells.join())};})()';

async function main(){
  // against the AI: every board a frame holds was on screen, in that order, and the last is the last
  for(const seed of [3,4]){
    const g=page(seed);
    g.run('campaignLevel=null;COLS=9;ROWS=9;titleTileData=null;mapTheme="'+(seed===3?'forest':'jungle')+'";gameMode="easy";difficulty="easy";pvpActive=false;initGame();');
    for(let t=0;t<60&&!g.get('over');t++){g.run(RANDOM_TURN);g.flush();}
    g.run('if(!over){over=true;}');
    same('a finished game gives a replay',!!g.run('replayFinish("lose")'),true);
    same('and only once',g.run('replayFinish("win")'),null);
    const r=g.run(sum),boards=g.get('__boards');
    same('it ends on the board as it stood',r.last,g.run('pieces.map(p=>p?replayPiece(p):"").join()'));
    let at=0,lost=0;for(const b of r.all){const k=boards.indexOf(b,at);if(k<0)lost++;else at=k;}
    same('every frame was on screen, in order',lost,0);
    same('the names and winner',g.run('[replayRec.replay.b,replayRec.replay.win,replayRec.replay.me]'),['Easy AI','b','w']);
    const back=await g.run('replayPack(replayRec.replay).then(d=>replayUnpack(d).then(r=>[d.length,JSON.stringify(r.frames)===JSON.stringify(replayRec.replay.frames)&&r.w===replayRec.replay.w]))');
    same('packed and unpacked it is the same',back[1],true);
    same('and small enough for a link ('+back[0]+' letters)',back[0]<12000,true);
  }
  // not a regular game
  {const g=page(5);g.run('campaignLevel=null;gameMode="single";pvpActive=false;initGame();');same('the training ground and the rest are not recorded',g.get('replayRec'),null);}

  // online: both pages write down the same game, shots and Gold too, through a rematch
  const G={w:page(8),b:page(9)},box=[];
  for(const c of ['w','b']){
    const g=G[c];g.ctx.__out=m=>box.push([c,m]);
    g.run('var __c={open:true,send:__out};conn=__c;campaignLevel=null;COLS=9;ROWS=9;titleTileData=null;mapTheme="forest";gameMode="pvp";difficulty="pvp";pvpActive=true;pvpRole="'+(c==='w'?'host':'guest')+'";pvpOpponent="'+(c==='w'?'Bo':'Al')+'";initGame();');
  }
  const deliver=()=>{while(box.length){const [c,m]=box.shift(),o=G[c==='w'?'b':'w'];o.ctx.__m=m;o.run('onPeerData(__m)');o.flush();}};
  for(let game=0;game<2;game++){
    G.w.run(game?'initGame();broadcastState(null)':'broadcastState(null)');deliver();
    for(let t=0;t<160&&!G.w.get('over');t++){const c=G.w.get('turn');G[c].run(RANDOM_TURN);G[c].flush();deliver();}
    G.w.run('if(!over){over=true;broadcastState("w");}');deliver();
    G.w.run('replayFinish("win")');G.b.run('replayFinish("lose")');
    const [a,b]=['w','b'].map(c=>JSON.parse(G[c].run('JSON.stringify(replayStates(replayRec.replay))')));
    const shots=a.filter(s=>s.x).length;
    same('online game '+(game+1)+': as many frames',a.length,b.length);
    same('online: the same frames',a.findIndex((s,k)=>JSON.stringify(s)!==JSON.stringify(b[k])),-1);
    same('online: with the shots ('+shots+')',shots>0,true);
    same('online: the same winner',[G.w.run('replayRec.replay.win'),G.b.run('replayRec.replay.win')],['w','w']);
  }

  // from someone else's link
  const g=G.w,bad=(what,code)=>same(what,g.run('(()=>{const r=JSON.parse(JSON.stringify(replayRec.replay));'+code+';return replayCheck(r)})()'),null);
  bad('not a map','r.theme="<b>"');bad('not a board','r.cols=99');bad('no frames','r.frames=[]');
  bad('not a piece','r.frames[1]={c:[0,"<img src=x>"]}');bad('a square off the board','r.frames[1]={c:[81,"P1/1"]}');
  bad('a giant','r.frames[1]={c:[0,"P1/99"]}');bad('not an upgrade','r.frames[1]={u:{w:{"<b>":true},b:{}}}');
  bad('an upgrade for no piece','r.frames[1]={u:{w:{attack:"<b>"},b:{}}}');bad('something else','r.frames[1]={__proto__x:1}');bad('too many turns','r.frames=new Array(4001).fill({n:1})');
  same('tiles and names are tidied',g.run('(()=>{const r=JSON.parse(JSON.stringify(replayRec.replay));r.tiles[0]=\'"><b>\';r.w="<i>Al</i>";r.extra=1;const c=replayCheck(r);return [c.tiles[0],c.w,c.extra]})()'),['','iAli',null]);
  for(const s of ['','2abc','1abcd','0abcd','not a replay',null])same('nonsense is no replay: '+s,await g.run('replayUnpack('+JSON.stringify(s)+')'),null);

  // the match server's tables, on the same kind of database
  const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(':memory:');
  const sql={exec(q,...v){const st=db.prepare(q);const rows=/^\s*SELECT/i.test(q)?st.all(...v).map(r=>({...r})):(st.run(...v),[]);return{toArray:()=>rows,one:()=>rows[0]};}};
  const S=await import(pathToFileURL(path.join(__dirname,'..','server','utils','replays.js')).href);
  sql.exec('CREATE TABLE players (uid TEXT PRIMARY KEY, name TEXT)');for(const [u,n] of [['a','Ana'],['b','Bo']])sql.exec('INSERT INTO players VALUES (?, ?)',u,n);
  S.createReplayTables(sql);S.createReplayTables(sql);
  const data=k=>'1'+'A'.repeat(30)+k,first=S.storeReplay(sql,'a',data(0));
  same('a shared replay has a code',S.isReplayCode(first.code),true);
  same('and is there for anyone',S.readReplay(sql,first.code),data(0));
  same('shared again it keeps its code',S.storeReplay(sql,'a',data(0)).code,first.code);
  same('only replays are held',[S.storeReplay(sql,'a','<script>'),S.storeReplay(sql,'a',5),S.storeReplay(sql,'a','1'+'A'.repeat(S.MAX_REPLAY))].map(x=>x.error),['invalid','invalid','invalid']);
  same('a friend is sent one',S.sendReplay(sql,'a','b',first.code).state,'sent');
  same('only one of the sender’s own',S.sendReplay(sql,'b','a',first.code).error,'gone');
  same('and sees who sent it',S.replayInbox(sql,'b').map(m=>[m.code,m.name]),[[first.code,'Ana']]);
  S.dropReplay(sql,'b',first.code);same('until it is taken off',S.replayInbox(sql,'b'),[]);
  S.sendReplay(sql,'a','b',first.code);
  let code;for(let k=1;k<=100;k++)code=S.storeReplay(sql,'a',data(k)).code;
  same('the newest hundred stay',[S.readReplay(sql,first.code),S.readReplay(sql,code)],[null,data(100)]);
  same('and a list shows none that are gone',S.replayInbox(sql,'b'),[]);
  S.sendReplay(sql,'a','b',code);S.forgetReplays(sql,'a');
  same('a deleted account leaves none',[S.readReplay(sql,code),S.replayInbox(sql,'b')],[null,[]]);
}
main().then(()=>{console.log(failures?failures+' failures':'all '+checks+' replay tests passed');process.exitCode=failures?1:0;},e=>{console.log(e);process.exitCode=1;});
