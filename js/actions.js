// ── PIECE MOVEMENT ANIMATION ─────────────────────────────────────────────────
function animatePieceMove(fromIdx,toIdx,pieceType,pieceColor,isBlack,cb,dur){
  if(fastPlay()){if(cb)cb();return;}      // at speed the piece simply appears where it went
  dur=dur||180;
  // an enemy walking into, out of or through the fog isn't drawn sliding: it is simply there, or gone
  if(pieceColor!==viewColor()&&!(squareSeen(fromIdx)&&squareSeen(toIdx))){setTimeout(cb,dur+16);return;}
  const board=document.getElementById('board');
  if(!board){cb();return;}
  const fc=sqCenter(fromIdx), tc=sqCenter(toIdx);
  const sz=Math.max(14,Math.floor(sqPx*artScale(pieceType)));
  const el=document.createElement('div');
  el.style.cssText='position:fixed;pointer-events:none;z-index:350;transform:translate(-50%,-50%);'
    +'left:'+fc.x+'px;top:'+fc.y+'px;width:'+sz+'px;height:'+sz+'px;';
  el.innerHTML=pieceSVG(typeArt(pieceType,pieceColor),pieceColor,mapTheme,sz);
  document.body.appendChild(el);

  // knight: arc trajectory via Web Animations
  if(pieceType==='knight'){
    const mx=(fc.x+tc.x)/2, my=Math.min(fc.y,tc.y)-sqPx*.9;
    el.animate([
      {left:fc.x+'px',top:fc.y+'px',opacity:'1'},
      {left:mx+'px', top:my+'px', opacity:'1'},
      {left:tc.x+'px',top:tc.y+'px',opacity:'1'},
    ],{duration:dur,easing:'ease-in-out',fill:'forwards'}).finished.then(()=>{el.remove();cb();});
    return;
  }

  // linear slide via CSS transition
  el.style.transition='left '+dur+'ms ease-out,top '+dur+'ms ease-out';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    el.style.left=tc.x+'px';
    el.style.top=tc.y+'px';
    setTimeout(()=>{el.remove();cb();},dur+16);
  }));
}

// ── TARGET SETTING ───────────────────────────────────────────────────────────
function toggleTargetMode(){
  if(over||thinking||!isMyTurn())return;
  targetMode=!targetMode; targetSrc=-1;
  syncUI(); render();
  setStatus(targetMode?'Target mode: click your piece, then click enemy (or friendly for bishop)':'Your turn');
}

function unsiegePiece(i){
  const p=pieces[i];if(!p||p.type!=='siege'||p.color!==myColor())return;
  if(ordersOnly(p.color)){setStatus(HALF_TURN_MSG);return;}
  if(rtOrder('unsiege',i))return;
  const empties=adj8(i).filter(j=>!pieces[j]&&!isTileBlocked(j));
  const dest=empties.length?empties[0]:null;
  // both rooks keep the siege tower's current HP (clamped to rook max)
  const maxHp=maxHpOf('rook',p.color),sharedHp=Math.max(1,Math.min(maxHp,p.hp));
  pieces[i]={type:'rook',color:p.color,hp:sharedHp,maxHp};
  if(dest)pieces[dest]={type:'rook',color:p.color,hp:sharedHp,maxHp};
  addLog('Unsieged into '+(dest?'2 rooks':'1 rook'));SFX.arrive('rook');
  mergeFlash(i);if(dest)setTimeout(()=>spawnFlash(dest),120);
  tutCheckAction('unsiege');
  selectedPieces=new Set();endTurn();
}

function handleRightClick(i,e){
  // the training ground, while it is being built: the right button clears the square
  if(trainEditing()){trainErase(i);return;}
  if(over||thinking||!isMyTurn())return;
  const p=pieces[i];const mc=myColor();
  if(ordersOnly(mc)){setStatus(HALF_TURN_MSG);return;}
  if(p&&p.color===mc&&p.type==='siege'){unsiegePiece(i);return;}
  if(p&&p.color===mc){targetSrc=i;targetMode=true;syncUI();render();setStatus('Click the target for '+p.type+(p.type==='bishop'?' (friendly)':' (enemy)'));}
}

function handleTargetClick(i){
  if(ordersOnly(myColor())){setStatus(HALF_TURN_MSG);return;}
  if(targetSrc<0){
    const p=pieces[i];if(p&&p.color===myColor()){targetSrc=i;render();setStatus('Now click target for '+p.type);}
    return;
  }
  const p=pieces[targetSrc];
  if(!p){targetSrc=-1;targetMode=false;syncUI();render();return;}
  if(rtOrder('aim',targetSrc,i))return;
  const mc=myColor();
  const tgts=sideTargets(mc);
  if(bushAims(targetSrc).includes(i)){
    tgts[targetSrc]=i; addLog(p.type+' will attack the bush at '+sqName(i));
  }else if(p.type==='bishop'){
    if(pieces[i]&&pieces[i].color===mc&&i!==targetSrc){
      tgts[targetSrc]=i; addLog(p.type+' will heal '+sqName(i));
    }
  }else{
    if(isFoe(pieces[i],mc)&&!isConcealedFrom(i,mc)){
      tgts[targetSrc]=i; addLog(p.type+' will attack '+sqName(i));tutCheckAction('lock',{from:targetSrc,to:i});
    }
  }
  targetSrc=-1; targetMode=false; syncUI(); render();
  setStatus("Your turn");
}

// ── DROP / EXECUTE ───────────────────────────────────────────────────────────
// what a piece dropped on a friendly piece merges into (null when the two don't merge)
// What two adjacent pieces of one side become, or null if they don't combine at all. Takes the pieces
// themselves rather than bare type names: a fortified pawn is still type 'pawn', and it is the flag,
// not the type, that tells a Rook (a helmet on one of the two) apart from a Knight (two plain pawns).
// The top tier is paid for in Elixir at the moment of merging (ELIXIR_COST in js/state.js), and short
// of it the two don't combine.
function mergeResultType(pa,pb){
  if(pa.hero||pb.hero)return null;                           // Pip stays Pip
  const A=pa.type,B=pb.type,fa=!!pa.fortified,fb=!!pb.fortified;
  let t=null;
  if(A==='pawn'&&B==='pawn')t=(!fa&&!fb)?'knight':'rook';   // a helmet and a plain pawn: a Rook (two helmets too, a dearer one)
  else if(fa||fb)t=null;                                     // a fortified pawn merges with nothing but a pawn
  else if((A==='pawn'&&B==='knight')||(A==='knight'&&B==='pawn'))t='bishop';
  else if(A==='knight'&&B==='knight')t='paladin';
  else if((A==='knight'&&B==='bishop')||(A==='bishop'&&B==='knight'))t='queen';
  else if(A==='rook'&&B==='rook')t='siege';
  else if((A==='rook'&&B==='knight')||(A==='knight'&&B==='rook'))t='guardian';
  else if((A==='bishop'&&B==='rook')||(A==='rook'&&B==='bishop'))t='mage';
  return t&&elixir[pa.color]>=elixirCost(t)?t:null;
}

