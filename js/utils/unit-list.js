// ── YOUR UNITS ───────────────────────────────────────────────────────────────
// The left panel lists the pieces you have on the board, as they are now: where each stands, its Health, its mana,
// and what it is doing (the user, 2026-12-28; it used to describe every kind of piece). AI vs AI and a replay list both sides.
// render() calls renderUnitList after everything that changes the board; the box keeps its size and scrolls.
const UNIT_ORDER=['king','queen','guardian','mage','paladin','siege','rook','bishop','knight','pawn'];
const UNIT_NAMES={siege:'Siege Tower'};
let unitSeen=new WeakMap(),unitCount=0;   // first come, first listed: a piece keeps its place as it moves about
function unitName(p){return p.hero?'Pip':p.fortified?'Helmet pawn':UNIT_NAMES[p.type]||p.type[0].toUpperCase()+p.type.slice(1);}
function unitsOf(color){
  const out=[];
  pieces.forEach((p,i)=>{if(p&&p.color===color){if(!unitSeen.has(p))unitSeen.set(p,unitCount++);out.push({p,i});}});
  const rank=p=>UNIT_ORDER.indexOf(p.type)-(p.hero?.6:p.fortified?.3:0);
  return out.sort((a,b)=>rank(a.p)-rank(b.p)||unitSeen.get(a.p)-unitSeen.get(b.p));
}
// what there is to say of a piece besides its Health: [words, class]
function unitNotes(p,i){
  const out=[],on=p.type==='pawn'&&!p.fortified&&tileData[i];
  if(p.order)out.push(['To '+sqName(p.order.to)+' in '+turnsText(p.order.turns),'un-order']);
  if(on==='mine')out.push(['Mining Gold','un-gold']);
  if(on==='spring')out.push(springStock(i)>0?['Drawing Elixir','un-elixir']:['Spring is dry','']);
  if(tileData[i]==='undergrowth')out.push(['Hidden','un-elixir']);
  if(p.type==='bishop'||p.type==='mage')out.push(['Mana '+(p.mana||0)+'/2','un-mana']);
  if(upgradeFor(p.color,'attack',p.type))out.push(['Attack +1','un-gold']);
  if(p.stripped)out.push(['Helmet lost','un-bad']);
  return out;
}
function unitRow({p,i}){
  const low=p.hp<p.maxHp&&p.hp<=Math.max(1,p.maxHp/3);
  let pips='';for(let h=0;h<p.maxHp;h++)pips+='<i'+(h<p.hp?' class="on"':'')+'></i>';
  return '<div class="unit-row'+(low?' low':'')+'">'+pieceSVG(pieceArt(p),p.color,mapTheme,40,true)
    +'<div class="unit-info"><div class="unit-top"><b>'+unitName(p)+'</b><span>'+sqName(i)+'</span></div>'
    +'<div class="unit-hp"><span class="unit-pips">'+pips+'</span>'+p.hp+'/'+p.maxHp+'</div>'
    +unitNotes(p,i).map(([text,cls])=>'<div class="unit-note '+cls+'">'+text+'</div>').join('')+'</div></div>';
}
function renderUnitList(){
  const wrap=document.getElementById('unit-list');
  if(!wrap||trainingMode||!wrap.offsetParent)return;   // an upright phone has no room for it, and the training ground has its palette there
  const both=watchOnly(),sides=both?['w','b']:[myColor()],lists=sides.map(unitsOf);
  const html=lists.map((list,k)=>(both?'<div class="unit-side">'+(k?'Black':'White')+' · '+list.length+'</div>':'')+list.map(unitRow).join('')).join('');
  if(wrap.dataset.html!==html){wrap.innerHTML=html;wrap.dataset.html=html;}
  const label=document.getElementById('units-label'),n=both?'':' · '+lists[0].length;
  label.firstChild.nodeValue=both?'Units ':'Your units ';
  document.getElementById('units-count').textContent=n;
}
