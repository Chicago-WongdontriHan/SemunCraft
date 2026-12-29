// ── PIRATES, AND THE BOATS THEY COME IN ──────────────────────────────────────
// A campaign stage with `pirates:true` (the user, 2026-12-29: "defends king against pirates landing from the sea"):
// its waves (js/utils/waves.js) row ashore. Only the looks are here: Black's pieces in pirate dress, and a boat on the sea
// sailing in to each square a wave will land on. The rules are those of any wave.
const PIRATE_RED='#C8342B',PIRATE_BLACK='#1B1A24',PIRATE_BONE='#F4EBD2';
// skull and crossbones about (x,y), k times the size of the one on the flag
const pirateSkull=(x,y,k)=>'<g transform="translate('+x+' '+y+') scale('+k+')"><path d="M-7 4 L7 -5 M7 4 L-7 -5" stroke="'+PIRATE_BONE+'" stroke-width="2.4" stroke-linecap="round"/>'
  +'<path d="M-5 -2 C-5 -8 5 -8 5 -2 C5 1 3 2 3 4 H-3 C-3 2 -5 1 -5 -2 Z" fill="'+PIRATE_BONE+'"/><circle cx="-2" cy="-1.8" r="1.4" fill="'+PIRATE_BLACK+'"/><circle cx="2" cy="-1.8" r="1.4" fill="'+PIRATE_BLACK+'"/></g>';
const pirateFlag=(x,y,k)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+pieceStroke('M0 24 V-4','{wood}',4)
  +'<path d="M1 -5 C10 -9 17 0 28 -5 L25 5 L28 14 C17 18 10 9 1 13 Z" fill="'+PIRATE_BLACK+'" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'+pirateSkull(13,5,1.05)+'</g>';
const piratePatch=(x,y,strap)=>'<path d="'+strap+'" stroke="'+PIRATE_BLACK+'" stroke-width="2.6" stroke-linecap="round" fill="none"/><ellipse cx="'+x+'" cy="'+y+'" rx="5.4" ry="5" fill="'+PIRATE_BLACK+'" stroke="{line}" stroke-width="1.4"/>';
const PIRATE_DRESS={
  pawn:s=>({crown:'<path d="M63 46 L75 41 L72 49 L77 56 L64 52 Z" fill="'+PIRATE_RED+'" stroke="{line}" stroke-width="2.6" stroke-linejoin="round"/>'
    +'<path d="M35 52 C33 38 43 36 50 36 C57 36 67 38 65 52 C57 46 43 46 35 52 Z" fill="'+PIRATE_RED+'" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'
    +'<circle cx="43" cy="43" r="1.8" fill="#fff"/><circle cx="51" cy="41" r="1.8" fill="#fff"/><circle cx="58" cy="44" r="1.8" fill="#fff"/>'+piratePatch(55,55.5,'M37 50 L64 59')}),
  fortified:s=>({crown:(s.crown||'')+piratePatch(55,55.5,'M37 52 L64 59')}),
  knight:s=>({crown:piratePatch(57,35.5,'M41 26 L74 44')
    +'<path d="M33 60 C44 70 56 68 62 60 L68 68 C58 79 42 81 31 72 Z" fill="'+PIRATE_RED+'" stroke="{line}" stroke-width="3" stroke-linejoin="round"/><circle cx="42" cy="71" r="1.8" fill="#fff"/><circle cx="52" cy="72.5" r="1.8" fill="#fff"/><circle cx="60" cy="68" r="1.8" fill="#fff"/>'}),
  rook:s=>({back:pirateFlag(50,-4,1.1)+(s.back||''),crown:(s.crown||'')+piratePatch(57,57,'M36 50 L66 62')}),
  siege:s=>({back:pirateFlag(33,12,1)+(s.back||''),crown:(s.crown||'')+piratePatch(57,66,'M36 60 L66 70')}),
  queen:s=>({crown:'<path d="M24 36 C28 31 30 24 34 18 C40 9 60 9 66 18 C70 24 72 31 76 36 C62 30 38 30 24 36 Z" fill="'+PIRATE_BLACK+'" stroke="{line}" stroke-width="3.4" stroke-linejoin="round"/>'
    +'<path d="M25 35.5 C38 29.5 62 29.5 75 35.5" fill="none" stroke="{metal}" stroke-width="3.4" stroke-linecap="round"/>'+pirateSkull(50,22,1.15)
    +'<path d="M67 17 C74 4 86 4 90 10 C82 11 80 18 72 23 Z" fill="'+PIRATE_RED+'" stroke="{line}" stroke-width="2.6" stroke-linejoin="round"/>'+piratePatch(55,45,'M39 40 L62 48')}),
};
for(const k in PIRATE_DRESS){
  const s=PIECE_SHAPES[k];
  PIECE_SHAPES['pirate-'+k]=Object.assign({},s,PIRATE_DRESS[k](s));
  PIECE_TINTS.b['pirate-'+k]=PIECE_TINTS.b[k]||PIECE_TINTS.b.pawn;
}
// what `art` is drawn as on this stage (pieceArt and typeArt in pieces/pieces.js)
function pirateArt(art,color){return color==='b'&&campaignLevel&&campaignLevel.pirates&&PIRATE_DRESS[art]?'pirate-'+art:art;}

