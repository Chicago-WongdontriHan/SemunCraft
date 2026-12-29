// Real-time online games (js/utils/realtime.js, realtime-referee.js): a page for every player, the referee's page and a
// stand-in for the match server, with a line of its own delay for each. The AIs play every seat at once, and the rules are
// tried one by one: who is first to a square, the wait, delayed orders and beats, a minute without a move, leaving, a
// King's fall, a new referee and a rematch.
//   node tests/realtime.test.js        SECONDS=600 plays longer games, SHOW=1 tells how each went
const fs=require('fs'),path=require('path'),{loadOriginalGame}=require('./original-game.js');
let failures=0,checks=0;
const check=(ok,what)=>{checks++;if(!ok){failures++;console.log('  FAIL '+what);}};
const same=(what,got,want)=>check(JSON.stringify(got)===JSON.stringify(want),what+': '+String(JSON.stringify(got)).slice(0,300)+', should be '+String(JSON.stringify(want)).slice(0,300));
function seeded(n){return()=>{n=(n*1103515245+12345)%2147483648;return n/2147483648;};}
const AI=['js/engine.js','rl/encoding.js','js/nn.js','rl/scripted.js'];   // what js/netai.js fetches for the AIs
const NETS={easy:'easy',medium:'medium',hard:'ai-1'};

