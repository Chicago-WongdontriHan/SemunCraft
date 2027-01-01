// ── RENDER ───────────────────────────────────────────────────────────────────
// the cracked helmet a stripped pawn wears (autoStrip in js/actions.js): the Fortify helmet, split by a red crack
const STRIP_BADGE_SVG='<svg viewBox="0 0 24 24" width="100%" height="100%">'
  +'<path d="M4.5 15 C4.5 8.6 7.8 4.8 12 4.8 C16.2 4.8 19.5 8.6 19.5 15 Z" fill="#dcd6c4" stroke="#241c10" stroke-width="1.8"/>'
  +'<path d="M2.8 15 H21.2" stroke="#241c10" stroke-width="2.2" stroke-linecap="round"/>'
  +'<path d="M12.6 4.9 L10.6 8.6 L13.4 10.6 L11.2 15" fill="none" stroke="#e0402e" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/></svg>';
function render(){
  replayCapture();   // a change on the board is written down for the replay (js/utils/replay-record.js)
  dropStaleDelay();
  clampViewport();
  updateExploredTiles();
  const boardEl=document.getElementById('board'); boardEl.innerHTML='';
  boardEl.style.gridTemplateColumns='repeat('+COLS+',1fr)';
  // the gap between tiles, thin but never thinner than a pixel
  boardEl.style.setProperty('--tile-ring',Math.max(1,Math.round(sqPx*0.018))+'px');
  // coordinates on a clouded square take the colour of the map's weather
  boardEl.style.setProperty('--fog-text',fogStyle().text);
  document.body.classList.toggle('hall',inHall());   // js/utils/finale-art.js
  chapterEndLook();   // js/utils/chapter-end.js
  document.body.classList.toggle('beach',onBeach());   // js/utils/beach.js
  const mc=viewColor();   // your own side's view, even while the other side is being played for you
  const ki=pieces.findIndex(p=>p&&p.color===mc&&p.type==='king');
  const oneStep=onlyStep()!==undefined;   // the first battle shows only the move it asks for (js/utils/first-battle.js)
  const prodTgts=kingSelected&&ki>=0?new Set(adj8(ki).filter(i=>!pieces[i]&&!isTileBlocked(i)&&(!oneStep||stepSpawns(i)))):new Set();
  const kingHits=kingSelected&&ki>=0&&!dragging&&!oneStep?kingAims(ki):new Set();   // whom he can strike, while he is in hand to spawn
  const targets=sideTargets(mc);
  // enemies straight beside a pawn of yours, which it can't attack: {enemy: [pawns]}
  const pawnBlocks=new Map();
  if(!oneStep)pieces.forEach((q,k)=>{if(q&&q.color===mc&&q.type==='pawn')pawnBlocked(k).forEach(j=>pawnBlocks.set(j,[...(pawnBlocks.get(j)||[]),k]));});
  const pawnUp=dragging?dragSrc:selectedPieces.size===1&&!kingSelected&&!targetMode?[...selectedPieces][0]:-1;   // the piece in hand
  // compute range highlight for single selected piece
  let selDests=null;
  if(selectedPieces.size===1&&!dragging&&!kingSelected&&!targetMode&&!(typeof blinkMode!=='undefined'&&blinkMode)){
    const selIdx=[...selectedPieces][0];
    const selP=pieces[selIdx];
    if(selP&&selP.color===mc)selDests=stepDests(selIdx);
  }
  // delayed orders: the squares an order can reserve, and where the orders already out are going
  const inHand=typeof pieceInHand==='function'?pieceInHand():-1;
  const orderSel=typeof orderTurns!=='undefined'&&(orderTurns>0||(inHand>=0&&pieces[inHand].type==='siege'))?inHand:-1;
  const orderZone=orderSel>=0?orderTargets(orderSel):null;
  const waves=bossRise(waveMarks());   // a campaign wave about to land (js/utils/waves.js)
  const orderMarks=new Map();
  // (an enemy's orders stay hidden, except those of a campaign pawn that moves by Ambush: seeing them is the lesson)
  for(let k=0;k<ROWS*COLS;k++){const q=pieces[k];if(!q||(q.color!==mc&&!q.delay&&gameMode!=='replay')||!q.order)continue;
    const was=orderMarks.get(q.order.to);      // two orders on one square: the one arriving first is the one drawn
    if(!was||q.order.turns<was.turns)orderMarks.set(q.order.to,{piece:q,turns:q.order.turns,from:k});}
  // scrying: every square out of sight the bishop can light, drawn over the fog (scryArea in actions.js)
  // (and every square a hero can Blink to: js/utils/hero-moves.js)
  const scryZone=typeof blinkMode!=='undefined'&&blinkMode?new Set(blinkTargets(blinkSrc)):typeof scryMode!=='undefined'&&scryMode&&scrySrc>=0?scryArea(scrySrc):null;
  const scryMark=(sq,i)=>{if(scryZone&&scryZone.has(i)){sq.classList.add('scry-zone');const m=document.createElement('span');m.className='scry-mark';sq.appendChild(m);}};
  // aiming a meteor: the 7x7 around the Mage, which any 2x2 it lands on has to lie inside (meteorArea)
  const meteorZone=typeof meteorMode!=='undefined'&&meteorMode&&meteorSrc>=0?meteorArea(meteorSrc):null;
  const meteorZoneMark=(sq,i)=>{if(meteorZone&&meteorZone.has(i)){sq.classList.add('meteor-zone');const m=document.createElement('span');m.className='meteor-zone-mark';sq.appendChild(m);}};
  // a pending meteor rings every one of its four tiles in fire, through the fog and for both sides —
  // the whole point is that its target sees it coming (meteors in js/state.js)
  const wallMark=wallMarker();   // js/utils/finale-art.js
  const bossMark=bossMarker();   // a campaign monster's marks (js/utils/boss-art.js), seen through the fog too
  const guardMark=guardMarker();   // a camp's guards, and the Gold (js/utils/guards.js)
  const boatMark=boatMarker();   // pirates on their way ashore (js/utils/pirates.js)
  const meteorMark=(sq,i)=>{
    bossMark(sq,i);boatMark(sq,i);guardMark(sq,i);
    const m=meteors.find(mm=>mm.tiles.includes(i));
    if(!m)return;
    sq.classList.add('meteor-ring');
    const badge=document.createElement('span');badge.className='meteor-count';badge.textContent=m.turns;
    badge.style.fontSize=Math.max(9,Math.round(sqPx*.22))+'px';
    sq.appendChild(badge);
  };
  // what a Mage's fire trajectory or a meteor's strike leaves behind: the ground smoulders a turn
  // afterward, through the fog and for both sides, purely cosmetic (flareTiles in js/state.js)
  const flareMark=(sq,i)=>{if(flareLit(i))burnMark(sq,i);};
  // a campaign stage's goal squares (the gate to reach, the floor to hold) and a wave about to land
  // (js/utils/waves.js), through the fog too: a stage may start with Map Cheat off
  const campaignMark=(sq,i)=>{
    wallMark(sq,i);
    if(campaignLevel&&campaignLevel.squares&&campaignLevel.squares.some(([gr,gc])=>idx(gr,gc)===i)){sq.classList.add('goal-tile');if(campaignLevel.planks)sq.classList.add('planks');
      const gate=gateArt(i);if(gate){sq.classList.add('gate');sq.appendChild(gate);}}   // js/utils/gate.js
    const wave=waves.get(i);
    if(!wave)return;
    sq.classList.add('wave-dest');
    const g=document.createElement('span');g.className='wave-mark';
    g.innerHTML=pieceSVG(pieceArt(wave.piece),'b',mapTheme,Math.floor(sqPx*.82));
    sq.appendChild(g);
    const n=document.createElement('span');n.className='order-count wave-count';n.textContent=wave.turns;
    n.style.fontSize=Math.max(11,Math.round(sqPx*.28))+'px';
    sq.appendChild(n);
  };
  // the piece the action guide is for: the one being dragged, else the one selected
  const guideSrc=dragging&&dragDests?dragSrc:selDests?[...selectedPieces][0]:-1;
  const heroUp=guideSrc>=0&&pieces[guideSrc]&&pieces[guideSrc].hero;   // where a hero who has a stance or a reach of his own strikes from here
  const heroReach=new Set(heroUp&&(heroUp.stance||heroUp.pierce)&&!blinkMode?pawnRange(guideSrc):[]);
  const bushes=new Set(guideSrc>=0?bushAims(guideSrc):targetMode&&targetSrc>=0?bushAims(targetSrc):[]);   // to be aimed at blind
  const pipW=Math.max(2,Math.floor(sqPx*.10))+'px';
  const pipH=Math.max(2,Math.floor(sqPx*.07))+'px';

  for(let r=0;r<ROWS;r++){
    for(let c=0;c<COLS;c++){
      const i=idx(r,c);
      const sq=document.createElement('div');
      const thm=boardLook();
      sq.className='sq '+((r+c)%2===0?'lt':'dk');
      sq.style.background=(r+c)%2===0?thm.lt:thm.dk;
      sq.style.width=sqPx+'px'; sq.style.height=sqPx+'px';
      // fog of war: three visibility states
      const vis=tileVisibility(i);
      // theme scenery / obstacle sticker, under everything else the square holds
      if(vis!=='unknown'&&typeof tileArt==='function'){const art=tileArt(i);if(art)sq.appendChild(art);}
      // the springs and the mines are landmarks: their place stays known through the fog
      const res=typeof RESOURCE_TILES!=='undefined'?RESOURCE_TILES[tileData[i]]:null;
      if(res)sq.classList.add('tile-'+tileData[i]);
      if(vis==='unknown'){
        // unexplored — thick cloud hides everything
        sq.classList.add('fog','fog-unknown');
        sq.appendChild(fogCover(i,'unknown'));
        campaignMark(sq,i);scryMark(sq,i);meteorMark(sq,i);flareMark(sq,i);meteorZoneMark(sq,i);
        if(res){sq.title=tileData[i]==='spring'?springTip(i):RESOURCE_TIPS[tileData[i]];sq.appendChild(pawnNeededBadge(tileData[i],true));if(tileData[i]==='spring')sq.appendChild(springStockBadge(i));}
        if(c===0){const l=document.createElement('span');l.className='coord coord-rank';l.textContent=ROWS-r;sq.appendChild(l);}
        if(r===ROWS-1){const l=document.createElement('span');l.className='coord coord-file';l.textContent=FILES[c];sq.appendChild(l);}
        boardEl.appendChild(sq);
        continue;
      }
      if(vis==='explored'){
        // explored but no scout — show obstacles and terrain under light fog, hide enemy pieces
        const ttype2=tileData[i];
        if(ttype2){
          const cssType2=ttype2==='sandstone-spawner'?'sandstone-spawner':ttype2;
          sq.classList.add('tile-'+cssType2);
          if(isTileBlocked(i))sq.classList.add('tile-blocked');
          if(ttype2==='sandstone-spawner'){
            const arch=document.createElement('div');arch.className='spawner-arch';sq.appendChild(arch);
          }
        }
        sq.classList.add('fog','fog-explored');
        sq.appendChild(fogCover(i,'explored'));
        campaignMark(sq,i);scryMark(sq,i);meteorMark(sq,i);flareMark(sq,i);meteorZoneMark(sq,i);
        if(res){sq.title=tileData[i]==='spring'?springTip(i):RESOURCE_TIPS[tileData[i]];sq.appendChild(pawnNeededBadge(tileData[i],true));if(tileData[i]==='spring')sq.appendChild(springStockBadge(i));}
        if(c===0){const l=document.createElement('span');l.className='coord coord-rank';l.textContent=ROWS-r;sq.appendChild(l);}
        if(r===ROWS-1){const l=document.createElement('span');l.className='coord coord-file';l.textContent=FILES[c];sq.appendChild(l);}
        boardEl.appendChild(sq);
        continue;
      }
      const ttype=tileData[i];
      if(ttype){
        const cssType=ttype==='sandstone-spawner'?'sandstone-spawner':ttype;
        sq.classList.add('tile-'+cssType);
        if(isTileBlocked(i))sq.classList.add('tile-blocked');
        if(ttype==='sandstone-spawner'){
          const arch=document.createElement('div');arch.className='spawner-arch';sq.appendChild(arch);
        }
      }

      // a mine or a spring while a pawn works it: it pulses, and a badge says what it adds each turn (a dry
      // spring says so instead, and doesn't pulse — there's nothing to draw until it refills)
      const springDry=ttype==='spring'&&springs[i]&&springs[i].stock<=0;
      if(RESOURCE_TILES[ttype]&&pieces[i]&&pieces[i].type==='pawn'&&!pieces[i].fortified){
        if(!springDry)sq.classList.add('tile-worked');
        const b=document.createElement('span');b.className='res-badge res-badge-'+RESOURCE_TILES[ttype]+(springDry?' res-badge-dry':'');
        b.textContent=ttype==='mine'?(mineRate(pieces[i].color)>1?'+0.33':'+0.16'):(springDry?'dry':'+'+ELIXIR_RATE);
        b.style.fontSize=Math.max(11,Math.round(sqPx*.28))+'px';sq.appendChild(b);
      }
      // the spring and the mine need a plain pawn: say so until one stands there (a knight or a fortified
      // pawn on it earns nothing)
      if(RESOURCE_TILES[ttype]){
        sq.title=ttype==='spring'?springTip(i):RESOURCE_TIPS[ttype];
        if(!(pieces[i]&&pieces[i].type==='pawn'&&!pieces[i].fortified))sq.appendChild(pawnNeededBadge(ttype,false));
        if(ttype==='spring')sq.appendChild(springStockBadge(i));
      }
      // an order's reserved square, and the piece that has one out
      if(orderZone&&orderZone.has(i))sq.classList.add('order-target');
      if(pieces[i]&&pieces[i].color===mc&&pieces[i].order)sq.classList.add('order-from');
      const mark=orderMarks.get(i);
      if(mark){
        sq.classList.add('order-dest');
        const g=document.createElement('span');g.className='order-mark';
        g.innerHTML=pieceSVG(pieceArt(mark.piece),mark.piece.color,mapTheme,Math.floor(sqPx*.82));
        sq.appendChild(g);
        const n=document.createElement('span');n.className='order-count';n.textContent=mark.turns;
        n.style.fontSize=Math.max(9,Math.round(sqPx*.24))+'px';
        sq.appendChild(n);
      }
      campaignMark(sq,i);
      // scrying: the squares this bishop may light, and the ones already burning
      scryMark(sq,i);meteorMark(sq,i);flareMark(sq,i);meteorZoneMark(sq,i);
      const lit=typeof scryLit==='function'&&scryLit(i,mc);
      if(lit)sq.classList.add('scry-lit');
      // a tutorial scarecrow board: every square its piece can hit (tutReachAt in js/tutorial.js)
      if(typeof tutReachAt==='function'&&tutReachAt(i))sq.classList.add('tut-reach');
      if(heroReach.has(i)&&!isTileBlocked(i))sq.classList.add('hero-reach');
      // action guide: what the tapped or dragged piece can do on this square (drawn over the piece below)
      let guide=null;
      if(dragging&&dragDests){
        if(i===dragSrc)sq.style.opacity='0.28';
        else guide=bushes.has(i)?bushGuide(dragSrc,i):guideAt(dragDests,i);
      }else if(targetMode&&targetSrc>=0&&pieces[targetSrc]){
        const p=pieces[targetSrc];
        if(p.type==='bishop'){
          if(pieces[i]&&pieces[i].color===mc&&i!==targetSrc)sq.classList.add('drop-heal');
          if(bushes.has(i))sq.classList.add('drop-atk');
        }else{
          const atk=new Set(fireRange(targetSrc).filter(j=>isFoe(pieces[j],mc)&&!isConcealedFrom(j,mc)));
          if(atk.has(i)||bushes.has(i))sq.classList.add('drop-atk');
        }
      }else{
        if(kingSelected&&i===ki)sq.classList.add('sel');
        else if(selectedPieces.has(i))sq.classList.add('sel');
        if(selDests)guide=bushes.has(i)?bushGuide(guideSrc,i):guideAt(selDests,i);
        if(!dragging&&i===blackLastFrom&&!inCover(i,mc))sq.classList.add('last-from');
        if(!dragging&&i===blackLastTo&&!isConcealedFrom(i,mc))sq.classList.add('last-to');
      }

      // undergrowth: an enemy hidden here isn't drawn, or only faintly once it has given itself away (hiddenFromView)
      const concealedHere=isConcealedFrom(i,mc);
      // attack/heal target indicators
      const isAtkTarget=Object.entries(targets).some(([s,t])=>parseInt(t)===i&&pieces[parseInt(s)]&&pieces[parseInt(s)].color===mc&&pieces[parseInt(s)].type!=='bishop');
      const isHealTarget=Object.entries(targets).some(([s,t])=>parseInt(t)===i&&pieces[parseInt(s)]&&pieces[parseInt(s)].color===mc&&pieces[parseInt(s)].type==='bishop');
      const hasTarget=targets[i]!==undefined&&pieces[i]&&pieces[i].color===mc;
      if(isAtkTarget)sq.classList.add('atk-target');
      if(isHealTarget)sq.classList.add('heal-target');
      if(hasTarget)sq.classList.add('has-target');

      let p=(dragging&&i===dragSrc)?null:pieces[i];
      if(p&&hiddenFromView(i,mc))p=null;
      // the king in spawn mode: a ghost pawn on each square one can be placed on
      if(!p&&prodTgts.has(i))guide='spawn';
      if(p&&kingHits.has(i))guide='attack';
      if(p){
        const div=document.createElement('div');div.className='piece'+(concealedHere?' piece-concealed':'');
        if(p.newborn){const aura=document.createElement('div');aura.className='newborn-aura';div.appendChild(aura);}
        // piece artwork comes from the map theme's set in pieces/
        const svgWrap=document.createElement('div');svgWrap.className='piece-art';
        svgWrap.style.cssText='position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:1;';
        svgWrap.innerHTML=pieceSVG(pieceArt(p),p.color,mapTheme,Math.floor(sqPx*artScale(p.type)));
        div.appendChild(svgWrap);
        // standing in undergrowth: leaves in front of the piece, under its HP pips
        if(tileData[i]==='undergrowth'&&typeof undergrowthFront==='function')div.appendChild(undergrowthFront());
        const bar=document.createElement('div');bar.className='hp-bar';

        if(p.boss){sq.classList.add('boss-here');bar.className='boss-hp';bar.innerHTML=bossHpHtml(p);}
        else for(let h=0;h<p.maxHp;h++){const pip=document.createElement('div');pip.className='hp-pip '+(h<p.hp?'full-':'empty-')+p.color;pip.style.width=pipW;pip.style.height=pipH;bar.appendChild(pip);}
        div.appendChild(bar);
        // a pawn whose helmet a bishop stripped wears a cracked one, top right: it can never be fortified again
        if(p.type==='pawn'&&p.stripped){
          const b=document.createElement('div');b.className='strip-badge';b.innerHTML=STRIP_BADGE_SVG;
          const bs=Math.max(12,Math.floor(sqPx*.32))+'px';b.style.width=bs;b.style.height=bs;
          div.appendChild(b);
        }
        if(p.landed&&p.color===mc&&typeof landedBadge==='function')div.appendChild(landedBadge());   // js/utils/landing.js
        if(p.hero&&p.color===mc&&(p.hero.whirl||p.hero.blink)){   // js/utils/hero-moves.js
          const set=document.createElement('div');set.className='hero-readies';set.style.fontSize=Math.max(9,Math.floor(sqPx*.24))+'px';
          set.innerHTML=heroBadges(i);div.appendChild(set);
        }
        // mana pips for bishops
        if(p.type==='bishop'){
          const manaMax=2,mana=p.mana||0;
          const mpW=Math.max(3,Math.floor(sqPx*.09))+'px';
          const mpH=mpW;
          const mbar=document.createElement('div');mbar.className='mana-bar';

          for(let m=0;m<manaMax;m++){const mp=document.createElement('div');mp.className='mana-pip'+(m<mana?'':' empty');mp.style.width=mpW;mp.style.height=mpH;mbar.appendChild(mp);}
          div.appendChild(mbar);
        }
        sq.appendChild(div);
      }
      // straight beside a pawn of yours: a small mark on the edge they share, a large one while that pawn is in hand
      if(p&&pawnBlocks.has(i))for(const k of pawnBlocks.get(i)){
        if(k!==pawnUp)sq.appendChild(pawnBlockMark(k,i));
        else if(!guide)guide='blocked';
      }
      if(guide){
        if(guide==='merge'||guide==='merge-heal')sq.classList.add('guide-merge-tile');
        sq.appendChild(guideEl(guide,guide==='spawn'||kingHits.has(i)?ki:guideSrc,i));
      }

      // animals rendered in separate overlay by renderAnimalOverlay()
      if(lit){
        // how many of your turns the light has left
        const turns=Math.max(...scans.filter(sc=>sameTeam(sc.color,mc)&&sc.tiles.includes(i)).map(sc=>sc.turns));
        const n=document.createElement('span');n.className='scry-count';n.textContent=turns;sq.appendChild(n);
      }
      if(c===0){const l=document.createElement('span');l.className='coord coord-rank';l.textContent=ROWS-r;sq.appendChild(l);}
      if(r===ROWS-1){const l=document.createElement('span');l.className='coord coord-file';l.textContent=FILES[c];sq.appendChild(l);}
      boardEl.appendChild(sq);
    }
  }
  // the king's Spawn / Move chooser follows the king, and goes once the king is put down; a pawn's or
  // bishop's chooser does the same, and the side buttons follow the selection
  if(typeof syncPieceChooser==='function')syncPieceChooser();
  if(typeof syncPieceButtons==='function')syncPieceButtons();
  renderUnitList();   // your pieces in the left panel (js/utils/unit-list.js)
}