function executeDrop(from,to,dests){
  if(!dests){render();return;}
  if(rtDrop(from,to,dests))return;   // in real time it goes to the server first (js/utils/realtime.js), as every move below does
  if(pieces[from]&&pieces[from].type!=='pawn')orderTurns=0;   // a delay set for a pawn is no other piece's
  // part of the turn spent on a pawn's order (ordersOnly): a pawn with no order out may be ordered too, nothing else moves
  if(pieces[from]&&ordersOnly(pieces[from].color)){
    const q=pieces[from];
    if(q.type==='pawn'&&!q.order&&isMyTurn()&&orderTargets(from).has(to)){placeOrder(from,to,Math.max(1,orderTurns));return;}
    setStatus(HALF_TURN_MSG);render();return;
  }
  // the Delay counter stands — or the piece is a siege tower, which only ever moves a turn ahead:
  // this move is written down for later instead of being made now
  // A square with a friend in it can be reserved too: the order is a move for later, not a merge now —
  // it is the standing Delay counter that says so, and clearing it merges and heals as usual.
  const siegeRoll=pieces[from]&&pieces[from].type==='siege';
  // (a siege dropped straight onto an enemy still locks it as a target, as any piece does)
  if((orderTurns>0||(siegeRoll&&!dests.attack.has(to)))&&ORDER_TYPES.has(pieces[from].type)&&isMyTurn()&&orderTargets(from).has(to)){
    if(!canOrder(from)){setStatus('No orders left this turn');render();return;}
    placeOrder(from,to,Math.max(1,orderTurns));
    return;
  }
  // An order carries a piece to a square, or sends it against whoever is standing there. It cannot
  // merge and it cannot heal, so while the Delay counter stands neither is offered at all.
  if(orderTurns>0&&isMyTurn()&&(dests.merge.has(to)||dests.heal.has(to))){
    setStatus('A delayed order is a move or a strike \u2014 set the Delay back to 0 to merge or heal');
    showFloatingMessage('Delay is set',to);
    render();
    return;
  }
  const p=pieces[from];
  const tgts=sideTargets(myColor());

  // block merging if the current campaign level disallows it
  if(campaignLevel&&campaignLevel.noMerge&&dests.merge&&dests.merge.has(to)){
    setStatus('No merge this round');
    showFloatingMessage('No merge this round',to);
    dests.merge=new Set();
    render();
    return;
  }

  // ── GROUP MOVE: if 2-3 pawns/knights selected and dragged to a move dest ────
  if(dests.move.has(to) && selectedPieces.size>=2 && selectedPieces.has(from)){
    const mc=myColor();
    const groupEligible=[...selectedPieces].filter(si=>{
      const sp=pieces[si];
      return sp&&sp.color===mc&&!sp.landed&&(sp.type==='pawn'||sp.type==='knight');
    }).slice(0,3);
    if(groupEligible.length>=2){
      const dr=ROW(to)-ROW(from), dc=COL(to)-COL(from);
      const movers=[];
      for(const si of groupEligible){
        const sp=pieces[si];
        if(sp.type==='knight'){
          const dest=kJumps(si).find(j=>ROW(j)-ROW(si)===dr&&COL(j)-COL(si)===dc);
          if(dest!==undefined&&!pieces[dest]&&!isTileBlocked(dest))movers.push({si,di:dest});
        }else{
          const nr=ROW(si)+dr,nc=COL(si)+dc;
          if(inB(nr,nc)){const di=idx(nr,nc);if((!chessMoves()||getDragDests(si).move.has(di))&&!pieces[di]&&!isTileBlocked(di))movers.push({si,di});}
        }
      }
      if(movers.length>=2){
        const occupied=new Set(movers.map(m=>m.di));
        if(occupied.size===movers.length){
          addLog(movers.length+' pieces move');SFX.move();
          movedThisTurn=-1;
          movedGroup=movers.map(m=>m.di);   // they all walked, so none of them fire (heldFire)
          let done=0;
          lockTurn();
          render();
          movers.forEach(({si,di})=>{
            const mv=pieces[si];
            if(mv.type==='pawn')mv.firstMove=false;
            animatePieceMove(si,di,pieceArt(mv),mv.color,false,()=>{
              pieces[si]=null;pieces[di]=mv;
              done++;if(done===movers.length){render();endTurn();}
            },mv.type==='knight'?260:180);
          });
          return;
        }
      }
    }
  }

  // a bush you can't see into: a piece that could walk in does, or strikes whoever bars the way, as a delayed order does
  // (the user, 2026-12-29: "just move in or attack if already occupied"; a chooser asked which until then). From farther
  // off it aims at the bush, whoever is or isn't there; so does a right-click, from beside it too (handleTargetClick)
  if(bushAims(from).includes(to)){
    const aim=note=>{
      tgts[from]=to;
      addLog(p.type+(note||' attacks')+' the bush at '+sqName(to)+' (fires at turn end)');
      setStatus(p.type+' aims at the bush — attack fires at end of turn.');
      SFX.select();render();endTurn();
    };
    if(!bushWalkable(from,to))aim();
    else if(pieces[to])aim(' runs into someone and attacks');
    else dropMove(from,to);
    return;
  }
  // bishop dragged onto a friendly knight (or, with the Elixir, a rook): ask Merge or Heal, on the same
  // on-board chooser as the King's and the pieces' (a tap anywhere else puts it away)
  if(p.type==='bishop'&&dests.merge.has(to)&&pieces[to]&&(pieces[to].type==='knight'||pieces[to].type==='rook')){
    const nt=pieces[to].type==='rook'?'mage':'queen';
    const canHeal=(p.mana||0)>0&&pieces[to].hp<pieces[to].maxHp;
    showDropChoice(to,[
      canHeal&&['heal','Heal '+pieces[to].type+' (1 mana)',()=>{
        tgts[from]=to;
        addLog('Bishop will heal '+pieces[to].type+'@'+sqName(to));
        setStatus('Bishop locked on heal target — fires at turn end.');
        SFX.select();tutCheckAction('heal');render();endTurn();
      }],
      ['merge','Merge \u2192 '+(nt==='mage'?'Mage':'Queen')+elixirTag(nt),()=>{
        elixir[p.color]-=elixirCost(nt);
        pieces[from]=null;pieces[to]=freshPiece(nt,p.color);
        addLog('Merged to '+nt+'@'+sqName(to)+(elixirCost(nt)?' for '+elixirCost(nt)+' Elixir':''));SFX.arrive(nt);tutCheckAction('merge');
        movedThisTurn=to;                 // the merge was the turn's move
        lockTurn();
        render();
        setTimeout(()=>mergeFlash(to),50);
        // the turn (and an AI vs AI match's view with it) waits for the flash to finish playing
        setTimeout(endTurn,MERGE_ANIM_MS);
      }],
    ].filter(Boolean));
    render();return;
  }
  // bishop drag onto healable ally: execute heal with animation
  if(p.type==='bishop'&&dests.heal.has(to)&&!dests.merge.has(to)){
    if((p.mana||0)<=0){setStatus('Bishop has no mana!');return;}
    const t=pieces[to];
    if(t&&t.hp<t.maxHp){
      t.hp=Math.min(t.maxHp,t.hp+2);
      p.mana=Math.max(0,(p.mana||0)-1);
      p.lastHealTurn=whiteTurnCount;
      addLog('Bishop heals '+t.type+'@'+sqName(to)+' ('+p.mana+' mana left)');SFX.heal();
      delete tgts[from];
      movedThisTurn=from;
      lockTurn();
      render();
      attackAnim(from,to,'heal',()=>{
        flashSq(to,'heal-flash');
        tutCheckAction('heal');
        render();endTurn();
      });
      return;
    }
    return;
  }
  if(dests.merge.has(to)){
    const t=pieces[to],nt=mergeResultType(p,t);
    if(nt){
      delete tgts[from]; delete tgts[to];
      const newPiece=freshPiece(nt,p.color);
      if(nt==='bishop')newPiece.mana=1;
      if(nt==='mage')newPiece.mana=1;
      if(nt==='siege')newPiece.sieged=true;
      elixir[p.color]-=elixirCost(nt);         // the top tier's Elixir, paid now
      pieces[from]=null;pieces[to]=newPiece;
      addLog('Merged to '+nt+'@'+sqName(to)+(elixirCost(nt)?' for '+elixirCost(nt)+' Elixir':''));SFX.arrive(nt);tutCheckAction('merge');
      movedThisTurn=to;                   // the merge was the turn's move: the new piece holds its fire
      const knightLJump=p.type==='knight'&&kJumps(from).includes(to);
      if(!knightLJump)lockTurn();         // (a knight's L-jump merge leaves the turn in hand)
      render();
      setTimeout(()=>mergeFlash(to),50);
      if(knightLJump)return;
      // the turn (and an AI vs AI match's view with it) waits for the flash to finish playing
      setTimeout(endTurn,MERGE_ANIM_MS);return;
    }
  }
  // king attacking an adjacent animal
  if(p.type==='king'&&!pieces[to]&&dests.attack.has(to)){
    const tr=ROW(to),tc2=COL(to);
    const aIdx=animals.findIndex(na=>{const ar=Math.round(na.y-0.5),ac=Math.round(na.x-0.5);return inB(ar,ac)&&idx(ar,ac)===to;});
    if(aIdx>=0){
      const na=animals[aIdx];
      na.hp--;
      const naC=sqCenter(to);
      const pl=sqCenter(from);
      emojiAnim(GLYPH['king_w'],pl.x,pl.y,naC.x,naC.y,sqPx*.4,200,()=>{});
      addLog('King hits '+na.emoji+' → '+na.hp+'HP');SFX.attack();
      if(na.hp<=0){
        animals.splice(aIdx,1);
        const board=document.getElementById('board');
        if(board){const br=board.getBoundingClientRect();const burst=document.createElement('div');burst.style.cssText='position:fixed;pointer-events:none;z-index:700;left:'+(br.left+na.x*sqPx)+'px;top:'+(br.top+na.y*sqPx)+'px;width:'+sqPx+'px;height:'+sqPx+'px;border-radius:50%;border:3px solid rgba(255,220,80,.8);animation:burstAnim .4s ease-out forwards;';burst.style.transform='translate(-50%,-50%)';document.body.appendChild(burst);setTimeout(()=>burst.remove(),450);}
        addLog('King defeats '+na.emoji+'!');SFX.kill();
      }
      endTurn();return;
    }
  }
  // any piece can attack an animal at the target tile
  if(!pieces[to]){
    const aHitIdx=animals.findIndex(na=>{
      const ar=Math.round(na.y-0.5),ac=Math.round(na.x-0.5);
      return inB(ar,ac)&&idx(ar,ac)===to;
    });
    if(aHitIdx>=0&&(dests.attack.has(to)||dests.move.has(to))){
      const na=animals[aHitIdx];
      na.hp--;
      const naC=sqCenter(to);const pl=sqCenter(from);
      emojiAnim(GLYPH[p.type+'_w']||'♙',pl.x,pl.y,naC.x,naC.y,sqPx*.4,200,()=>{});
      addLog(p.type+' hits '+na.emoji+' → '+na.hp+'HP');SFX.attack();
      if(na.hp<=0){
        animals.splice(aHitIdx,1);
        const board=document.getElementById('board');
        if(board){const br=board.getBoundingClientRect();const burst=document.createElement('div');burst.style.cssText='position:fixed;pointer-events:none;z-index:700;left:'+(br.left+na.x*sqPx)+'px;top:'+(br.top+na.y*sqPx)+'px;width:'+sqPx+'px;height:'+sqPx+'px;border-radius:50%;border:3px solid rgba(255,220,80,.8);animation:burstAnim .4s ease-out forwards;';burst.style.transform='translate(-50%,-50%)';document.body.appendChild(burst);setTimeout(()=>burst.remove(),450);}
        addLog(p.type+' defeats '+na.emoji+'!');SFX.kill();
      }
      renderAnimalOverlay();render();endTurn();return;
    }
  }
  // if dropped on any enemy piece: set as priority target; if in range also attack now
  // (not one hidden in undergrowth: the drop just fails, as on any tile you can't move to)
  if(isFoe(pieces[to],myColor())&&!dests.attack.has(to)&&!isConcealedFrom(to,myColor())){
    tgts[from]=to;tutCheckAction('lock',{from,to});
    addLog(p.type+' targets '+pieces[to].type+'@'+sqName(to));
    setStatus(p.type+' will fire at '+pieces[to].type+' when in range.');
    render();endTurn();return;
  }
  if(dests.attack.has(to)){
    tgts[from]=to;
    tutCheckAction('attack',{from,to});
    addLog(p.type+' locked on '+pieces[to].type+'@'+sqName(to)+' (fires at turn end)');
    setStatus(p.type+' locked — attack fires at end of turn.');
    SFX.select();
    render();endTurn();return;
  }
  if(dests.move.has(to)){dropMove(from,to);return;}

  render();
}
// the plain move of one piece to an empty square, which is the turn
function dropMove(from,to){
  const _mv=pieces[from];
  delete sideTargets(myColor())[from];
  const rook=castleRook(from,to);   // -1 unless he castles (js/utils/chess-moves.js)
  addLog(rook>=0?'king castles':_mv.type+' moves to '+sqName(to));SFX.move();tutCheckAction('move',{from,to});
  if(_mv.type==='pawn')_mv.firstMove=false;
  movedThisTurn=from;
  lockTurn();
  render();
  if(rook>=0)animatePieceMove(rook,(from+to)/2,'rook',_mv.color,false,()=>{},180);
  animatePieceMove(from,to,pieceArt(_mv),_mv.color,false,()=>{
    pieces[from]=null; pieces[to]=_mv; movedThisTurn=to; delete _mv.unmoved;
    if(rook>=0)castleRookTo(rook,from,to);
    render(); endTurn();
  },_mv.type==='knight'?260:180);
}