// levels: {w:'hard',...} an AI's level, or '' for a seat the test plays itself
function table(levels,opts={}){
  const seats=Object.keys(levels),big=seats.length>2,pace=opts.pace||5,rand=seeded(opts.seed||7),G={},wires=[],errors=[];
  const T={now:1000,G,seats,errors,refused:[],states:[],moved:[],refSeat:seats[0],gone:new Set(),beat:0};
  const clock=g=>{g.ctx.performance={now:()=>T.now};g.ctx.console={...console,error:(...a)=>errors.push(a.map(x=>x&&x.stack||x).join(' '))};};
  // one line each way, first in first out, never the same delay twice
  const wire=(to,run)=>{const last=wires.filter(w=>w.to===to).reduce((m,w)=>Math.max(m,w.at),0);wires.push({to,at:Math.max(last,T.now+10+rand()*(opts.lag||120)),run});};
  const toPage=(c,m)=>wire('page '+c,()=>{if(T.gone.has(c))return;G[c].ctx.__m=m;G[c].run('onPeerData(__m)');G[c].flush();});
  const toEvent=(c,ev)=>wire('page '+c,()=>{if(T.gone.has(c))return;G[c].ctx.__m=ev;G[c].run('rtEvent(__m)||pvpInGame(__m)');G[c].flush();});
  const server=(from,m)=>{   // what server/utils/room.js does with it
    if(T.gone.has(from))return;
    const msg=JSON.parse(m);
    if(msg.type==='order'||msg.type==='rematch'){if(msg.k)T.moved.push([from,msg.k,T.now,msg.id]);toPage(T.refSeat,JSON.stringify({...msg,by:from,at:T.now}));}
    else if(from!==T.refSeat)check(false,'only the referee’s page sends '+msg.type);
    else if(msg.type==='rtno'){T.refused.push({...msg,k:(T.moved.find(o=>o[0]===msg.to&&o[3]===msg.id)||[])[1]});toPage(msg.to,m);}
    else{T.states.push({at:T.now,msg});for(const c of seats)toPage(c,m);if(msg.over)T.beat=0;else if(!T.beat)T.beat=T.now+pace*1000;}
  };
  for(const id of seats){
    const g=G[id]=loadOriginalGame(levels[id]?{page:true,random:seeded(31*(opts.seed||7)+seats.indexOf(id)),extraScripts:AI}:{});clock(g);if(levels[id])g.run('aiSeatStill()');
    g.ctx.atob=s=>Buffer.from(s,'base64').toString('latin1');
    const net=NETS[levels[id]];
    if(net){g.run(fs.readFileSync(path.join(__dirname,'../models',net+'.js'),'utf8'),net);g.run('netAiNets["'+net+'"]=SemunNet.load(SemunModels["'+net+'"])');}
    g.ctx.__out=m=>wire('server '+id,()=>server(id,m));
    g.ctx.__referee=start=>{const r=T.R=loadOriginalGame({page:true,extraScripts:['js/utils/realtime-referee.js']});clock(r);
      const f={remove(){},onload:()=>start(f.contentWindow),contentWindow:{rtRefStart:(cfg,send)=>{r.ctx.__c=cfg;r.ctx.__s=send;r.run('rtRefStart(__c,__s)');},rtRefTake:m=>{r.ctx.__m=m;r.run('rtRefTake(__m)');}}};return f;};
    const start={pace,at:T.now,referee:id===seats[0],sides:Object.fromEntries(seats.map(c=>[c,{name:'P'+c}])),...(big?{teams:opts.teams,seat:id}:{}),cheat:opts.cheat!==false};
    g.ctx.__start=start;
    g.run('conn={open:true,send:__out};var __ended=[];showGameOver=r=>__ended.push(r);'
      +(levels[id]?'':'dropHand=()=>{scryMode=meteorMode=targetMode=blinkMode=false;scrySrc=meteorSrc=targetSrc=blinkSrc=-1;selectedPieces=new Set();kingSelected=false;kingRecruit=null;};replayReceived=replayShots=rtShow=rtRing=syncTurnBanner=()=>{};')+'AI_SEAT_SCRIPTS=[];hiddenPage=(t,s,start)=>__referee(start);document.body.append=f=>f.onload&&f.onload();'
      +'bigSet(__start);pvpRole="'+(id==='w'?'host':'guest')+'";pvpNoCheat='+(opts.cheat===false)+';pvpActive=true;pvpDealsMap=false;pvpDealtMap={theme:"'+(opts.theme||'forest')+'"};rtBegin(__start);startGame("pvp");rtDealt();');
    g.flush();
  }
  T.aiSoon={};
  T.run=(ms,each)=>{
    for(const end=T.now+ms;T.now<end;){
      T.now+=20;
      if(T.beat&&T.now>=T.beat){T.beat+=pace*1000;toEvent(T.refSeat,{event:'beat',at:T.now});}
      for(let k;(k=wires.findIndex(w=>w.at<=T.now&&!wires.some(v=>v.to===w.to&&v.at<w.at)))>=0;)wires.splice(k,1)[0].run();
      if(T.now%100===0)for(const c of seats){
        if(T.gone.has(c)||T.still)continue;
        G[c].run('rtClock()');G[c].flush();
        if(!levels[c]||G[c].get('over')||!G[c].run('rtReady()&&!isOut(myColor())')){T.aiSoon[c]=0;continue;}
        T.aiSoon[c]=T.aiSoon[c]||T.now+300+rand()*1500;
        if(T.now>=T.aiSoon[c]){T.aiSoon[c]=0;G[c].run('rt.refused>1?doSkip():aiSeatTurn("'+levels[c]+'")');G[c].flush();}
      }
      if(each)each();
    }
  };
  T.leave=c=>{
    T.gone.add(c);
    if(c===T.refSeat){T.refSeat=seats.find(s=>!T.gone.has(s));toEvent(T.refSeat,{event:'referee',at:T.now});}
    for(const s of seats)if(!T.gone.has(s))toEvent(s,{event:'left',seat:c,name:c});
  };
  // every page has the board the referee last sent
  T.agree=what=>{
    const last=T.states[T.states.length-1].msg,want=last.pieces.map(p=>p?p.color+p.type+p.hp:'').join();
    for(const c of seats)if(!T.gone.has(c))check(G[c].get('pieces').map(p=>p?p.color+p.type+p.hp:'').join()===want&&G[c].get('whiteTurnCount')===last.rt.T,what+' ('+c+' has the last board)');
  };
  T.settle=()=>{T.beat=T.beat&&1e12;T.still=true;T.run(1500);T.still=false;};   // everything on the lines arrives, no beat meanwhile
  T.last=()=>T.states[T.states.length-1].msg;
  // sets the referee's board up, for the rules tried below, and tells everyone
  T.put=code=>{T.R.run(code+';rtTell(null)');T.run(400);};
  T.idx=(r,c)=>r*G[seats[0]].get('COLS')+c;
  return T;
}
const piece=(type,color,more)=>JSON.stringify({type,color,hp:5,maxHp:5,...more});

