// ── REAL TIME: THE MOVE THAT WAITS ───────────────────────────────────────────
// A move chosen before its player may move again goes by itself when they may (rtOrder in realtime.js). Until then it is
// drawn on the board, with a small clock that ticks down to when it goes (the user, 2026-12-29: "it should show the queued
// action and small clock ticking on top so that the user knows the action was received and they should wait"): a line from
// the piece to a faint picture of what it will do there. Skip and research have no square: their button wears the clock.
// Only this page draws it; nobody else is told. It lies over the board, so that render() needn't know of it, and lets
// every tap through. rtQueueDraw is called with the ring (rtRing), ten times a second.
const RT_SLOW=300;   // ms: a move sent at once is drawn too if it is still unanswered after this

// what an order will do, for the drawing: {id, k, from, to, does, spots:[[from,to]], area}. Read before the hand is put
// away, and only from what this player can see: an enemy hidden where the piece is going is not given away
function rtQueueShow(order,from,to){
  const {k,a}=order,show={id:order.id,k,from,to,does:k,spots:[],area:null};
  if(k==='research')show.what=a[0];
  if(k==='drop'){
    const d=getDragDests(from),seen=()=>isFoe(pieces[to],myColor())&&squareSeen(to);
    show.does=a[2]?{attackUp:'attack',next:'move'}[a[2]]||a[2]
      :order.d||pieces[from].type==='siege'?(seen()?'attack':'move')
      :d.merge.has(to)?'merge':d.heal.has(to)?'heal':seen()||bushAims(from).includes(to)?'attack':'move';
    show.spots=[[from,to]];
    if(order.g&&show.does==='move'){   // the others in hand go the same way, those that can (executeDrop)
      const dr=ROW(to)-ROW(from),dc=COL(to)-COL(from);
      for(const i of order.g)if(i!==from&&pieces[i]&&inB(ROW(i)+dr,COL(i)+dc)){const j=idx(ROW(i)+dr,COL(i)+dc);if(getDragDests(i).move.has(j))show.spots.push([i,j]);}
    }
  }else if(k==='spawn'||k==='recruit'){
    show.from=kingOf(myColor());show.does='spawn';show.spots=[[show.from,to]];show.piece=k==='recruit'?a[1]:'pawn';
  }else if(k==='scry'||k==='meteor'){
    show.to=a[1];show.area=k==='scry'?scryBox(a[1]):meteorBox(a[1]);
  }else if(from>=0)show.to=from;   // fortify, unsiege: on the piece's own square
  return show;
}
// the order to draw now, and when it goes: {show, left: ms still to wait, part: of the wait gone by (0 to 1)}, or null
function rtQueued(){
  if(!rtOn()||over||pvpWatching()||isOut(myColor())||!rt.show)return null;
  const now=performance.now(),order=rt.queued||rt.sent;
  if(!order||order.id!==rt.show.id)return null;
  if(!rt.queued&&!rt.waited&&now-rt.sentAt<RT_SLOW)return null;
  const left=rt.queued?Math.max(0,rtGoesAt()-now):0,whole=rt.sent?rt.pace*1000:rt.wait;
  return {show:rt.show,left,part:left===Infinity?0:Math.max(0,Math.min(1,1-left/whole))};
}
// when the move that waits may go; one still unanswered will have been played as it was sent
function rtGoesAt(){return rt.sent?rt.sentAt+rt.pace*1000:rt.ready;}
// a new board: the move that waits is dropped once its piece is gone. Says so, and is true, if it was
function rtQueueLost(){
  const o=rt.queued;
  if(!o||!o.t||(pieces[o.a[0]]&&pieces[o.a[0]].color===myColor()&&pieces[o.a[0]].type===o.t))return false;
  rt.queued=null;
  setStatus('The '+o.t+' that was to move is gone — choose another move');rt.hush=performance.now()+2500;
  return true;
}