function handleClick(i,additive,pt){
  if(trainEditing()){if(!trainCarry)trainingPlace(i);return;}   // being built, not played (a carried piece lands on pointerup)
  const p=pieces[i];const mc=myColor();
  if(scryMode){
    // any glowing square casts, aimed at the valid 3x3 that covers it; anywhere else puts the scry away
    const c=scrySrc>=0&&scryArea(scrySrc).has(i)?scryCenterFor(scrySrc,i):-1;
    if(c>=0)castScry(scrySrc,c);else cancelScry();
    return;
  }
  if(meteorMode){
    // aimed by the corner nearest the tap (pt, from js/drag.js): the 2x2 around it, if it lies within 3
    // squares of the Mage; anywhere else puts the meteor away, same as tapping outside a Scry's reach
    const a=pt?meteorAnchorFromPoint(pt.x,pt.y):-1;
    if(meteorSrc>=0&&meteorReach(meteorSrc,a))castMeteor(meteorSrc,a);else cancelMeteor();
    return;
  }
  if(blinkMode){if(blinkTargets(blinkSrc).includes(i))castBlink(blinkSrc,i);else cancelBlink();return;}   // js/utils/hero-moves.js
  const ki=pieces.findIndex(q=>q&&q.color===mc&&q.type==='king');
  // click-to-move: if exactly one friendly piece is selected and the clicked tile is
  // a valid move/attack/merge destination for it, execute the action
  if(selectedPieces.size===1&&!kingSelected&&!targetMode){
    const srcI=[...selectedPieces][0];
    const sp=pieces[srcI];
    if(sp&&sp.color===mc&&srcI!==i){
      const dests=getDragDests(srcI);
      // in a level without merging, tapping an ally the piece could merge with just selects that ally
      const refused=campaignLevel&&campaignLevel.noMerge&&dests.merge.has(i);
      // a Siege's one square is always an order (the user, 2026-12-29: clicking it only put the Siege down); where a piece
      // is seen to stand, the tap is for that piece, and only dragging the Siege there reserves the square
      const free=!p||(p.color!==mc&&!squareSeen(i));
      const orderable=(orderTurns>0&&sp.type==='pawn'||sp.type==='siege'&&free)&&orderTargets(srcI).has(i);
      if(!refused&&(orderable||bushAims(srcI).includes(i)||dests.move.has(i)||dests.attack.has(i)||dests.merge.has(i)||dests.heal.has(i))){
        selectedPieces=new Set();
        executeDrop(srcI,i,dests);
        return;
      }
      if(pawnBlocked(srcI).includes(i)){setStatus(sp.hero?heroBlockedMsg(sp):PAWN_BLOCKED_MSG);return;}   // the pawn stays in hand
    }
  }
  if(p&&p.color===mc&&p.type==='siege'){
    if(selectedPieces.has(i)){
      // second tap on selected siege → unsiege it
      unsiegePiece(i);
    }else{
      selectedPieces=new Set([i]);SFX.speak(p);render();
      setStatus('Siege Tower: tap a square beside it to roll there next turn, or tap it again to unsiege');
    }
    return;
  }
  if(p&&p.color===mc&&p.type==='king'){
    if(ordersOnly(mc)){setStatus(HALF_TURN_MSG);return;}   // a King neither spawns nor moves on top of an order
    // tapping the king again puts it down; otherwise it opens in spawn mode while pawns are left
    if(kingSelected||selectedPieces.has(i)){kingSelected=false;selectedPieces=new Set();render();setStatus('Your turn');return;}
    SFX.speak(p);
    setKingMode(i,goldAllowed()&&spawnRemaining()>=1?'spawn':'move');
    return;
  }
  if(!p&&kingSelected){
    if(ordersOnly(mc)){kingSelected=false;render();setStatus(HALF_TURN_MSG);return;}
    if(ki>=0&&adj8(ki).includes(i)){
      if(kingRecruit){recruitAt(i,kingRecruit);return;}   // Masonry: a Knight or a Rook instead of a pawn
      const rs=spawnRemaining();
      if(rs<1){setStatus('Not enough Gold for a pawn');kingSelected=false;render();return;}
      if(isTileBlocked(i)){setStatus('Cannot spawn on obstacle');kingSelected=false;render();return;}
      if(rtOrder('spawn',i))return;
      pieces[i]={type:'pawn',color:mc,hp:STATS.pawn.hp,maxHp:STATS.pawn.maxHp,newborn:true,firstMove:true};
      spawnLedger().push(whiteTurnCount);
      addLog('Spawned pawn ('+goldText(spawnRemaining())+' Gold left)');spawnFlash(i);SFX.arrive('pawn');kingSelected=false;tutCheckAction('spawn');endTurn();}
    else{kingSelected=false;render();setStatus('Your turn');}
    return;
  }
  if(p&&p.color===mc&&p.type!=='king'){
    kingSelected=false;
    if(selectedPieces.has(i)){
      selectedPieces.delete(i);
    }else{
      // a tap or click selects this piece alone and the action guide shows what it can do;
      // Shift/Ctrl-click adds a pawn or knight to a group of up to 3 that moves together
      const groupable=t=>t==='pawn'||t==='knight';
      const joins=additive&&groupable(p.type)&&selectedPieces.size>0&&[...selectedPieces].every(si=>pieces[si]&&groupable(pieces[si].type));
      if(joins){
        if(selectedPieces.size>=3){setStatus('Max 3 pieces in group');render();return;}
        selectedPieces.add(i);
      }else selectedPieces=new Set([i]);
      SFX.select();SFX.speak(p);   // it answers in its own voice (js/utils/voices.js)
    }
    render();
    const gSz=selectedPieces.size;
    const gCan=gSz>=2&&[...selectedPieces].every(si=>{const sp=pieces[si];return sp&&(sp.type==='pawn'||sp.type==='knight');});
    const hero=gSz===1&&pieces[[...selectedPieces][0]].hero;
    setStatus(gSz===1&&pieces[[...selectedPieces][0]].landed?LANDED_MSG:hero?heroText(hero,p.color,p):gSz===1?'Tap a marker to act, or drag the piece':gSz>0?(gCan?gSz+' pcs — drag any to move group':gSz+' selected'):'Your turn');
    return;
  }
  kingSelected=false;selectedPieces=new Set();render();
  if(p&&p.hero&&p.color!==mc&&squareSeen(i)){SFX.speak(p);setStatus(heroText(p.hero,p.color,p));}   // tap Magpie to hear him, and what he can do
}

