// ── PIECE DESIGNS ────────────────────────────────────────────────────────────
// Every piece is an SVG in a 100x100 box, standing on a base at y=86.
// Types are told apart by silhouette and size, and look the same in every set:
//   pawn    a foot soldier: small and round, a sword at her side and a buckler on her arm
//           (fortified: the same pawn in an iron helmet, with a heater shield for the buckler)
//   knight  horse head with a mane
//   bishop  tall pointed mitre with a green healing cross, holding a crook staff
//   rook    castle tower with battlements and a door
//   queen   slim gown, long hair, a tall three-point crown and a sceptre
//   king    the chess king: a flared crown under a cross, beard, red cape with white trim, sceptre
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
  w:{body:'#FFF4DA',shade:'#EAD3A4',ring:'#F5C443',line:'#3A2614',halo:'rgba(35,22,8,.55)',eye:'#2A1A10',sclera:null,cape:'#B8322F',shine:.45},
  b:{body:'#3E3858',shade:'#2B2640',ring:'#E4533D',line:'#140F1F',halo:'rgba(255,246,222,.92)',eye:'#1A1426',sclera:'#FFFFFF',cape:'#B8322F',shine:.18},
};

// Red and Blue, for games of 3 and 4 online (js/utils/big-game.js): one bold colour each, whatever the type, so that
// four sides are told apart at a glance
PIECE_TEAMS.r={body:'#E8604C',shade:'#BE4233',ring:'#FFB3A0',line:'#3A100A',halo:'rgba(255,236,226,.9)',eye:'#2A0C08',sclera:'#FFFFFF',cape:'#8E1F16',shine:.35};
PIECE_TEAMS.u={body:'#5B9BEF',shade:'#3A74C4',ring:'#BFE0FF',line:'#0C1E3E',halo:'rgba(232,244,255,.92)',eye:'#0A1830',sclera:'#FFFFFF',cape:'#1F4E96',shine:.35};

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
  // the classic chess king (the user, 2026-12-29, of four drawn from it: the round crown over a wide robe looked
  // Tibetan rather than European): a flared crown under a cross, a beard, a cape trimmed with ermine and a sceptre
  king:{ring:31,shine:[43,76],
    back:pieceStroke('M84 84 V36','{metal}',4)+'<circle cx="84" cy="30" r="6" fill="{gem}" stroke="{line}" stroke-width="3.4"/>'
      +pieceStroke('M84 17 V24 M80.5 20 H87.5','{metal}',3),
    body:'<path d="M20 86 C22 72 29 60 40 55 L60 55 C71 60 78 72 80 86 Z"/><circle cx="50" cy="42" r="13.5"/>',
    eyes:[[45,40],[55,40]],blush:[[40,45],[60,45]],
    detail:'<path d="M20 86 C22 72 29 60 40 55 L46 58 C41 66 39 76 39 86 Z M80 86 C78 72 71 60 60 55 L54 58 C59 66 61 76 61 86 Z" fill="{cape}" stroke="{line}" stroke-width="3.4" stroke-linejoin="round"/>'
      +pieceStroke('M46 60 C41.5 67 40 76 40 84 M54 60 C58.5 67 60 76 60 84','#FFFDF5',4.4)
      +'<path d="M40 45 C41 60 47 63 50 65 C53 63 59 60 60 45 C55 50 45 50 40 45 Z" fill="{shade}" stroke="{line}" stroke-width="2.2" stroke-linejoin="round"/>',
    crown:pieceStroke('M50 2 V15 M44.5 6.5 H55.5','{metal}',4.5)
      +'<path d="M35.5 33 L31 21 C40.5 14 59.5 14 69 21 L64.5 33 Z" fill="{metal}" stroke="{line}" stroke-width="3.4" stroke-linejoin="round"/>'
      +[41,50,59].map(x=>`<circle cx="${x}" cy="26" r="2.1" fill="{gem}" stroke="{line}" stroke-width="1.6"/>`).join('')},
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

