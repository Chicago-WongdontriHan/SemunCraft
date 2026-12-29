// ── PLAYER ICONS ─────────────────────────────────────────────────────────────
// A signed-in player may pick an icon (the user, 2026-12-28: "each account can have ID + an icon", from a given pool):
// one of the game's own pieces, in White or Black. It is shown beside their ID to opponents, friends and on Open Rooms;
// with none picked, nothing is shown. The match server keeps the choice (POST /me/icon) and knows the same pool
// (PLAYER_ICONS in server/utils/protocol.js): a new icon goes in both.
const PLAYER_ICON_PIECES=['pawn','fortified','knight','paladin','bishop','rook','siege','guardian','queen','mage','king','pip'];
const PLAYER_ICONS=['w','b'].flatMap(c=>PLAYER_ICON_PIECES.map(p=>c+'-'+p));
// the server's `b-pip` is Magpie, who wears what Black's Pip wore when the icons came out
const PLAYER_ICON_NAMES={fortified:'Helmet pawn',siege:'Siege Tower',pip:'Pip'};
let acctIcon;   // yours: an id from the pool, null for none, undefined from a match server that knows no icons yet
function playerIconName(id){if(id==='b-pip')return 'Magpie';const p=id.slice(2);return (id[0]==='w'?'White ':'Black ')+(PLAYER_ICON_NAMES[p]||p[0].toUpperCase()+p.slice(1));}
// the icon as an element to put beside a name, or null (none, or one this page doesn't know)
function playerIcon(id){
  if(!PLAYER_ICONS.includes(id))return null;
  const el=document.createElement('span');
  el.className='player-icon '+id[0];el.title=playerIconName(id);
  el.innerHTML=pieceSVG(id==='b-pip'?'magpie':id.slice(2),id[0],'forest',64,true);
  return el;
}
// an element's words with the icon before them
function withIcon(el,id,text){const icon=playerIcon(id);el.replaceChildren(...(icon?[icon]:[]),text);return el;}

// ── PICKING ONE ──────────────────────────────────────────────────────────────
function iconOpen(){
  if(acctState!=='in')return;
  document.getElementById('icon-note').textContent='Other players see it beside your ID.';
  iconRender();
  document.getElementById('icon-box').classList.add('show');
}
function iconRender(){
  const tile=id=>{
    const b=document.createElement('button');
    b.className='icon-tile'+((acctIcon||null)===id?' on':'');b.setAttribute('aria-pressed',(acctIcon||null)===id);
    b.setAttribute('aria-label',id?playerIconName(id):'No icon');
    b.append(id?playerIcon(id):'None');
    b.onclick=()=>iconPick(id);
    return b;
  };
  withIcon(document.getElementById('icon-me'),acctIcon,acctName||'');
  document.getElementById('icon-grid').replaceChildren(...PLAYER_ICONS.map(tile),tile(null));
}
async function iconPick(id){
  const note=document.getElementById('icon-note'),user=acctUser;
  note.textContent='Saving…';
  const res=await acctRequest('POST','/me/icon',{icon:id});
  if(user!==acctUser)return;
  if(!res||!res.ok||res.body.error||res.body.icon===undefined){note.textContent='Couldn’t save it. Try again.';return;}
  acctIcon=res.body.icon;
  note.textContent=acctIcon?'Saved. Other players see it beside your ID.':'Saved. Other players see only your ID.';
  iconRender();acctRender();
}