// ── PAWN: FORTIFYING ──────────────── ────────────────────────────────────────
// One Gold turns a pawn into a fortified pawn: the same pawn in a helmet, with three life. It takes
// the pawn's turn, as spawning takes the King's. ('fortify' in engine.js)
function fortifyAt(i){
  const p=pieces[i];
  if(!p||p.type!=='pawn'||p.hero||p.fortified||p.stripped||ordersOnly(p.color)||!goldAllowed()||spawnRemaining()<1)return;
  if(rtOrder('fortify',i))return;
  p.fortified=true;p.hp=FORTIFIED_HP;p.maxHp=FORTIFIED_HP;
  goldSpent[p.color]++;
  movedThisTurn=i;
  addLog('Pawn fortified at '+sqName(i)+' ('+goldText(spawnRemaining())+' Gold left)');
  SFX.fortify();flashSq(i,'heal-flash');tutCheckAction('fortify',{at:i});
  render();endTurn();
}
function doFortify(){
  if(over||thinking||!isMyTurn())return;
  const i=selectedPieces.size===1?[...selectedPieces][0]:-1;
  const p=i<0?null:pieces[i];
  if(!p||p.color!==myColor()||p.type!=='pawn'){setStatus('Select one of your pawns to fortify it');return;}
  if(p.hero){setStatus('Pip wears no helmet: he grows in the Skill Tree');return;}
  if(p.fortified){setStatus('That pawn is already fortified');return;}
  if(ordersOnly(p.color)){setStatus(HALF_TURN_MSG);return;}
  if(p.stripped){setStatus("A bishop stripped that pawn's helmet — it can't be fortified again");return;}
  if(!goldAllowed()||spawnRemaining()<1){setStatus('Not enough Gold to fortify (1 Gold)');return;}
  fortifyAt(i);
}
// the special-action button: whatever the one selected piece can do where it stands
function doSpecial(){
  const i=selectedPieces.size===1?[...selectedPieces][0]:-1;
  const p=i<0?null:pieces[i];
  if(p&&p.type==='mage'){startMeteor();return;}
  if(p&&p.hero){startBlink();return;}
  startScry();
}