// ── drawing it ──
const RT_CLOCK='<span class="rtq-face"><i></i></span><b></b>';
let rtqDrawn='';     // what the overlay holds, to be drawn again only when that changes
function rtQueueDraw(){
  const box=document.getElementById('rt-queue'),frame=document.getElementById('rt-queue-btn');if(!box||!frame)return;
  const q=rtQueued(),s=q&&q.show;
  const btn=s&&(s.k==='skip'?document.getElementById('btn-skip'):s.k==='research'?document.querySelector('.up-btn[data-up="'+rtqBox(s)+'"]'):null);
  const r=btn&&btn.offsetWidth?btn.getBoundingClientRect():null;
  const key=!q?'':[s.id,!!r,sqPx,COLS,mapTheme].join();
  if(key!==rtqDrawn){
    rtqDrawn=key;
    box.innerHTML=q&&!r?rtQueueArt(s):'';
    frame.innerHTML=r?'<div class="rtq-clock">'+RT_CLOCK+'</div>':'';
    frame.style.display=r?'':'none';
  }
  if(!q)return;
  const clock=(r?frame:box).querySelector('.rtq-clock');if(!clock)return;
  // the hand steps on every half second, once round in the whole wait
  const step=secs=>Math.round(secs*2)/2,whole=(rt.sent?rt.pace*1000:rt.wait)/1000,gone=q.left===Infinity?0:1-Math.min(1,step(q.left/1000)/whole);
  clock.style.setProperty('--gone',(gone*360).toFixed(0)+'deg');
  const word=q.left===Infinity||q.left<=0?'…':String(Math.ceil(q.left/1000)),n=clock.lastChild;
  if(n.textContent!==word)n.textContent=word;
  if(r){Object.assign(frame.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});return;}
  // on top of the square it is about, but never out of the part of the board in view
  const [x,y]=rtqPlace(s),w=clock.offsetWidth,h=clock.offsetHeight,keep=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  clock.style.left=keep(x*sqPx-w/2,2-boardPanX,boardFrameW()-boardPanX-w-2)+'px';
  clock.style.top=keep(y*sqPx-h*.6,2-boardPanY,boardFrameH()-boardPanY-h-2)+'px';
}
// the box an upgrade is in: the second of a kind shares the first's
function rtqBox(s){return UPGRADES[s.what].after||s.what;}
// where the clock stands, in squares: over the middle of the square's top edge, or its lower one if the piece itself is right above
function rtqPlace(s){
  if(s.area)return [(Math.min(...s.area.map(COL))+Math.max(...s.area.map(COL))+1)/2,Math.min(...s.area.map(ROW))];
  const i=s.to>=0?s.to:kingOf(myColor());   // Skip or research with its button put away: over the King
  return [COL(i)+.5,ROW(i)+(s.from!==i&&s.from===i-COLS?1:0)];
}
function rtQueueArt(s){
  const at=(i,cls,html,n=1)=>'<div class="'+cls+'" style="left:'+COL(i)*100/COLS+'%;top:'+ROW(i)*100/ROWS+'%;width:'+n*100/COLS+'%;height:'+n*100/ROWS+'%">'+html+'</div>';
  const icon=name=>'<span class="rtq-icon">'+uiLabel(name)+'</span>';
  let html='',lines='';
  for(const [from,to] of s.spots){
    const p=pieces[from],size=Math.floor(sqPx*.86);
    const x1=COL(from)+.5,y1=ROW(from)+.5,x2=COL(to)+.5,y2=ROW(to)+.5,far=Math.hypot(x2-x1,y2-y1),cut=.4/far;
    lines+='<path d="M'+(x1+(x2-x1)*cut)+' '+(y1+(y2-y1)*cut)+'L'+(x2-(x2-x1)*cut)+' '+(y2-(y2-y1)*cut)+'"/>';
    html+=at(from,'rtq-from','')+at(to,'rtq-to rtq-'+s.does,
      s.does==='attack'?GUIDE_TARGET
      :s.does==='merge'?GUIDE_RING('rgba(58,160,240,.16)','#3AA0F0',true)+GUIDE_MERGE_BADGE
      :s.does==='heal'?GUIDE_RING('rgba(67,211,107,.16)','#43D36B')+GUIDE_HEAL_BADGE
      :'<div class="rtq-ghost">'+(s.piece?pieceSVG(s.piece,myColor(),mapTheme,size):p?pieceSVG(pieceArt(p),p.color,mapTheme,size):'')+'</div>'+(s.piece?GUIDE_SPAWN_BADGE:''));
  }
  if(s.area){
    html+=s.area.map(i=>at(i,'rtq-area rtq-'+s.k,'')).join('')+at(s.from,'rtq-from','');
    // the picture in the middle: one square of Scry's, the corner where a meteor's four meet
    html+=s.k==='scry'?at(s.to,'rtq-to',icon('scry')):at(s.to,'rtq-to',icon('meteor'),2);
  }else if(!s.spots.length){
    const i=s.to>=0?s.to:kingOf(myColor()),pic={fortify:'fortify',unsiege:'undo',skip:'skip'}[s.k]||(UPGRADE_TEXT[s.what]||{}).icon;
    if(i>=0)html+=at(i,'rtq-from','')+at(i,'rtq-to',icon(pic));
  }
  if(lines)html+='<svg class="rtq-line" viewBox="0 0 '+COLS+' '+ROWS+'"><g class="rtq-under">'+lines+'</g><g>'+lines+'</g></svg>';
  return html+'<div class="rtq-clock" style="font-size:'+Math.max(13,Math.min(20,Math.round(sqPx*.3)))+'px">'+RT_CLOCK+'</div>';
}
