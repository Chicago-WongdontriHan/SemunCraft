// ── MOVEMENT HELPERS ─────────────────────────────────────────────────────────

// The Mage's fire trajectories: from its square, one step orthogonal then two more continuing in the
// same diagonal direction — 8 lines of 3 tiles each (a line that runs off the board is dropped whole).
// mageRange in engine.js mirrors this; sangDamage in js/combat.js is what actually burns a line down.
function sangTrajectories(i){
  const r=ROW(i),c=COL(i),out=[];
  [[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr,dc])=>{
    const diagPair=dr!==0?[[dr,-1],[dr,1]]:[[-1,dc],[1,dc]];
    diagPair.forEach(([ddr,ddc])=>{
      // the board's edge trims a line short rather than dropping it whole — the first, orthogonal
      // step has to land on the board, but the two diagonal steps after it may run out early
      const r1=r+dr,c1=c+dc;if(!inB(r1,c1))return;
      const line=[idx(r1,c1)];
      const r2=r1+ddr,c2=c1+ddc;if(!inB(r2,c2)){out.push(line);return;}
      line.push(idx(r2,c2));
      const r3=r2+ddr,c3=c2+ddc;if(inB(r3,c3))line.push(idx(r3,c3));
      out.push(line);
    });
  });
  return out;
}
// every tile any of the Mage's trajectories reaches (over pieces and obstacles alike) — used wherever
// something just needs to know "is this within the Mage's strike," not which line it belongs to
function mageRange(i){
  const out=new Set();
  sangTrajectories(i).forEach(line=>line.forEach(j=>out.add(j)));
  return [...out];
}
// the one trajectory out of the Mage's eight that reaches this tile, or null if none does (a tile the
// first step of two branches share picks the first line listed, arbitrarily but the same way every time)
function sangLineFor(i,target){
  return sangTrajectories(i).find(line=>line.includes(target))||null;
}

function queenRange(i){
  const lJumps=new Set(kJumps(i));
  return range2(i).filter(j=>!lJumps.has(j));
}

// a pawn, helmeted or not, strikes only the four squares diagonally beside it (2026-12-27), though it still
// moves and merges in all 8 directions (pawnRange in js/engine.js)
function pawnRange(i){
  if(pieces[i]&&pieces[i].hero)return SemunHero.range(bossView(),i);   // where his skills reach (js/utils/hero-rules.js)
  return adj8(i).filter(j=>ROW(j)!==ROW(i)&&COL(j)!==COL(i));
}
// the enemies a player sees straight beside the pawn on i, ahead, behind or to a side, which it can't strike:
// the board marks them (pawnBlockMark in js/render.js) and a tap on one says why (handleClick in js/actions.js)
function pawnBlocked(i){
  const p=pieces[i];
  if(!p||p.type!=='pawn')return [];
  const hits=p.hero?pawnRange(i):null;
  return adj8(i).filter(j=>(hits?!hits.includes(j):ROW(j)===ROW(i)||COL(j)===COL(i))&&isFoe(pieces[j],p.color)&&squareSeen(j)&&!isConcealedFrom(j,p.color));
}
const heroBlockedMsg=p=>'Pip can’t hit it: he strikes '+(p.cross?'straight':'diagonally')+' now'+(p.hero.stance?'. Switch his stance first':'');
const PAWN_BLOCKED_MSG='This pawn can’t hit it: pawns attack only diagonally';
// the free square beside a pawn from which it could strike `goal`, or -1: how the built-in AIs bring a pawn
// to bear, since a step straight at an enemy leaves it with nothing to hit (pawnStrikeStep in js/engine.js)
function pawnStrikeStep(i,goal){
  const j=adj8(i).find(k=>!pieces[k]&&!isTileBlocked(k)&&pawnRange(k).includes(goal));
  return j===undefined?-1:j;
}

// every square the piece on i can fire at: computeActions (js/combat.js) picks its target from these, and
// right-click aiming (js/render.js) and the tutorial's scarecrow boards (js/tutorial.js) mark them
function fireRange(i){
  const t=pieces[i]&&pieces[i].type;
  if(pieces[i]&&pieces[i].boss)return [];   // a monster strikes only what it marked (bossAct in js/utils/boss.js)
  return t==='queen'?queenRange(i):t==='mage'?mageRange(i):t==='siege'?siegeRange(i):t==='rook'?rookRange(i)
    :t==='guardian'?guardianRange(i):(t==='knight'||t==='paladin')?kJumps(i):t==='bishop'?bishopRange(i):t==='pawn'?pawnRange(i):adj8(i);
}