// ── THE SPRING AND THE MINE ──────────────────────────────────────────────────
// Both only work for a pawn, so until one stands there each carries a small pawn badge, ringed in its
// resource's colour; hovering the square says what it does.
const RESOURCE_TIPS={
  mine:'Gold mine: a plain pawn standing here earns +0.16 Gold at the end of each of your turns, +0.33 with the Deep Mine upgrade'};
// a spring holds SPRING_CAP Elixir of its own; drawing from it (ELIXIR_RATE a turn) empties it, and whenever
// it's below cap it gains 1 back every SPRING_REFILL turns left undisturbed, held or not
function springTip(i){
  const sp=springs[i];
  if(!sp||sp.stock>=SPRING_CAP)return 'Elixir spring: full ('+SPRING_CAP+' Elixir). A plain pawn standing here draws '+ELIXIR_RATE+' a turn until it runs dry, then it recovers 1 Elixir every '+SPRING_REFILL+' turns.';
  if(sp.stock<=0)return 'Elixir spring: dry. It recovers 1 Elixir every '+SPRING_REFILL+' turns until it’s full again.';
  return 'Elixir spring: '+sp.stock.toFixed(1)+' of '+SPRING_CAP+' Elixir left. A plain pawn standing here draws '+ELIXIR_RATE+' a turn; below full, it also recovers 1 every '+SPRING_REFILL+' turns.';
}
// the number in it right now, out of SPRING_CAP — its own corner, always on, fog or not: a hover tooltip
// alone doesn't reach a phone
function springStock(i){ const sp=springs[i]; return sp?sp.stock:SPRING_CAP; }
function springStockBadge(i){
  const stock=springStock(i);
  const b=document.createElement('span');
  b.className='res-stock'+(stock<=0?' res-stock-dry':'');
  b.textContent=(stock<=0?'0':stock%1===0?String(stock):stock.toFixed(1))+'/'+SPRING_CAP;
  b.style.fontSize=Math.max(9,Math.round(sqPx*.19))+'px';
  return b;
}
// the badge shows the game's own pawn, in your colour; under fog it sits in the middle of the square,
// where it also marks the tile as a landmark
function pawnNeededBadge(tile,fog){
  const b=document.createElement('span');b.className='res-need res-need-'+RESOURCE_TILES[tile]+(fog?' res-need-fog':'');
  b.innerHTML=pieceSVG('pawn',myColor(),mapTheme,48,true);
  return b;
}