// ── the AIs, all at once ──
const ONLY=+process.argv[2]||0;   // one of the AIs' games, or 9 for the rules alone
const SECS=+process.env.SECONDS||150;
[[{w:'hard',b:'medium'}],[{w:'master',b:'easy'},{theme:'jungle',pace:4}],
 [{w:'easy',b:'medium',r:'hard'},{teams:{w:1,b:2,r:3}}],
 [{w:'hard',b:'medium',r:'master',u:'easy'},{teams:{w:1,b:2,r:1,u:2},theme:'desert'}],
 [{w:'master',b:'hard',r:'master',u:'medium'},{teams:{w:1,b:2,r:3,u:4},pace:4,lag:400}]].forEach(([levels,opts={}],n)=>{
  if(ONLY&&ONLY!==n+1)return;
  const what='game '+(n+1),T=table(levels,{...opts,seed:n+3});
  T.run(SECS*1000,()=>{if(T.errors.length)T.now=1e15;});
  same(what+': no errors',T.errors.slice(0,2),[]);
  if(T.errors.length)return;
  T.settle();T.agree(what);
  // no side moves faster than its pace, whatever its line
  const at={};let moves=0;
  for(const {msg} of T.states){const e=msg.rt.ev;if(!e.by||e.free)continue;moves++;const t=msg.rt.at[e.by];if(at[e.by])check(t-at[e.by]>=(opts.pace||5)*1000-300,what+': '+e.by+' waited only '+(t-at[e.by])+' ms');at[e.by]=t;}
  check(moves>SECS/((opts.pace||5)+2.5)*(T.last().over?0:1),what+': only '+moves+' moves');
  const early=T.refused.filter(r=>r.why==='early').length,other=T.refused.length-early;
  check(other<Math.max(8,moves*.3),what+': '+other+' orders refused for '+moves+' moves: '+JSON.stringify(T.refused.slice(0,6)));
  if(process.env.SHOW)console.log(what,JSON.stringify(levels),moves+' moves,',T.last().rt.T+' beats,',early+' early,',other+' refused',JSON.stringify(T.refused.reduce((o,r)=>{const k=r.why+' '+r.k;o[k]=(o[k]||0)+1;return o;},{})),T.last().over?'over at '+T.last().rt.T+', won by '+T.last().winner:'still on');
});