// The campaign's two heroes. Pip, yours (the user, 2026-12-29: silvery armor and a bigger sword; until then the hood
// below, which "looks like a thief"): the same pawn as a small knight, in silver plate over a red cape, an open helm
// with a red tuft and a longsword at the side from the start. Skills add a heater shield with the King's crown for the
// steel buckler (s), a gold-hilted greatsword (w), a captain's gold-banded helm with a great plume, and gold on the
// shoulders (c). heroArt names the drawing: pip, pip-s, pip-w, pip-sw, pip-swc...
// Magpie, the enemy's hero: the hood Pip wore, its point flopped to one side, and a shoulder cape with a dagged hem,
// with the same three things to carry: magpie, magpie-s, ...
const PIP_RED='#C8372D',PIP_DARK='#962820',PIP_STEEL='#C9D2DB',PIP_SILVER='#DCE4EC',PIP_GREY='#94A2B1';
const PIP_SHIELD='<path d="M16.5 61 H43.5 V71.5 C43.5 81 38.5 87 30 91 C21.5 87 16.5 81 16.5 71.5 Z" fill="'+PIP_RED+'" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
  +'<path d="M20 64.4 H40 V71.8 C40 79 36.4 83.7 30 87 C23.6 83.7 20 79 20 71.8 Z" fill="none" stroke="{metal}" stroke-width="2" stroke-linejoin="round"/>'
  +'<path d="M24 79 L23 69.5 L27 73 L30 67.5 L33 73 L37 69.5 L36 79 Z" fill="{metal}" stroke="{line}" stroke-width="1.8" stroke-linejoin="round"/>';
// a knight's longsword in steel: Pip's own from the start, and the one Magpie's sword skill gives him
const PIP_SWORD=pieceStroke('M80 68 V79','{wood}',5)
  +'<circle cx="80" cy="83" r="4.2" fill="{metal}" stroke="{line}" stroke-width="2.6"/>'
  +'<path d="M80 12 L85.5 21 L85 63 L75 63 L74.5 21 Z" fill="'+PIP_STEEL+'" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
  +'<path d="M80 24 V56" stroke="#8E99A6" stroke-width="2.4" stroke-linecap="round"/>'
  +pieceStroke('M69 68 C73 65 87 65 91 68','{metal}',4.5);

// ── Pip ──
const PIP_GREATSWORD=pieceStroke('M82 68 V80','{wood}',6)
  +'<circle cx="82" cy="84.5" r="5.2" fill="{gem}" stroke="{line}" stroke-width="2.8"/>'
  +'<path d="M82 -5 L91.5 8 L90 62 L74 62 L72.5 8 Z" fill="#E4ECF4" stroke="{line}" stroke-width="3.4" stroke-linejoin="round"/>'
  +'<path d="M82 9 V57" stroke="{metal}" stroke-width="4" stroke-linecap="round"/>'
  +'<path d="M77 12 L78 54" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>'
  +pieceStroke('M66 70 C69 64 95 64 98 70','{metal}',6);
const PIP_CAPE='M36 66 C27 69 23.5 77 23 86 L75 86 C74.5 77 72 69 64 66 Z';
const PIP_ARMOR='M32 86 C32 75 40 67 50 67 C60 67 66 75 66 86 Z';
const PIP_BASIN='M50 35 C39 35 32 43 32 53.5 C32 60 34.5 65.5 39.5 69 L60.5 69 C65.5 65.5 68 60 68 53.5 C68 43 61 35 50 35 Z';
const pipArmor=gold=>'<path d="M50 73 V84" stroke="'+PIP_GREY+'" stroke-width="2.6" stroke-linecap="round"/>'
  +pieceStroke('M38 79 C45 82 55 82 62 79',gold?'{metal}':PIP_GREY,2.4)
  +'<path d="M57.5 76 C57 70.5 60.5 67.5 65 68 C70 68.5 73 72 72.5 77 C68 79.5 62 79 57.5 76 Z" fill="'+(gold?'{metal}':PIP_SILVER)+'" stroke="{line}" stroke-width="2.8" stroke-linejoin="round"/>'
  +'<path d="M62 72.6 C63.3 71.4 65 71 66.6 71.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>';
