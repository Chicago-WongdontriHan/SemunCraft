// ── THE LAST STAGE'S SECOND HALF ─────────────────────────────────────────────
// The Mirror Citadel (the user, 2026-12-29: "make the final stage feel really final"): `finale` on a level. The enemy
// King's fall doesn't win it. At the head of Black's next turn his mirror breaks: every piece of his shatters but the
// pawns, who were never his and come over to White, and he stands up himself, a monster (the `mirror` of
// js/utils/boss-rules.js). The stage is won when that one falls. `finale`: {at:[r,c], hp, lairs, friends (how many pawns
// White is joined by at least), gate:[[r,c]...] (where those who weren't on the board come in)}.
// One set of rules for both games: js/engine.js and js/utils/finale.js call it. That it has happened is `wave` (campaignWave
// in the browser) being 1, which Undo keeps already; such a level has no waves of its own.
//   The user again, the same day: "massive and very strong army and some gimmics and magic skills to fight against". So:
//   - while he is King he casts a spell every `every` turns (SPELLS, in turn): Glass Rain on three crowded places, a
//     Reflection, and Mirror Gates that a knight steps out of. The squares are marked beforehand, like a monster's. What
//     he has in store is on his piece, `p.magic`: {phase, wait, marks, rise}, so it ends with him.
//   - `walls: [setA, setB]` ([r,c] each) take turns standing, `wallTurns` of Black's turns each, in both halves. One
//     never rises under a piece.
(function(root){
'use strict';
const Boss=typeof module!=='undefined'&&module.exports?require('./boss-rules.js'):root.SemunBoss;
const SPELLS=[
  {id:'rain',name:'Glass Rain',tip:'Glass falls on the marked squares in 2 turns. Spread out, or step off.'},
  {id:'gates',name:'Mirror Gates',tip:'A knight steps out of each marked square next turn. Stand on one to keep it shut.'},
  {id:'twin',name:'Your Reflection',tip:'Glass breaks where your best pieces’ reflections stand, left for right. Keep off those squares.'},
];
const blackKing=B=>B.some(p=>p&&p.color==='b'&&p.type==='king');
const due=(lv,wave,B)=>!!(lv&&lv.finale)&&!wave&&!blackKing(B);
const begun=(lv,wave)=>!!(lv&&lv.finale)&&wave>0;
// whether the enemy's King is beaten for good, on any level
const kingBeaten=(lv,wave,B)=>lv.finale?wave>0&&!B.some(p=>p&&p.boss):!blackKing(B);

// ── the walls ──
// which set stands during Black's turn number `n` (0 for his first), and how many of White's turns are left before the
// other one rises
const wallSet=(f,n)=>Math.floor((n+1)/f.wallTurns)%2;
const wallsIn=(f,n)=>f.wallTurns-((n+1)%f.wallTurns)-1;
// what changes on the ground: [[square, true for up]]. `up(i)` says whether a wall stands there now
function walls(v,f,n,up){
  if(!f.walls)return[];
  const now=wallSet(f,n),at=k=>f.walls[k].map(([r,c])=>r*v.C+c),stand=new Set(at(now)),out=[];
  for(const i of at(1-now))if(!stand.has(i)&&up(i))out.push([i,false]);
  for(const i of stand)if(!up(i)&&!v.B[i])out.push([i,true]);
  return out;
}

// ── his spells ──
const kingAt=B=>B.findIndex(p=>p&&p.color==='b'&&p.type==='king');
const copyMagic=m=>Object.assign({},m,{marks:m.marks.map(x=>Object.assign({},x,{tiles:x.tiles.slice()})),rise:m.rise.slice()});
// the marks that come due, as a monster's: {struck, hits}
function strike(v,k){const m=v.B[k].magic;return m?Boss.strike(v,k,m):{struck:[],hits:[]};}
// then the gates open, and every few turns the next spell is cast. {came: [squares], cast: the spell, or null}
function cast(v,k,f,fresh){
  const p=v.B[k],m=p.magic||(p.magic={phase:0,wait:f.first||1,marks:[],rise:[]}),out={came:[],cast:null};
  for(const j of m.rise)if(!v.B[j]&&!v.blocked(j)){v.B[j]=fresh();out.came.push(j);}
  m.rise=[];
  if(--m.wait>0)return out;
  const sp=SPELLS[m.phase],worst=p.hp*2<=p.maxHp;
  if(sp.id==='rain'){
    // the 3x3 places with the most of White's on them, no two overlapping
    const spots=[];
    for(let r=1;r<v.R-1;r++)for(let c=1;c<v.C-1;c++){
      const i=r*v.C+c,tiles=[i,...Boss.around(v,i,1)].filter(j=>!v.blocked(j));
      const worth=tiles.reduce((n,j)=>n+(v.B[j]&&v.B[j].color==='w'?(v.B[j].type==='pawn'?1:3):0),0);
      if(worth)spots.push({r,c,i,tiles,worth});
    }
    spots.sort((x,y)=>y.worth-x.worth||x.i-y.i);
    const got=[];
    for(const s of spots)if(got.length<(f.rain||1)+(worst?1:0)&&got.every(g=>Math.max(Math.abs(g.r-s.r),Math.abs(g.c-s.c))>2))got.push(s);
    for(const s of got)m.marks.push({tiles:s.tiles.sort((x,y)=>x-y),turns:2,dmg:1,look:'glass'});
  }else if(sp.id==='gates'){
    for(const[r,c]of f.gates||[]){const j=r*v.C+c;if(m.rise.length<(f.gateN||2)+(worst?1:0)&&!v.B[j]&&!v.blocked(j))m.rise.push(j);}
  }else Boss.twin(v,k,m,(f.twin||3)+(worst?1:0));
  m.phase=(m.phase+1)%SPELLS.length;m.wait=f.every;
  out.cast=sp;
  return out;
}

// ── the mirror breaks ──
// breaks the mirror on the board `v` ({C, R, B, blocked}); fresh() is a new pawn of White's.
// {shattered: [squares], turned: [squares of his pawns, now White's], came: [squares], at: where he stands}
function shatter(v,finale,fresh){
  const B=v.B,out={shattered:[],turned:[],came:[],at:-1};
  B.forEach((p,i)=>{
    if(!p||p.color!=='b')return;
    if(p.type!=='pawn'){B[i]=null;out.shattered.push(i);return;}
    p.color='w';delete p.order;delete p.rolled;delete p.delay;
    out.turned.push(i);
  });
  const nearest=(r,c)=>{
    let to=-1;const far=j=>(Math.floor(j/v.C)-r)**2+(j%v.C-c)**2;
    for(let j=0;j<B.length;j++)if(!B[j]&&!v.blocked(j)&&(to<0||far(j)<far(to)))to=j;
    return to;
  };
  out.at=nearest(finale.at[0],finale.at[1]);
  B[out.at]=Boss.make({type:'mirror',hp:finale.hp,lairs:finale.lairs},v.C);
  for(const[r,c]of finale.gate||[]){
    if(out.turned.length+out.came.length>=(finale.friends||0))break;
    const to=nearest(r,c);if(to<0)break;
    B[to]=fresh();out.came.push(to);
  }
  return out;
}
// no lock may stay on a piece that is gone or has come over
function clean(targets,B){for(const i in targets)if(!B[i]||!B[targets[i]]||B[i].color===B[targets[i]].color)delete targets[i];}

const SemunFinale={SPELLS,wallSet,wallsIn,walls,kingAt,copyMagic,strike,cast,due,begun,kingBeaten,shatter,clean};
if(typeof module!=='undefined'&&module.exports)module.exports=SemunFinale;
else root.SemunFinale=SemunFinale;
})(typeof globalThis!=='undefined'?globalThis:this);