// ── ACTION GUIDE ─────────────────────────────────────────────────────────────
// A tapped or dragged piece shows what it can do: a see-through copy of itself where it can move,
// a red target on enemies it can attack, and on friendly pieces in reach the piece a merge would
// make (with a blue +) and/or a green heart for a heal. Tapping a marker takes that action.
function guideAt(d,i){
  if(d.attack.has(i))return 'attack';
  // a level without merging offers nothing on the allies a merge would use (dropping there is refused)
  if(d.merge.has(i)&&campaignLevel&&campaignLevel.noMerge)return null;
  const merge=d.merge.has(i),heal=d.heal.has(i);
  if(merge&&heal)return 'merge-heal';
  if(merge)return 'merge';
  if(heal)return 'heal';
  return d.move.has(i)?'move':null;
}
const GUIDE_TARGET='<svg class="guide-mark" viewBox="0 0 100 100"><g fill="none" stroke-linecap="round">'
  +'<circle cx="50" cy="50" r="33" stroke="rgba(50,6,2,.6)" stroke-width="12"/>'
  +'<path d="M50 6 V24 M50 76 V94 M6 50 H24 M76 50 H94" stroke="rgba(50,6,2,.6)" stroke-width="12"/>'
  +'<circle cx="50" cy="50" r="33" stroke="#FF4A36" stroke-width="6"/>'
  +'<path d="M50 6 V24 M50 76 V94 M6 50 H24 M76 50 H94" stroke="#FF4A36" stroke-width="6"/></g></svg>';