const PIP_BUCKLER='<circle cx="31" cy="74" r="11" fill="'+PIP_SILVER+'" stroke="{line}" stroke-width="3.2"/>'
  +'<circle cx="31" cy="74" r="7" fill="none" stroke="'+PIP_GREY+'" stroke-width="2.2"/>'
  +'<circle cx="31" cy="74" r="3.6" fill="{metal}" stroke="{line}" stroke-width="2.2"/>';
// the open helm, round the face; the tuft of red on it, or the captain's band of gold and great plume
const PIP_PLUME='<path d="M50 33 C52 16 40 1 21 5 C26 8 24 11 16.5 12.5 C23 14.5 22.5 19 17 23.5 C28 20.5 40 23 45 33 Z" fill="'+PIP_RED+'" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'
  +'<path d="M28 9.5 C37 10 44 18 46.5 28" fill="none" stroke="'+PIP_DARK+'" stroke-width="2.4" stroke-linecap="round"/>';
const PIP_TUFT='<path d="M51 36 C52 29 47 23.5 39 24.5 C42 27 41 29 37.5 30.5 C41 31.5 43.5 33 45 37 Z" fill="'+PIP_RED+'" stroke="{line}" stroke-width="2.8" stroke-linejoin="round"/>';
const pipBasin=cap=>(cap?PIP_PLUME:PIP_TUFT)
  +'<path d="'+PIP_BASIN+' M50 46.5 C43 46.5 38.5 50 38.5 55 C38.5 60.5 43.5 64.5 50 64.5 C56.5 64.5 61.5 60.5 61.5 55 C61.5 50 57 46.5 50 46.5 Z" fill-rule="evenodd" fill="'+PIP_SILVER+'" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'
  +'<path d="M37 47 C38.5 42.5 41.5 40 45.5 38.8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".95"/>'
  +'<path d="M64.6 50 C65 56 63.5 61 60 65" fill="none" stroke="'+PIP_GREY+'" stroke-width="2.4" stroke-linecap="round"/>'
  +(cap?pieceStroke('M35 48 C41 41.5 59 41.5 65 48','{metal}',4)+'<circle cx="50" cy="42.6" r="3.4" fill="{gem}" stroke="{line}" stroke-width="2.2"/>'
    :'<circle cx="34.6" cy="56" r="2" fill="{metal}" stroke="{line}" stroke-width="1.6"/><circle cx="65.4" cy="56" r="2" fill="{metal}" stroke="{line}" stroke-width="1.6"/>');

// ── Magpie ──
// hood and cape in one outline; under the helm the point is tucked away
const pipHoodD=tip=>(tip?'M45 36.4 C43 29 33 25.5 25.5 31 C31 32 34.5 36.5 35.5 43':'M50 35.5 C43 35.5 37.5 39 35.5 43')
  +' C33.6 46 33 50 33 54 C33 59 34 62.5 36 65.5 C31 68.5 29 73 28.5 79 L34.5 75.5 L39 81.5 L44.5 76.5 L50 82.5 L55.5 76.5 L61 81.5 L65.5 75.5 L71.5 79 C71 73 69 68.5 64 65.5'
  +' C66 62.5 67 59 67 54 C67 43 60 35.5 50 35.5'+(tip?' C48.2 35.5 46.5 35.8 45 36.4':'')+' Z';
const pipHood=tip=>'<path d="'+pipHoodD(tip)+' M50 45.5 C43.5 45.5 39 49.5 39 54.5 C39 60 44 63.5 50 63.5 C56 63.5 61 60 61 54.5 C61 49.5 56.5 45.5 50 45.5 Z" fill-rule="evenodd" fill="'+PIP_RED+'" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>'
  +'<path d="M37 67 C40 69.5 44 71 47 71 M53 71 C56 71 60 69.5 63 67" fill="none" stroke="'+PIP_DARK+'" stroke-width="2.4" stroke-linecap="round"/>'
  +(tip?'<path d="M37.5 44.5 C36.8 39 34 34.5 31 32" fill="none" stroke="'+PIP_DARK+'" stroke-width="2.4" stroke-linecap="round"/>'
    +'<path d="M55 39.5 C59.5 41 62.3 45 63 50" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".4"/>':'')
  +'<circle cx="50" cy="71" r="3" fill="{metal}" stroke="{line}" stroke-width="2"/>';