function isTileBlocked(i){
  const t=tileData[i];if(!t)return false;
  if(t==='sandstone-spawner'||t==='sea')return true;
  const th=THEMES[mapTheme];if(!th)return false;
  const info=th.tiles[t];
  return !!(info&&info.block);
}

// the open sea of a campaign stage (`sea` tiles): nothing walks on it, but shots fly over it, and the Kraken is in it
function stopsShot(i){return tileData[i]!=='sea'&&isTileBlocked(i);}

// Undergrowth (jungle): whatever stands in it is hidden from a side, even a piece right next to it. From a
// person (playedByHand) it stays hidden for as long as it stands there, whatever it does (the user, 2026-12-28): no
// piece of theirs fires at it by itself, but any can be aimed at the bush by hand, whoever is or isn't in it (bushAims).
// An AI aims for itself, so for its side a piece gives itself away by fighting from there — attacking out of cover, or taking a hit while in it, reveals it from
// that turn on, for as long as it stays on that same square (exposedAt, stamped in applyActions /
// runOrders and stale-checked in turnUpkeep). Moving to a different tile judges it fresh there: hidden
// again if that tile is undergrowth too, plainly visible otherwise. Unlike fog this holds for both
// sides, and with Map Cheat on too.
function inCover(i,color){
  if(tileData[i]!=='undergrowth')return false;
  const p=pieces[i];
  if(p&&sameTeam(p.color,color))return false;
  if(scryLit(i,color))return false;   // a bishop's scry sees into the undergrowth too
  return !(p&&p.exposedAt===i&&!playedByHand(color));
}
// the sides people play: yours, both online, and in the training ground whichever the AI hasn't taken
function playedByHand(color){
  if(watchOnly())return false;
  if(trainingMode)return !(typeof trainAI!=='undefined'&&trainAI&&trainAI[color]);
  return pvpActive||color===myColor();
}
// the bushes in its range the piece on i can be aimed at by hand: any its player can't see into, empty or not,
// so the red mark itself gives nothing away. The aim is good for one volley (dropBushAims). (bushAims in js/engine.js)
function bushAims(i){
  const p=pieces[i];
  if(!p||!playedByHand(p.color)||!tileData.includes('undergrowth'))return [];
  const fogged=p.type!=='mage'&&p.color===myColor()&&!mapCheat;
  return fireRange(i).filter(j=>inCover(j,p.color)&&(!fogged||isTileVisible(j)));
}
function dropBushAims(color){
  if(!playedByHand(color))return;
  const t=sideTargets(color);
  for(const i in t)if(tileData[t[i]]==='undergrowth'&&!(pieces[t[i]]&&pieces[t[i]].color===color))delete t[i];
}
// could the piece on i walk into bush j, for all its player knows? Whoever hides there is left out of it.
function bushWalkable(i,j){
  const was=pieces[j];pieces[j]=null;
  const ok=getDragDests(i).move.has(j);
  pieces[j]=was;
  return ok;
}
// what the piece on i would do at a bush it can be aimed at (bushAims), for all its player knows: walk in, or attack where
// it can't, or where a figure shows (hiddenFromView). The mark must not tell an empty bush from one with somebody unseen
function bushGuide(i,j){return bushWalkable(i,j)&&!(pieces[j]&&!hiddenFromView(j,pieces[i].color))?'move':'attack';}
// an enemy of `color` hidden in undergrowth: it can't be seen, targeted or attacked, though it can attack out
function isConcealedFrom(i,color){
  const p=pieces[i];
  return isFoe(p,color)&&inCover(i,color);
}

// the Kraken's ink: a piece more than 2 squares away can't aim at it (js/utils/boss-rules.js)
function inkHides(i,j){return !!(pieces[j]&&pieces[j].boss)&&SemunBoss.inked(bossView(),i,j);}

// such an enemy isn't drawn at all, Map Cheat or not, until it fights from its bush or is hit in it: from then on it
// shows half-transparent for as long as it stays on that square (the user, 2026-12-28). Seen so, it is still in
// cover: nothing fires at it by itself. Where nobody is playing against it (AI vs AI, the training ground, an observer), always faint.
function hiddenFromView(i,color){
  return isConcealedFrom(i,color)&&pieces[i].exposedAt!==i&&!watchOnly()&&!trainingMode;
}

function pieceSpeed(p){
  if(!p)return 1;
  if(p.type==='bishop')return 2;
  return 1;
}