// ── BISHOP: SCRYING ──────────────────────────────────────────────────────────
// A bishop spends both its mana to light a 3x3 it cannot see, for its next two turns: the fog lifts
// there, terrain and enemies both. It costs the bishop's turn, like a heal, and it doesn't lift the
// jungle's undergrowth — that still takes standing next to it. ('scry' in engine.js)
let scryMode=false, scrySrc=-1;
function startScry(){
  const i=[...selectedPieces][0];
  const p=i===undefined?null:pieces[i];
  if(!p||p.color!==myColor()||p.type!=='bishop'||(p.mana||0)<2){setStatus('Select a bishop with full mana');return;}
  if(ordersOnly(p.color)){setStatus(HALF_TURN_MSG);return;}
  scryMode=true;scrySrc=i;targetMode=false;meteorMode=false;
  render();syncUI();
  setStatus('Tap any square: the bishop lights the 3x3 around it (2 mana)');
}
function cancelScry(){scryMode=false;scrySrc=-1;render();syncUI();}
// the centres a bishop may aim at: any square on the board, seen or not, however far (the engine's rule)
function scryTargets(i){
  const out=new Set();
  for(let j=0;j<ROWS*COLS;j++)out.add(j);
  return out;
}
// the squares a tap can aim at — every one, so the whole board glows while the bishop picks
function scryArea(i){return scryTargets(i);}
// the centre a tap on square t aims at: t itself when it is a valid centre with a whole 3x3 on the board,
// otherwise the valid centre next to it that fits on the board — a tap on the edge lights the full 3x3
// just inside it — preferring the one straight in, then the one nearest the bishop
function scryCenterFor(i,t){
  const d2=(a,b)=>(ROW(a)-ROW(b))**2+(COL(a)-COL(b))**2;
  const score=c=>[scryBox(c).length,-d2(c,t),-cheb(c,i),-c];
  const better=(a,b)=>{for(let k=0;k<a.length;k++)if(a[k]!==b[k])return a[k]>b[k];return false;};
  let best=-1,bs=null;
  scryTargets(i).forEach(c=>{
    if(cheb(c,t)>1)return;
    const sc=score(c);
    if(!bs||better(sc,bs)){best=c;bs=sc;}
  });
  return best;
}
function castScry(from,to){
  const p=pieces[from];
  if(!p||p.type!=='bishop'||(p.mana||0)<2)return;
  if(rtOrder('scry',from,to))return;
  p.mana=Math.max(0,(p.mana||0)-2);
  p.lastHealTurn=whiteTurnCount;
  scans.push({tiles:scryBox(to),turns:SCRY_TURNS,color:p.color});
  scryMode=false;scrySrc=-1;
  movedThisTurn=from;
  addLog('Bishop scries '+sqName(to));tutCheckAction('scry',{from,to});
  SFX.scry();
  render();endTurn();
}

// ── BISHOP: STRIPPING A HELMET ───────────────────────────────────────────────
// Nothing to press (the user, 2026-12-28): as its side's turn ends, before the volley, every bishop with STRIP_MANA
// takes the helmet off one enemy fortified pawn within 2 squares of it, in any direction, that it can see. The pawn is
// a plain 1-HP pawn again, for good, and wears a cracked helmet. The bishop is free to move, and to shoot in the volley
// that follows. Until then it was an action that took the turn. (autoStrip in js/engine.js)
// the helmets this bishop can strip from where it stands: within 2 squares, seen as getDragDests sees an
// attack's target — through the fog for your own pieces, by normal sight for an AI's, never into cover
// (stripReach in js/engine.js)
function stripTargets(i){
  const out=new Set(),p=pieces[i];
  if(!p||p.type!=='bishop'||(p.mana||0)<STRIP_MANA)return out;
  const fogged=p.color===myColor()&&!mapCheat,limited=!fogged&&aiSightLimited(p.color);
  for(let j=0;j<ROWS*COLS;j++){
    const t=pieces[j];
    if(j===i||cheb(i,j)>2||!isFoe(t,p.color)||t.type!=='pawn'||!t.fortified)continue;
    if(fogged&&!isTileVisible(j))continue;
    if(limited&&!visibleTo(j,p.color))continue;
    if(isConcealedFrom(j,p.color))continue;
    out.add(j);
  }
  return out;
}
// Every strip `color`'s bishops make as its turn ends; returns how long the volley should wait for them to be seen.
const STRIP_BEAT=550;
function autoStrip(color){
  const done=[];
  for(let i=0;i<ROWS*COLS;i++){
    const p=pieces[i];
    if(!p||p.color!==color||p.type!=='bishop')continue;
    for(let n=hasUpgrade(color,'swiftStrip')?2:1;n>0;n--){   // one a bishop a turn, two with `swiftStrip`, a campaign skill until 2026-12-29, which old replays still have
      // the healthiest helmet, the nearest of those, then the first on the board
      const to=[...stripTargets(i)].sort((a,b)=>pieces[b].hp-pieces[a].hp||cheb(i,a)-cheb(i,b)||a-b)[0];
      if(to===undefined)break;
      const t=pieces[to];
      t.fortified=false;t.stripped=true;t.hp=STATS.pawn.hp;t.maxHp=STATS.pawn.maxHp;delete t.lastHitTurn;
      p.mana-=STRIP_MANA;
      p.lastHealTurn=whiteTurnCount;   // the same refill clock a heal or a scry resets
      p.exposedAt=i;                   // it struck from where it stands, out of any cover there
      addLog('Bishop strips the helmet off the pawn@'+sqName(to),true);
      if(color===viewColor())tutCheckAction('strip',{from:i,to});
      done.push(to);
    }
  }
  if(!done.length)return 0;
  render();SFX.attack();done.forEach(j=>flashSq(j,'hit-flash'));
  return fastPlay()?0:STRIP_BEAT;
}

// ── CANCELLING A SKILL ───────────────────────────────────────────────────────
// A Scry, Meteor or target lock that has been picked but not aimed yet. Cancel (the right panel's
// button, or Esc) puts it away with nothing spent, the piece still in hand. A Scry needs it most: every
// square of the board is a target, so no tap on the board can call it off.
function skillPending(){return scryMode||meteorMode||targetMode||blinkMode;}
function cancelSkill(){
  if(!skillPending())return;
  scryMode=meteorMode=targetMode=blinkMode=false;
  scrySrc=meteorSrc=targetSrc=blinkSrc=-1;
  render();syncUI();setStatus(selectedPieces.size?'Tap a marker to act, or drag the piece':'Your turn');
}