// ── the boats ────────────────────────────────────────────────────────────────
const BOAT_ART='<path d="M50 62 V8" stroke="#1E1208" stroke-width="7" stroke-linecap="round"/><path d="M50 62 V8" stroke="#8B5A2B" stroke-width="3.6" stroke-linecap="round"/>'
  +'<path d="M54 12 C74 16 82 34 80 54 C70 50 62 50 54 53 Z" fill="'+PIRATE_BLACK+'" stroke="#D9D2C0" stroke-width="2.4" stroke-linejoin="round"/>'
  +'<path d="M46 16 C32 22 25 36 24 52 C32 49 39 49 46 52 Z" fill="'+PIRATE_BLACK+'" stroke="#D9D2C0" stroke-width="2.4" stroke-linejoin="round"/>'+pirateSkull(66,36,1.5)
  +'<path d="M10 60 C24 67 76 67 90 60 C88 78 78 88 66 88 H34 C22 88 12 78 10 60 Z" fill="#8B5A2B" stroke="#1E1208" stroke-width="4" stroke-linejoin="round"/>'
  +'<path d="M14 71 C30 77 70 77 86 71" fill="none" stroke="#C8342B" stroke-width="4"/>'
  +'<path d="M4 88 C14 80 22 94 34 88 C44 82 54 94 66 88 C76 82 86 94 96 87" fill="none" stroke="#BFE8FA" stroke-width="5" stroke-linecap="round"/>';
// Each boat comes from the open sea at the top of the map and sails a square a turn, round the coast where it has to, to
// the water in front of the square it lands on (the user, 2026-12-29: "should not appear random location in the sea, but
// they approach to the land"; until then it stood off the beach two turns before). It is seen from the moment it comes in
// at the edge, and lies there empty for the turn after its pirates got off.
// the water squares of that way, the last one before the beach first, or [] when there is none
function boatWay(r,c){
  const sea=(y,x)=>inB(y,x)&&tileData[idx(y,x)]==='sea',D=[[-1,0],[0,-1],[0,1],[1,0]];
  const at=D.map(([dr,dc])=>[r+dr,c+dc]).find(([y,x])=>sea(y,x));
  if(!at)return [];
  const from=new Map([[idx(at[0],at[1]),-1]]);
  for(const j of from.keys()){   // (a Map goes on to what is added while it is read)
    if(ROW(j)===0){const way=[];for(let k=j;k>=0;k=from.get(k))way.unshift(k);return way;}
    for(const[dr,dc]of D){const y=ROW(j)+dr,x=COL(j)+dc;if(sea(y,x)&&!from.has(idx(y,x)))from.set(idx(y,x),j);}
  }
  return [idx(at[0],at[1])];
}
// square -> {left, from}: the turns until that boat lands, and the square it was on a turn ago (-1: off the map)
function boatMarks(){
  const marks=new Map();
  if(!campaignLevel||!campaignLevel.pirates||over)return marks;
  for(const w of [...campaignLevel.waves||[]].reverse()){   // an empty boat gives way to one sailing past
    const left=waveTurnsLeft(w);
    if(left<0)continue;
    for(const[,r,c]of w.units){
      const way=boatWay(r,c),k=Math.max(0,left-1);
      if(k<way.length&&(left||!marks.has(way[0])))marks.set(way[k],{left,from:left?(k+1<way.length?way[k+1]:-1):way[0]});
    }
  }
  return marks;
}
// (sq,i)=> draws the boat on a square of the sea (js/render.js). As a turn passes it glides over from where it was; the
// board is drawn anew many times meanwhile, so each drawing takes the glide up where the last one left it
const BOAT_SAIL_MS=1100;
let boatTurn=-1,boatSailed=-BOAT_SAIL_MS;
function boatMarker(){
  const boats=boatMarks();
  if(boats.size&&boatTurn!==whiteTurnCount){
    boatSailed=whiteTurnCount===boatTurn+1&&whiteTurnCount>0?performance.now():-BOAT_SAIL_MS;   // not at the start, nor after Undo
    boatTurn=whiteTurnCount;
  }
  const gone=performance.now()-boatSailed;
  return(sq,i)=>{
    const b=boats.get(i);if(!b)return;
    const e=document.createElement('span');e.className='pirate-boat'+(b.left?'':' boat-empty');e.innerHTML='<svg viewBox="0 0 100 100">'+BOAT_ART+'</svg>';
    const dr=b.from<0?-1:ROW(b.from)-ROW(i),dc=b.from<0?0:COL(b.from)-COL(i);
    if(gone<BOAT_SAIL_MS&&(dr||dc)){
      e.style.setProperty('--sail','translate('+dc*106+'%,'+dr*106+'%)');
      e.style.animation='boatSail '+BOAT_SAIL_MS+'ms ease-in-out '+-Math.round(gone)+'ms both';
    }
    sq.appendChild(e);
    sq.title=b.left?'A pirate boat: it lands in '+b.left+(b.left===1?' turn':' turns'):'An empty pirate boat';
  };
}