// ── DRAG DESTINATIONS ────────────────────────────────────────────────────────
function getDragDests(i){
  const p=pieces[i]; if(!p)return{move:new Set(),merge:new Set(),attack:new Set(),heal:new Set()};
  const move=new Set(),merge=new Set(),attack=new Set(),heal=new Set();
  if(p.type==='pawn'){
    // a fortified pawn merges only with a pawn, into a Rook: its helmet was paid for (mergeResultType)
    const strikes=pawnRange(i);
    adj8(i).forEach(j=>{const t=pieces[j];if(!t)move.add(j);else if(t.color===p.color){if(mergeResultType(p,t))merge.add(j);}else if(isFoe(t,p.color)&&strikes.includes(j))attack.add(j);});
    if(p.hero)strikes.forEach(j=>{if(isFoe(pieces[j],p.color))attack.add(j);});   // Piercing Thrust reaches past the squares beside him
    // first move: allow a 2-tile push, dead ahead (toward enemy king side) or sideways along its own rank
    if(chessMoves()){move.clear();chessPawnMoves(i).forEach(j=>move.add(j));}
    else if(p.firstMove){
      // "forward" = toward the opposite side of the board relative to pawn color
      // white pawns start near the bottom, so forward is -1 row (up)
      // black pawns start near the top, so forward is +1 row (down)
      const fwd=pawnForward(p.color),r=ROW(i),c=COL(i);
      const twoStep=(dr,dc)=>{
        const r1=r+dr,c1=c+dc,r2=r+dr*2,c2=c+dc*2;
        if(!inB(r1,c1)||!inB(r2,c2))return;
        const mid=idx(r1,c1),far=idx(r2,c2);
        if(!pieces[mid]&&!isTileBlocked(mid)&&!pieces[far]&&!isTileBlocked(far))move.add(far);
      };
      twoStep(fwd,0);twoStep(0,-1);twoStep(0,1);
    }
  }else if(p.type==='knight'){
    kJumps(i).forEach(j=>{
      const t=pieces[j];
      if(isTileBlocked(j)&&!t)return; // cannot land on blocked tile
      if(!t)move.add(j);else if(isFoe(t,p.color))attack.add(j);
    });
    // merge: adjacent AND L-jump locations (knight teleports to merge without spending turn)
    const mergeRange=new Set([...adj8(i),...kJumps(i)]);
    // knight+rook (Guardian) merges only adjacent, like every other pair — the L-jump reach here is only for pawn/knight/bishop, which teleport to merge without spending the turn
    mergeRange.forEach(j=>{const t=pieces[j];if(t&&t.color===p.color&&t.type!=='rook'&&mergeResultType(p,t))merge.add(j);});
    adj8(i).forEach(j=>{const t=pieces[j];if(t&&t.color===p.color&&t.type==='rook'&&mergeResultType(p,t))merge.add(j);});
  }else if(p.type==='paladin'){
    // an L-jump, exactly like the knight it was — but its strike always finishes the kill, and it
    // steps onto the square that clears (applyActions in js/combat.js); it merges with nothing further
    kJumps(i).forEach(j=>{
      const t=pieces[j];
      if(isTileBlocked(j)&&!t)return;
      if(!t)move.add(j);else if(isFoe(t,p.color))attack.add(j);
    });
  }else if(p.type==='bishop'){
    const hasMana=(p.mana||0)>0;
    // diagonal, sliding (blocked by obstacles/pieces): it moves up to 2 squares, and attacks and heals up to 3
    const reach=BISHOP_REACH;
    [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([dr,dc])=>{
      for(let far=slideReach(p),s=1;s<=Math.max(reach,far);s++){
        const nr=ROW(i)+dr*s,nc=COL(i)+dc*s;if(!inB(nr,nc))break;
        const j=idx(nr,nc);
        if(stopsShot(j))break;
        const t=pieces[j];
        if(isTileBlocked(j)||beyondSight(p,s,j))far=0;   // no step past the dark, though a shot may be
        if(!t){if(s<=far)move.add(j);else if(s>=reach)break;}else{if(s>reach)break;if(isFoe(t,p.color))attack.add(j);else if(hasMana&&t.color===p.color&&t.hp<t.maxHp)heal.add(j);break;}
      }
    });
    // bishop can merge with adjacent knight (bishop dragged to knight), and with an adjacent rook into a
    // Mage when its side holds the Elixir for it
    adj8(i).forEach(j=>{
      const t=pieces[j];
      if(t&&t.color===p.color&&mergeResultType(p,t))merge.add(j);
    });
  }else if(p.type==='rook'){
    // move: up to 2 steps cardinally, sliding (the whole line on a chessMoves level)
    [[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr,dc])=>{
      for(let s=1;s<=slideReach(p);s++){
        const nr=ROW(i)+dr*s,nc=COL(i)+dc*s;if(!inB(nr,nc))break;
        const j=idx(nr,nc);if(isTileBlocked(j)||beyondSight(p,s,j))break;
        const t=pieces[j];if(!t)move.add(j);else break;
      }
    });
    // merge with adjacent friendly rook → siege, or with an adjacent bishop → Mage (for its Elixir)
    adj8(i).filter(j=>pieces[j]&&pieces[j].color===p.color&&mergeResultType(p,pieces[j])).forEach(j=>merge.add(j));
    rookRange(i).filter(j=>isFoe(pieces[j],p.color)).forEach(j=>attack.add(j));
  }else if(p.type==='guardian'){
    // move: up to 2 steps cardinally, sliding, exactly like a Rook
    [[-1,0],[1,0],[0,-1],[0,1]].forEach(([dr,dc])=>{
      for(let s=1;s<=2;s++){
        const nr=ROW(i)+dr*s,nc=COL(i)+dc*s;if(!inB(nr,nc))break;
        const j=idx(nr,nc);if(isTileBlocked(j))break;
        const t=pieces[j];if(!t)move.add(j);else break;
      }
    });
    // attack: anywhere either a Rook or a Knight could reach from here — the union guardianRange draws
    guardianRange(i).filter(j=>isFoe(pieces[j],p.color)).forEach(j=>attack.add(j));
  }else if(p.type==='siege'){
    // siege: CANNOT move, attacks 2 dmg, range 4 piercing
    siegeRange(i).filter(j=>isFoe(pieces[j],p.color)).forEach(j=>attack.add(j));
    // right-click to unsiege (handled in handleRightClick)
  }else if(p.type==='mage'){
    // the Mage moves like a bishop, up to 2 diagonally (sliding, blocked by pieces and obstacles), and
    // strikes any enemy within 3 — over pieces and obstacles; it merges with nothing
    [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([dr,dc])=>{
      for(let s=1;s<=2;s++){
        const nr=ROW(i)+dr*s,nc=COL(i)+dc*s;if(!inB(nr,nc))break;
        const j=idx(nr,nc);if(isTileBlocked(j))break;
        if(!pieces[j])move.add(j);else break;
      }
    });
    // attackable: any tile on one of its lines that holds an enemy, on whichever line it falls on
    sangTrajectories(i).forEach(line=>line.forEach(j=>{if(isFoe(pieces[j],p.color))attack.add(j);}));
  }else if(p.type==='queen'){
    // queen moves up to 2 in any direction (sliding, blocked by pieces+obstacles)
    [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]].forEach(([dr,dc])=>{
      for(let s=1;s<=slideReach(p);s++){
        const nr=ROW(i)+dr*s,nc=COL(i)+dc*s;if(!inB(nr,nc))break;
        const j=idx(nr,nc);if(isTileBlocked(j)||beyondSight(p,s,j))break;
        const t=pieces[j];if(!t)move.add(j);else break;
      }
    });
    // attack: same range as its auto-attack (2 squares in any of the 8 directions, not blocked)
    queenRange(i).filter(j=>isFoe(pieces[j],p.color)).forEach(j=>attack.add(j));
  }else if(p.type==='king'){
    adj8(i).forEach(j=>{
      const t=pieces[j];
      if(!t&&!isTileBlocked(j))move.add(j);
      else if(isFoe(t,p.color))attack.add(j);
      // king can also attack adjacent neutral animals
      else if(!t&&animals.some(na=>{
        const ar=Math.round(na.y-0.5),ac=Math.round(na.x-0.5);
        return inB(ar,ac)&&idx(ar,ac)===j;
      }))attack.add(j);
    });
    castleMoves(i).forEach(j=>move.add(j));   // js/utils/chess-moves.js
  }
  // where nothing merges, a wounded knight beside a bishop is there to heal, not refused as a merge
  if(campaignLevel&&campaignLevel.noMerge)for(const j of heal)merge.delete(j);
  // remove blocked tiles from move destinations
  for(const j of [...move]){if(isTileBlocked(j)||neutralPieces[j+''])move.delete(j);}
  // fog of war: can't attack or heal targets on non-visible tiles (applies to the local player's pieces
  // only) — isTileVisible already treats a Mage's own fire trajectory as lit
  if(p.color===myColor()&&!mapCheat){
    for(const j of [...attack]){if(!isTileVisible(j))attack.delete(j);}
    for(const j of [...heal]){if(!isTileVisible(j))heal.delete(j);}
  }else if(aiSightLimited(p.color)){   // and the AI's, whatever Map Cheat says (aiSightLimited in js/state.js)
    for(const j of [...attack]){if(!visibleTo(j,p.color))attack.delete(j);}
    for(const j of [...heal]){if(!visibleTo(j,p.color))heal.delete(j);}
  }
  // undergrowth: an enemy hidden in cover can't be attacked (for both sides) — except by a delayed
  // order arriving on its very square, which discovers it regardless; rawAttack keeps those in
  // (runOrders in js/game.js), while attack itself stays filtered for everything else
  if(p.landed||p.marched){move.clear();merge.clear();}   // it came in by order this turn: no second move (runOrders)
  for(const j of [...merge])if(pieces[j].landed)merge.delete(j);   // nor does anyone merge into it: the new piece could go on this very turn
  const rawAttack=new Set(attack);
  for(const j of [...attack]){if(isConcealedFrom(j,p.color)||inkHides(i,j))attack.delete(j);}
  if(marching(p.color)){merge.clear();attack.clear();heal.clear();}   // Double March: only a second move is left (js/utils/double-march.js)
  return{move,merge,attack,heal,rawAttack};
}