// ── THE MAGE'S METEOR ────────────────────────────────────────────────────────
// Cast for METEOR_MANA on a 2x2 aimed by its middle — the corner its four squares share — within 2
// squares of the Mage, so the whole 2x2 is within 3 of it (meteorReach in js/state.js). It doesn't
// strike now: it lands
// METEOR_TURNS of the Mage's own side's turns from now (the strike itself is runMeteors in js/game.js).
// A ring of fire marks the tiles from the moment it is cast, so the target sees it coming.
let meteorMode=false, meteorSrc=-1;
function startMeteor(){
  const i=[...selectedPieces][0];
  const p=i===undefined?null:pieces[i];
  if(!p||p.color!==myColor()||p.type!=='mage'||(p.mana||0)<METEOR_MANA){setStatus('Select a Mage with full mana');return;}
  if(ordersOnly(p.color)){setStatus(HALF_TURN_MSG);return;}
  meteorMode=true;meteorSrc=i;targetMode=false;scryMode=false;
  render();syncUI();
  setStatus('Tap the corner where four squares meet: the meteor lands on those four in '+METEOR_TURNS+' turns ('+METEOR_MANA+' mana) \u2014 any 2x2 inside the lit squares');
}
function cancelMeteor(){meteorMode=false;meteorSrc=-1;render();syncUI();}
// `anchor` is the 2x2's top-left square, as the engine's 'meteor' action names it
function castMeteor(from,anchor){
  const p=pieces[from];
  if(!p||p.type!=='mage'||(p.mana||0)<METEOR_MANA||!meteorReach(from,anchor))return;
  if(rtOrder('meteor',from,anchor))return;
  p.mana=Math.max(0,(p.mana||0)-METEOR_MANA);
  p.lastHealTurn=whiteTurnCount;
  meteors.push({tiles:meteorBox(anchor),turns:METEOR_TURNS,color:p.color});
  meteorMode=false;meteorSrc=-1;
  movedThisTurn=from;
  addLog('Mage summons a meteor over '+sqName(anchor)+'\u2013'+sqName(anchor+COLS+1));tutCheckAction('meteor',{from,anchor});
  SFX.scry();
  render();endTurn();
}

// ── KING: SPAWN A PAWN OR MOVE ───────────────────────────────────────────────
// Spawning and moving both use the squares around the king, so a selected king gets a small
// Spawn / Move chooser beside it: Spawn shows ghost pawns where one can be placed, Move shows
// the king's own action guide. The chooser sits clear of the king's 3x3 so it covers no marker.
let kingChooser=null;
// With Masonry ready, Spawn swaps the two buttons for what to spawn: Pawn, Knight, Rook, or Cancel, which brings the
// two back (the user, 2026-12-28). `pick` is that second set; a Knight or a Rook is only ever chosen from it.
function setKingMode(ki,mode,pick){
  kingRecruit=RECRUIT_COST[mode]?mode:null;
  if(kingRecruit){
    selectedPieces=new Set();kingSelected=true;
    setStatus('Tap a square beside the King to recruit a '+mode+' ('+RECRUIT_COST[mode]+' Gold)');
  }else if(mode==='spawn'){
    selectedPieces=new Set();kingSelected=true;
    setStatus('Tap a ghost pawn to spawn it ('+goldText(spawnRemaining())+' Gold)');
  }else{
    kingSelected=false;selectedPieces=new Set([ki]);
    setStatus('Tap a marker to move the king');
  }
  SFX.select();render();showKingChooser(ki,mode,pick||!!kingRecruit);
}
function closeKingChooser(){if(kingChooser){kingChooser.remove();kingChooser=null;}}
function kingBuilds(){return hasUpgrade(myColor(),'masonry');}   // Masonry (js/utils/upgrades.js)
function showKingChooser(ki,mode,pick){
  closeKingChooser();
  if(!sqElAt(ki)||!goldAllowed())return;   // on a stage with no spawning he only moves (he could spawn there until 2026-12-29)
  const box=document.createElement('div');box.id='king-choice';
  const left=Math.floor(spawnRemaining());
  if(pick)box.className='king-pick';
  const opens=!pick&&kingBuilds();   // Spawn asks what to spawn
  (pick?[['♟ Pawn (1)','spawn',left>0],['♞ Knight ('+RECRUIT_COST.knight+')','knight',!recruitBlock('knight')],['♜ Rook ('+RECRUIT_COST.rook+')','rook',!recruitBlock('rook')],['✕ Cancel','cancel',true]]
    :[['♟ Spawn ('+left+')','spawn',left>0],['♚ Move','move',true]]).forEach(([label,m,enabled])=>{
    const b=document.createElement('button');
    b.className='king-choice-btn'+(m===mode&&!(opens&&m==='spawn')?' on':'');b.textContent=label;b.disabled=!enabled;
    b.onclick=()=>{
      if(over||thinking||!isMyTurn())return;
      if(m==='cancel')setKingMode(ki,left>0?'spawn':'move');
      else if(m==='spawn'&&opens)setKingMode(ki,m,true);
      else if(m!==mode)setKingMode(ki,m,pick);
    };
    box.appendChild(b);
  });
  document.body.appendChild(box);kingChooser=box;
  placeKingChooser(ki);
}
function placeKingChooser(ki){
  const sq=sqElAt(ki);if(!sq){closeKingChooser();return;}
  // (the square's own height, not sqPx, so it still clears the 3x3 when the board is zoomed)
  const r=sq.getBoundingClientRect(),bw=kingChooser.offsetWidth,bh=kingChooser.offsetHeight;
  let top=r.top-r.height-8-bh;                   // above the king's 3x3...
  if(top<6)top=r.bottom+r.height+8;              // ...or below it when there is no room
  kingChooser.style.left=Math.min(Math.max(r.left+r.width/2-bw/2,6),innerWidth-bw-6)+'px';
  kingChooser.style.top=top+'px';
}
// called after every render: the chooser only stays while the king is still the selected piece
function syncKingChooser(){
  if(!kingChooser)return;
  const mc=myColor(),ki=pieces.findIndex(q=>q&&q.color===mc&&q.type==='king');
  const kingUp=ki>=0&&!dragging&&!over&&!thinking&&isMyTurn()
    &&(kingSelected||(selectedPieces.size===1&&selectedPieces.has(ki)));
  if(kingUp)placeKingChooser(ki);else closeKingChooser();
}