const PIP_HELM_D='M33.5 53 C32.5 40 39 30.5 50 26 C61 30.5 67.5 40 66.5 53 L60.5 51 C57 46.5 43 46.5 39.5 51 Z';
const PIP_HELM='<path d="M50 27 C51 14 41 5.5 27 9 C30.5 11.5 28.5 14 23.5 15.5 C28 17 27.5 20.5 24 23.5 C32 21.5 40 22.5 46 28.5 Z" fill="'+PIP_RED+'" stroke="{line}" stroke-width="2.8" stroke-linejoin="round"/>'
  +'<path d="'+PIP_HELM_D+'" fill="'+PIP_STEEL+'" stroke="{line}" stroke-width="3.2" stroke-linejoin="round"/>'
  +'<path d="M50 28 V44" stroke="{line}" stroke-width="2.2" opacity=".4"/>'
  +'<path d="M38.5 43 C39.5 38.5 42 35 45 33" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>'
  +pieceStroke('M37 49 C43 44 57 44 63 49','{metal}',2.8)
  +'<circle cx="50" cy="27" r="3" fill="{metal}" stroke="{line}" stroke-width="2.2"/>';
const HERO_KITS=['','s','w','sw','c','sc','wc','swc'];
for(const k of HERO_KITS){
  const pawn=PIECE_SHAPES.pawn,at=k?'-'+k:'',cap=k.includes('c'),shield=k.includes('s'),sword=k.includes('w');
  PIECE_SHAPES['pip'+at]=Object.assign({},pawn,{shine:[31,74],blush:[[42,60],[58,60]],back:sword?PIP_GREATSWORD:PIP_SWORD,
    body:'<path d="'+PIP_CAPE+'" fill="'+PIP_RED+'"/><path d="'+PIP_ARMOR+'" fill="'+PIP_SILVER+'"/><circle cx="50" cy="54" r="14"/>',
    halo:'<path d="'+PIP_CAPE+'"/><path d="'+PIP_BASIN+'"/>',
    detail:pipArmor(cap)+pipBasin(cap)+(shield?PIP_SHIELD:PIP_BUCKLER)});
  PIECE_SHAPES['magpie'+at]=Object.assign({},pawn,{back:sword?PIP_SWORD:pawn.back,
    detail:pipHood(!cap)+(shield?PIP_SHIELD:pawn.detail),
    halo:pawn.body+'<path d="'+pipHoodD(!cap)+'"/>'+(cap?'<path d="'+PIP_HELM_D+'"/>':'')},cap?{crown:PIP_HELM}:{});
  for(const c of 'wb')PIECE_TINTS[c]['pip'+at]=PIECE_TINTS[c]['magpie'+at]=PIECE_TINTS[c].pawn;
}
// Pip fights for White and Magpie for Black, so a piece's colour says which of them it is
function heroArt(h,color){const k=(h.shield?'s':'')+(h.sword?'w':'')+(h.captain?'c':'');return (color==='b'?'magpie':'pip')+(k?'-'+k:'');}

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
for(const c of 'ru')PIECE_TINTS[c]=new Proxy({},{get:()=>[PIECE_TEAMS[c].body,PIECE_TEAMS[c].shade]});
PIECE_TINTS.n={scarecrow:['#9DB3C4','#7F96A8']};

