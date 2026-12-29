// ── THE GATE ─────────────────────────────────────────────────────────────────
// A campaign stage with `gate:true` (Pip Runs Home; the user, 2026-12-29: "should look like a real gate") has its two goal
// squares, side by side, drawn as the two halves of one: a tower at each outer edge, an arch between them with the raised
// portcullis under it, the doors open and the road going in. The left half is drawn here, and the right is its mirror.
const GATE_INK='#2B2320';
const GATE_HALF=
  // through the arch: the lit yard, and the road
  '<rect x="24" y="14" width="78" height="86" fill="#3A2A1E"/><path d="M34 100 V52 C34 34 58 26 101 26 V100 Z" fill="#F7D98A"/>'
  +'<path d="M56 100 L78 58 H101 V100 Z" fill="#D9B06A"/>'
  +scStroke('M68 92 H80 M84 78 H94 M88 94 H98','#B98A48',3,SC_CLEAR)
  // the open door, standing against the wall
  +scShape('M30 100 V46 L50 56 V100 Z','#8B5A2B',GATE_INK,3.6)
  +scStroke('M37 52 V98 M43.5 55 V98','#5E3A18',2,SC_CLEAR)+scStroke('M31 64 L49 70 M31 86 L49 88','#5B616B',4,GATE_INK)
  // the arch, and the portcullis drawn up into it
  +scStroke('M60 28 V47 M74 26 V46 M88 25 V46','#5B616B',4,GATE_INK)+scStroke('M50 38 H101','#5B616B',3.4,GATE_INK)
  +scShape('M24 40 V6 H102 V26 C62 26 42 34 38 54 L24 60 Z','#A9A396',GATE_INK,4)
  +scStroke('M26 18 H101 M52 8 V18 M80 8 V18 M66 19 V29 M94 19 V25 M40 20 L46 34','#7D776C',2.2,SC_CLEAR)
  // the tower
  +scShape('M3 100 V22 H33 V100 Z','#BDB7A9',GATE_INK,4)
  +scStroke('M5 42 H31 M5 58 H31 M5 74 H31 M5 88 H31 M18 43 V57 M11 59 V73 M25 59 V73 M18 75 V87','#8C8679',2.2,SC_CLEAR)
  +scShape('M0 24 V4 H9 V11 H14 V4 H23 V11 H28 V4 H37 V24 Z','#CFC9BB',GATE_INK,4)
  // the King's banner
  +scShape('M10 30 H27 V56 L18.5 49 L10 56 Z','#B3261E',GATE_INK,3)+scDot(18.5,39,4,'#F0C94A',GATE_INK,2);

// the half on square i, or null
function gateArt(i){
  if(!campaignLevel||!campaignLevel.gate||!campaignLevel.squares.some(([r,c])=>idx(r,c)===i))return null;
  const right=COL(i)>Math.min(...campaignLevel.squares.map(([,c])=>c));
  return scNode('gate'+right,'0 0 100 100',right?'<g transform="translate(100 0) scale(-1 1)">'+GATE_HALF+'</g>':GATE_HALF,'tile-art gate-art');
}