// ── MOVE ORDERS ──────────────────────────────────────────────────────────────
// Simple path: step from `from` toward `to` avoiding own pieces (1 step)

function stepToward(from,to,color){
  if(from===to)return -1;
  const visited=new Set([from]);
  const queue=[[from,[]]];
  while(queue.length){
    const[cur,path]=queue.shift();
    const neighbors=adj8(cur);
    for(const n of neighbors){
      if(visited.has(n))continue;
      visited.add(n);
      if(isTileBlocked(n)&&n!==to)continue; // can't pass through obstacles
      if(neutralPieces[n+'']&&n!==to)continue; // blocked by neutral animal
      const p=pieces[n];
      if(p&&p.color===color&&n!==to)continue;
      const newPath=[...path,n];
      if(n===to)return newPath[0];
      queue.push([n,newPath]);
    }
  }
  return -1;
}

// BFS step toward target using only cardinal directions (for rooks)
function stepTowardCardinal(from,to,color){
  if(from===to)return -1;
  const visited=new Set([from]);
  const queue=[[from,[]]];
  const dirs=[[-1,0],[1,0],[0,-1],[0,1]];
  while(queue.length){
    const[cur,path]=queue.shift();
    const r=ROW(cur),c=COL(cur);
    for(const [dr,dc] of dirs){
      const nr=r+dr,nc=c+dc;if(!inB(nr,nc))continue;
      const n=idx(nr,nc);
      if(visited.has(n))continue;
      visited.add(n);
      if(isTileBlocked(n)&&n!==to)continue;
      if(neutralPieces[n+'']&&n!==to)continue;
      const p=pieces[n];
      if(p&&p.color===color&&n!==to)continue;
      const newPath=[...path,n];
      if(n===to)return newPath[0];
      queue.push([n,newPath]);
    }
  }
  return -1;
}

