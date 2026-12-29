// ── PIP'S POWERS: HOW A HERO STRIKES ─────────────────────────────────────────
// The Powers of the campaign's skill tree (the user, 2026-12-29: "attack with splash damage on horizontal/vertical
// adjacent tiles of the target ... or smash attack that pushes the target or diagonally piercing two range or swapping
// attackable tiles ... or teleporting to any tile within sight"). They are flags on a hero's `hero` (withSkills in
// js/utils/skills.js), and what changes in play is on the piece itself: `cross` (the straight stance) and `blinked`
// (the turn of the last Blink).
// One set of rules for both games, like js/utils/boss-rules.js: js/engine.js (heroBlow, heroShoves) and
// js/utils/hero-moves.js (the browser) call it, and each deal the damage and end the level their own way.
// `v` is the board as either game holds it: {C, R, B (pieces), blocked(i), sea(i)} (bossView).
(function(root){
'use strict';
const ALL=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const SIGHT=2;                     // as far as any pawn sees
const BLINK_REST=5,QUICK_REST=3;   // how many turns after one Blink the next is ready
const WHIRL_REST=4,WHIRL_HIT=2;    // the Whirlwind, which only the stage of the swarm gives him (`hero.whirl`)
const at=(v,r,c)=>r<0||c<0||r>=v.R||c>=v.C?-1:r*v.C+c;
const wall=(v,i)=>v.blocked(i)&&!v.sea(i);   // shots fly over the open sea
const reach=h=>h.far?3:h.pierce?2:1;

// the squares the hero on i can hit: diagonally, straight in the other stance, all round as a Captain; farther with
// Piercing Thrust, through anyone in the way but not through an obstacle
function range(v,i){
  const p=v.B[i],h=p.hero,r=Math.floor(i/v.C),c=i%v.C,out=[];
  const dirs=ALL.filter(([dr,dc])=>h.captain||(!dr||!dc)===!!p.cross);
  for(const[dr,dc]of dirs)for(let k=1;k<=reach(h);k++){
    const j=at(v,r+dr*k,c+dc*k);
    if(j<0||(k>1&&wall(v,j)))break;
    out.push(j);
    if(wall(v,j))break;
  }
  return out;
}
// the squares besides the target that a blow from `from` at `to` lands on as well, 1 damage each to an enemy there:
// the rest of the line with Piercing Thrust, and the four squares straight beside the target with Wide Swing
function also(v,from,to){
  const h=v.B[from].hero,out=[],add=j=>{if(j>=0&&j!==to&&j!==from&&!out.includes(j))out.push(j);};
  const r=Math.floor(from/v.C),c=from%v.C,tr=Math.floor(to/v.C),tc=to%v.C,dr=Math.sign(tr-r),dc=Math.sign(tc-c);
  if(h.pierce)for(let k=1;k<=reach(h);k++){
    const j=at(v,r+dr*k,c+dc*k);
    if(j<0||wall(v,j))break;
    add(j);
  }
  if(h.cleave)for(const[x,y]of [[-1,0],[0,-1],[0,1],[1,0]])add(at(v,tr+x,tc+y));
  return out;
}
// where Smash sends the piece on `to`: {to: the next square straight away from the hero, or -1 if it can't go there,
// into: whoever stands on that square, or -1}. A monster never budges (null).
function shove(v,from,to){
  if(!v.B[to]||v.B[to].boss)return null;
  const r=Math.floor(from/v.C),c=from%v.C,tr=Math.floor(to/v.C),tc=to%v.C;
  const j=at(v,tr+Math.sign(tr-r),tc+Math.sign(tc-c));
  if(j<0||v.blocked(j))return {to:-1,into:-1};
  return v.B[j]?{to:-1,into:j}:{to:j,into:-1};
}
// turns until the hero can Blink again (0: ready), on his side's own count of turns
function blinkWait(p,turn){
  if(!p||!p.hero||!p.hero.blink)return Infinity;
  return p.blinked===undefined?0:Math.max(0,p.blinked+(p.hero.quick?QUICK_REST:BLINK_REST)-turn);
}
// the squares he can Blink to: any free one within his own sight, over whatever is in the way, but not a bush, which
// nobody sees into; with Trade Places also any square a friend stands on. (Anywhere his whole side sees was tried: he stood beside the enemy King by turn 3, and won
// the last stages in 4 turns; so did a Blink he could strike on.)
function blinkTo(v,i,bush){
  const out=[],r=Math.floor(i/v.C),c=i%v.C,p=v.B[i],free=j=>!v.B[j]||(p.hero.swap&&j!==i&&v.B[j].color===p.color);
  for(let dr=-SIGHT;dr<=SIGHT;dr++)for(let dc=-SIGHT;dc<=SIGHT;dc++){
    const j=at(v,r+dr,c+dc);
    if(j>=0&&free(j)&&!v.blocked(j)&&(v.B[j]||!bush(j)))out.push(j);
  }
  return out;
}

// The Whirlwind (the user, 2026-12-29: a "special ability given just for that stage"): WHIRL_HIT damage to every enemy
// within his sight, over walls, and 1 Health back for each that falls. Turns until it is ready, and the squares it covers
function whirlWait(p,turn){
  if(!p||!p.hero||!p.hero.whirl)return Infinity;
  return p.whirled===undefined?0:Math.max(0,p.whirled+WHIRL_REST-turn);
}
function whirlOver(v,i){
  const out=[],r=Math.floor(i/v.C),c=i%v.C;
  for(let dr=-SIGHT;dr<=SIGHT;dr++)for(let dc=-SIGHT;dc<=SIGHT;dc++){const j=at(v,r+dr,c+dc);if(j>=0&&j!==i)out.push(j);}
  return out;
}

const SemunHero={range,also,shove,blinkWait,blinkTo,whirlWait,whirlOver,BLINK_REST,QUICK_REST,WHIRL_REST,WHIRL_HIT};
if(typeof module!=='undefined'&&module.exports)module.exports=SemunHero;
else root.SemunHero=SemunHero;
})(typeof globalThis!=='undefined'?globalThis:this);
