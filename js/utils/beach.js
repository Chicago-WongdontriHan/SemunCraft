// ── THE BEACH ────────────────────────────────────────────────────────────────
// The pirates' stage (js/utils/pirates.js) is played on land with the sea round it (the user, 2026-12-29: "should be of
// a land, not tile looking like inside water"). Only its looks are here: the rules stay those of the ocean theme.
const onBeach=()=>mapTheme==='ocean'&&!!campaignLevel&&!!campaignLevel.pirates&&gameMode==='campaign';
const BEACH_LOOK={lt:'#EBCF93',dk:'#D9B26C',border:'#5A3F1C',tiles:THEMES.ocean.tiles};
const boardLook=()=>onBeach()?BEACH_LOOK:inHall()?HALL_LOOK:THEMES[mapTheme]||THEMES.forest;   // the colours of a board's squares and frame

SCENERY.beach={
  quiet:[
    scStroke('M5 27 Q12 21 20 27 M12 33 Q19 27 27 33','#F7E3B4',2.2,SC_DI),
    '<ellipse cx="10" cy="30" rx="5" ry="3.2" fill="#F7E3B4" stroke="'+SC_DI+'" stroke-width="1.7"/>'
      +'<ellipse cx="18" cy="32.5" rx="3.2" ry="2.1" fill="#E6C481" stroke="'+SC_DI+'" stroke-width="1.5"/>',
    // footprints
    '<g fill="#B98F4A" opacity=".8"><ellipse cx="8" cy="32" rx="2.4" ry="3.6" transform="rotate(20 8 32)"/><ellipse cx="15" cy="27" rx="2.4" ry="3.6" transform="rotate(20 15 27)"/>'
      +'<ellipse cx="19" cy="34" rx="2.4" ry="3.6" transform="rotate(20 19 34)"/></g>',
  ],
  feature:[
    SCENERY.ocean.feature[0],SCENERY.ocean.feature[2],   // a starfish and a scallop, washed up
    // beach grass
    scStroke('M7 34 L5 25 M12 34 L12 21 M17 34 L20 24 M21 34 L25 28','#7FA34B',2.2,SC_DI),
    // driftwood
    scStroke('M4 32 L24 27 M14 29.5 L18 22','#A98A64',3.4,SC_DI),
  ],
};
TERRAIN_ART.beachrocks=TERRAIN_ART.rocks.replace(scStroke('M4 94 q5 -5 10 0 q5 5 10 0','#5BD6EA',3,SC_OI),
  '<ellipse cx="16" cy="94" rx="10" ry="4" fill="#F7E3B4" stroke="#5A3F1C" stroke-width="2.6"/>');
FOG_STYLE.beach=FOG_STYLE.desert;

// the ocean's pieces, on sand instead of in ripples
PIECE_SETS.beach={
  colors:Object.assign({},PIECE_SETS.ocean.colors,{sand:'#F7E3B4'}),
  base:rx=>`<ellipse cx="${50-rx-1}" cy="89" rx="5" ry="3.2" fill="{sand}" stroke="{line}" stroke-width="2"/>`
    +`<ellipse cx="${50+rx+1}" cy="90" rx="4" ry="2.6" fill="{sand}" stroke="{line}" stroke-width="1.8"/>`,
};