// BFS step toward target using only diagonal directions (for bishops)
function stepTowardDiagonal(from,to,color){
  if(from===to)return -1;
  const visited=new Set([from]);
  const queue=[[from,[]]];
  const dirs=[[-1,-1],[-1,1],[1,-1],[1,1]];
  while(queue.length){
    const[cur,path]=queue.shift();
    const r=ROW(cur),c=COL(cur);
    for(const [dr,dc] of dirs){
      const nr=r+dr,nc=c+dc;if(!inB(nr,nc))continue;
      const n=idx(nr,nc);
      if(visited.has(n))continue;
      visited.add(n);
      if(isTileBlocked(n)&&n!==to)continue;
      if(neutralPieces[n+'']&&n!==to)continue;
      const p=pieces[n];
      if(p&&p.color===color&&n!==to)continue;
      const newPath=[...path,n];
      if(n===to)return newPath[0];
      queue.push([n,newPath]);
    }
  }
  return -1;
}

function getPath(from,to,color){
  if(from===to)return[];
  const visited=new Set([from]);
  const queue=[[from,[]]];
  while(queue.length){
    const[cur,path]=queue.shift();
    const neighbors=adj8(cur);
    for(const n of neighbors){
      if(visited.has(n))continue;
      visited.add(n);
      if(isTileBlocked(n)&&n!==to)continue;
      if(neutralPieces[n+'']&&n!==to)continue;
      const p=pieces[n];
      if(p&&p.color===color&&n!==to)continue;
      const newPath=[...path,n];
      if(n===to)return newPath;
      if(newPath.length<ROWS*COLS)queue.push([n,newPath]);
    }
  }
  return[];
}
