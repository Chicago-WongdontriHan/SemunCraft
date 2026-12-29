// ── CHAPTER 3: THE ENEMY PRESSES WHOEVER STANDS ON THE GOAL ──────────────────
// A stage with `toGoal` (CAMPAIGN_LEVELS) is held by standing on a mine or a spring, and one strong piece left there
// used to win it by itself: the enemy walked at the King, ran from every hit and stopped at the first target in reach
// (the user, 2026-12-29, agreed that they should go for the piece on the goal). While anyone of White's stands on a
// goal, Black's turn is this plan instead: a piece that can't hit them yet moves to where it can, or nearer to such a
// square, and nobody runs away. With no one there the stage's own enemy plays on (campaignAI).
// One plan for both games, like js/utils/boss-rules.js: js/engine.js and js/ai.js call it and each make the move their
// own way. `v` is the board as either game holds it: {C, R, B (pieces), blocked(i), range(i, type)}, where `range`
// reads B as it stands, so that a move can be tried on it and taken back.
(function(root){
'use strict';
const CARD=[[-1,0],[1,0],[0,-1],[0,1]],DIAG=[[-1,-1],[-1,1],[1,-1],[1,1]],ALL=[...CARD,...DIAG];
const JUMPS=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const DIRS={rook:CARD,bishop:DIAG,queen:ALL};
// the free squares a piece can move to
function steps(v,i){
  const type=v.B[i].type,r=Math.floor(i/v.C),c=i%v.C,out=[];
  const free=(a,b)=>a>=0&&b>=0&&a<v.R&&b<v.C&&!v.B[a*v.C+b]&&!v.blocked(a*v.C+b);
  if(type==='knight'){for(const[a,b]of JUMPS)if(free(r+a,c+b))out.push((r+a)*v.C+c+b);return out;}
  for(const[a,b]of DIRS[type]||ALL)for(let k=1;k<=(DIRS[type]?2:1)&&free(r+a*k,c+b*k);k++)out.push((r+a*k)*v.C+c+b*k);
  return out;
}
// what `f` finds with the piece at `from` standing on `to`
function tried(v,from,to,f){
  const p=v.B[from];v.B[from]=null;v.B[to]=p;
  const x=f();
  v.B[to]=null;v.B[from]=p;
  return x;
}
// who holds a goal: the weakest of White's pieces on one, or -1
function holder(v,squares){
  let at=-1;
  for(const[r,c]of squares||[]){const i=r*v.C+c,p=v.B[i];if(p&&p.color==='w'&&(at<0||p.hp<v.B[at].hp))at=i;}
  return at;
}
// undefined: nobody holds a goal; null: everyone stays; else the move {from, to}
function plan(v,squares,movers){
  const at=holder(v,squares);if(at<0)return undefined;
  const hits=i=>v.range(i,v.B[i].type).includes(at),far=i=>Math.max(Math.abs(Math.floor(i/v.C)-Math.floor(at/v.C)),Math.abs(i%v.C-at%v.C));
  const idle=movers.filter(i=>!hits(i));
  let best=null;
  for(const from of idle)for(const to of steps(v,from))
    if(tried(v,from,to,()=>hits(to))&&(!best||v.B[from].hp>v.B[best.from].hp))best={from,to};
  if(best)return best;
  // nobody can this turn: the move after which one more is enough, or else the one that ends nearest
  let least=Infinity;
  for(const from of idle)for(const to of steps(v,from)){
    const soon=tried(v,from,to,()=>steps(v,to).some(t=>tried(v,to,t,()=>hits(t)))),cost=far(to)+(soon?0:100);
    if((soon||far(to)<far(from))&&cost<least){least=cost;best={from,to};}
  }
  return best;
}
const SemunPress={plan,holder,steps};
if(typeof module!=='undefined'&&module.exports)module.exports=SemunPress;
else root.SemunPress=SemunPress;
})(typeof globalThis!=='undefined'?globalThis:this);