// ── DELAYED ORDERS ───────────────────────────────────────────────────────────
// Giving an order takes the turn, so there is one a turn (ORDER_COST in js/state.js). The pawn holds its fire
// until it has landed.
// ('order' in js/engine.js; they come due in runOrders, js/game.js)
// The Delay button, for a pawn (fortified or not) and nothing else (canDelay in js/state.js): Delay 1, and the
// pawn's next move is written down for the start of your next turn instead of being made now; Delay 0, and it
// moves now. It starts each turn at 0 (turnUpkeep).
function bumpDelay(){
  if(over||thinking||!isMyTurn())return;
  if(!canDelay(pieceInHand()))return;
  orderTurns=orderTurns>=MAX_DELAY?0:orderTurns+1;
  SFX.order();
  render();syncUI();
  setStatus(orderTurns?'Delay 1 \u2014 this pawn moves at the start of your next turn':'Delay 0 \u2014 the pawn moves now');
}
// a delay belongs to the pawn it was set for: with another piece in hand, or none, it goes back to 0 — unless
// part of the turn is already spent on an order, when another pawn's order is all there is left to give
function dropStaleDelay(){
  if(!orderTurns||dragging||ordersOnly(myColor()))return;
  const i=pieceInHand();
  if(i<0||pieces[i].type!=='pawn')orderTurns=0;
}
// The squares an order can reserve: wherever the piece could move if the enemy were not in the way. An
// order is for a square, not for a path, and by the time it comes due the enemy standing there may be
// gone — and if it is still there, the move becomes a strike instead (runOrders in js/game.js).
function orderTargets(i){
  const p=pieces[i];if(!p)return new Set();
  const landed=p.landed,saved=[];delete p.landed;   // one that came in by order this turn may be ordered on
  for(let k=0;k<ROWS*COLS;k++){if(k!==i&&pieces[k]){saved.push([k,pieces[k]]);pieces[k]=null;}}
  // a siege tower has no move of its own: its one square is always ordered, and reached a turn later
  const m=p.type==='siege'
    ? new Set(adj8(i).filter(j=>!isTileBlocked(j)))
    : getDragDests(i).move;
  if(landed)p.landed=true;
  for(const[k,q]of saved)pieces[k]=q;
  return m;
}
function placeOrder(from,to,turns){
  const p=pieces[from];
  if(!p||!ORDER_TYPES.has(p.type)||orderLeft[p.color]<orderCost(p.type))return;
  turns=Math.max(1,Math.min(turns,MAX_DELAY));
  p.order={to,turns};
  orderLeft[p.color]-=orderCost(p.type);
  selectedPieces=new Set();kingSelected=false;
  addLog(p.type+' ordered to '+sqName(to)+' in '+turns+' turn'+(turns>1?'s':''));tutCheckAction('order',{from,to,turns});
  SFX.order();
  // the order budget is the turn: with too little left to order anything more, the turn passes by itself
  if(orderLeft[p.color]<ORDER_MIN){
    render();
    setStatus('Order given — the turn passes');
    endTurn();
    return;
  }
  render();syncUI();
  setStatus('Order set — order another pawn, or end the turn');
}

// ── A CHOICE WHERE A PIECE WAS DROPPED ──────────────────────────────────────
// A bishop dropped on a knight can merge or heal: the choice comes up on the same on-board chooser as
// the King's and the pieces', under the square it was dropped on, and a tap anywhere else puts it away.
function showDropChoice(at,choices){
  choices=rtChoices(choices);
  const old=document.getElementById('bishop-choice');if(old)old.remove();
  const sq=sqElAt(at);if(!sq)return;
  const box=document.createElement('div');box.id='bishop-choice';
  choices.forEach(([icon,label,act])=>{
    const b=document.createElement('button');b.className='king-choice-btn';b.innerHTML=uiLabel(icon,label);
    b.onclick=e=>{if(e)e.stopPropagation();box.remove();act();};
    box.appendChild(b);
  });
  document.body.appendChild(box);
  const r=sq.getBoundingClientRect(),bw=box.offsetWidth,bh=box.offsetHeight;
  box.style.left=Math.min(Math.max(r.left+r.width/2-bw/2,6),innerWidth-bw-6)+'px';
  box.style.top=(r.bottom+8+bh<=innerHeight-6?r.bottom+8:Math.max(6,r.top-8-bh))+'px';
  setTimeout(()=>document.addEventListener('pointerdown',function h(e){
    if(!box.contains(e.target)){box.remove();document.removeEventListener('pointerdown',h,true);}
  },true),10);
}

// ── THE PIECE CHOOSER: PAWNS AND BISHOPS ────────────────────────────────────
// A selected pawn or bishop of yours gets the same kind of on-board chooser as the King. A pawn: Fortify
// (1 Gold) while it is a plain pawn. A bishop: Scry, lit once it holds both its mana. (A Mage's Meteor is on its own square: syncDelayChip.) The chooser sits
// past the piece's reach (the pawn's 3x3, the bishop's 5x5) on its own side of the board, so it never
// covers a square it can act on.
let pieceChooser=null;
function dropPieceChooser(){if(pieceChooser){pieceChooser.remove();pieceChooser=null;}}
function closePieceChooser(){closeDelayChip();dropPieceChooser();}
function pieceChoices(i){
  const p=pieces[i],out=[];
  if(!p)return out;
  // part of the turn spent on an order: another pawn's order is all there is (ordersOnly)
  if(ordersOnly(p.color))return out;
  if(p.type==='pawn'){
    if(p.stripped)out.push(['strip','Helmet stripped',false,()=>{}]);   // says why there's no Fortify
    else if(!p.hero&&!p.fortified&&goldAllowed())out.push(['fortify','Fortify (1 Gold)',spawnRemaining()>=1,()=>fortifyAt(i)]);
    // a hero's Powers (js/utils/hero-moves.js); on an upright phone the panel right under the board has the same two
    // buttons, and these would cover it
    if(p.hero&&innerWidth<=480)return out;
    if(p.hero&&p.hero.stance&&!p.hero.captain)out.push([p.cross?'stanceX':'stancePlus',stanceLabel(p),true,()=>switchStance(i)]);
    if(p.hero&&p.hero.whirl)out.push(['whirl','Whirlwind',!whirlWait(i),()=>castWhirl(i),whirlWait(i)]);   // js/utils/swarm.js
    if(p.hero&&p.hero.blink)out.push(['blink','Blink',!blinkWait(i)&&!p.landed,()=>{selectedPieces=new Set([i]);startBlink();},blinkWait(i)]);
  }else if(p.type==='bishop'){
    const ready=(p.mana||0)>=2;
    out.push(['scry',ready?'Scry (2 mana)':'Scry (needs 2 mana)',ready,()=>{selectedPieces=new Set([i]);startScry();}]);
  }
  return out;
}
// A pawn's Delay sits on the pawn's own square, in the strip above its head, rather than in the chooser: on, the
// pawn's next move becomes an order for the next turn. It stays up while it is on, so it can always be turned
// off again (bumpDelay). On a phone's small square it is the clock and the number alone, across the whole top of the
// square so a finger can hit it, and the pawn stands a little smaller below it (.delay-room in SemunCraft.html).
// A Mage's Meteor sits on the Mage's square the same way (the user, 2026-12-28): dimmed until the mana is there.
let delayChip=null;
function closeDelayChip(){document.querySelectorAll('.sq.delay-room').forEach(q=>q.classList.remove('delay-room'));if(delayChip){delayChip.remove();delayChip=null;}}
function syncDelayChip(i){
  const p=i>=0?pieces[i]:null,meteor=!!p&&p.type==='mage'&&!ordersOnly(p.color);
  const sq=p&&(meteor||canDelay(i))?sqElAt(i):null;
  if(!sq){closeDelayChip();return;}
  const r=sq.getBoundingClientRect(),clip=document.getElementById('board-clip').getBoundingClientRect();
  // zoomed in and panned away: nothing floats outside the board
  if(r.top<clip.top-2||r.left<clip.left-2||r.right>clip.right+2||r.top+r.height*.3>clip.bottom){closeDelayChip();return;}
  if(!delayChip){
    delayChip=document.createElement('button');delayChip.id='delay-chip';
    delayChip.onclick=e=>{e.stopPropagation();if(delayChip.dataset.kind==='meteor')startMeteor();else bumpDelay();};
    document.body.appendChild(delayChip);
  }
  const small=r.width<64,mana=meteor?p.mana||0:0,ready=!meteor||mana>=METEOR_MANA;
  const text=meteor?(small?(ready?'':mana+'/'+METEOR_MANA):ready?'Meteor':'Mana '+mana+'/'+METEOR_MANA):(small?'':'Delay ')+orderTurns;
  document.querySelectorAll('.sq.delay-room').forEach(q=>{if(q!==sq)q.classList.remove('delay-room');});
  sq.classList.toggle('delay-room',small);
  const kind=meteor?'meteor':'delay';
  if(delayChip.dataset.text!==text||delayChip.dataset.kind!==kind){delayChip.dataset.text=text;delayChip.dataset.kind=kind;delayChip.innerHTML=uiLabel(kind,text);}
  delayChip.classList.toggle('on',!meteor&&orderTurns>0);
  delayChip.disabled=!ready;
  delayChip.setAttribute('aria-label',!meteor?'Delay '+orderTurns:ready?'Meteor, '+METEOR_MANA+' mana':'Meteor: '+mana+' of '+METEOR_MANA+' mana');
  const s=delayChip.style;
  s.left=(r.left+r.width/2)+'px';s.top=(r.top+r.height*(small?.03:.05))+'px';
  s.width=small?r.width*.94+'px':'';s.height=r.height*(small?.44:.28)+'px';s.fontSize=r.height*(small?.33:.16)+'px';
}
// called after every render, like syncKingChooser
function syncPieceChooser(){
  const i=selectedPieces.size===1&&!kingSelected?[...selectedPieces][0]:-1,p=i>=0?pieces[i]:null;
  const up=!!p&&p.color===myColor()&&!dragging&&!over&&!thinking&&isMyTurn()
    &&!skillPending();
  syncDelayChip(up?i:-1);
  const choices=up?pieceChoices(i):[];
  if(!choices.length){dropPieceChooser();return;}
  // rebuilt only when the piece or what it offers changes, so a tap in progress survives a re-render
  const key=i+'|'+choices.map(c=>c[0]+c[1]+(c[2]?'+':'-')+(c[4]||'')).join(',');
  if(!pieceChooser||pieceChooser.dataset.key!==key){
    dropPieceChooser();
    const box=document.createElement('div');box.id='piece-choice';box.dataset.key=key;
    choices.forEach(([icon,label,enabled,act,wait])=>{   // wait: turns until a power of Pip's is ready again
      const b=document.createElement('button');
      b.className='king-choice-btn';b.innerHTML=powerLabel(icon,label,wait);b.disabled=!enabled;
      b.onclick=e=>{e.stopPropagation();if(!over&&!thinking&&isMyTurn())act();};
      box.appendChild(b);
    });
    document.body.appendChild(box);pieceChooser=box;
  }
  const sq=sqElAt(i);if(!sq){closePieceChooser();return;}
  const reach=({bishop:2,rook:2,queen:2,mage:2,knight:2})[p.type]||(p.hero&&p.hero.pierce?2:1);
  const r=sq.getBoundingClientRect(),bw=pieceChooser.offsetWidth,bh=pieceChooser.offsetHeight;
  const below=r.bottom+reach*r.height+8,above=r.top-reach*r.height-8-bh;
  const rises=pawnForward(p.color)<0,behind=rises?below:above,ahead=rises?above:below;   // White pushes up, Black down
  const fits=t=>t>=6&&t+bh<=innerHeight-6;
  pieceChooser.style.left=Math.min(Math.max(r.left+r.width/2-bw/2,6),innerWidth-bw-6)+'px';
  pieceChooser.style.top=(fits(behind)||!fits(ahead)?behind:ahead)+'px';
}

