// AIs in an online room (js/utils/ai-seat.js): a page for each seat, exchanging the real messages, every seat played by
// Easy, Medium, Hard or Master, with the real networks. Every page must show one game after every turn.
// The first 40 turns of each, or as many as TURNS says (400 plays most to the end); SHOW=1 tells how each went.
//   node tests/ai-seat.test.js [only this game, 1..]
const fs=require('fs'),path=require('path'),{loadOriginalGame}=require('./original-game.js');
let failures=0,checks=0;
const same=(what,got,want)=>{checks++;const g=JSON.stringify(got),w=JSON.stringify(want);if(g===w)return;failures++;console.log('  FAIL '+what+': '+String(g).slice(0,300)+', should be '+String(w).slice(0,300));};
function seeded(n){return()=>{n=(n*1103515245+12345)%2147483648;return n/2147483648;};}
const NETS={easy:'easy',medium:'medium',hard:'ai-1'};
const EXTRA=['js/engine.js','rl/encoding.js','js/nn.js','rl/scripted.js','js/netai.js','js/utils/ai-seat.js'];

function table(levels,teams,seed){
  const seats=Object.keys(levels),big=seats.length>2,G={},box=[];
  for(const id of seats){
    const g=G[id]=loadOriginalGame({random:seeded(seed*31+seats.indexOf(id)),extraScripts:EXTRA});
    g.ctx.atob=s=>Buffer.from(s,'base64').toString('latin1');g.ctx.__errors=[];g.ctx.console={...console,error:(...a)=>g.ctx.__errors.push(a.map(x=>x&&x.stack||x).join(' '))};
    const net=NETS[levels[id]];
    if(net){g.run(fs.readFileSync(path.join(__dirname,'../models',net+'.js'),'utf8'),net);g.run('netAiNets["'+net+'"]=SemunNet.load(SemunModels["'+net+'"])');}
    g.ctx.__out=m=>box.push([id,m]);
    g.run('var __c={open:true,send:__out};conn=__c;campaignLevel=null;titleTileData=null;pvpDealtMap={theme:"'+['forest','jungle','desert','ocean'][seed%4]+'"};'
      +'var __ended=[];function dropHand(){} showGameOver=r=>__ended.push(r);'
      +'bigSet('+JSON.stringify(big?{teams,seat:id}:{})+');pvpRole="'+(id==='w'?'host':'guest')+'";pvpActive=true;'+(big?'startGame("pvp")':'gameMode="pvp";COLS=9;ROWS=9;mapTheme=pvpDealtMap.theme;initGame()')+';');
  }
  const deliver=()=>{while(box.length){const[from,m]=box.shift();for(const id of seats)if(id!==from){G[id].ctx.__m=m;G[id].run('onPeerData(__m)');G[id].flush();}}};
  G.w.run('broadcastState(null)');deliver();
  const see=id=>{const g=G[id];return [g.get('pieces').map(p=>p?p.color+p.type+p.hp+(p.fortified?'f':''):'').join(),g.get('turn'),g.get('over'),g.run('tileData.join()')];};
  return{G,seats,big,turn:()=>G.w.get('turn'),play(c){G[c].run('aiSeatTurn("'+levels[c]+'")');G[c].flush();deliver();},
    // the side to move has already begun its turn on its own page (its orders, its mending), which the others see as it ends
    agree(what){const now=G.w.get('over')?'':G.w.get('turn'),[first,...rest]=seats.filter(c=>c!==now),want=see(first);
      for(const id of rest)same(what+' ('+id+' as '+first+')',see(id),want);
      for(const id of seats)same(what+' (whose turn, '+id+')',see(id).slice(1,3),want.slice(1,3));}};
}
// an AI's page (js/utils/ai-seats.js) loads every rule script there is, in the same order; a new one has to be added there
{
  const list=(f,name)=>eval(fs.readFileSync(path.join(__dirname,f),'utf8').match(new RegExp('const '+name+'=(\\[[\\s\\S]*?\\]);'))[1]);
  const rules=list('original-game.js','SCRIPTS'),page=list('../js/utils/ai-seats.js','AI_SEAT_SCRIPTS');
  same("the scripts an AI's page loads",page.filter(f=>rules.includes(f)),rules);
}
const GAMES=[
  [{w:'hard',b:'easy'}],[{w:'medium',b:'master'}],[{w:'master',b:'hard'}],
  [{w:'easy',b:'medium',r:'hard'},{w:1,b:2,r:3}],
  [{w:'easy',b:'medium',r:'hard',u:'master'},{w:1,b:2,r:3,u:4}],
  [{w:'master',b:'hard',r:'master',u:'hard'},{w:1,b:2,r:1,u:2}],
  [{w:'hard',b:'medium',r:'medium',u:'easy'},{w:1,b:2,r:2,u:2}],
];
const only=+process.argv[2]||0,LIMIT=+process.env.TURNS||40;let ended=0,played=0;
GAMES.forEach(([levels,teams],n)=>{
  if(only&&only!==n+1)return;
  const T=table(levels,teams,n+1+(+process.env.SEED||0)),bad=failures,kinds={},t0=Date.now();let k=0,slow=0;played++;
  for(const c of T.seats)T.G[c].run('{const __a=aiSeatApply;var __did={};aiSeatApply=(p,a)=>{__did[a.type]=(__did[a.type]||0)+1;return __a(p,a);};}');
  for(;k<LIMIT&&!T.G.w.get('over')&&failures===bad;k++){
    const c=T.turn(),t=Date.now();T.play(c);slow=Math.max(slow,Date.now()-t);
    same('game '+(n+1)+': no error in '+c+"'s turn "+k,T.G[c].ctx.__errors,[]);
    if(!T.G.w.get('over')&&T.turn()===c)same('game '+(n+1)+': the turn passes',c,'another');
    T.agree('game '+(n+1)+', turn '+k);
  }
  const over=T.G.w.get('over');if(over)ended++;
  if(process.env.SHOW)console.log('game '+(n+1),JSON.stringify(levels),k+' turns',over?'ended: '+T.seats.map(c=>c+' '+T.G[c].run('__ended.join()')).join(', '):'still on, left '+T.G.w.run('pieces.filter(p=>p).reduce((a,p)=>(a[p.color+(p.type==="king"?"K":"")]=(a[p.color+(p.type==="king"?"K":"")]||0)+1,a),{})&&JSON.stringify(pieces.filter(p=>p).map(p=>p.color+p.type).sort())'),(Date.now()-t0)+' ms, slowest turn '+slow,T.seats.map(c=>c+JSON.stringify(T.G[c].get('__did'))).join(' '));
});
console.log(failures?failures+' failures':'all '+checks+' AI seat checks passed ('+ended+' of '+played+' games ended)');
process.exitCode=failures?1:0;
