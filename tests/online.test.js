// Online play: two copies of the page exchanging the real 'state' messages (js/pvp.js).
//   node tests/online.test.js
// A Scry and a Meteor each belong to one page, so what keeps them counting down is what the messages carry.
const {loadOriginalGame}=require('./original-game.js'),E=require('../js/engine.js');
let failures=0;
const same=(what,got,want)=>{const g=JSON.stringify(got),w=JSON.stringify(want);if(g===w)return;failures++;console.log('  FAIL '+what+': '+g+', should be '+w);};

function twoPages(){
  const G={w:loadOriginalGame(),b:loadOriginalGame()},box=[];let falls=0;
  for(const c of ['w','b']){
    const g=G[c];g.ctx.__out=m=>box.push([c,m]);
    g.run('var __c={open:true,send:__out};conn=__c;campaignLevel=null;COLS=9;ROWS=9;titleTileData=null;mapTheme="forest";'
      +'gameMode="pvp";difficulty="pvp";pvpActive=true;pvpRole="'+(c==='w'?'host':'guest')+'";initGame();');
  }
  const deliver=()=>{while(box.length){const[c,m]=box.shift(),o=G[c==='w'?'b':'w'];if(JSON.parse(m).ht)falls++;o.ctx.__m=m;o.run('onPeerData(__m)');o.flush();}};
  return{G,falls:()=>falls,act:(c,code)=>{G[c].run(code);G[c].flush();deliver();},
    // an empty board but for the Kings and `extra`, the same on both pages
    lay:extra=>{G.w.run('tileData=tileData.map(()=>null);pieces=pieces.map(()=>null);pieces[80]={type:"king",color:"w",hp:5,maxHp:5};'
      +'pieces[0]={type:"king",color:"b",hp:5,maxHp:5};'+extra+'broadcastState(null)');deliver();}};
}
const piece=(at,type,color,hp,mana)=>'pieces['+at+']='+JSON.stringify({type,color,hp,maxHp:hp,...(mana?{mana}:{})})+';';
// the turns left after a cast and each of the next four passes, in the engine
function engineTurns(kind,action){
  const s=E.newGame({seed:1,mode:'pvp',theme:'forest'});
  s.tiles=s.tiles.map(()=>null);s.blocked=s.blocked.map(()=>false);s.board=s.board.map(()=>null);
  s.board[80]={type:'king',color:'w',hp:5,maxHp:5};s.board[0]={type:'king',color:'b',hp:5,maxHp:5};
  s.board[40]={type:kind==='scans'?'bishop':'mage',color:'w',hp:3,maxHp:3,mana:2};
  const out=[],note=()=>out.push(s[kind].map(x=>x.turns));
  E.step(s,action,{trusted:true});note();
  for(let k=0;k<4;k++){E.step(s,{type:'skip'},{trusted:true});note();}
  return out;
}

for(const c of ['w','b']){
  const o=c==='w'?'b':'w',T=twoPages(),left=()=>T.G[c].get('scans').map(x=>x.turns),out=[];
  T.lay(piece(40,'bishop',c,3,2));
  if(c==='b')T.act('w','doSkip()');
  T.act(c,'castScry(40,24)');out.push(left());
  same("the other player can't see "+c+"'s Scry",T.G[o].get('scans'),[]);
  for(let k=0;k<4;k++){T.act(k%2?c:o,'doSkip()');out.push(left());}
  same(c+"'s Scry counts down as in the engine",out,engineTurns('scans',{type:'scry',from:40,to:24}));
}
{ // one still lit when a game ends is gone from the next
  const T=twoPages();T.lay(piece(40,'bishop','b',3,2));
  T.act('w','doSkip()');T.act('b','castScry(40,24)');T.act('w','over=true;broadcastState("w")');
  T.act('b','conn.send(JSON.stringify({type:"rematch"}))');
  same('a rematch starts Black’s Gold afresh',[T.G.b.run('spawnRemaining()'),T.G.b.get('whiteTurnCount')],[8,0]);
  same('after a rematch',[T.G.b.get('scans'),T.G.b.get('over'),T.G.b.get('turn')],[[],false,'w']);
}
for(const c of ['w','b']){
  const o=c==='w'?'b':'w',T=twoPages(),out=[],seen=[];
  const note=()=>{out.push(T.G[c].get('meteors').map(m=>m.turns));seen.push(T.G[o].get('meteors').map(m=>m.turns));};
  T.lay(piece(40,'mage',c,3,2)+piece(24,'rook',o,4)+piece(25,'pawn',o,1));
  if(c==='b')T.act('w','doSkip()');
  T.act(c,'castMeteor(40,24)');note();
  for(let k=0;k<4;k++){
    if(k===2)same(c+"'s Meteor does nothing before it lands",T.G[c].get('pieces')[24].hp,4);
    T.act(k%2?c:o,'doSkip()');note();
  }
  const want=engineTurns('meteors',{type:'meteor',from:40,to:24});
  same(c+"'s Meteor counts down as in the engine",out,want);same('and the other player sees it coming',seen,want);
  for(const p of ['w','b'])same(c+"'s Meteor on "+p+"'s page",[T.G[p].get('pieces')[24].hp,T.G[p].get('pieces')[25]],[2,null]);
  same('the other player sees it fall, once',T.falls(),1);
}
// a Bishop's strip, which happens by itself as the turn ends, reaches the other page, mana and all
for(const c of ['w','b']){
  const o=c==='w'?'b':'w',T=twoPages();
  T.lay(piece(40,'bishop',c,3,2)+'pieces[22]={type:"pawn",color:"'+o+'",hp:3,maxHp:3,fortified:true};');
  if(c==='b')T.act('w','doSkip()');
  T.act(c,'doSkip()');
  for(const p of ['w','b']){const B=T.G[p].get('pieces');same(c+"'s strip on "+p+"'s page",[B[22]&&B[22].stripped,B[22]&&B[22].hp,B[40].mana,T.G[p].get('turn')],[true,1,1,o]);}
}
// a room whose host turned Map Cheat off, and one that allows it
{
  const T=twoPages(),button=require('fs').readFileSync(__dirname+'/../js/ui.js','utf8').match(/function toggleMapCheat\(\)\{[\s\S]*?\n\}/)[0];
  T.G.b.run('var syncCheat=()=>{},syncUndo=()=>{},renderMinimap=()=>{},cheatCosts=()=>false;'+button);
  const flip=on=>{T.G.b.run('pvpSetCheat('+on+');toggleMapCheat()');return T.G.b.get('mapCheat');};
  same('Map Cheat where the host turned it off',flip(false),false);same('and where it is allowed',flip(true),true);
}
console.log(failures?failures+' failures':'all online tests passed');
process.exitCode=failures?1:0;
