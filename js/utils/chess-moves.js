// ── CHESS MOVES ──────────────────────────────────────────────────────────────
// A campaign level with `chessMoves` (Clash in the Dunes): every piece moves as in chess, for both sides —
// a rook, a bishop and a queen any distance along their lines until something is in the way, a pawn one
// square forward (two on its first move) and never sideways or back — while attacks keep the game's own
// rules and ranges. The King castles (castleMoves). No promotion, and nothing is taken by moving onto it. getDragDests
// (js/movement.js) reads chessMoves(). js/engine.js mirrors all of it.
function chessMoves(){ return !!(campaignLevel&&campaignLevel.chessMoves); }
// how far a rook, a bishop or a queen slides: 2 squares, or the whole line there or with the Long Stride upgrade
function slideReach(p){ return chessMoves()||hasUpgrade(p.color,'longStride')?Math.max(ROWS,COLS):2; }
// Long Stride ends where its side's sight does (on a chess level the whole line is open). With Map Cheat on, the player
// sees the whole board, so the player's own pieces go as far as the line is open (the user, 2026-12-29). An AI side never does.
function beyondSight(p,s,j){ return s>2&&!chessMoves()&&!(mapCheat&&!watchOnly()&&p.color===myColor())&&!visibleTo(j,p.color); }
function chessPawnMoves(i){
  const p=pieces[i],fwd=p.color==='w'?-1:1,out=[];
  for(let s=1;s<=(p.firstMove?2:1);s++){
    const r=ROW(i)+fwd*s;if(!inB(r,COL(i)))break;
    const j=idx(r,COL(i));if(pieces[j]||isTileBlocked(j))break;
    out.push(j);
  }
  return out;
}

// Castling (the user, 2026-12-29), as in chess: a King who has not moved goes two squares toward a rook that has not
// moved either, and the rook lands on the square he crossed. Every square between them is free, and no enemy piece
// has the square he leaves, crosses or lands on in its range. `unmoved` is on kings and rooks from the start of the
// level (setupLevel) until they move. The rook has moved too, so neither fires that turn.
function castleRook(i,j){   // the rook that goes with the King's move from i to j, or -1
  const p=pieces[i];
  if(!chessMoves()||!p||p.type!=='king'||!p.unmoved||ROW(i)!==ROW(j)||Math.abs(COL(j)-COL(i))!==2)return -1;
  const dir=Math.sign(COL(j)-COL(i));
  for(let c=COL(i)+dir;inB(ROW(i),c);c+=dir){
    const k=idx(ROW(i),c),t=pieces[k];
    if(t)return t.color===p.color&&t.type==='rook'&&t.unmoved&&Math.abs(c-COL(i))>2?k:-1;
    if(isTileBlocked(k))return -1;
  }
  return -1;
}
function castleMoves(i){
  const p=pieces[i];
  return [2,-2].filter(d=>inB(ROW(i),COL(i)+d)).map(d=>i+d).filter(j=>castleRook(i,j)>=0
    &&![i,(i+j)/2,j].some(sq=>pieces.some((q,k)=>q&&isFoe(q,p.color)&&fireRange(k).includes(sq))));
}
// the rook's half of it, once the King stands on j
function castleRookTo(rook,i,j){const r=pieces[rook];pieces[rook]=null;pieces[(i+j)/2]=r;delete r.unmoved;r.rolled=true;}   // rolled: holds its fire (heldFire)

// Black's turn on such a level (chessAI in js/engine.js): every move of every piece is weighed by what the
// piece could hit from there, what could hit it there, and how much closer it comes to White's King. When
// no move is worth it the army stands and fires; if none of it has anyone in range, the best move that
// brings a piece closer is made anyway, so it always comes on.
const CHESS_WORTH={pawn:1,knight:3,bishop:3,rook:4,queen:6,king:12};
function chessAI(){
  const wKi=pieces.findIndex(p=>p&&p.color==='w'&&p.type==='king');
  // the most valuable enemy the piece on i has in range
  const aim=i=>Math.max(0,...fireRange(i).filter(j=>isFoe(pieces[j],pieces[i].color)).map(j=>CHESS_WORTH[pieces[j].type]||0));
  // what standing on i risks: the hits White could land there next, worth more if they would destroy it
  const risk=i=>{
    let hits=0;
    for(let j=0;j<ROWS*COLS;j++)if(pieces[j]&&pieces[j].color==='w'&&fireRange(j).includes(i))hits++;
    return CHESS_WORTH[pieces[i].type]*(hits>=pieces[i].hp?2*pieces[i].hp:hits);
  };
  let best=null,onward=null,engaged=false;   // onward: the best move that brings a piece closer
  for(let i=0;i<ROWS*COLS;i++){
    const p=pieces[i];if(!p||p.color!=='b')continue;
    const aimed=aim(i),risked=risk(i);
    if(aimed)engaged=true;
    for(const j of [...getDragDests(i).move].sort((a,b)=>a-b)){
      pieces[i]=null;pieces[j]=p;
      let score=3*(aim(j)-aimed)-2*(risk(j)-risked);
      pieces[j]=null;pieces[i]=p;
      const nearer=p.type!=='king'&&wKi>=0?cheb(i,wKi)-cheb(j,wKi):0;
      if(p.type!=='king')score+=Math.max(-3,Math.min(3,nearer));
      else score+=castleRook(i,j)>=0?2.5:-2;   // the King stays home unless he has to go, but castles gladly
      if(!best||score>best.score)best={i,j,score};
      if(nearer>0&&(!onward||score>onward.score))onward={i,j,score};
    }
  }
  if(!best||(best.score<=0&&engaged)){finishBlackTurn();return;}
  if(best.score<=0&&onward)best=onward;
  const p=pieces[best.i],ms=p.type==='knight'?260:180;
  if(p.type==='pawn')p.firstMove=false;
  const rook=castleRook(best.i,best.j);
  pieces[best.j]=p;pieces[best.i]=null;delete p.unmoved;
  if(rook>=0)castleRookTo(rook,best.i,best.j);
  addLog(rook>=0?'Black castles':'Black advances');blackLastFrom=best.i;blackLastTo=best.j;
  render();animatePieceMove(best.i,best.j,p.type,'b',true,()=>{},ms);
  if(rook>=0)animatePieceMove(rook,(best.i+best.j)/2,'rook','b',true,()=>{},ms);
  blackMovedThisTurn=best.j;
  setTimeout(()=>finishBlackTurn(),280);
}