// ── the rules, one by one ──
{
  const T=table({w:'',b:''}),{G,idx:I}=T;T.run(3600);
  check(G.w.run('rtReady()')&&G.b.run('rtReady()'),'both may move once it has begun');
  const clear='pieces.fill(null);tileData.fill("");';
  const put=s=>T.put(clear+Object.entries(s).map(([i,p])=>'pieces['+i+']='+p).join(';'));
  const drop=(c,a,b)=>{G[c].run('executeDrop('+a+','+b+',getDragDests('+a+'))');G[c].flush();};
  // both want the middle: the first to the server has it
  put({[I(8,0)]:piece('king','w'),[I(0,8)]:piece('king','b'),[I(5,4)]:piece('rook','w'),[I(3,4)]:piece('rook','b')});
  T.beat=1e12;
  const n=T.states.length;
  drop('w',I(5,4),I(4,4));drop('b',I(3,4),I(4,4));T.run(500);
  const first=T.moved[T.moved.length-2][0],second=first==='w'?'b':'w';
  same('the first there stands on the square',T.last().pieces[I(4,4)].color,first);
  same('the second has not moved',T.last().pieces[second==='w'?I(5,4):I(3,4)].color,second);
  same('one move was played',T.states.length,n+1);
  same('the second is told why',T.refused.map(r=>[r.to,r.why]),[[second,'taken']]);
  check(G[second].run('rtReady()'),'the second may choose again at once');
  check(!G[first].run('rtReady()'),'the first has to wait');
  // the shot after a move: the second skips, and its rook fires
  const hp=T.last().pieces[I(4,4)].hp;
  G[second].run('doSkip()');T.run(400);
  same('Skip fires',T.last().pieces[I(4,4)].hp,hp-1);
  // a move chosen while waiting goes by itself when it may, and no sooner
  const k=T.states.length,me=second,king=me==='w'?I(8,0):I(0,8),step=me==='w'?I(8,1):I(0,7);
  drop(me,king,step);T.run(2000);same('a move chosen too soon waits',T.states.length,k);
  T.run(3500);same('and goes by itself',T.last().pieces[step]&&T.last().pieces[step].type,'king');
  check(T.last().rt.at[me]-T.states[k-1].msg.rt.at[me]>=4700,'after the whole wait');
  // orders the page would never send
  const bad=(c,o)=>{const s=T.states.length;G[c].ctx.__out(JSON.stringify({type:'order',id:999,...o}));T.run(400);return T.states.length===s;};
  T.run(6000);
  check(bad('b',{k:'drop',a:[I(8,0),I(8,1)],t:'king',was:''}),'nobody moves another’s piece');
  check(bad('b',{k:'drop',a:[G.b.run('kingOf("b")'),I(5,5)],t:'king',was:''}),'nor their own where it can’t go');
  check(bad('b',{k:'drop',a:['x',null],t:'king'})&&bad('b',{k:'constructor',a:[]})&&bad('b',{k:'scry',a:[1e9,-4]})&&bad('b',{k:'spawn',a:[I(5,5)],was:''}),'nonsense is not played');
  same('and breaks nothing',T.errors,[]);
}
{ // Gold, a delayed order, a meteor, research and the beat
  const T=table({w:'',b:''}),{G,idx:I}=T;T.run(3600);
  T.beat=1e12;
  const beat=()=>{G[T.refSeat].ctx.__m={event:'beat',at:T.now};G[T.refSeat].run('rtEvent(__m)');T.run(400);};
  T.put('pieces.fill(null);tileData.fill("");'+'pieces['+I(8,0)+']='+piece('king','w')+';pieces['+I(0,8)+']='+piece('king','b')+';pieces['+I(6,4)+']='+piece('pawn','w',{hp:1,maxHp:1})+';pieces['+I(4,6)+']='+piece('pawn','b',{hp:1,maxHp:1}));
  const gold=c=>G[c].run('spawnRemaining()'),was=gold('w');
  G.w.run('kingSelected=true;handleClick('+I(7,1)+')');T.run(400);
  same('a pawn is spawned',T.last().pieces[I(7,1)].type,'pawn');same('for a Gold',gold('w'),was-1);same('of that side’s own',gold('b'),was);
  beat();check(Math.abs(gold('w')-(was-1+1/6))<1e-9&&Math.abs(gold('b')-(was+1/6))<1e-9,'a beat pays both sides');
  same('and is the turn on every page',[G.w.get('whiteTurnCount'),G.b.get('whiteTurnCount')],[1,1]);
  T.run(5000);
  G.w.run('selectedPieces=new Set(['+I(6,4)+']);orderTurns=1;executeDrop('+I(6,4)+','+I(5,4)+',getDragDests('+I(6,4)+'))');T.run(400);
  same('an order waits',[T.last().pieces[I(6,4)].order.to,T.last().pieces[I(5,4)]],[I(5,4),null]);
  check(!G.w.run('rtReady()'),'and was the move');
  beat();same('for the beat',T.last().pieces[I(5,4)]&&T.last().pieces[I(5,4)].type,'pawn');
  T.run(5000);
  T.R.run('elixir.b=5');T.put('');
  G.b.run('startResearch("longStride")');T.run(400);
  const left=T.last().rs.b.turns;for(let i=0;i<left;i++){beat();}
  check(T.last().up.b.longStride,'research is ready after its beats');
  T.R.run('pieces['+I(3,3)+']='+piece('mage','w',{mana:2}));T.put('');T.run(5000);
  G.w.run('castMeteor('+I(3,3)+','+I(3,5)+')');T.run(400);same('a meteor is called',T.last().mm.length,1);
  beat();beat();
  same('and falls two beats later',[T.last().mm.length,!!T.last().rt.ev.boxes,T.last().pieces[I(4,6)]],[0,true,null]);
  T.run(1000);T.agree('after it all');
  same('no errors',T.errors,[]);
  // a minute without a move or a Skip
  T.run(5000);T.beat=T.now+5000;G.w.run('doSkip()');G.b.run('doSkip()');T.run(55000,()=>{if(T.now%20000===0)G.w.run('doSkip()');});
  check(!T.last().over,'nobody is out before the minute');
  T.run(12000);
  same('the one who did nothing loses',[T.last().over,T.last().winner,G.w.run('__ended.join()'),G.b.run('__ended.join()')],[true,'w','win','lose']);
  // a rematch, asked for by the guest
  G.b.run('rtRematch()');T.run(4500);
  same('a rematch is a new game',[T.last().over,T.last().rt.T,T.last().pieces.filter(Boolean).length],[false,0,8]);
  check(G.w.run('rtReady()')&&G.b.run('rtReady()'),'that both may play');
  // a King's fall
  T.put('pieces['+I(4,4)+']='+piece('rook','w')+';pieces.forEach((p,i)=>{if(p&&p.color==="b")pieces[i]=null});pieces['+I(4,5)+']='+piece('king','b',{hp:1})+';tileData.fill("")');
  G.w.run('doSkip()');T.run(400);
  same('the King’s fall ends it',[T.last().over,T.last().winner],[true,'w']);
  same('no errors to the end',T.errors,[]);
}
{ // the move that waits, as its player's page shows it (js/utils/realtime-queue.js)
  const T=table({w:'',b:''}),{G,idx:I}=T;T.run(3600);T.beat=1e12;
  const W=G.w,q=()=>W.run('rtQueued()'),brief=()=>{const x=q();return x&&[x.show.does,x.show.from,x.show.to,Math.ceil(x.left/1000)];};
  const clear='pieces.fill(null);tileData.fill("");',kings={[I(8,0)]:piece('king','w'),[I(0,8)]:piece('king','b')};
  const put=(s,more='')=>T.put(clear+Object.entries({...kings,...s}).map(([i,p])=>'pieces['+i+']='+p).join(';')+more);
  const drop=(a,b)=>{W.run('executeDrop('+a+','+b+',getDragDests('+a+'))');W.flush();};
  const wait=()=>{W.run('doSkip()');T.run(400);};   // a move just made: the next has to wait
  const army={[I(6,4)]:piece('rook','w'),[I(5,5)]:piece('rook','b'),[I(6,0)]:piece('knight','w'),[I(7,0)]:piece('pawn','w'),[I(6,6)]:piece('pawn','w'),[I(6,7)]:piece('pawn','w'),
    [I(4,2)]:piece('bishop','w',{mana:2}),[I(3,3)]:piece('knight','w',{hp:1}),[I(2,6)]:piece('mage','w',{mana:2}),[I(7,3)]:piece('siege','w')};
  put(army,';elixir.w=5;goldSpent.w=-9');
  same('nothing waits at first',q(),null);
  drop(I(6,4),I(6,3));same('a move that may go at once is not drawn',q(),null);
  T.run(600);same('nor once it is made',q(),null);
  put(army);
  drop(I(6,4),I(6,3));same('a move chosen while waiting is',brief(),['move',I(6,4),I(6,3),4]);
  same('and nobody else’s page has it',G.b.run('rtQueued()'),null);
  T.run(2000);same('its clock counts down',brief(),['move',I(6,4),I(6,3),2]);
  drop(I(6,0),I(4,1));same('another chosen takes its place',brief(),['move',I(6,0),I(4,1),2]);
  const n=T.states.length;T.run(3000);
  same('it goes, once',[T.states.length-n,T.last().pieces[I(4,1)].type,T.last().pieces[I(6,4)].type],[1,'knight','rook']);same('and its drawing with it',q(),null);
  // every other kind of action
  T.run(5000);put(army);wait();
  const kind=(what,code,want)=>{W.run(code);W.flush();same(what,brief()&&brief().slice(0,3),want);};
  kind('a merge','executeDrop('+I(6,0)+','+I(7,0)+',getDragDests('+I(6,0)+'))',['merge',I(6,0),I(7,0)]);
  kind('a spawn','kingSelected=true;handleClick('+I(7,1)+')',['spawn',I(8,0),I(7,1)]);
  kind('a helmet','fortifyAt('+I(7,0)+')',['fortify',I(7,0),I(7,0)]);
  kind('a siege taken apart','unsiegePiece('+I(7,3)+')',['unsiege',I(7,3),I(7,3)]);
  kind('a siege rolling','executeDrop('+I(7,3)+','+I(7,4)+',getDragDests('+I(7,3)+'))',['move',I(7,3),I(7,4)]);
  kind('Scry','castScry('+I(4,2)+','+I(2,2)+')',['scry',I(4,2),I(2,2)]);same('with its nine squares',q().show.area.length,9);
  kind('a meteor','castMeteor('+I(2,6)+','+I(2,7)+')',['meteor',I(2,6),I(2,7)]);same('with its four',q().show.area.length,4);
  kind('Skip','doSkip()',['skip',-1,-1]);
  kind('research','startResearch("deepMine")',['research',-1,-1]);same('and which',q().show.what,'deepMine');
  kind('a group','selectedPieces=new Set(['+I(6,6)+','+I(6,7)+']);executeDrop('+I(6,6)+','+I(5,6)+',getDragDests('+I(6,6)+'))',['move',I(6,6),I(5,6)]);
  same('all of it',q().show.spots,[[I(6,6),I(5,6)],[I(6,7),I(5,7)]]);
  same('the clock is on the piece, or on the King',['{from:5,to:7}','{from:-1,to:-1}'].map(s=>W.run('rtqPiece('+s+')')),[5,I(8,0)]);
  // a strike, and an enemy who isn't seen
  T.run(8000);put({[I(6,4)]:piece('rook','w'),[I(6,6)]:piece('rook','b')});wait();
  drop(I(6,4),I(6,6));same('a strike',brief()&&brief()[0],'attack');
  T.run(8000);put({[I(6,4)]:piece('rook','w'),[I(6,6)]:piece('rook','b')});wait();
  W.run('squareSeen=(was=>i=>i!=='+I(6,6)+'&&was(i))(squareSeen);bushAims=()=>[];__o=rtQueueShow({id:1,k:"drop",a:['+I(6,4)+','+I(6,6)+']},'+I(6,4)+','+I(6,6)+')');
  same('an enemy out of sight is not given away',W.run('__o.does'),'move');
  // the piece falls before its move comes
  T.run(8000);put({[I(6,4)]:piece('rook','w')});wait();
  drop(I(6,4),I(6,3));check(!!q(),'a move waits again');
  T.put('pieces['+I(6,4)+']=null');
  same('it goes with its piece',[q(),W.run('rt.queued')],[null,null]);
  const m=T.moved.length;T.run(6000);same('and is never sent',T.moved.length,m);
  // the end of the game, with a move waiting
  put({[I(6,4)]:piece('rook','w')});wait();drop(I(6,4),I(6,3));check(!!q(),'one more waits');
  T.R.run('over=true;rtBook.winner="w"');T.put('');same('the end takes it away',q(),null);
  // leaving: nothing is left to draw
  W.run('rtStop()');same('nor after leaving',q(),null);
  same('no errors',T.errors,[]);
}
{ // four, and the host goes: another page referees, and the others play on
  const T=table({w:'easy',b:'easy',r:'',u:'easy'},{teams:{w:1,b:2,r:3,u:4}});T.run(12000);
  const n=T.last().rt.T;T.leave('w');T.run(8000);
  same('another referees',T.refSeat,'b');
  same('who left is out',[T.last().out,T.last().pieces.some(p=>p&&p.color==='w')],[['w'],false]);
  check(T.last().rt.T>n&&!T.last().over,'and the others play on');
  T.agree('after the host left');
  T.run(60000);check(T.last().out.includes('r'),'one of four who does nothing is out');
  check(T.G.r.run('isOut(myColor())&&!isMyTurn()'),'and knows it');
  T.leave('b');T.run(1500);same('the last there wins',[T.last().over,T.last().winner],[true,'u']);
  same('no errors',T.errors,[]);
}
console.log(failures?failures+' failures':'all '+checks+' real-time checks passed');