// The King once his side has Masonry (the user, 2026-12-28): a mural crown, the battlement of stone and gold that is
// heraldry's crown for builders, a little tower at each side in place of his sceptre, and a gold medal
{
  const king=PIECE_SHAPES.king;
  const tower=x=>`M${x-10} 78 L${x-10} 57 H${x-5} V61 H${x-2.5} V57 H${x+2.5} V61 H${x+5} V57 H${x+10} L${x+10} 78 Z`;
  const mural='M28 33 L26 8 H36 V15 H43.5 V6 H56.5 V15 H64 V8 H74 L72 33 Z';
  PIECE_SHAPES['king-m']=Object.assign({},king,{
    back:'',   // the towers stand where the sceptre would
    halo:king.body+[21,79].map(x=>`<path d="${tower(x)}"/>`).join('')+`<path d="${mural}"/>`,
    detail:king.detail
      +'<path d="M50 66 V73" stroke="{line}" stroke-width="3"/><circle cx="50" cy="76" r="5" fill="{metal}" stroke="{line}" stroke-width="2.5"/><circle cx="50" cy="76" r="1.8" fill="{gem}"/>'
      +[21,79].map(x=>`<path d="${tower(x)}" fill="#C9C2B4" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>`
        +`<path d="M${x-2.5} 73 V68 A2.5 2.5 0 0 1 ${x+2.5} 68 V73 Z" fill="{line}"/>`).join(''),
    crown:`<path d="${mural}" fill="{metal}" stroke="{line}" stroke-width="3.5" stroke-linejoin="round"/>`
      +'<path d="M28 25 H72" stroke="{line}" stroke-width="2.5"/><path d="M36 19 H43 M57 19 H64" stroke="{line}" stroke-width="1.8" stroke-linecap="round"/>'
      +[[39,29],[50,29],[61,29]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.4" fill="{gem}" stroke="{line}" stroke-width="2"/>`).join('')
      +pieceStroke('M50 -3 V12 M44 3 H56','{metal}',4)});
  for(const c of 'wb')PIECE_TINTS[c]['king-m']=PIECE_TINTS[c].king;
}
// what a type of `color` is drawn as while it moves or falls, when only its type is known
function typeArt(type,color){return type==='king'&&typeof hasUpgrade==='function'&&hasUpgrade(color,'masonry')?'king-m':dressed(type,color);}
// a piece of Black's on a pirate stage of the campaign wears its dress (js/utils/pirates.js)
function dressed(art,color){return typeof pirateArt==='function'?pirateArt(art,color):art;}
// what a piece on the board is drawn as: a fortified pawn keeps type 'pawn' and wears the helmet
function pieceArt(p){return p.hero?heroArt(p.hero,p.color):p.fortified?dressed('fortified',p.color):typeArt(p.type,p.color);}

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

// a combined unit's markup, drawn for Black, in Red's or Blue's colours
function recolour(svg,team){
  const b=PIECE_TEAMS.b,to={[b.ring]:team.ring,[b.line]:team.line,[b.eye]:team.eye};
  for(const [body,shade] of Object.values(PIECE_TINTS.b)){to[body]=team.body;to[shade]=team.shade;}
  return svg.replace(/#[0-9A-F]{6}/g,m=>to[m]||m).split(b.halo).join(team.halo);
}

// type: pawn|fortified|knight|bishop|rook|queen|king|siege, color: 'w'|'b', theme: a PIECE_SETS key, size in px,
// plain: leave out the theme's ground decoration (for small icons like the merge chart)
function pieceSVG(type,color,theme,size,plain){
  if(theme==='ocean'&&typeof onBeach==='function'&&onBeach())theme=typeof UNIT_ART!=='undefined'&&UNIT_ART[type]?'desert':'beach';   // js/utils/beach.js
  if(theme==='ocean'&&typeof inHall==='function'&&inHall()&&!(typeof UNIT_ART!=='undefined'&&UNIT_ART[type]))theme='hall';   // js/utils/finale-art.js
  // combined units (the Mage) are drawn by pieces/combined/make.js and shipped as markup in units-art.js
  if(typeof UNIT_ART!=='undefined'&&UNIT_ART[type]){
    const art=UNIT_ART[type][theme]||UNIT_ART[type].forest;
    if(!art[color]&&(color==='r'||color==='u'))art[color]=recolour(art.b,PIECE_TEAMS[color]);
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