const GUIDE_RING=(fill,stroke,dash)=>'<svg class="guide-mark" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="'+fill
  +'" stroke="'+stroke+'" stroke-width="5"'+(dash?' stroke-dasharray="11 7"':'')+'/></svg>';
const GUIDE_MERGE_BADGE='<svg class="guide-badge guide-badge-l" viewBox="-20 -20 40 40"><circle r="16" fill="#2E8FE0" stroke="#0B2A4A" stroke-width="3.5"/>'
  +'<path d="M-8 0 H8 M0 -8 V8" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>';
const GUIDE_SPAWN_BADGE='<svg class="guide-badge guide-badge-r" viewBox="-20 -20 40 40"><circle r="16" fill="#F2B233" stroke="#4A3208" stroke-width="3.5"/>'
  +'<path d="M-8 0 H8 M0 -8 V8" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>';
const GUIDE_HEAL_BADGE='<svg class="guide-badge guide-badge-r" viewBox="-20 -20 40 40"><circle r="16" fill="#2FBF5A" stroke="#0E3A1A" stroke-width="3.5"/>'
  +'<path d="M0 9 C-14 -1 -9 -13 0 -6 C9 -13 14 -1 0 9 Z" fill="#fff"/></svg>';
// a sword struck through: this pawn can't attack this enemy (pawnBlocked in js/movement.js)
const NO_ATTACK_ART='<circle cx="50" cy="50" r="42" fill="rgba(24,18,12,.82)" stroke="#F4EBD0" stroke-width="6"/>'
  +'<g fill="none" stroke-linecap="round"><path d="M68 30 L38 62" stroke="#F4EBD0" stroke-width="11"/><path d="M29 52 L48 71" stroke="#F4EBD0" stroke-width="8"/>'
  +'<path d="M21 21 L79 79" stroke="#181208" stroke-width="18"/><path d="M21 21 L79 79" stroke="#FF4A36" stroke-width="10"/></g>';
