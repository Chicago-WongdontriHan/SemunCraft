// ── BOSSES: HOW A MONSTER FIGHTS ─────────────────────────────────────────────
// The campaign's monsters (the user, 2026-12-29: "a monster which is very strong and attack pattern changes every 4-5
// turns"): the Mummy (Chapter 2) and the Kraken (Chapter 4), and since the chapters end in finales of their own the Gatekeeper (1-9)
// and the Night Beast (3-7). One piece of Black's with a great deal of Health, that goes
// round its patterns (`cycle`), some turns of each. It never fires in the volley: it strikes the squares it marked the
// turn before (`marks`), so a player always has a turn to step off them or hit back.
// One set of rules for both games: js/engine.js (bossTurn) and js/utils/boss.js (bossAct, the browser) call it and
// each deal the damage and end the level their own way. Everything a boss remembers is plain data on its piece, `p.boss`:
// The third, the Mirror King himself, stands up in the last stage once his mirror breaks (js/utils/finale-rules.js).
//   kind, phase (place in the cycle), turns (left of it), marks [{tiles, turns, dmg, look}],
//   rise [squares pawns climb out of next], ink (the Kraken's cloud is out), dive (the square it surfaces on next, or -1),
//   lairs [the squares it can surface on], lair (the one it is on), rage (at half Health: it strikes more squares)
// `v` is the board as either game holds it: {C, R, B (pieces), blocked(i), sea(i)}.
(function(root){
'use strict';
const KINDS={
  warden:{name:'Gatekeeper',the:'The Gatekeeper',sign:'warden',hp:16,cycle:[
    {id:'slam',name:'Stone Fists',turns:4,tip:'He brings a fist down on the 3 marked columns. Step over to the other side.'},
    {id:'stones',name:'Falling Stones',turns:4,tip:'Stones fall on your best pieces and the squares beside them, 2 turns after the mark. Walk off.'},
    {id:'garrison',name:'The Garrison',turns:3,tip:'Pawns climb out of the marked squares next turn. Stand on one to keep it shut.'}]},
  beast:{name:'Night Beast',the:'The Night Beast',sign:'beast',hp:26,cycle:[
    {id:'pounce',name:'Pounce',turns:4,tip:'It leaps to the paw print next turn and tears at every marked square around it. The piece marked with jaws is lost if it stays (a King loses 3 or 4 Health). Step away, then hit it: it stays one turn before it leaps off.'},
    {id:'claws',name:'Claws',turns:3,tip:'It creeps closer and slashes along the diagonals. Stand straight beside it.'},
    {id:'howl',name:'The Howl',turns:3,tip:'It howls, and pawns climb out of the marked squares, and it heals 3 a turn. It doesn’t bite: go and hit it.'}]},
  mummy:{name:'Mummy',the:'The Mummy',sign:'mummy',hp:18,cycle:[
    {id:'wraps',name:'Bandages',turns:4,tip:'His bandages fly in straight lines. A stone stops them.'},
    {id:'rise',name:'The Dead Rise',turns:4,tip:'He stands still. Pawns climb out of the marked squares: stand on one to keep it shut.'},
    {id:'sand',name:'Sand Burst',turns:4,tip:'The sand bursts 2 squares around him. Step out, or strike from farther away.'}]},
  kraken:{name:'Kraken',the:'The Kraken',sign:'kraken',hp:30,cycle:[
    {id:'arms',name:'Tentacles',turns:4,tip:'Tentacles rise under your best pieces, 2 turns after the mark: walk off, or walk closer.'},
    {id:'wave',name:'Tidal Wave',turns:4,tip:'A wave rolls up the beach, 2 rows a turn. The square behind a rock stays dry.'},
    {id:'ink',name:'Ink',turns:4,tip:'Only a piece within 2 squares of the Kraken can hit it through the ink.'}]},
  mirror:{name:'Mirror King',the:'The Mirror King',sign:'mirror',hp:30,cycle:[
    {id:'twin',name:'Your Reflection',turns:4,tip:'Glass breaks where your best pieces’ reflections stand, left for right. Keep off those squares.'},
    {id:'blades',name:'Mirror Blades',turns:3,tip:'His blades fly in straight lines. A wall stops them.'},
    {id:'burst',name:'Broken Glass',turns:4,tip:'The floor breaks 2 squares around him. Step out, or strike from farther away.'}]},
};
const PALADIN_HIT=3;   // what the Paladin's lance, which kills anything else, does to a monster
const INK_REACH=2;
const DIRS=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
const WORTH={pawn:1,knight:3,bishop:3,rook:4,queen:6,siege:6,guardian:6,mage:6,paladin:6,king:5};

// the piece a level's `black` asks for by {type:'mummy', r, c, hp?, lairs?}, or null for an ordinary piece
function make(pd,cols){
  const k=KINDS[pd.type];
  if(!k)return null;
  const hp=(pd.hp||k.hp)+(pd.plus||0);
  return{type:pd.type,color:'b',hp,maxHp:hp,boss:{kind:pd.type,phase:0,turns:k.cycle[0].turns,marks:[],rise:[],ink:false,dive:-1,
    lairs:(pd.lairs||[]).map(([r,c])=>r*cols+c),lair:0,rage:false}};
}
function copy(b){return Object.assign({},b,{marks:b.marks.map(m=>Object.assign({},m,{tiles:m.tiles.slice()})),rise:b.rise.slice(),lairs:b.lairs.slice()});}
const find=B=>B.findIndex(p=>p&&p.boss);
const pattern=b=>KINDS[b.kind].cycle[b.phase];

const cheb=(v,a,b)=>Math.max(Math.abs(Math.floor(a/v.C)-Math.floor(b/v.C)),Math.abs(a%v.C-b%v.C));
const dist2=(v,a,b)=>(Math.floor(a/v.C)-Math.floor(b/v.C))**2+(a%v.C-b%v.C)**2;
const all=v=>v.B.map((p,i)=>i);
const ground=(v,i)=>!v.blocked(i);
function around(v,i,reach){return all(v).filter(j=>j!==i&&cheb(v,i,j)<=reach);}
const foes=v=>all(v).filter(j=>v.B[j]&&v.B[j].color==='w');

// ── the marks come due ───────────────────────────────────────────────────────
// Counts the marks down at the head of the monster's turn. {struck: the marks that come due, hits: [{at, dmg}] for every
// White piece on one}: a piece under two marks takes the harder of them, once.
// (`b`: whose marks, when it is not a monster's: the Mirror King's spells)
function strike(v,i,b=v.B[i].boss){
  const struck=[];
  b.marks=b.marks.filter(m=>--m.turns>0||(struck.push(m),false));
  const dmg=new Map();
  for(const m of struck)for(const j of m.tiles)if(v.B[j]&&v.B[j].color==='w')dmg.set(j,Math.max(dmg.get(j)||0,m.dmg));
  return{struck,hits:[...dmg].sort((x,y)=>x[0]-y[0]).map(([at,d])=>({at,dmg:d}))};
}

// ── the next move ────────────────────────────────────────────────────────────
// What the monster does with its turn once its marks have struck: it changes the board, and returns {at: where it stands
// now, from: where it stood, rose: the squares pawns climbed out on, changed: a new pattern has begun}.
function plan(v,i){
  const b=v.B[i].boss,pt=pattern(b),step=pt.turns-b.turns,out={from:i,at:i,rose:[],changed:false};
  b.rage=v.B[i].hp*2<=v.B[i].maxHp;
  if(b.rage&&b.kind==='beast'&&!b.lair){          // the Night Beast's second act, once: at half Health it breaks off and howls (`lair` keeps it)
    b.lair=1;b.dive=-1;b.phase=KINDS.beast.cycle.findIndex(x=>x.id==='howl');b.turns=pattern(b).turns;
    return plan(v,i);
  }
  if(b.dive>=0){                                  // it went under at the end of the last pattern, and comes up here
    if(!v.B[b.dive])out.at=go(v,i,b.dive);
    b.dive=-1;
  }
  for(const j of b.rise)if(!v.B[j]){v.B[j]={type:'pawn',color:'b',hp:1,maxHp:1,firstMove:true,rolled:true};out.rose.push(j);}
  b.rise=[];
  b.ink=false;
  ACTS[pt.id](v,out,b,step);
  if(--b.turns<=0){
    b.phase=(b.phase+1)%KINDS[b.kind].cycle.length;b.turns=pattern(b).turns;out.changed=true;
    if(b.lairs.length>1){b.lair=(b.lair+1)%b.lairs.length;b.dive=b.lairs[b.lair];}
  }
  return out;
}
function go(v,from,to){v.B[to]=v.B[from];v.B[from]=null;return to;}
function mark(b,tiles,turns,dmg,look){if(tiles.length)b.marks.push({tiles:tiles.slice().sort((x,y)=>x-y),turns,dmg,look});}

function twin(v,at,b,n){
  const list=foes(v).sort((x,y)=>(WORTH[v.B[y].type]||1)-(WORTH[v.B[x].type]||1)||x-y).slice(0,n),tiles=new Set();
  for(const i of list){
    const r=Math.floor(i/v.C),c=v.C-1-i%v.C;
    for(const[dr,dc]of[[0,0],[-1,0],[1,0],[0,-1],[0,1]]){
      const j=(r+dr)*v.C+c+dc;
      if(r+dr>=0&&r+dr<v.R&&c+dc>=0&&c+dc<v.C&&j!==at&&ground(v,j))tiles.add(j);
    }
  }
  mark(b,[...tiles],2,1,'glass');
}

// the pieces of White's worth most, first
const best=v=>foes(v).sort((x,y)=>(WORTH[v.B[y].type]||1)-(WORTH[v.B[x].type]||1)||x-y);

// the free square farthest from all of White's, for a beast that leaps away; where it lands
function away(v,at){
  const list=foes(v),far=j=>Math.min(...list.map(i=>dist2(v,i,j)));
  if(!list.length)return at;
  const to=all(v).filter(j=>!v.B[j]&&ground(v,j)&&far(j)>far(at)).sort((x,y)=>far(y)-far(x)||x-y)[0];
  return to===undefined?at:go(v,at,to);
}

const ACTS={
  // the Gatekeeper's fist: three columns, those with the most of White's on them, never the same three twice running
  slam(v,out,b,step){
    if(step%2)return;
    const lanes=[];
    for(let c=1;c<v.C-1;c++){
      if(b.lair===c)continue;
      const tiles=all(v).filter(j=>Math.abs(j%v.C-c)<=1&&j!==out.at&&ground(v,j));
      lanes.push({c,tiles,worth:tiles.reduce((s,j)=>s+(v.B[j]&&v.B[j].color==='w'?WORTH[v.B[j].type]||1:0),0)});
    }
    lanes.sort((x,y)=>y.worth-x.worth||x.c-y.c);
    b.lair=lanes[0].c;
    mark(b,lanes[0].tiles,2,1,'stone');
  },
  stones(v,out,b,step){
    if(step%2)return;
    const tiles=new Set();
    for(const i of best(v).slice(0,b.rage?3:2))for(const j of[i,...around(v,i,1).filter(j=>j%v.C===i%v.C||Math.floor(j/v.C)===Math.floor(i/v.C))])if(j!==out.at&&ground(v,j))tiles.add(j);
    mark(b,[...tiles],2,2,'stone');
  },
  garrison(v,out,b,step){ACTS.rise(v,out,b,step);},
  // the Night Beast leaps beside the best piece it can reach, and tears at all around the square it lands on
  pounce(v,out,b,step){
    if(step%2)return;                             // it has landed, and stands there for White's turn
    if(step)out.at=away(v,out.at);
    const list=best(v),prey=list[Math.floor(step/2)%Math.min(2,list.length)];
    if(prey===undefined)return;
    const to=all(v).filter(j=>j!==out.at&&!v.B[j]&&ground(v,j)).sort((x,y)=>dist2(v,x,prey)-dist2(v,y,prey)||dist2(v,x,out.at)-dist2(v,y,out.at)||x-y)[0];
    if(to===undefined)return;
    b.dive=to;
    mark(b,[prey],1,v.B[prey].type==='king'?(b.rage?4:3):9,'jaws');   // its jaws, on the prey's own square: whoever is still there is lost, but for a King
    mark(b,[to,...around(v,to,1)].filter(j=>ground(v,j)&&j!==prey),1,b.rage?2:1,'claw');
  },
  claws(v,out,b,step){
    const near=foes(v).sort((x,y)=>dist2(v,out.at,x)-dist2(v,out.at,y)||x-y)[0];
    if(near!==undefined&&cheb(v,out.at,near)>1){
      const to=around(v,out.at,1).filter(j=>ground(v,j)&&!v.B[j]).sort((x,y)=>dist2(v,x,near)-dist2(v,y,near)||x-y)[0];
      if(to!==undefined&&dist2(v,to,near)<dist2(v,out.at,near))out.at=go(v,out.at,to);
    }
    const tiles=[],r0=Math.floor(out.at/v.C),c0=out.at%v.C;
    for(const[dr,dc]of DIRS.slice(4))for(let k=1;k<=(b.rage?3:2);k++){
      const r=r0+dr*k,c=c0+dc*k;
      if(r<0||r>=v.R||c<0||c>=v.C||v.blocked(r*v.C+c))break;
      tiles.push(r*v.C+c);
    }
    mark(b,tiles,1,1,'claw');
  },
  // it draws back first, and licks its wounds while it howls, 3 Health a turn
  howl(v,out,b,step){
    if(!step)out.at=away(v,out.at);
    ACTS.rise(v,out,b,step);const p=v.B[out.at];p.hp=Math.min(p.maxHp,p.hp+3);},
  // every other turn a step toward the nearest of them, then bandages down the two lines out of him with the most to hit
  wraps(v,out,b,step){
    if(step%2){
      const near=foes(v).sort((x,y)=>dist2(v,out.at,x)-dist2(v,out.at,y)||x-y)[0];
      if(near!==undefined&&cheb(v,out.at,near)>1){
        const to=around(v,out.at,1).filter(j=>ground(v,j)&&!v.B[j]).sort((x,y)=>dist2(v,x,near)-dist2(v,y,near)||x-y)[0];
        if(to!==undefined&&dist2(v,to,near)<dist2(v,out.at,near))out.at=go(v,out.at,to);
      }
    }
    const king=v.B.findIndex(p=>p&&p.color==='w'&&p.type==='king');
    const lines=DIRS.map(([dr,dc],n)=>{
      const tiles=[];
      for(let r=Math.floor(out.at/v.C)+dr,c=out.at%v.C+dc;r>=0&&r<v.R&&c>=0&&c<v.C;r+=dr,c+=dc){
        if(v.blocked(r*v.C+c))break;
        tiles.push(r*v.C+c);
      }
      // a line with nobody on it still guards the way to the King
      const near=king<0||!tiles.length?99:Math.min(...tiles.map(j=>dist2(v,j,king)));
      return{n,tiles,worth:tiles.reduce((s,j)=>s+(v.B[j]&&v.B[j].color==='w'?WORTH[v.B[j].type]||1:0),0),near};
    }).filter(l=>l.tiles.length).sort((x,y)=>y.worth-x.worth||x.near-y.near||x.n-y.n);
    for(const l of lines.slice(0,b.rage?3:2))mark(b,l.tiles,1,1,'wraps');
  },
  // two graves open near him, on the side of the King, and a turn later a pawn stands on each that was left free
  rise(v,out,b,step){
    if(step%2)return;
    const king=v.B.findIndex(p=>p&&p.color==='w'&&p.type==='king'),to=king<0?out.at:king;
    const free=around(v,out.at,2).filter(j=>ground(v,j)&&!v.B[j]&&cheb(v,out.at,j)===2).sort((x,y)=>dist2(v,x,to)-dist2(v,y,to)||x-y);
    for(const j of free)if(b.rise.length<(b.rage?3:2)&&b.rise.every(k=>cheb(v,j,k)>1))b.rise.push(j);
  },
  // the reflections, left for right, of the pieces worth most, and the squares beside each
  twin(v,out,b,step){
    if(step%2===0)twin(v,out.at,b,b.rage?7:5);
  },
  // the Mummy's lines and his burst, in glass
  blades(v,out,b,step){ACTS.wraps(v,out,b,step);for(const m of b.marks)if(m.look==='wraps')m.look='blade';},
  burst(v,out,b,step){ACTS.sand(v,out,b,step);for(const m of b.marks)if(m.look==='sand')m.look='glass';},
  // the sand around him heaves for two turns, then bursts
  sand(v,out,b,step){
    if(step%2===0)mark(b,around(v,out.at,2).filter(j=>ground(v,j)),2,2,'sand');
  },
  // every other turn, a tentacle under each of the pieces worth most, not the same ones twice running: it takes two
  // turns to come up, time enough to step off with both
  arms(v,out,b,step){
    if(step%2)return;
    const list=foes(v).sort((x,y)=>(WORTH[v.B[y].type]||1)-(WORTH[v.B[x].type]||1)||x-y),n=Math.min(b.rage?3:2,list.length);
    for(let k=0;k<n;k++)mark(b,[list[(step/2*n+k)%list.length]],2,2,'arms');
  },
  // rows of the beach, two at a time from the water down; a rock shelters the two squares behind it
  wave(v,out,b,step){
    const shore=all(v).find(j=>!v.sea(j)&&j%v.C===Math.floor(v.C/2)),top=Math.floor(shore/v.C)+2*step;
    mark(b,all(v).filter(j=>{
      const r=Math.floor(j/v.C);
      return(r===top||r===top+1)&&ground(v,j)&&![1,2].some(k=>r-k>=0&&v.blocked(j-k*v.C)&&!v.sea(j-k*v.C));
    }),1,1,'wave');
  },
  // the cloud, and a lash through one half of it and then the other
  ink(v,out,b,step){
    b.ink=true;
    const c=out.at%v.C;
    mark(b,around(v,out.at,INK_REACH).filter(j=>ground(v,j)&&(step%2?j%v.C>=c:j%v.C<=c)),1,1,'lash');
  },
};

// whether the ink keeps the piece on `from` from hitting the monster on `at`
function inked(v,from,at){const t=v.B[at];return !!(t&&t.boss&&t.boss.ink&&cheb(v,from,at)>INK_REACH);}

const SemunBoss={KINDS,PALADIN_HIT,INK_REACH,make,copy,find,pattern,strike,plan,inked,around,twin};
if(typeof module!=='undefined'&&module.exports)module.exports=SemunBoss;
else root.SemunBoss=SemunBoss;
})(typeof globalThis!=='undefined'?globalThis:this);
