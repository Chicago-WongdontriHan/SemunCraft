// ── YOUR UNITS ───────────────────────────────────────────────────────────────
// The left panel counts the pieces you have on the board, one row for each kind (the user, 2026-12-29; it listed
// every piece with its Health before, which the board shows already). A pawn in a helmet and Pip have rows of their
// own. AI vs AI, a replay and an observer's view count both sides.
// render() calls renderUnitList after everything that changes the board; the box keeps its size and scrolls.
function escapeName(s){return s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');}
const UNIT_ORDER=['king','queen','guardian','mage','paladin','siege','rook','bishop','knight','pip','magpie','helmet','pawn'];
const UNIT_NAMES={siege:'Siege Tower',helmet:'Helmet pawn'};
function unitKind(p){return p.hero?heroName(p.color).toLowerCase():p.fortified?'helmet':p.type;}
function unitName(kind){return UNIT_NAMES[kind]||kind[0].toUpperCase()+kind.slice(1);}
// [{kind, p: one of them, n: how many}], the strongest kind first
function unitCounts(color){
  const by=new Map();
  for(const p of pieces){
    if(!p||p.color!==color)continue;
    const kind=unitKind(p),row=by.get(kind);
    if(row)row.n++;else by.set(kind,{kind,p,n:1});
  }
  return [...by.values()].sort((a,b)=>UNIT_ORDER.indexOf(a.kind)-UNIT_ORDER.indexOf(b.kind));
}
function unitRow({kind,p,n}){
  return '<div class="unit-row" aria-label="'+unitName(kind)+': '+n+'">'+pieceSVG(pieceArt(p),p.color,mapTheme,40,true)
    +'<b>'+unitName(kind)+'</b><span class="unit-n">×'+n+'</span></div>';
}
function renderUnitList(){
  const wrap=document.getElementById('unit-list');
  if(!wrap||trainingMode||!wrap.offsetParent)return;   // an upright phone has no room for it, and the training ground has its palette there
  const both=watchOnly(),sides=bigGame&&both?bigGame.order:both?['w','b']:[myColor()],lists=sides.map(unitCounts),total=list=>list.reduce((m,r)=>m+r.n,0);
  const html=lists.map((list,k)=>(both?'<div class="unit-side">'+SIDE_NAMES[sides[k]]+(pvpWatching()&&wrSides?' · '+escapeName(wrName(sides[k])):'')+' · '+total(list)+'</div>':'')+list.map(unitRow).join('')).join('');
  if(wrap.dataset.html!==html){wrap.innerHTML=html;wrap.dataset.html=html;}
  const label=document.getElementById('units-label'),n=both?'':' · '+total(lists[0]);
  label.firstChild.nodeValue=both?'Units ':'Your units ';
  document.getElementById('units-count').textContent=n;
}