// (the large one is a red ring and bar only, so the enemy under it stays in sight)
const GUIDE_NO_ATTACK='<svg class="guide-mark" viewBox="0 0 100 100"><g fill="none" stroke-linecap="round">'
  +'<g stroke="rgba(24,18,12,.6)" stroke-width="14"><circle cx="50" cy="50" r="40"/><path d="M22 22 L78 78"/></g>'
  +'<g stroke="#FF4A36" stroke-width="7"><circle cx="50" cy="50" r="40"/><path d="M22 22 L78 78"/></g></g></svg>';
// on the edge between the pawn on k and the enemy on i, drawn in the enemy's square
function pawnBlockMark(k,i){
  const b=document.createElement('span'),size=Math.max(15,Math.round(sqPx*.34));
  b.className='pawn-block';b.style.width=b.style.height=size+'px';
  b.style.left=50+50*(COL(k)-COL(i))+'%';b.style.top=50+50*(ROW(k)-ROW(i))+'%';
  b.innerHTML='<svg viewBox="0 0 100 100" width="100%" height="100%">'+NO_ATTACK_ART+'</svg>';
  return b;
}
function guideEl(kind,src,i){
  const el=document.createElement('div');el.className='guide guide-'+kind;
  const sp=pieces[src];if(!sp)return el;
  const size=Math.floor(sqPx*.86);
  if(kind==='move'){
    el.innerHTML='<div class="guide-piece">'+pieceSVG(pieceArt(sp),sp.color,mapTheme,size)+'</div>';
  }else if(kind==='spawn'){
    // src is the king: a ghost pawn of its colour with a gold + (or the piece it recruits, with Masonry)
    el.innerHTML='<div class="guide-piece">'+pieceSVG(kingRecruit||'pawn',sp.color,mapTheme,size)+'</div>'+GUIDE_SPAWN_BADGE;
  }else if(kind==='attack'){
    el.innerHTML=GUIDE_TARGET;
  }else if(kind==='blocked'){
    el.innerHTML=GUIDE_NO_ATTACK;
  }else if(kind==='heal'){
    el.innerHTML=GUIDE_RING('rgba(67,211,107,.16)','#43D36B')+GUIDE_HEAL_BADGE;
  }else{
    // a merge shows the piece it makes over the faded ally (a bishop on a wounded knight can also heal)
    const t=pieces[i],nt=t?mergeResultType(sp,t):null;
    el.innerHTML=GUIDE_RING('rgba(58,160,240,.16)','#3AA0F0',true)
      +(nt?'<div class="guide-piece">'+pieceSVG(nt,sp.color,mapTheme,size)+'</div>':'')
      +GUIDE_MERGE_BADGE+(kind==='merge-heal'?GUIDE_HEAL_BADGE:'');
  }
  return el;
}