// ── ACTIONS ──────────────────────────────────────────────────────────────────
function doSpawn(){
  if(over||thinking||!isMyTurn())return;
  const mc=myColor();
  if(ordersOnly(mc)){setStatus(HALF_TURN_MSG);return;}
  if(!goldAllowed()){setStatus('No spawning on this stage');return;}
  if(spawnRemaining()<1){setStatus(campaignLevel&&campaignLevel.spawnLimit?'No Gold left on this level':'Not enough Gold for a pawn (+1/'+GOLD_TURNS+' a turn)');return;}
  const ki=pieces.findIndex(p=>p&&p.color===mc&&p.type==='king');
  const bKi=pieces.findIndex(p=>isFoe(p,mc)&&p.type==='king');
  if(ki<0)return;
  if(kingBuilds()){setKingMode(ki,'spawn',true);return;}   // with Masonry it asks what to spawn, as the King's own Spawn does
  const cands=adj8(ki).filter(i=>!pieces[i]&&!isTileBlocked(i));if(!cands.length){setStatus('No empty squares near king!');return;}
  const best=bKi>=0?cands.reduce((a,b)=>cheb(a,bKi)<cheb(b,bKi)?a:b):cands[0];
  if(rtOrder('spawn',best))return;
  pieces[best]={type:'pawn',color:mc,hp:STATS.pawn.hp,maxHp:STATS.pawn.maxHp,newborn:true,firstMove:true};
  spawnLedger().push(whiteTurnCount);
  addLog('Spawned pawn ('+goldText(spawnRemaining())+' Gold left)');spawnFlash(best);SFX.arrive('pawn');tutCheckAction('spawn');endTurn();
}

// arrow keys: pieces only move by drag or tap, so point the player there
function moveAll(dr,dc){
  if(over||thinking||!isMyTurn())return;
  setStatus('Drag a piece to move it');
}

function doMergeAll(){
  if(over||thinking||!isMyTurn())return;
  if(ordersOnly(myColor())){setStatus(HALF_TURN_MSG);return;}
  if(orderTurns>0){setStatus('A delayed order is a move or a strike \u2014 set the Delay back to 0 to merge');return;}
  if(campaignLevel&&campaignLevel.noMerge){setStatus('No merge this round');return;}
  // the piece in hand merges, and nothing else: straight away if it has one partner, by a tap if it has more
  const sel=pieceInHand();
  if(sel>=0){
    const dests=getDragDests(sel),to=[...dests.merge];
    if(!to.length)setStatus("That piece has nothing to merge with");
    else if(to.length>1)setStatus('Tap the piece to merge with');
    else{selectedPieces=new Set();kingSelected=false;executeDrop(sel,to[0],dests);}
    return;
  }
  // nothing in hand: the merge that is ready, if there is only one; otherwise it is yours to choose
  const mc=myColor(),ready=[];
  for(let i=0;i<ROWS*COLS;i++){
    if(!pieces[i]||pieces[i].color!==mc)continue;
    for(const j of getDragDests(i).merge)if(!ready.some(r=>r[0]===j&&r[1]===i))ready.push([i,j]);
  }
  if(!ready.length)setStatus('No pieces ready to merge');
  else if(ready.length>1)setStatus('Tap a piece to merge first');
  else executeDrop(ready[0][0],ready[0][1],getDragDests(ready[0][0]));
}

function doSkip(){
  if(over||thinking||!isMyTurn())return;
  if(rtOrder('skip'))return;
  movedThisTurn=-1;
  addLog('Turn skipped');tutCheckAction('skip');
  SFX.move();
  endTurn();
}
