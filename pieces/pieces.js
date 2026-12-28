// ── PIECE DESIGNS ────────────────────────────────────────────────────────────
// Every piece is an SVG in a 100x100 box, standing on a base at y=86.
// Types are told apart by silhouette and size, and look the same in every set:
//   pawn    a foot soldier: small and round, a sword at her side and a buckler on her arm
//           (fortified: the same pawn in an iron helmet, with a heater shield for the buckler)
//   knight  horse head with a mane
//   bishop  tall pointed mitre with a green healing cross, holding a crook staff
//   rook    castle tower with battlements and a door
//   queen   slim gown, long hair, a tall three-point crown and a sceptre
//   king    the broadest piece: square-shouldered robe, beard, flat crown with a cross
//   siege   a stub tower with a cannon barrel out of the roof
//   scarecrow  the training ground's target dummy: a sack head under a straw hat, arms out on a pole
//   mage, paladin, guardian  combined units drawn by pieces/combined/make.js and shipped as markup
//           in pieces/units-art.js: the Mage a bishop rising out of a short tower, staff in hand;
//           the Paladin twin knights, one behind the other; the Guardian a knight rising out of a
//           short rook tower
// Team colour fills the body (light White, dark Black) with a slight per-type tint, and
// the base ring; a dark outline plus a contrasting halo keeps pieces readable on any tile.
// Theme sets (forest.js, jungle.js, desert.js, ocean.js) register in PIECE_SETS with
// { colors, base(rx) }: the metal, gem and wood colours plus the ground each piece
// stands on, so a theme never changes a piece's shape.
// In SVG strings, {name} is filled from the team palette (line, body, shade) or the set's colors.
// Open pieces/preview.html to compare every set, including solid silhouettes.
const PIECE_SETS={};

const PIECE_TEAMS={
  w:{body:'#FFF4DA',shade:'#EAD3A4',ring:'#F5C443',line:'#3A2614',halo:'rgba(35,22,8,.55)',eye:'#2A1A10',sclera:null,shine:.45},
  b:{body:'#3E3858',shade:'#2B2640',ring:'#E4533D',line:'#140F1F',halo:'rgba(255,246,222,.92)',eye:'#1A1426',sclera:'#FFFFFF',shine:.18},
};

// slight per-type tint of the team colour, as [body, shade]: each type keeps one hue
// in both teams (knight blue, bishop green, rook brick, queen pink, king gold, siege stone),
// while White stays light and Black stays dark
const PIECE_TINTS={
  w:{pawn:['#FFF4DA','#EAD3A4'],knight:['#E1ECFF','#BFD2F2'],bishop:['#E0F5E4','#B9E0C2'],rook:['#FFE3D0','#EEC1A0'],
     queen:['#FBE2F0','#E8BDD5'],king:['#FFF0B8','#E8CF7E'],siege:['#EAE6DF','#CBC4B8']},
  b:{pawn:['#3E3858','#2B2640'],knight:['#2C3E66','#1F2C4C'],bishop:['#2A4A43','#1D3530'],rook:['#5A322D','#402320'],
     queen:['#53305A','#3B2141'],king:['#594A25','#3F3418'],siege:['#3A3D45','#292B32']},
};