function sqElAt(i){
  return document.getElementById('board').children[ROW(i)*COLS+COL(i)]||null;
}
// (a heal or an arrival in the fog would give away what is there, so it doesn't flash: squareSeen in js/state.js)
function flashSq(i,cls){
  if((cls==='heal-flash'||cls==='order-flash')&&!squareSeen(i))return;
  const el=sqElAt(i);if(!el)return;el.classList.add(cls);setTimeout(()=>el&&el.classList.remove(cls),500);}
function spawnFlash(i){
  if(!squareSeen(i))return;
  const el=sqElAt(i);if(!el)return;
  const p=el.querySelector('.piece');
  if(p){p.style.animation='none';void p.offsetWidth;p.style.animation='spawnPop .45s cubic-bezier(.2,1.6,.4,1)';setTimeout(()=>{if(p)p.style.animation='';},500);}
  // ring burst at tile center
  const rect=el.getBoundingClientRect();
  const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  const ring=document.createElement('div');
  ring.style.cssText='position:fixed;pointer-events:none;z-index:600;'
    +'left:'+cx+'px;top:'+cy+'px;'
    +'width:'+sqPx+'px;height:'+sqPx+'px;'
    +'border-radius:50%;border:3px solid rgba(200,240,80,.8);'
    +'animation:spawnRing .45s ease-out forwards;';
  document.body.appendChild(ring);
  setTimeout(()=>ring.remove(),480);
}

function mergeFlash(i){
  if(!squareSeen(i))return;
  const el=sqElAt(i);if(!el)return;
  // only the artwork hops (the pips stay put), and the hop stays inside the square
  const p=el.querySelector('.piece-art')||el.querySelector('.piece');
  if(p){p.style.animation='none';void p.offsetWidth;p.style.animation='mergeFlash .55s ease-out';setTimeout(()=>{if(p)p.style.animation='';},600);}
  // two rings for merge
  const rect=el.getBoundingClientRect();
  const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  [0,120].forEach(delay=>{
    const ring=document.createElement('div');
    ring.style.cssText='position:fixed;pointer-events:none;z-index:600;'
      +'left:'+cx+'px;top:'+cy+'px;'
      +'width:'+(sqPx*1.1)+'px;height:'+(sqPx*1.1)+'px;'
      +'border-radius:50%;border:2.5px solid rgba(100,200,255,.85);'
      +'animation:spawnRing .5s ease-out forwards;animation-delay:'+delay+'ms;opacity:0;';
    ring.style.animationFillMode='both';
    document.body.appendChild(ring);
    setTimeout(()=>ring.remove(),650+delay);
  });
}
