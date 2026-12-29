// ── THE SWARM ────────────────────────────────────────────────────────────────
// A campaign stage with `swarm:true` (the user, 2026-12-29: "a stage that only the hero fights against incoming army
// swarm"): on Black's turn the whole crowd comes on at once, where any other enemy moves one piece. Whoever has a White
// piece in reach stands and fires; everyone else takes the move that brings him into reach, or else nearest, and holds
// his fire that turn, as any piece that moves does (`rolled`). A wave due that turn comes in as well (level.waves).
// One set of rules for both games: swarmTurn in js/engine.js and swarmAct in js/utils/swarm.js call it.
// `v` is the board as either game holds it (bossView); `range(i)` and `dests(i)` are the game's own.
(function(root){
'use strict';
// moves them on v.B and returns the moves, [{from, to}], in the order they were made: the nearest go first
function march(v,range,dests){
  const B=v.B,moves=[],mine=[];
  B.forEach((p,i)=>{if(p&&p.color==='w')mine.push(i);});
  const far=i=>Math.min(...mine.map(j=>(Math.floor(i/v.C)-Math.floor(j/v.C))**2+(i%v.C-j%v.C)**2));
  const aims=i=>range(i).some(j=>B[j]&&B[j].color==='w');
  const crowd=B.map((p,i)=>i).filter(i=>B[i]&&B[i].color==='b').map(i=>[far(i),i]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  for(const[d,i]of crowd){
    if(aims(i))continue;
    const p=B[i];
    let to=-1,best=d;                       // only ever closer, unless he can strike from there
    for(const j of [...dests(i)].sort((a,b)=>a-b)){
      B[i]=null;B[j]=p;
      const score=aims(j)?far(j)-1000:far(j);
      B[j]=null;B[i]=p;
      if(score<best){best=score;to=j;}
    }
    if(to<0)continue;
    B[i]=null;B[to]=p;p.rolled=true;
    if(p.type==='pawn')p.firstMove=false;
    moves.push({from:i,to});
  }
  return moves;
}

const SemunSwarm={march};
if(typeof module!=='undefined'&&module.exports)module.exports=SemunSwarm;
else root.SemunSwarm=SemunSwarm;
})(typeof globalThis!=='undefined'?globalThis:this);