// thin parts (staff, cross, collar) get their own outline so they stay visible when small
const pieceStroke=(d,color,w)=>`<path d="${d}" fill="none" stroke="{line}" stroke-width="${w+4}" stroke-linecap="round" stroke-linejoin="round"/>`
  +`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

// the cannon barrel of the siege tower, drawn twice: bare inside the body (so the piece's outline
// and halo wrap tower and barrel together) and painted on top in the details
const siegeBarrel=paint=>'<g transform="translate(-0.16,-8.39) scale(0.956)"><g transform="rotate(-28 50 50)">'
  +'<rect x="40" y="30" width="44" height="20" rx="8"'+(paint?' fill="{iron}" stroke="{line}" stroke-width="4.2"':'')+'/>'
  +'<ellipse cx="84" cy="40" rx="5" ry="10"'+(paint?' fill="#26262E" stroke="{line}" stroke-width="3.1"':'')+'/>'
  +'</g></g>';

// ring: base ring half-width; shine: highlight position; back: parts drawn behind the body;
// halo: the outline the halo follows when a detail reaches past the body (default: the body)
const PIECE_SHAPES={
  pawn:{ring:19,shine:[41,77],
    // a sword held point-up at her side: grip, crossguard and a tapered blade
    back:pieceStroke('M79 69 V80','{wood}',5)
      +'<circle cx="79" cy="83" r="3.6" fill="{metal}" stroke="{line}" stroke-width="2.6"/>'
      +'<path d="M79 29 L83.5 64 L74.5 64 Z" fill="{metal}" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
      +pieceStroke('M71 67 H87','{metal}',4),
    body:'<path d="M34 86 C34 75 41 68 50 68 C59 68 66 75 66 86 Z"/><circle cx="50" cy="54" r="14"/>',
    eyes:[[45,55],[55,55]],blush:[[40,60],[60,60]],
    // a small round buckler strapped to the other arm, iron-rimmed over wood
    detail:'<circle cx="31" cy="72" r="10" fill="{wood}" stroke="{line}" stroke-width="3.2"/>'
      +'<circle cx="31" cy="72" r="7" fill="none" stroke="{metal}" stroke-width="2.4"/>'
      +'<circle cx="31" cy="72" r="3.3" fill="{metal}" stroke="{line}" stroke-width="2.2"/>'
      +'<path d="M25.5 68 C26.5 65.5 29 64 31.5 63.8" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".5"/>'},
  knight:{ring:24,shine:[39,75],
    body:'<path d="M29 86 C27 71 32 59 38 51 C32 44 34 30 44 23 L47 11 L56 21 C69 24 78 36 77 50 C76 58 69 61 63 58 C61 65 67 74 72 86 Z"/>',
    // the mane stands out past the back of the neck, so the halo follows the body and mane together
    // (stroked along the body alone, the mane covered it there)
    halo:'<path d="M29 86 C28 82 28 78 30 75 C28 66 28 57 32 50 C30 39 35 27 44 23 L47 11 L56 21 C69 24 78 36 77 50 C76 58 69 61 63 58 C61 65 67 74 72 86 Z"/>',
    eyes:[[57,35]],blush:[[64,45]],
    // mane along the back of the neck, and a nostril
    detail:'<path d="M44 23 C35 27 30 39 32 50 C28 57 28 66 30 75 L37 70 C35 62 36 55 40 50 C37 41 39 31 47 27 Z" fill="{shade}" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'
      +'<circle cx="72" cy="50" r="2.3" fill="{line}"/>'},
  bishop:{ring:21,shine:[42,78],
    back:pieceStroke('M79 86 V33','{wood}',4)+pieceStroke('M79 35 C79 22 70 20 70 27 C70 31 74 31 74 28','{metal}',4),
    body:'<path d="M35 86 C35 76 41 67 50 67 C59 67 65 76 65 86 Z"/><circle cx="50" cy="56" r="12"/>'
      +'<path d="M50 7 C62 17 67 31 63 46 L37 46 C33 31 38 17 50 7 Z"/>',
    eyes:[[45,57],[55,57]],blush:[[41,62],[59,62]],
    detail:pieceStroke('M50 19 V35 M42 27 H58','#5BD66B',4.5)},
  rook:{ring:24,shine:[38,63],
    body:'<path d="M27 41 L27 18 L38 18 L38 27 L45 27 L45 18 L55 18 L55 27 L62 27 L62 18 L73 18 L73 41 L67 46 L69 86 L31 86 L33 46 Z"/>',
    eyes:[[43,57],[57,57]],blush:[[38,63],[62,63]],
    detail:'<path d="M33 46 H67" stroke="{line}" stroke-width="3"/>'
      +'<path d="M43 86 L43 77 A7 7 0 0 1 57 77 L57 86 Z" fill="{shade}" stroke="{line}" stroke-width="3"/>'},
  queen:{ring:23,shine:[38,74],
    // a sceptre held at her side
    back:pieceStroke('M84 86 V32','{wood}',4)
      +'<circle cx="84" cy="24" r="7.5" fill="{gem}" stroke="{line}" stroke-width="3"/>'
      +'<circle cx="81.5" cy="21.5" r="2" fill="#fff" opacity=".7"/>',
    // a slim gown, with long hair down both sides
    body:'<path d="M30 86 C31 72 38 62 50 58 C62 62 69 72 70 86 Z"/><circle cx="50" cy="44" r="12"/>'
      +'<path d="M36 40 C29 50 29 66 32 76 L40 70 C36 60 37 48 41 41 Z"/>'
      +'<path d="M64 40 C71 50 71 66 68 76 L60 70 C64 60 63 48 59 41 Z"/>',
    eyes:[[45,45],[55,45]],blush:[[40,50],[60,50]],
    // the hair shaded, and a necklace with a gem
    detail:'<path d="M36 40 C29 50 29 66 32 76 L40 70 C36 60 37 48 41 41 Z" fill="{shade}" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'
      +'<path d="M64 40 C71 50 71 66 68 76 L60 70 C64 60 63 48 59 41 Z" fill="{shade}" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'
      +pieceStroke('M43 60 C46 65 54 65 57 60','{metal}',2.5)+'<circle cx="50" cy="66" r="3.2" fill="{gem}" stroke="{line}" stroke-width="2"/>',
    crown:'<path d="M37 36 L34 10 L43 23 L50 4 L57 23 L66 10 L63 36 Z" fill="{metal}" stroke="{line}" stroke-width="3.5" stroke-linejoin="round"/>'
      +[[34,9,4],[50,3,4.4],[66,9,4]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="{gem}" stroke="{line}" stroke-width="2.2"/>`).join('')},
  king:{ring:32,shine:[27,74],
    // the broadest piece: wide robe on square shoulders
    body:'<path d="M12 86 L17 64 C20 55 33 51 50 51 C67 51 80 55 83 64 L88 86 Z"/><circle cx="50" cy="40" r="13"/>',
    eyes:[[45,39],[55,39]],blush:[[40,44],[60,44]],
    // fur collar and a beard
    detail:pieceStroke('M22 60 C36 68 64 68 78 60','#FFFDF5',5)
      +[[36,64],[50,66],[64,64]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.5" fill="{line}"/>`).join('')
      +'<path d="M41 45 C43 58 57 58 59 45 C54 49 46 49 41 45 Z" fill="{shade}" stroke="{line}" stroke-width="2" stroke-linejoin="round"/>',
    // a low, wide crown with three gems, and the cross above it
    crown:'<path d="M31 32 L31 22 C31 10 69 10 69 22 L69 32 Z" fill="{metal}" stroke="{line}" stroke-width="3.5" stroke-linejoin="round"/>'
      +'<path d="M31 24 H69" stroke="{line}" stroke-width="2.5"/>'
      +[[40,28],[50,28],[60,28]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.6" fill="{gem}" stroke="{line}" stroke-width="2.2"/>`).join('')
      +pieceStroke('M50 3 V13 M44 8 H56','{metal}',4)},
  siege:{ring:24,shine:[38,70],
    // a rook squeezed down to a stub tower, with the barrel drawn into the body so the outline
    // wraps tower and barrel as one shape; the details below paint the barrel iron
    body:'<path d="M27 54.5 L27 38.4 L38 38.4 L38 44.7 L45 44.7 L45 38.4 L55 38.4 L55 44.7 L62 44.7 L62 38.4 L73 38.4 L73 54.5 L67 58 L69 86 L31 86 L33 58 Z"/>'
      +siegeBarrel(false),
    eyes:[[43,66],[57,66]],blush:[[38,70],[62,70]],
    detail:'<path d="M33 58 H67" stroke="{line}" stroke-width="3"/>'
      +'<path d="M43 86 L43 79.7 A7 4.9 0 0 1 57 79.7 L57 86 Z" fill="{shade}" stroke="{line}" stroke-width="3"/>'
      +siegeBarrel(true)},
};

// the fortified pawn: the same pawn and sword, under an iron kettle helmet with a wide brim, and a
// heater shield in the team's colour in place of the buckler. The helmet rises past the head, so the
// halo follows the helmet too.
PIECE_SHAPES.fortified=Object.assign({},PIECE_SHAPES.pawn,{
  halo:PIECE_SHAPES.pawn.body+'<path d="M34.5 48.5 C34.5 38 41.5 32.5 50 32.5 C58.5 32.5 65.5 38 65.5 48.5 Z"/>',
  crown:'<path d="M34.5 48.5 C34.5 38 41.5 32.5 50 32.5 C58.5 32.5 65.5 38 65.5 48.5 Z" fill="#B4BEC9" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
    +'<path d="M50 33 V47" stroke="{line}" stroke-width="2.2" opacity=".4"/>'
    +'<path d="M40 44 C40.5 40 43 37 46.5 35.8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".6"/>'
    +'<path d="M31.5 48.5 H68.5" stroke="{line}" stroke-width="6.2" stroke-linecap="round"/>'
    +'<path d="M31.5 48.5 H68.5" stroke="#8E99A6" stroke-width="2.6" stroke-linecap="round"/>',
  detail:'<path d="M19 64 H42 V72 C42 80 37.5 85 30.5 88.5 C23.5 85 19 80 19 72 Z" fill="{ring}" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
    +'<path d="M27.6 65.5 H33.4 V85.6 L30.5 87.2 L27.6 85.6 Z" fill="#FFF8E6" opacity=".8"/>'
    +'<path d="M22.4 67.4 H38.6 V72.4 C38.6 78.4 35.2 82.4 30.5 84.8 C25.8 82.4 22.4 78.4 22.4 72.4 Z" fill="none" stroke="{metal}" stroke-width="1.9" stroke-linejoin="round"/>'
    +'<path d="M19 64 H42 V72 C42 80 37.5 85 30.5 88.5 C23.5 85 19 80 19 72 Z" fill="none" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>',
});
PIECE_TINTS.w.fortified=PIECE_TINTS.w.pawn;
PIECE_TINTS.b.fortified=PIECE_TINTS.b.pawn;

// Pip, the campaign's hero: the same pawn in a red scarf, with whatever his skills have given him so far — a blue
// shield with a star for the buckler (s), a longer golden sword (w), a captain's plumed hat (c). heroArt names
// the drawing: pip, pip-s, pip-w, pip-sw, pip-swc
const PIP_SCARF='<path d="M37 65 C43 71 57 71 63 65 L64 71 C56 77 44 77 36 71 Z" fill="#E8432F" stroke="{line}" stroke-width="2.6" stroke-linejoin="round"/>'
  +'<path d="M57 72 L65 84 L58 86 L52 74 Z" fill="#E8432F" stroke="{line}" stroke-width="2.6" stroke-linejoin="round"/>';
const PIP_SHIELD='<path d="M17 62 H43 V72 C43 81 38 86 30 90 C22 86 17 81 17 72 Z" fill="#3F7FDB" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
  +'<path d="M30 65.5 L32.7 71.3 L39 72 L34.3 76.3 L35.6 82.5 L30 79.4 L24.4 82.5 L25.7 76.3 L21 72 L27.3 71.3 Z" fill="#FFD84D" stroke="{line}" stroke-width="1.6" stroke-linejoin="round"/>';
const PIP_SWORD=pieceStroke('M80 69 V81','{wood}',5)
  +'<circle cx="80" cy="84" r="4.4" fill="#E4533D" stroke="{line}" stroke-width="2.6"/>'
  +'<path d="M80 12 L87 24 L85.5 64 L74.5 64 L73 24 Z" fill="#FFDD66" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
  +'<path d="M80 22 V60" stroke="#FFF6CF" stroke-width="2.6" stroke-linecap="round"/>'+pieceStroke('M69 67 H91','#F0B429',5);
const PIP_HAT_D='M30 45 C36 41 38 41 38.5 38 C40 28 60 28 61.5 38 C62 41 64 41 70 45 C58 49 42 49 30 45 Z';
const PIP_HAT='<path d="M58 32 C62 16 76 10 84 16 C80 18 80 22 76 24 C72 28 66 29 62 36 Z" fill="#E8432F" stroke="{line}" stroke-width="2.8" stroke-linejoin="round"/>'
  +'<path d="'+PIP_HAT_D+'" fill="#3F7FDB" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
  +'<path d="M39 39.5 C45 42 55 42 61 39.5" fill="none" stroke="#FFD84D" stroke-width="3"/>';
for(const k of ['','s','w','sw','swc']){
  const pawn=PIECE_SHAPES.pawn,name='pip'+(k?'-'+k:'');
  PIECE_SHAPES[name]=Object.assign({},pawn,{back:k.includes('w')?PIP_SWORD:pawn.back,
    detail:PIP_SCARF+(k.includes('s')?PIP_SHIELD:pawn.detail)},
    k.includes('c')?{crown:PIP_HAT,halo:pawn.body+'<path d="'+PIP_HAT_D+'"/>'}:{});
  PIECE_TINTS.w[name]=PIECE_TINTS.w.pawn;PIECE_TINTS.b[name]=PIECE_TINTS.b.pawn;
}
function heroArt(h){const k=(h.shield?'s':'')+(h.sword?'w':'')+(h.captain?'c':'');return 'pip'+(k?'-'+k:'');}

// the training ground's target dummy: a burlap sack head with stitched X eyes under a straw hat banded
// in the team's colour, a patched shirt with its arms out along the crossbar, straw sticking out of the
// cuffs, the collar and the hem, and the pole it hangs on planted in the ground. It belongs to neither
// side (NEUTRAL in js/constants.js), so it has a team of its own below: a faded denim shirt, and a
// stone-grey ring and hat band in place of either side's colour.
const SCARECROW_HAT='M39 27 C39 16.5 43.8 12.5 50 12.5 C56.2 12.5 61 16.5 61 27 Z';
PIECE_SHAPES.scarecrow={ring:17,shine:[41,65],
  back:pieceStroke('M50 44 V86','{wood}',5)+pieceStroke('M14 51 H86','{wood}',4.5),
  body:'<circle cx="50" cy="36" r="12"/>'
    +'<path d="M21 45.5 C30 44.5 36 44 40 44.5 L60 44.5 C64 44 70 44.5 79 45.5 L80 56.5 C72 57.5 67 57.5 63 57 L66 75 C58 77.5 42 77.5 34 75 L37 57 C33 57.5 28 57.5 20 56.5 Z"/>',
  halo:'<circle cx="50" cy="36" r="12"/>'
    +'<path d="M21 45.5 C30 44.5 36 44 40 44.5 L60 44.5 C64 44 70 44.5 79 45.5 L80 56.5 C72 57.5 67 57.5 63 57 L66 75 C58 77.5 42 77.5 34 75 L37 57 C33 57.5 28 57.5 20 56.5 Z"/>'
    +'<path d="'+SCARECROW_HAT+'"/><ellipse cx="50" cy="27" rx="20" ry="4.4"/>',
  eyes:[],blush:[[42,41.5],[58,41.5]],
  detail:pieceStroke('M20 48 L12.5 45 M20 51 L11 51.5 M20 54 L12.5 57.5','#EBC35A',2.6)
    +pieceStroke('M80 48 L87.5 45 M80 51 L89 51.5 M80 54 L87.5 57.5','#EBC35A',2.6)
    +pieceStroke('M39 76 L37 82.5 M44.5 77 L44 83.5 M55.5 77 L56 83.5 M61 76 L63 82.5','#EBC35A',2.6)
    +pieceStroke('M35.8 66 Q50 69.5 64.2 66','#C9962C',2.2)
    +'<path d="M52.5 58.5 L61 57.8 L61.8 65 L53.3 65.8 Z" fill="{shade}" stroke="{line}" stroke-width="2" stroke-linejoin="round"/>'
    +'<path d="M54.6 60.4 L56.2 61.9 M58.3 59.8 L59.8 61.3 M55 64 L56.6 62.6" stroke="{line}" stroke-width="1.3" stroke-linecap="round"/>'
    +'<circle cx="50" cy="36" r="12" fill="#E2C48A" stroke="{line}" stroke-width="4"/>'
    +pieceStroke('M45 46.5 L42.5 50 M55 46.5 L57.5 50','#EBC35A',2.4)
    +'<path d="M43 33.2 L47.6 37.8 M47.6 33.2 L43 37.8 M52.4 33.2 L57 37.8 M57 33.2 L52.4 37.8" stroke="{line}" stroke-width="2.4" stroke-linecap="round"/>'
    +'<path d="M44 41.8 Q50 46.2 56 41.8" fill="none" stroke="{line}" stroke-width="2" stroke-linecap="round"/>'
    +'<path d="M46.8 42.9 L46.3 45.1 M50 43.8 V46.2 M53.2 42.9 L53.7 45.1" stroke="{line}" stroke-width="1.4" stroke-linecap="round"/>',
  crown:'<path d="'+SCARECROW_HAT+'" fill="#EBC35A" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
    +'<path d="M39.8 21.5 H60.2" stroke="{ring}" stroke-width="3.6"/>'
    +'<ellipse cx="50" cy="27" rx="20" ry="4.4" fill="#EBC35A" stroke="{line}" stroke-width="3.2"/>'
    +'<path d="M36 27.6 L33 30.2 M64 27.6 L67 30.2 M44.5 15.8 L46.6 19.4 M55.5 15.8 L53.4 19.4" stroke="#C9962C" stroke-width="1.6" stroke-linecap="round"/>',
};
PIECE_TEAMS.n={body:'#9DB3C4',shade:'#7F96A8',ring:'#A39E94',line:'#3A2614',halo:'rgba(35,22,8,.5)',eye:'#2A1A10',sclera:null,shine:.35};
PIECE_TINTS.n={scarecrow:['#9DB3C4','#7F96A8']};

// what a piece on the board is drawn as: a fortified pawn keeps type 'pawn' and wears the helmet
function pieceArt(p){return p.hero?heroArt(p.hero):p.fortified?'fortified':p.type;}

// a piece's palette: the team's colours, tinted for its type, over the map set's metal, wood and gems
function pieceColors(type,color,theme){
  const set=PIECE_SETS[theme]||PIECE_SETS.forest||{colors:{}};
  const tint=(PIECE_TINTS[color]||PIECE_TINTS.w)[type]||PIECE_TINTS.w.pawn;
  const team={...(PIECE_TEAMS[color]||PIECE_TEAMS.w),body:tint[0],shade:tint[1]};
  const fill=str=>(str||'').replace(/\{(\w+)\}/g,(m,k)=>team[k]!=null?team[k]:(set.colors&&set.colors[k])||m);
  return{set,team,fill};
}

// The pawn's sword drawn on its own, and the pawn drawn without it, so an attack can swing the sword
// through its arc while the pawn only leans in (attackAnim in js/combat.js). The swing turns about the
// hand, which is where the grip sits in the 100-box.
const SWORD_PIVOT='79% 70%';
function pieceSword(type,color,theme,size){
  const shape=PIECE_SHAPES[type];
  if(!shape||!shape.back)return '';
  return '<svg viewBox="0 0 100 100" width="'+size+'" height="'+size+'" xmlns="http://www.w3.org/2000/svg" '
    +'style="display:block;overflow:visible">'+pieceColors(type,color,theme).fill(shape.back)+'</svg>';
}
function pieceWithoutSword(type,color,theme,size){
  const shape=PIECE_SHAPES[type],full=pieceSVG(type,color,theme,size);
  if(!shape||!shape.back)return full;
  return full.replace(pieceColors(type,color,theme).fill(shape.back),'');
}

function pieceFace(shape,team){
  let s='';
  (shape.blush||[]).forEach(([x,y])=>{s+=`<ellipse cx="${x}" cy="${y}" rx="3.8" ry="2.3" fill="#FF8FA3" opacity=".6"/>`;});
  (shape.eyes||[]).forEach(([x,y])=>{
    if(team.sclera)s+=`<circle cx="${x}" cy="${y}" r="4.8" fill="${team.sclera}" stroke="${team.line}" stroke-width="1.5"/>`;
    s+=`<circle cx="${x}" cy="${y+.5}" r="3.1" fill="${team.eye}"/><circle cx="${x+1.1}" cy="${y-.9}" r="1.1" fill="#fff"/>`;
  });
  return s;
}

// type: pawn|fortified|knight|bishop|rook|queen|king|siege, color: 'w'|'b', theme: a PIECE_SETS key, size in px,
// plain: leave out the theme's ground decoration (for small icons like the merge chart)
function pieceSVG(type,color,theme,size,plain){
  // combined units (the Mage) are drawn by pieces/combined/make.js and shipped as markup in units-art.js
  if(typeof UNIT_ART!=='undefined'&&UNIT_ART[type]){
    const art=UNIT_ART[type][theme]||UNIT_ART[type].forest;
    return '<svg viewBox="'+UNIT_VIEWBOX+'" width="'+size+'" height="'+size+'" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:visible">'+(art[color]||art.w)+'</svg>';
  }
  const shape=PIECE_SHAPES[type];if(!shape)return '';
  const {set,team,fill}=pieceColors(type,color,theme);
  const [sx,sy]=shape.shine;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" style="display:block;overflow:visible">`
    +`<ellipse cx="50" cy="91" rx="${shape.ring+6}" ry="5" fill="rgba(0,0,0,.3)"/>`
    +(shape.noRing?'':`<ellipse cx="50" cy="86" rx="${shape.ring}" ry="7" fill="${team.ring}" stroke="${team.line}" stroke-width="3.5"/>`)
    +fill(!plain&&set.base?set.base(shape.ring):'')
    +fill(shape.back)
    +`<g fill="none" stroke="${team.halo}" stroke-width="11" stroke-linejoin="round">${shape.halo||shape.body}</g>`
    +`<g fill="${team.body}" stroke="${team.line}" stroke-width="4" stroke-linejoin="round">${shape.body}</g>`
    +`<ellipse cx="${sx}" cy="${sy}" rx="4" ry="7" fill="#fff" opacity="${team.shine}" transform="rotate(18 ${sx} ${sy})"/>`
    +fill(shape.detail)+pieceFace(shape,team)+fill(shape.crown)
    +'</svg>';
}
