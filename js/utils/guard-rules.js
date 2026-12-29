// ── THE CAMP'S GUARDS, AND THE GOLD THEY GUARD ───────────────────────────────
// A campaign stage with `loot:[r,c]` (the user, 2026-12-29, agreed: Pip "slips into the enemy camp for the King's Gold"):
// Pip fetches the Gold on that square and carries it to one of the level's `squares` (winType 'steal'). Until he has it
// the guards walk their `beat`, squares listed on the level's black pieces, one step each on every turn of Black's, all at
// once; whoever has a White piece in reach stands and fires instead, and one without a beat stays where he is. The moment
// Pip holds the Gold the camp wakes: everyone comes for him, as a swarm does (js/utils/swarm-rules.js).
// One set of rules for both games: guardTurn in js/engine.js and guardAct in js/utils/guards.js call it. `v` is the board as
// either game holds it (bossView); a guard's state is plain data on its piece: `beat` (squares) and `step`.
(function(root){
'use strict';
const Swarm=typeof module!=='undefined'&&module.exports?require('./swarm-rules.js'):root.SemunSwarm;
const holder=B=>B.findIndex(p=>p&&p.color==='w'&&p.loot);
// a level's black piece gets its beat
function make(p,pd,C){if(pd.beat){p.beat=pd.beat.map(([r,c])=>r*C+c);p.step=Math.max(0,p.beat.indexOf(pd.r*C+pd.c));}}
// a guard's next square, or -1
function ahead(p){return p.beat?p.beat[(p.step+1)%p.beat.length]:-1;}
// Black's turn: {took: the square where Pip has just picked the Gold up, or -1, moves: [{from, to}]}
function turn(v,loot,range,dests){
  const B=v.B,at=loot[0]*v.C+loot[1];
  let took=-1;
  if(holder(B)<0&&B[at]&&B[at].color==='w'&&B[at].hero){B[at].loot=true;took=at;}
  if(holder(B)>=0)return {took,moves:Swarm.march(v,range,dests)};
  const moves=[];
  for(const i of B.map((p,i)=>i).filter(i=>B[i]&&B[i].color==='b'&&B[i].beat)){
    const p=B[i],to=ahead(p);
    if(range(i).some(j=>B[j]&&B[j].color==='w')||B[to]||v.blocked(to))continue;   // fires, or waits for the way to clear
    B[i]=null;B[to]=p;p.step=(p.step+1)%p.beat.length;p.rolled=true;
    if(p.type==='pawn')p.firstMove=false;
    moves.push({from:i,to});
  }
  return {took,moves};
}

const SemunGuards={make,ahead,holder,turn};
if(typeof module!=='undefined'&&module.exports)module.exports=SemunGuards;
else root.SemunGuards=SemunGuards;
})(typeof globalThis!=='undefined'?globalThis:this);
