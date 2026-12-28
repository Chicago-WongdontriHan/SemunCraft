// ── MAPS AS TILES ────────────────────────────────────────────────────────────
// The maps of the library (js/maps.js) as small square tiles in a grid, a group each (Random, Curated, My
// Maps), for Play vs AI's setup (js/game.js) and the Multiplayer lobby (js/pvp.js): each tile is the map
// itself in miniature, its theme's squares with the obstacles dark, and its name along the bottom. A Random
// map's layout is new every game, so its tile shows the theme's empty ground and a "?", and is named by its
// theme alone (the group's heading says Random); hovering shows the whole name.
// onPick(id) runs when a tile is tapped; with onDelete(id) the player's own maps get a ✕.
function fillMapTiles(list,selectedId,onPick,onDelete){
  const{random,curated,custom}=allMapGroups();
  const tile=m=>{
    const themeName=THEMES[m.theme]?THEMES[m.theme].name:m.theme,fresh=m.blocked===null;
    const b=document.createElement('div');
    b.className='sp-map-btn'+(m.id===selectedId?' sel':'');
    b.title=mapFullName(m)+' · '+themeName+(fresh?' · a fresh layout every game':' · fixed layout');
    b.setAttribute('role','button');b.tabIndex=0;
    b.appendChild(mapPicture(m));
    const label=document.createElement('span');label.className='sp-map-name';label.textContent=fresh?themeName:m.name;
    b.appendChild(label);
    b.onclick=()=>onPick(m.id);
    b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onPick(m.id);}};
    if(onDelete&&m.id.startsWith('custom-')){
      const del=document.createElement('button');
      del.className='sp-map-del';del.textContent='✕';del.title='Delete this map';
      del.onclick=e=>{e.stopPropagation();onDelete(m.id);};
      b.appendChild(del);
    }
    return b;
  };
  const group=(label,maps)=>{
    if(!maps.length)return;
    const g=document.createElement('div');g.className='sp-map-group';g.textContent=label;
    list.appendChild(g);
    maps.forEach(m=>list.appendChild(tile(m)));
  };
  const at=list.scrollTop;   // picking a map far down the list leaves it where it is
  list.innerHTML='';
  group('Random',random);group('Curated',curated);group('My Maps',custom);
  list.scrollTop=at;
}
// "Random Forest", "Twin Ridges"
function mapFullName(m){
  return m.blocked===null?'Random '+(THEMES[m.theme]?THEMES[m.theme].name:m.theme):m.name;
}
// the map in miniature, with a "?" over a Random one: {theme, blocked}, blocked null for Random
function mapPicture(m){
  const box=document.createElement('span');box.className='sp-map-pic';
  const thumb=document.createElement('canvas');
  thumb.className='sp-map-thumb';thumb.width=thumb.height=9;
  drawMapThumb(thumb,m);
  box.appendChild(thumb);
  if(m.blocked===null){const q=document.createElement('span');q.className='sp-map-random';q.textContent='?';box.appendChild(q);}
  return box;
}
// one canvas pixel a square (9x9, drawn large and sharp by the CSS): the theme's light and dark squares,
// and its obstacles in the theme's border colour
function drawMapThumb(canvas,m){
  const th=THEMES[m.theme]||THEMES.forest,ctx=canvas.getContext('2d'),blocked=new Set(m.blocked||[]);
  for(let i=0;i<canvas.width*canvas.height;i++){
    const r=Math.floor(i/canvas.width),c=i%canvas.width;
    ctx.fillStyle=blocked.has(i)?th.border:(r+c)%2?th.dk:th.lt;
    ctx.fillRect(c,r,1,1);
  }
}
