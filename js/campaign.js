// ── CAMPAIGN MODE ─────────────────────────────────────────────────────────────

// A level's place in this list is where its stars are kept, so it never changes; which chapter plays it, and when, is
// CAMPAIGN_CHAPTERS' (js/utils/chapters.js).
const seaRows=(rows,cols)=>Array.from({length:rows*cols},(_,i)=>[Math.floor(i/cols),i%cols,'sea']);   // the open sea along the top of a board
const seaAround=(cols,rows,top)=>seaRows(rows,cols).filter(([r,c])=>r<top||r===rows-1||c===0||c===cols-1);   // an island: the sea all round it
// the two sets of walls in the last stage that take turns standing: one across the hall, and two along it
const MIRROR_WALLS=[[[5,0],[5,1],[5,2],[5,8],[5,9],[5,10]],[[4,3],[5,3],[6,3],[4,7],[5,7],[6,7]]];
// the two sets of walls on The Toll Road: across one half of the road and then the other
const TOLL_WALLS=[[[6,0],[6,1],[6,2],[6,3],[3,4],[3,5],[3,6],[3,7]],[[6,4],[6,5],[6,6],[6,7],[3,0],[3,1],[3,2],[3,3]]];
const CAMPAIGN_LEVELS=[
  // ── THE DEEPWOOD (chapter 1) ────────────────────────────────────────────────
  // The Gold is gone from the crown, so nothing can be minted: these levels are fought with
  // whatever is left standing. Nothing merges in the whole chapter since 2026-12-30 (the user's request), and only
  // basic pieces are in it: no Guardian, Mage, Paladin or Siege Tower.
  {
    id:0, name:'Pawn Against Pawn', desc:'Whoever steps in close first gets hit first. Beat one, and more come.',
    cols:5, rows:3, theme:'forest',
    // the piece that moves holds its fire, so a pawn that walks up to another is struck first. Once the board is
    // clear two more come in, at the top and bottom of the right edge, and after them one that moves by Ambush: it
    // lands and fires in the same turn, so waiting for that one loses. Answer it with an order of your own
    allowSpawn:false, noMerge:true, par:14, turnLimit:30,
    winType:'defeat', defeat:4, goal:'Defeat 4 pawns', challenge:{type:'underTurns',n:10},
    reinforce:[{type:'pawn',at:[[0,4],[2,4]]},
      {type:'pawn',at:[[1,4]],delay:true,hint:'It uses Ambush! Pawns hit diagonally: ambush a square diagonal to its glowing one, then strike when it lands.'}],
    obstacles:[],
    white:[{type:'pawn',r:1,c:0}],
    black:[{type:'pawn',r:1,c:4}],
    story:{where:'The Deepwood, the morning after.',
      before:[['king','The crown is empty, and they are on the path. When one falls, more come.'],
              ['pip','They have my face, King Semun. Whoever steps in close first gets hit. Mostly.']],
      win:[['pip','They kept stepping first, sire. So I kept striking first.']],
      lose:[['mirror','A king with no Gold is just a carving.']]},
  },
  {
    id:1, name:'The Helmet', desc:'Two of yours against one in a helmet: three hits to bring it down.',
    cols:5, rows:3, theme:'forest',
    allowSpawn:false, noMerge:true, par:14, turnLimit:24,
    winType:'destroy_all', goal:'Destroy the fortified pawn', challenge:{type:'noLoss'},
    obstacles:[],
    // not both in the corners (the helmet walks in between them, and skipping every turn wins), nor side by side (they
    // merged at once, and a lone Knight chased it until the turns ran out; nothing merges in this chapter now)
    white:[{type:'pawn',r:0,c:0},{type:'pawn',r:2,c:1}],
    black:[{type:'pawn',r:1,c:4,fortified:true}],
    story:{where:'The pass under Grey Ridge.',
      before:[['king','That one found a helmet. It takes three hits to bring it down.'],
              ['pip','There are two of us, sire. One on each side, and let it come.']],
      win:[['pip','May I keep the helmet, sire?']],
      lose:[['mirror','Two of yours, and one helmet was enough.']]},
  },
  {
    id:2, name:'Horse and Mitre', desc:'Three pawns against a knight and a bishop.',
    cols:5, rows:3, theme:'forest',
    allowSpawn:false, noMerge:true, par:16, turnLimit:30,
    winType:'destroy_all', goal:'Destroy the knight and the bishop', challenge:{type:'underTurns',n:10},
    obstacles:[],
    white:[{type:'pawn',r:0,c:0},{type:'pawn',r:1,c:0},{type:'pawn',r:2,c:0}],
    black:[{type:'knight',r:1,c:4},{type:'bishop',r:0,c:4,plus:-1}],   // 1 Health less since nothing merges here
    story:{where:'The thorn wood behind the keep.',
      before:[['pip','A horse and a bishop, sire. There are only three of me.'],
              ['king','Three is enough. Let them come, and be the one who strikes first.']],
      win:[['king','Pawns did that. Let him put it in his mirror.']],
      lose:[['mirror','Three pawns. I counted them as they fell.']]},
  },
  {
    id:3, name:'The Rook Gate', desc:'A knight and two fortified pawns against two rooks.',
    cols:5, rows:3, theme:'forest',
    // a rook hits along its rows and columns; a knight and a pawn both hit off them, and that is the way in
    allowSpawn:false, noMerge:true, par:16, turnLimit:40,
    winType:'destroy_all', goal:'Destroy both rooks', challenge:{type:'underTurns',n:10},
    obstacles:[],
    white:[{type:'knight',r:0,c:0},{type:'pawn',r:1,c:0,fortified:true},{type:'pawn',r:2,c:0,fortified:true}],
    black:[{type:'rook',r:0,c:4},{type:'rook',r:2,c:4}],
    story:{where:'The last gate out of the wood.',
      before:[['pip','I kept the helmet, sire, and found another. Those are two whole towers.'],
              ['king','A rook only hits in straight lines. So never stand in one.']],
      win:[['king','The gate is open. The wood goes on behind it, and so do they.']],
      lose:[['mirror','You stood in line. My rooks are fond of lines.']]},
  },
  {
    id:4, name:'Horse and Tower', desc:'A rook and a knight against a queen and a bishop.',
    cols:5, rows:5, theme:'forest',
    allowSpawn:false, noMerge:true, par:18, turnLimit:40,
    winType:'destroy_all', goal:'Destroy the queen and the bishop', challenge:{type:'noLoss'},
    obstacles:[],
    // the rook above and the knight below: the other way round, skipping every turn wins
    white:[{type:'rook',r:1,c:0},{type:'knight',r:3,c:0}],
    black:[{type:'queen',r:2,c:4},{type:'bishop',r:0,c:4}],
    story:{where:'A long clearing, three days into the wood.',
      before:[['wren','The way out is past this clearing. His queen is standing in the middle of it.'],
              ['king','Then the horse and the tower go. Strike together, and do not stand still for her.']],
      win:[['wren','She is gone. I smell smoke, sire. I left something in that clearing.']],
      lose:[['mirror','A horse and a tower, for a queen. I would not have taken that trade either.']]},
  },
  {
    // The Gold was struck under the dunes (chapter 2): from here on the King spawns.
    id:5, name:'The Mint', desc:'Stand on the Mint floor while the presses wake. Three Gold, and no more.',
    cols:5, rows:5, theme:'desert',
    // the Gold is a fixed purse here (spawnLimit): three pawns, or fewer with helmets
    allowSpawn:true, spawnLimit:3, par:11, turnLimit:14,
    winType:'hold', surviveTurns:10, squares:[[2,2]], goal:'Be on the Mint floor when turn 10 ends', challenge:{type:'kingSafe'},
    obstacles:[],
    white:[{type:'king',r:4,c:2}],
    black:[{type:'rook',r:0,c:0},{type:'queen',r:0,c:2},{type:'rook',r:0,c:4}],
    story:{where:'Under the last dune, on the Mint floor.',
      before:[['wren','Stand on the floor and the presses remember us. Ten turns should do it.'],
              ['king','Three Gold, and his queen on the stairs. Spend it well.']],
      win:[['pip','Listen, sire. The presses are turning.'],
           ['wren','Slowly. A few coins for each road, sire, and no more until we hold a mine.']],
      lose:[['mirror','The presses only wake for a king who can hold a floor.']]},
  },
  {
    id:6, name:'Clash in the Dunes', desc:'Two full courts on open sand. Pieces move as in chess, but attack as always. No merging.',
    cols:8, rows:8, theme:'desert',
    allowSpawn:false, noMerge:true, chessMoves:true, par:40, turnLimit:64,
    winType:'destroy_king', goal:'Destroy the enemy King', challenge:{type:'underTurns',n:24},
    obstacles:[],
    // the chess setup: rook, knight, bishop, queen, king, bishop, knight, rook on the back rank
    // (queen on the d-file, king on the e-file) and eight pawns in front
    white:[
      {type:'rook',r:7,c:0},{type:'knight',r:7,c:1},{type:'bishop',r:7,c:2},{type:'queen',r:7,c:3},{type:'king',r:7,c:4},{type:'bishop',r:7,c:5},{type:'knight',r:7,c:6},{type:'rook',r:7,c:7},
      {type:'pawn',r:6,c:0},{type:'pawn',r:6,c:1},{type:'pawn',r:6,c:2},{type:'pawn',r:6,c:3},{type:'pawn',r:6,c:4},{type:'pawn',r:6,c:5},{type:'pawn',r:6,c:6},{type:'pawn',r:6,c:7},
    ],
    black:[
      {type:'rook',r:0,c:0},{type:'knight',r:0,c:1},{type:'bishop',r:0,c:2},{type:'queen',r:0,c:3},{type:'king',r:0,c:4},{type:'bishop',r:0,c:5},{type:'knight',r:0,c:6},{type:'rook',r:0,c:7},
      {type:'pawn',r:1,c:0},{type:'pawn',r:1,c:1},{type:'pawn',r:1,c:2},{type:'pawn',r:1,c:3},{type:'pawn',r:1,c:4},{type:'pawn',r:1,c:5},{type:'pawn',r:1,c:6},{type:'pawn',r:1,c:7},
    ],
    story:{where:'The open dunes, where both courts came to be counted.',
      before:[['mirror','Two armies, cut from the same block. Shall we see which one flinches?'],
              ['king','It is a chessboard, Pip. Move as in chess, castling too; strike as we always have.']],
      win:[['king','The same army, and it still broke. Remember that.']],
      lose:[['mirror','Mine held. Yours was only ever a reflection.']]},
  },
  {
    // out of play since 2026-12-28, when Chapter 2 got a Twin Forts with a King (id 14); it keeps its place
    id:7, name:'Twin Forts', desc:'Two rooks make a Siege Tower, for 1 Elixir. It shells clean over a wall.',
    cols:7, rows:5, theme:'desert',
    allowSpawn:false, par:26, turnLimit:40, elixir:1,
    winType:'destroy_all', goal:'Destroy every enemy piece', challenge:{type:'noLoss'},
    obstacles:[[0,5],[4,5]],
    white:[{type:'rook',r:0,c:0},{type:'pawn',r:2,c:0,fortified:true},{type:'rook',r:4,c:0}],
    black:[{type:'pawn',r:0,c:6,fortified:true},{type:'knight',r:1,c:6},{type:'knight',r:3,c:6},{type:'pawn',r:4,c:6,fortified:true}],
    story:{where:'The Gold road, between two sandstone forts.',
      before:[['king','Two forts, and a wall in front of each. Put one tower on top of the other.'],
              ['pip','A Siege Tower, sire. It throws right over walls. It only rolls a square a turn, though.']],
      win:[['king','The road is ours. Wren says the Mirror Court runs green now — jungle.']],
      lose:[['mirror','You stacked two towers and called it a plan.']]},
  },
  // Chapter 1 again: three stages with basic pieces only, given ready-made
  {
    id:8, enemy:'raider', name:'Green Silence', desc:'A rook and a knight against three in the bushes. Send a piece into a bush to find who hides there.',
    cols:5, rows:5, theme:'forest',
    // it taught the Guardian until 2026-12-30, when the user had merging turned off here
    allowSpawn:false, noMerge:true, par:30, turnLimit:40,
    winType:'destroy_all', goal:'Destroy every enemy piece', challenge:{type:'underTurns',n:22},
    obstacles:[],
    tiles:[[1,1,'undergrowth'],[1,3,'undergrowth'],[2,2,'undergrowth'],[3,1,'undergrowth'],[3,3,'undergrowth']],
    white:[{type:'rook',r:4,c:1},{type:'knight',r:4,c:3}],
    black:[{type:'knight',r:0,c:0},{type:'queen',r:0,c:2},{type:'knight',r:0,c:4}],
    story:{where:'Green light, and nothing moving.',
      before:[['pip','Sire. The leaves are wrong. They\'re in there and I can\'t count them.'],
              ['king','Then we do not chase them. The tower watches the lines, the horse jumps the bushes, and we let them come.']],
      win:[['wren','Quiet again, sire. The way out of the wood is not far now.']],
      lose:[['mirror','I was three paces from you the whole time.']]},
  },
  {
    id:9, name:'The Burnt Clearing', desc:'A bishop, a rook and a helmet against a queen and two knights.',
    cols:5, rows:5, theme:'forest',
    allowSpawn:false, noMerge:true, par:22, turnLimit:40,
    winType:'destroy_all', goal:'Destroy every enemy piece', challenge:{type:'noLoss'},
    obstacles:[],
    white:[{type:'pawn',r:3,c:2,fortified:true},{type:'bishop',r:4,c:1},{type:'rook',r:4,c:3}],
    black:[{type:'knight',r:0,c:0},{type:'queen',r:0,c:2},{type:'knight',r:0,c:4}],
    story:{where:'A burnt clearing, where a garden used to be.',
      before:[['wren','This was my garden, sire. He burned it looking for Elixir.'],
              ['king','Then keep to your diagonals, Wren. The tower and the helmet will hold the middle.']],
      win:[['wren','Some of the roots are still green. And he never found the spring, sire.']],
      lose:[['mirror','Your healer, in the ashes. Truly, we are the same king.']]},
  },
  {
    // the chapter's finale: the wall itself gets up (js/utils/chapter-end.js; it was a Siege Tower and a rook until 2026-12-29)
    id:10, name:'The Last Wall', desc:'His gate has a Gatekeeper. Your queen strikes over anything in her way.',
    cols:7, rows:7, theme:'forest',
    allowSpawn:false, noMerge:true, par:26, turnLimit:40,
    winType:'slay', goal:'Defeat the Gatekeeper', challenge:{type:'underTurns',n:20},
    obstacles:[[0,1],[0,5],[3,0],[3,6]],
    white:[{type:'pawn',r:5,c:2,fortified:true},{type:'pawn',r:5,c:4,fortified:true},{type:'rook',r:6,c:2},{type:'queen',r:6,c:3},{type:'knight',r:6,c:5}],
    black:[{type:'warden',r:0,c:3,hp:14},{type:'pawn',r:1,c:1,fortified:true},{type:'pawn',r:1,c:5,fortified:true}],
    story:{where:'The edge of the wood, and a wall across it.',
      before:[['warden','NOBODY LEAVES THE WOOD.'],
              ['pip','Sire, the wall is talking. Do I knock, or do we just start?']],
      win:[['king','The wall is open. Beyond it, sand. The Mint is under there, and our Gold.']],
      lose:[['warden','BACK TO THE TREES.']]},
  },
  {
    // out of play since 2026-12-28, when Chapter 4 got a Citadel whose King builds (id 24); it keeps its place
    id:11, name:'The Mirror Citadel', desc:'His court, his walls, his face. End it.',
    cols:7, rows:7, theme:'ocean',
    // 5 Elixir: a Mage and a Paladin, or a Guardian and what is left over
    allowSpawn:false, par:26, turnLimit:45, elixir:5,
    winType:'destroy_king', goal:'Destroy the Mirror King', challenge:{type:'kingSafe'},
    obstacles:[[2,1],[2,5]],
    white:[{type:'knight',r:5,c:1},{type:'rook',r:5,c:3},{type:'knight',r:5,c:5},{type:'bishop',r:6,c:2},{type:'king',r:6,c:3}],
    black:[{type:'knight',r:0,c:1},{type:'king',r:0,c:3},{type:'knight',r:0,c:5},{type:'rook',r:1,c:1},{type:'queen',r:1,c:2},{type:'siege',r:1,c:3},{type:'queen',r:1,c:4},{type:'rook',r:1,c:5}],
    story:{where:'The citadel, and the Gold on a table in the middle of it.',
      before:[['mirror','You brought it all the way here. The crown, the Gold, the pawn who talks.'],
              ['king','Pip. When this is done, mint yourself a house.']],
      win:[['pip','Sire — the crown. It\'s heavy again.'],
           ['king','Then we go home, and we spend it on people.']],
      lose:[['mirror','Sit. The chair is yours as much as mine.']]},
  },
  // Chapter 2, The King Returns (2026-12-28): a King who makes pawns. Every stage here gives a purse that never
  // grows (`spawnLimit`; the user, the same day: win with the Gold given). From Chapter 3 on `gold` starts his purse,
  // which then grows a sixth a turn as in a game.
  {
    id:12, name:'First Coins', desc:'Tap your King, then Spawn: a pawn beside him for 1 Gold.',
    cols:5, rows:5, theme:'desert',
    // a knight among them: three pawns alone walk onto a King who never moves, and skipping every turn wins
    allowSpawn:true, spawnLimit:3, par:10, turnLimit:24,
    winType:'destroy_all', goal:'Destroy every enemy piece', challenge:{type:'kingSafe'},
    obstacles:[],
    white:[{type:'king',r:4,c:2}],
    black:[{type:'pawn',r:0,c:1},{type:'knight',r:0,c:2},{type:'pawn',r:0,c:3}],
    skillFoes:{pip:[{type:'rook',r:0,c:4}],keep:[{type:'siege',r:0,c:0}],wren:[{type:'rook',r:1,c:2}],kingsword:[{type:'knight',r:1,c:1}]},   // more of them when Pip, the Royal Tower or Wren is there (js/utils/skills.js)
    story:{where:'The edge of the sand. Three coins, half buried.',
      before:[['wren','Three Gold, sire. A coin in your hand is a pawn at your side.'],
              ['king','Then I am a King again. For three pawns, at least.']],
      win:[['pip','Sire, there are more of me. Where did they come from?'],
           ['king','The Gold. We will need all of you.']],
      lose:[['mirror','Three coins, and you could not buy one more day.']]},
  },
  {
    id:13, name:'Coin by Coin', desc:'Three Gold and no more. Two pawns merge into a Knight, and a third makes it a Bishop.',
    cols:6, rows:6, theme:'desert',
    allowSpawn:true, spawnLimit:3, par:18, turnLimit:40,
    winType:'destroy_all', goal:'Destroy every enemy piece', challenge:{type:'kingSafe'},
    mapCheatDefault:false,obstacles:[],
    // a pawn to scout with: in the fog three Gold alone were too few
    white:[{type:'king',r:5,c:2},{type:'pawn',r:4,c:2}],
    black:[{type:'bishop',r:0,c:2},{type:'bishop',r:0,c:3},{type:'knight',r:1,c:1},{type:'knight',r:1,c:4}],
    story:{where:'The Mint yard. Three coins in the tray, and the presses still.',
      before:[['wren','That is all of it, sire. Three coins, and four of them.'],
              ['king','Then no coin is spent alone. Two pawns make a horse, and three make a Bishop.']],
      win:[['king','Four of theirs, for three coins. That is what Gold is for.']],
      lose:[['mirror','Three coins. I had four pieces, and I did not even count them.']]},
  },
  {
    // the old Twin Forts (place 7) gave both rooks and no King
    id:14, name:'Twin Forts', desc:'A rook and a second one from your Gold (a helmet and a pawn) make a Siege Tower, for 1 Elixir.',
    cols:7, rows:5, theme:'desert',
    allowSpawn:true, spawnLimit:4, elixir:1, par:24, turnLimit:45,
    winType:'destroy_all', goal:'Destroy every enemy piece', challenge:{type:'kingSafe'},
    obstacles:[[0,5],[4,5]],
    white:[{type:'king',r:2,c:0},{type:'rook',r:1,c:1}],
    black:[{type:'siege',r:0,c:6},{type:'knight',r:1,c:6},{type:'knight',r:3,c:6},{type:'siege',r:4,c:6}],
    story:{where:'The Gold road, between two sandstone forts.',
      before:[['king','Two forts, and a Siege Tower in each. We have one rook.'],
              ['pip','And four Gold, sire. A helmet and a pawn make another rook. Two rooks make a tower of our own.']],
      win:[['king','The road is ours. Now for whoever collects the toll on it.']],
      lose:[['mirror','You stacked two towers and called it a plan.']]},
  },
  {
    // the chapter's finale: not a battle but a run, the King past her army to the gate, with her Gold falling on the road and
    // two sets of walls that take turns (`finale` without `hp`: js/utils/finale-rules.js). It was destroy_all until 2026-12-29.
    id:15, name:'The Toll Road', desc:'Bring your King through her gate. Gold rains on the road, and its walls change sides.',
    cols:8, rows:10, theme:'desert', gate:true,
    allowSpawn:true, spawnLimit:9, par:28, turnLimit:45,
    winType:'reach', reachType:'king', squares:[[0,3],[0,4]], goal:'Bring your King to the gate', challenge:{type:'kingSafe'},
    mapCheatDefault:true,obstacles:TOLL_WALLS[0],
    finale:{caster:'queen',who:'The Toll Queen',look:'coin',spells:['rain','gates'],first:2,every:4,rain:1,gateN:1,gates:[[5,0],[5,7],[2,0],[2,7]],walls:TOLL_WALLS,wallTurns:5,
      words:{rain:{name:'Coin Storm',tip:'Gold crashes down on the marked squares in 2 turns. Step off them.'},
        gates:{name:'Toll Riders',tip:'A knight rides in on each marked square next turn. Stand on one to keep it shut.'}}},
    white:[{type:'king',r:9,c:3},{type:'pawn',r:8,c:3,fortified:true},{type:'pawn',r:8,c:4},{type:'knight',r:9,c:5}],
    black:[{type:'queen',r:1,c:3},{type:'rook',r:1,c:1},{type:'knight',r:2,c:4},{type:'pawn',r:4,c:2,fortified:true},{type:'pawn',r:4,c:5,fortified:true}],
    story:{where:'The last gate of the desert. His queen holds the toll.',
      before:[['mirror','The toll is one crown, Semun. Pay my queen, and go home.'],
              ['king','I have nine Gold, and I am spending it on people. Then I am going through that gate, Pip.']],
      win:[['wren','The desert is yours, sire. The Mirror Court runs green now. Jungle.'],
           ['king','Then we follow. And this time we keep what we take.']],
      lose:[['mirror','Paid in full.']]},
  },
  // Chapter 3, Hold the Land (2026-12-28): waves on set turns (js/utils/waves.js), and at the end of the last turn one
  // of yours must stand on the mine or the spring. Lasting alone was too little to ask: skipping every turn did it.
  // Meant to be really hard without the skill tree's strong skills (the user, 2026-12-28): little Gold, few pieces.
  {
    id:16, name:'The Lone Mine', desc:'Red shapes show where they land next.',
    cols:7, rows:7, theme:'jungle', enemy:'raider', toGoal:true,
    allowSpawn:true, gold:2, turnLimit:12,
    winType:'hold', surviveTurns:12, squares:[[3,3]], goal:'Be on the mine when turn 12 ends', challenge:{type:'holding',tile:'mine'},
    obstacles:[], tiles:[[3,3,'mine']],
    white:[{type:'king',r:5,c:3},{type:'pawn',r:4,c:3}],
    black:[],
    waves:[{turn:2,units:[['knight',4,6],['bishop',0,4]]},
      {turn:4,units:[['knight',1,6],['rook',0,4]]},
      {turn:10,units:[['rook',3,0],['rook',0,3]]}],
    story:{where:'A clearing in the jungle, with a hole in the middle of it.',
      before:[['pip','Gold, sire! Right there in the ground. I can dig it, if I leave my helmet off.'],
              ['king','Then dig. They will come for you first, and we will be standing there.']],
      win:[['pip','I can still hear them in the trees, sire. But the mine is ours.']],
      lose:[['mirror','You left a pawn on a hole and called it a kingdom.']]},
  },
  {
    id:17, name:'Wren\'s Spring', desc:'A plain pawn on the spring draws Elixir. A rook and a knight make a Guardian, for 1.',
    cols:7, rows:7, theme:'jungle', toGoal:true,
    allowSpawn:true, gold:4, turnLimit:15,
    winType:'hold', surviveTurns:15, squares:[[3,3]], goal:'Be on the spring when turn 15 ends', challenge:{type:'holding',tile:'spring'},
    obstacles:[], tiles:[[3,3,'spring']],
    white:[{type:'king',r:5,c:3},{type:'pawn',r:4,c:3}],
    black:[],
    waves:[{turn:2,units:[['pawn',0,4]]},
      {turn:4,units:[['rook',0,3]]},
      {turn:6,units:[['knight',0,1],['bishop',2,6]]},
      {turn:8,units:[['knight',3,6]]},
      {turn:12,units:[['rook',4,0]]}],
    story:{where:'The spring Wren has kept since before the crown.',
      before:[['wren','Here it is, sire. Three Elixir deep, and it fills again if you let it rest.'],
              ['king','Half a kingdom has been looking for this. Put a pawn on it.']],
      win:[['wren','It is still clear. I was afraid to look.']],
      lose:[['mirror','I drank from it. It tasted like yours.']]},
  },
  {
    id:18, name:'Two Roads', desc:'The mine lies to the left, the spring to the right. Keep at least one of them.',
    cols:7, rows:7, theme:'jungle', toGoal:true,
    allowSpawn:true, gold:3, turnLimit:18,
    winType:'hold', surviveTurns:18, squares:[[3,1],[3,5]], goal:'Be on the mine or spring when turn 18 ends', challenge:{type:'holdingAll'},
    // a thicket between the two roads, so going from one to the other takes a turn or two more
    mapCheatDefault:false,obstacles:[[1,3],[2,3],[3,3]], tiles:[[3,1,'mine'],[3,5,'spring']],
    white:[{type:'king',r:5,c:3},{type:'pawn',r:4,c:2}],
    black:[],
    // each wave lands where it can reach the mine or the spring: a strong piece left standing there must not last alone
    waves:[{turn:2,units:[['knight',1,0],['knight',4,0],['knight',4,6]]},
      {turn:5,units:[['bishop',0,6],['rook',4,0]]},
      {turn:8,units:[['rook',0,4],['knight',1,0]]},
      {turn:11,units:[['knight',1,6]]},
      {turn:15,units:[['rook',0,5],['knight',0,4]]}],
    story:{where:'A fork in the jungle road.',
      before:[['pip','Gold on one side, Elixir on the other. Which one do we keep, sire?'],
              ['king','Both, if we can. One, if we must.']],
      win:[['king','They tried the left, then the right, then both. We were there each time.']],
      lose:[['mirror','You looked left. I came from the right.']]},
  },
  {
    id:19, name:'The Helmet March', desc:'Helmets take three hits. A bishop within 2 squares takes one off each turn.',
    cols:7, rows:7, theme:'jungle', toGoal:true,
    allowSpawn:true, gold:1, turnLimit:18,
    winType:'hold', surviveTurns:18, squares:[[3,3]], goal:'Be on the mine when turn 18 ends', challenge:{type:'holding',tile:'mine'},
    // palms on both sides: the march comes down a road three squares wide
    obstacles:[[2,0],[2,1],[2,5],[2,6]], tiles:[[3,3,'mine']],
    white:[{type:'king',r:6,c:3},{type:'pawn',r:4,c:3}],
    black:[],
    waves:[{turn:1,units:[['pawn',0,2,true],['pawn',0,4,true]]},
      {turn:5,units:[['pawn',0,1,true],['rook',0,2],['pawn',0,4,true],['pawn',0,5,true]]},
      {turn:8,units:[['rook',0,3],['pawn',0,2,true],['pawn',0,4,true]]},
      {turn:14,units:[['pawn',0,1,true],['pawn',0,2,true],['pawn',0,3,true],['pawn',0,4,true],['pawn',0,5,true]]}],
    story:{where:'The mine again. This time, drums.',
      before:[['pip','They all found helmets, sire. Every one of them.'],
              ['wren','Bring me close. A helmet comes off easily, if you know where to pull.']],
      win:[['pip','I counted twelve helmets. Nobody is wearing them now.']],
      lose:[['mirror','One helmet frightened you. I brought a road full.']]},
  },
  {
    // the chapter's finale: a hunt, with the mine and the spring to pay for it (six waves to hold them against until 2026-12-29)
    id:20, name:'The Long Night', desc:'Something with teeth is loose in the camp. Hunt it down before it hunts you.',
    cols:7, rows:7, theme:'jungle', enemy:'raider',
    allowSpawn:true, gold:5, par:28, turnLimit:50,
    winType:'slay', goal:'Defeat the Night Beast', challenge:{type:'kingSafe'},
    mapCheatDefault:true,obstacles:[], tiles:[[4,1,'mine'],[4,5,'spring']],
    white:[{type:'king',r:6,c:3},{type:'pawn',r:5,c:2,fortified:true},{type:'pawn',r:5,c:4,fortified:true},{type:'knight',r:6,c:2},{type:'bishop',r:6,c:4},{type:'rook',r:6,c:5}],
    black:[{type:'beast',r:0,c:3,hp:16}],
    waves:[{turn:5,units:[['pawn',1,1],['pawn',1,5]]},{turn:12,units:[['knight',1,3]]},{turn:20,units:[['bishop',0,1]]},{turn:28,units:[['rook',0,6]]}],
    story:{where:'The last camp before the coast. The fires are low.',
      before:[['mirror','Sleep, if you can. I have let it off the chain.'],
              ['king','Then we stay up. Watch the paw prints, Pip.']],
      win:[['pip','The sun, sire. And behind the trees, the sea.'],
              ['king','His citadel is out there. We have the Gold and the Elixir now. We go and knock.']],
      lose:[['mirror','It was a long night. You did not see the end of it.']]},
  },
  // Chapter 4, Take His Crown (2026-12-28): an enemy King with Gold of his own (`enemyGold`), played by the scripted AI
  // (`enemy:'master'`, with one of its strategies: js/netai.js). Your upgrades are the skill tree's; `enemyUpgrades`
  // lets him research his.
  {
    id:21, name:'The Outer Isle', desc:'He has a King, and Gold of his own. Bring him down.',
    cols:7, rows:7, theme:'ocean', enemy:'master', strategy:'balanced',
    allowSpawn:true, gold:9, enemyGold:2,
    par:26, turnLimit:60, winType:'destroy_king', goal:'Destroy the enemy King', challenge:{type:'kingSafe'},
    mapCheatDefault:false,obstacles:[], tiles:[[4,3,'mine']],
    white:[{type:'king',r:6,c:3},{type:'rook',r:5,c:2},{type:'knight',r:5,c:4},{type:'bishop',r:6,c:4}],
    black:[{type:'king',r:0,c:3},{type:'knight',r:1,c:3},{type:'pawn',r:1,c:2},{type:'pawn',r:1,c:4}],
    story:{where:'The first island. A crown is waiting on the beach.',
      before:[['pip','Sire, that is him! That is the Mirror King!'],
              ['wren','It is one of him. He leaves a reflection on every island, and each has Gold to spend.']],
      win:[['king','It broke like glass.'],
              ['wren','One fewer to hide behind.']],
      lose:[['mirror','You could not beat my reflection. Think about that.']]},
  },
  {
    id:22, name:'The Sea Wall', desc:'The only gap in the wall is the middle. He is building towers behind it.',
    cols:7, rows:8, theme:'ocean', enemy:'master', strategy:'siegeworks',
    allowSpawn:true, gold:8, enemyGold:2,
    par:42, turnLimit:70, winType:'destroy_king', goal:'Destroy the enemy King', challenge:{type:'kingSafe'},
    mapCheatDefault:false,obstacles:[[3,0],[3,1],[3,5],[3,6]], tiles:[[4,3,'mine']],
    white:[{type:'king',r:7,c:3},{type:'knight',r:6,c:2},{type:'rook',r:6,c:4},{type:'bishop',r:7,c:4}],
    black:[{type:'king',r:0,c:3},{type:'rook',r:1,c:3},{type:'pawn',r:1,c:2},{type:'pawn',r:1,c:4}],
    story:{where:'A wall across the shallows, with one gap in it.',
      before:[['king','He builds towers behind that wall. Give him time and he will have a Siege.'],
              ['wren','Then go early, sire. Take the gap before he fills it.']],
      win:[['pip','The gap is ours, sire. So is the wall, I suppose.']],
      lose:[['mirror','A wall works from both sides. You only learned one.']]},
  },
  {
    id:23, name:'The Tide', desc:'He rushes in helmets: strip them, and make the mine pay.',
    cols:8, rows:8, theme:'ocean', enemy:'master', strategy:'rush',
    allowSpawn:true, gold:10, enemyGold:1,
    par:38, turnLimit:75, winType:'destroy_king', goal:'Destroy the enemy King', challenge:{type:'kingSafe'},
    // rocks bared by the tide, in two pairs: his rush has to come through them, not in one line
    mapCheatDefault:false,obstacles:[[2,1],[3,2],[4,5],[3,6]], tiles:[[5,4,'mine'],[5,1,'spring']],
    white:[{type:'king',r:7,c:4},{type:'knight',r:6,c:3},{type:'bishop',r:6,c:5},{type:'bishop',r:7,c:5},{type:'rook',r:6,c:4}],
    black:[{type:'king',r:0,c:4},{type:'knight',r:0,c:3},{type:'pawn',r:1,c:3,fortified:true},{type:'pawn',r:1,c:4,fortified:true},{type:'pawn',r:1,c:5,fortified:true}],
    story:{where:'The last beach before the citadel, at low water.',
      before:[['mirror','You are slow, and the tide is not. Neither am I.'],
              ['king','Let him come. Wren, you have two bishops and a beach full of helmets.']],
      win:[['wren','The water is going out. I can see the gate, sire.']],
      lose:[['mirror','The sea takes everything back. So do I.']]},
  },
  {
    // the finale (the user, 2026-12-29: "make the final stage feel really final", "massive and very strong army and some
    // gimmics and magic skills"): both whole armies, his spells, walls that turn, and a second half in which he fights
    // himself (`finale`: js/utils/finale-rules.js). Your pieces have 1 more Health and your King 5: with less, a player
    // who plays well with a good skill tree lost most games.
    id:24, name:'The Mirror Citadel', desc:'His whole Court against everyone who walked with you. He casts spells, and the walls of his hall turn.',
    cols:11, rows:11, theme:'ocean', enemy:'hunter',
    allowSpawn:true, gold:10, elixir:4,
    par:55, turnLimit:110, winType:'destroy_king', goal:'Destroy the Mirror King', challenge:{type:'kingSafe'},
    mapCheatDefault:true,obstacles:MIRROR_WALLS[0], tiles:[[5,5,'mine'],[7,1,'spring'],[3,9,'spring']],
    finale:{at:[1,5],hp:45,lairs:[[1,5],[4,2],[4,8]],friends:6,gate:[[3,4],[3,6],[3,3],[3,7],[2,5],[3,5]],
      first:4,every:4,rain:1,gateN:2,twin:3,gates:[[4,2],[4,8],[5,4],[5,6]],walls:MIRROR_WALLS,wallTurns:5},
    white:[
      {type:'king',r:10,c:5,plus:5},{type:'queen',r:10,c:4,plus:1},{type:'mage',r:10,c:6,plus:1},{type:'queen',r:10,c:7,plus:1},{type:'rook',r:10,c:1,plus:1},{type:'rook',r:10,c:2,plus:1},{type:'rook',r:10,c:8,plus:1},{type:'rook',r:10,c:9,plus:1},
      {type:'siege',r:9,c:1,plus:1},{type:'knight',r:9,c:2,plus:1},{type:'bishop',r:9,c:3,plus:1},{type:'guardian',r:9,c:4,plus:1},{type:'guardian',r:9,c:5,plus:1},{type:'paladin',r:9,c:6,plus:1},{type:'bishop',r:9,c:7,plus:1},{type:'knight',r:9,c:8,plus:1},{type:'siege',r:9,c:9,plus:1},
      {type:'pawn',r:8,c:2,fortified:true},{type:'pawn',r:8,c:3},{type:'pawn',r:8,c:4,fortified:true},{type:'pawn',r:8,c:5},{type:'pawn',r:8,c:6,fortified:true},{type:'pawn',r:8,c:7},{type:'pawn',r:8,c:8,fortified:true}],
    black:[
      {type:'king',r:0,c:5},{type:'queen',r:0,c:4},{type:'queen',r:0,c:6},{type:'mage',r:0,c:3},{type:'rook',r:0,c:2},{type:'rook',r:0,c:8},
      {type:'siege',r:1,c:2},{type:'siege',r:1,c:8},{type:'knight',r:1,c:1},{type:'knight',r:1,c:9},{type:'bishop',r:1,c:3},{type:'bishop',r:1,c:7},{type:'guardian',r:1,c:4},{type:'paladin',r:1,c:6},
      {type:'pawn',r:2,c:2},{type:'pawn',r:2,c:3,fortified:true},{type:'pawn',r:2,c:4},{type:'pawn',r:2,c:5,fortified:true},{type:'pawn',r:2,c:6},{type:'pawn',r:2,c:7,fortified:true},{type:'pawn',r:2,c:8}],
    story:{where:'The citadel, and the Gold on a table in the middle of it.',
      before:[['mirror','The crown, the Gold, the pawn who talks. All mine now. I will be King Semun.'],
              ['pip','King Semun knows my name. Do you?'],
              ['king','Pip. When this is done, mint yourself a house.']],
      win:[['pip','Sire, the crown. It is heavy again.'],
              ['king','Then we go home, and we spend it on people.']],
      lose:[['mirror','Sit. The chair is yours as much as mine.']]},
  },
  // Magpie, the enemy's hero (the user, 2026-12-29: "some stage fights against enemy hero"): the thief in the hood, once
  // in Chapter 3 and once at full strength in Chapter 4. No King of his, so nothing he loses comes back, and the scripted
  // AI plays him: his fall ends the stage (`destroy_hero`), so it never walks him into pieces that only wait.
  {
    id:25, name:'The Gold Thief', desc:'The thief who emptied the crown. He hits for 2, in every direction. Beat him, and his guards don\'t matter.',
    cols:7, rows:7, theme:'jungle', enemy:'master', strategy:'balanced',
    allowSpawn:true, gold:3, enemyGold:0,
    par:16, turnLimit:35, winType:'destroy_hero', goal:'Defeat Magpie', challenge:{type:'kingSafe'},
    obstacles:[[3,0],[3,6]], tiles:[[3,3,'mine'],[2,1,'undergrowth'],[2,5,'undergrowth']],
    skillFoes:{guard:[{type:'knight',r:0,c:1}],keep:[{type:'rook',r:1,c:2}],apprentice:[{type:'rook',r:1,c:4}],smash:[{type:'queen',r:1,c:1}],pierce:[{type:'rook',r:0,c:5}]},   // Magpie walks into the guards beside the King: he brings some too
    white:[{type:'king',r:6,c:3},{type:'knight',r:5,c:2},{type:'pawn',r:5,c:4}],
    // (all 8 directions and 1 more Health since 2026-12-29: he may no longer slip away on the turn an order brings him in)
    black:[{type:'pawn',r:0,c:3,hero:{hp:6,sword:true,captain:true}},{type:'rook',r:0,c:2},{type:'knight',r:0,c:4},{type:'pawn',r:1,c:3}],
    story:{where:'A thief\'s camp in the jungle. Everything in it is shiny.',
      before:[['magpie','A crown full of Gold, and nobody watching it. What was I supposed to do?'],
              ['pip','That is him, sire! The one who took it! Let me have a word with him.']],
      win:[['magpie','All right, all right! It is not even here. The King at the citadel has it.'],
           ['pip','He dropped his spoon collection, sire. Some of them are ours.']],
      lose:[['magpie','Finders keepers.']]},
  },
  {
    id:26, name:'Magpie\'s Revenge', desc:'He is back with a shield, a helm and an escort, and he still strikes in every direction.',
    cols:7, rows:8, theme:'ocean', enemy:'master', strategy:'balanced', mapCheatDefault:false,
    allowSpawn:true, gold:8, enemyGold:3,
    par:28, turnLimit:60, winType:'destroy_hero', goal:'Defeat Magpie', challenge:{type:'kingSafe'},
    obstacles:[[3,1],[4,5]], tiles:[[4,3,'mine']],
    skillFoes:{keep:[{type:'queen',r:0,c:1}],pip:[{type:'knight',r:1,c:5}],pipshield:[{type:'rook',r:0,c:6}],apprentice:[{type:'queen',r:0,c:5}],kingsword:[{type:'queen',r:0,c:0}],pipmeal:[{type:'knight',r:1,c:6}]},   // as in The Gold Thief
    white:[{type:'king',r:7,c:3},{type:'rook',r:6,c:2},{type:'knight',r:6,c:4},{type:'bishop',r:7,c:4}],
    black:[{type:'pawn',r:0,c:3,hero:{hp:6,shield:true,sword:true,captain:true}},{type:'rook',r:0,c:2},{type:'rook',r:0,c:4},{type:'knight',r:1,c:2},{type:'pawn',r:1,c:3,fortified:true},{type:'bishop',r:1,c:4}],
    story:{where:'The harbour behind the wall, in fog. Somebody is whistling.',
      before:[['magpie','Remember me? I got a helm, a shield and a raise.'],
              ['pip','I remember you too. Mind the fog, sire. He likes it.']],
      win:[['pip','He says he is done with crowns, sire. He asked if we need a locksmith.'],
           ['king','Ask me again when I have counted the spoons.']],
      lose:[['magpie','I will take the crown now. And the cushion.']]},
  },
  // The monsters (the user, 2026-12-29): one very strong enemy whose way of attacking changes every few turns. How they
  // fight is in js/utils/boss-rules.js. The stones are there to hide behind.
  {
    id:27, name:'The Mummy', desc:'He strikes the marked squares after your turn: step off them, or behind a stone.',
    cols:7, rows:7, theme:'desert',
    allowSpawn:false, par:20, turnLimit:50,   // no King and no Gold against a monster, only pieces (the user, 2026-12-29)
    winType:'slay', goal:'Defeat the Mummy',
    obstacles:[[2,1],[2,5],[4,2],[4,4]],
    white:[{type:'rook',r:6,c:2},{type:'knight',r:5,c:2},{type:'knight',r:5,c:4},{type:'bishop',r:6,c:3}],
    black:[{type:'mummy',r:1,c:3,hp:15}],
    story:{where:'Beside the Gold road, a tomb with its door open.',
      before:[['mummy','WHO TOOK MY GOLD?'],
              ['wren','Not us, this time. Watch where he looks, all of you, and do not be there.']],
      win:[['mummy','Ah. Quiet, at last.'],
              ['king','Close the lid gently. He has had a long night. Now, the toll.']],
      lose:[['mummy','STAY. THERE IS ROOM.']]},
  },
  // The Guardian, the Mage and the Paladin on the enemy's side, together (the user, 2026-12-29: "chapter 4 add a stage to
  // beat those three with given resources"): the Gold never grows (`spawnLimit`), no mine or spring, and Elixir for one
  // Paladin, or a Mage and a Guardian. He starts a row nearer than usual, so his three come to you (tuned by simulation).
  {
    id:28, name:'Three at the Gate', desc:'A Guardian, a Mage and a Paladin. Your Gold does not grow: spend it, and your 3 Elixir, well.',
    cols:7, rows:8, theme:'ocean', enemy:'master', strategy:'rush',
    allowSpawn:true, spawnLimit:8, elixir:3, enemyGold:0, mapCheatDefault:false,
    par:26, turnLimit:55, winType:'destroy_all', goal:'Defeat all three', challenge:{type:'topPiece'},
    obstacles:[[3,1],[3,5]], tiles:[],
    white:[{type:'king',r:7,c:3},{type:'rook',r:6,c:2},{type:'knight',r:6,c:3},{type:'bishop',r:6,c:4},{type:'rook',r:7,c:2}],
    black:[{type:'guardian',r:2,c:3},{type:'mage',r:1,c:3},{type:'paladin',r:2,c:4}],
    story:{where:'The gate of the citadel. It is shut, and three of them are standing in front of it.',
      before:[['mirror','My three best. A shield, a fire and a blade. Do knock.'],
              ['wren','We know how each of them is made, sire. We have Elixir enough to answer.']],
      win:[['pip','Nobody left on the gate, sire. I knocked anyway.']],
      lose:[['mirror','Three of mine, and you brought a purse.']]},
  },
  {
    id:29, name:'The Kraken', desc:'It strikes from the water and never comes ashore. Rocks keep the wave off, and the ink hides it.',
    cols:8, rows:8, theme:'ocean', mapCheatDefault:false,
    allowSpawn:false, par:28, turnLimit:50,
    winType:'slay', goal:'Defeat the Kraken',
    obstacles:[[4,2],[5,5]], tiles:seaRows(2,8),
    white:[{type:'rook',r:6,c:2},{type:'rook',r:6,c:5},{type:'queen',r:6,c:3},{type:'knight',r:6,c:4},{type:'knight',r:7,c:2},{type:'bishop',r:7,c:3}],
    black:[{type:'kraken',r:1,c:4,hp:24,lairs:[[1,4],[1,1],[1,6]]}],
    story:{where:'The strait before the citadel. The water is far too quiet.',
      before:[['wren','No birds, no waves, and no boats, sire. Something ate the boats.'],
              ['pip','I saw a tentacle! I counted eight! No, nine!']],
      win:[['pip','It is swimming away, sire! It is waving! It is waving a lot!'],
              ['king','Wave back, Pip. Then we row, quickly.']],
      lose:[['pip','It has the boats, the oars and my left boot, sire.']]},
  },
  // Pirates landing from the sea (the user, 2026-12-29): the King is all there is to hold, and the boats are in sight
  // from the moment they come in from the open sea (js/utils/pirates.js). `pirates` dresses Black's pieces for it.
  {
    id:30, name:'Black Sails', desc:'Watch the boats sail in: each lands on the red square in front of it. Go and meet them, or the cannons will find you.',
    cols:7, rows:8, theme:'ocean', pirates:true, mapCheatDefault:false,
    allowSpawn:true, gold:3, turnLimit:20,
    winType:'survive', surviveTurns:20, goal:'Protect your King for 20 turns', challenge:{type:'beachClear',n:5},
    obstacles:[[4,2]], tiles:seaAround(7,8,2),
    skillFoes:{keep:[{type:'bishop',r:2,c:5}]},   // on the beach already: with the Royal Tower and Heavy Stones, skipping every turn won on Normal
    white:[{type:'king',r:5,c:3},{type:'rook',r:4,c:3},{type:'knight',r:4,c:4},{type:'bishop',r:5,c:4}],
    black:[],
    waves:[{turn:2,units:[['knight',2,2],['pawn',2,4]]},
      {turn:4,units:[['rook',2,3],['knight',3,1]]},
      {turn:7,units:[['siege',2,3],['knight',3,5]]},
      {turn:9,units:[['rook',5,1],['rook',2,4]]},
      {turn:12,units:[['queen',2,2],['knight',4,5]]},
      {turn:15,units:[['siege',2,3],['rook',6,5],['knight',2,1]]},
      {turn:17,units:[['queen',2,4],['queen',4,1]]}],
    story:{where:'The beach where the boats are kept. Black sails on the water.',
      before:[['pip','Ships, sire! Is somebody coming to help us?'],
              ['king','Nobody helps with a flag like that. Everyone behind the rocks.']],
      win:[['pip','They are rowing away, sire! They left a very nice hat.'],
              ['king','And a boat, Pip. We were short of a boat.']],
      lose:[['wren','They took the crown, and the soup.']]},
  },
  // Pip alone against a swarm (the user, 2026-12-29), just before the end. The whole crowd moves at once
  // (js/utils/swarm-rules.js), and Pip is the stage's own: a Captain with the Whirlwind and Blink, whatever was learned; what else the Hero tab teaches comes on top (swarmHero in js/utils/skills.js). Tuned by
  // simulation.
  {
    id:31, name:'Pip Alone', desc:'They all move at once. Tap Pip for his Whirlwind, which hits everyone within 2 squares and heals him 1 for each that falls, and Blink. His Hero skills work here too.',
    cols:7, rows:7, theme:'ocean', swarm:true,
    allowSpawn:false, par:40, turnLimit:50,
    winType:'defeat', defeat:50, goal:'Beat all 50 of the swarm', challenge:{type:'heroHealth',n:6},
    obstacles:[[2,1],[4,5]], tiles:[],
    white:[{type:'pawn',r:3,c:3,hero:{hp:10,shield:true,sword:true,captain:true,whirl:true,blink:true}}],
    black:[{type:'pawn',r:0,c:2},{type:'pawn',r:0,c:3},{type:'pawn',r:0,c:4}],
    waves:[{turn:2,units:[['pawn',6,2],['pawn',6,4],['knight',6,3]]},
      {turn:4,units:[['pawn',1,0],['pawn',3,0],['pawn',5,0],['pawn',1,6],['pawn',3,6],['pawn',5,6]]},
      {turn:7,units:[['knight',0,3],['knight',6,3],['pawn',0,1],['pawn',0,5],['pawn',6,1],['pawn',6,5]]},
      {turn:10,units:[['pawn',0,2],['pawn',0,4],['pawn',6,2],['pawn',6,4],['knight',3,0],['knight',3,6],['rook',0,3]]},
      {turn:13,units:[['rook',0,3],['rook',6,3],['pawn',1,0],['pawn',1,6],['pawn',5,0],['pawn',5,6],['pawn',0,1],['pawn',0,5],['knight',3,0],['knight',3,6]]},
      {turn:18,units:[['knight',0,3],['knight',6,3],['pawn',0,1],['pawn',0,5],['pawn',6,1],['pawn',6,5],['pawn',3,0],['pawn',3,6]]},
      {turn:23,units:[['rook',0,3],['knight',3,0],['knight',3,6],['pawn',0,2],['pawn',0,4],['pawn',6,2],['pawn',6,4]]}],
    story:{where:'The causeway to the citadel, at low tide. The King is through the gate. Pip is not.',
      before:[['king','They are all coming, Pip. The whole Court.'],
              ['pip','Then go, sire. Somebody has to hold the road, and I know how they walk: they all have my face.']],
      win:[['pip','That was all of them, sire. I counted. Then I sat down.'],
           ['wren','Drink this. He is waiting for you before he goes in.']],
      lose:[['mirror','One pawn. I sent all of mine, and I would do it again.']]},
  },
  // Pip on his own, one stage in each chapter before the swarm of the last (the user, 2026-12-29, agreed): get into a camp
  // and out again with the Gold (js/utils/guard-rules.js), get home, and hold a bridge. The first and the last give him a
  // kit of their own, and his Hero skills come on top (pipAlone in js/utils/skills.js). Tuned by simulation.
  {
    id:32, name:'The Night Thief', desc:'It is dark: only the Gold shows. A guard you can see walks along his dots, next to the big one, and hits the red squares. Take the Gold and carry it out: then they all wake. Blink jumps to any square you or Wren can see.',
    cols:7, rows:8, theme:'desert', loot:[1,3], mapCheatDefault:false,
    allowSpawn:false, par:14, turnLimit:35,
    winType:'steal', squares:[[7,0]], goal:'Take the Gold, then get out', challenge:{type:'heroHealth',n:3},
    obstacles:[[2,1],[2,5],[4,0],[4,1],[4,3],[4,4],[4,6]], tiles:[],
    white:[{type:'pawn',r:7,c:0,hero:{hp:5,sword:true,blink:true}},{type:'bishop',r:7,c:1}],
    black:[{type:'knight',r:3,c:0,beat:[[3,0],[3,1],[3,2],[3,3],[3,4],[3,5],[3,6],[3,5],[3,4],[3,3],[3,2],[3,1]]},
      {type:'pawn',r:0,c:2,beat:[[0,2],[0,3],[0,4],[1,4],[2,4],[2,3],[2,2],[1,2]]},
      {type:'rook',r:5,c:2,beat:[[5,2],[5,3],[5,4],[5,5],[5,4],[5,3]]},
      {type:'pawn',r:1,c:6,beat:[[1,6],[2,6],[3,6],[2,6]]},
      {type:'knight',r:6,c:4,beat:[[6,4],[6,5],[6,4],[6,3],[6,2],[6,1],[6,2],[6,3]]}],
    story:{where:'A camp between the dunes, long after dark. One tent is much better guarded than the rest.',
      before:[['pip','A chest with our crown on it, sire. They are all awake, but none of them looks down.'],
              ['wren','I will come as far as the edge, Pip. Where I can see, you can Blink.']],
      win:[['king','That is my Gold. I did not ask how, Pip.'],['pip','Quietly, sire. Then not quietly at all.']],
      lose:[['mirror','A small thief with my own face. Put the chest back.']]},
  },
  {
    id:33, name:'Pip Runs Home', desc:'Pip is behind their lines. Reach either half of the gate. You don\'t have to beat anyone.',
    cols:6, rows:8, theme:'forest',
    allowSpawn:false, noMerge:true, par:14, turnLimit:22,
    winType:'reach', gate:true, squares:[[7,2],[7,3]], goal:'Bring Pip to the gate', challenge:{type:'heroHealth',n:3},
    obstacles:[[2,1],[2,4],[4,2],[4,5],[5,4]], tiles:[],
    white:[{type:'pawn',r:0,c:2,hero:{hp:5}}],
    black:[{type:'pawn',r:2,c:2},{type:'pawn',r:3,c:4},{type:'knight',r:4,c:1},{type:'knight',r:5,c:3},{type:'rook',r:6,c:5},{type:'knight',r:6,c:1}],
    story:{where:'The far side of the wood. Pip went to count them, and they noticed.',
      before:[['pip','Eleven, twelve... oh. They are counting me.'],
              ['king','Never mind the fighting, Pip. Run for the gate!']],
      win:[['pip','There are a lot of them, sire. I lost count, but I kept my hat.']],
      lose:[['mirror','A pawn, alone, on my side of the wood. Thank you for coming.']]},
  },
  {
    id:34, name:'Hold the Bridge', desc:'They all move at once. Be on the bridge when 12 turns are up. Tap Pip for his Whirlwind: it hits everyone within 2 squares and heals him 1 for each that falls.',
    cols:7, rows:7, theme:'jungle', swarm:true,
    allowSpawn:false, turnLimit:12,
    winType:'hold', surviveTurns:12, squares:[[2,3],[3,3],[4,3]], goal:'Be on the bridge when turn 12 ends',
    planks:true, second:{type:'beaten',n:12}, challenge:{type:'heroHealth',n:5},
    obstacles:[], tiles:[2,3,4].flatMap(r=>[0,1,2,4,5,6].map(c=>[r,c,'sea'])),
    white:[{type:'pawn',r:3,c:3,hero:{hp:8,shield:true,sword:true,captain:true,whirl:true}}],
    black:[{type:'pawn',r:0,c:2},{type:'pawn',r:0,c:4}],
    waves:[{turn:1,units:[['pawn',6,2],['pawn',6,4]]},
      {turn:3,units:[['knight',0,3],['pawn',0,1],['pawn',6,3]]},
      {turn:5,units:[['rook',6,3],['pawn',6,1],['pawn',0,5]]},
      {turn:7,units:[['knight',0,2],['knight',6,4],['pawn',0,4],['pawn',6,2]]},
      {turn:9,units:[['rook',6,3],['rook',0,3],['knight',6,2],['pawn',0,4]]}],
    story:{where:'A plank bridge over the brown river. The King is across. The others are not.',
      before:[['king','Twelve turns, Pip, and our people are over. Can you hold it alone?'],
              ['pip','It is one pawn wide, sire. It was made for me.']],
      win:[['wren','They are all across. You can put the sword down now.'],['pip','I can\'t, actually. My hand won\'t open.']],
      lose:[['mirror','One bridge, one pawn. Now I have the bridge.']]},
  },
];

// ── LEVEL RULES AND SCORING ──────────────────────────────────────────────────
// Three stars: winning at all, winning inside par, and the level's own challenge. The turn limit is
// the deadline that loses the level (par is well inside it), so a level always has a clock and two
// reasons to come back to it.
function levelPar(lv){return lv.par||lv.turnLimit||0;}
function levelTurnLimit(lv){return lv.turnLimit||0;}
function levelGoal(lv){return lv.goal||(lv.winType==='destroy_king'?'Destroy the enemy King':'Destroy every enemy piece');}
// each challenge is one line the player can read before the level and a check afterwards
const CHALLENGES={
  noLoss:{text:()=>'Lose no piece',met:()=>campaignLost===0},
  kingSafe:{text:()=>'Your King is never hit',met:()=>!campaignKingHit},
  // `tile`: 'mine' or 'spring'; every one of them on the board has a plain pawn of yours on it as the level ends
  holding:{text:c=>'A pawn on the '+c.tile+' at the end',met:c=>heldTiles('w',c.tile).length===tileData.filter(t=>t===c.tile).length},
  holdingAll:{text:()=>'Pawns on the mine and the spring at the end',met:()=>['mine','spring'].every(tile=>CHALLENGES.holding.met({tile}))},
  topPiece:{text:()=>'A Guardian, Mage or Paladin of yours at the end',met:()=>pieces.some(p=>p&&p.color==='w'&&['guardian','mage','paladin'].includes(p.type))},
  heroHealth:{text:c=>'Pip ends with '+c.n+' Health or more',met:c=>pieces.some(p=>p&&p.color==='w'&&p.hero&&p.hp>=c.n)},
  beachClear:{text:c=>'At most '+c.n+' pirates ashore at the end',met:c=>pieces.filter(p=>p&&p.color==='b').length<=c.n},
  beaten:{text:c=>'Beat '+c.n+' or more of them',met:c=>campaignBeaten()>=c.n},
  underTurns:{text:c=>'Win within '+c.n+' turns',met:c=>whiteTurnCount<=c.n},
};
function levelChallenge(lv){return lv.challenge||{type:'noLoss'};}
function challengeText(lv){const c=levelChallenge(lv),h=CHALLENGES[c.type];return h?h.text(c):'';}
function challengeMet(lv){const c=levelChallenge(lv),h=CHALLENGES[c.type];return h?!!h.met(c):false;}
// the three conditions, as [text, met] pairs, for the briefing card and the result card
function levelStars(lv,won){
  const list=[['Win the battle',!!won],
    // a level won by lasting has no early win to ask for, and one without a King names its own `second`
    lv.second?[CHALLENGES[lv.second.type].text(lv.second),!!won&&CHALLENGES[lv.second.type].met(lv.second)]:lv.waves&&lv.surviveTurns?[CHALLENGES.kingSafe.text(),!!won&&CHALLENGES.kingSafe.met()]
      :['Win within '+levelPar(lv)+' turns',!!won&&whiteTurnCount<=levelPar(lv)],
    [challengeText(lv),!!won&&challengeMet(lv)]].slice(0,lv.easy?EASY_STARS:3);   // js/utils/easy.js
  // two stars at most with help: the third stays empty even when all of its conditions were met
  if(won&&campaignAssist()&&list.length>2&&list.every(([,met])=>met))list[2][1]=false;
  return list;
}
// the help this try had that costs the third star and the special star: 'Undo', 'Map Cheat', both, or '' (js/utils/undo.js)
function campaignAssist(){return [campaignUndone?'Undo':'',campaignCheated?'Map Cheat':''].filter(Boolean).join(' and ');}

// ── THE STORY ────────────────────────────────────────────────────────────────
// The Hollow Crown: the King's Gold is stolen, so no new pawns can be minted, and the Mirror Court
// — your own pieces in black — marches out of the wood. A level shows two lines before it and one
// after, spoken by a small cast so the campaign has a voice rather than a briefing document.
const SPEAKERS={
  king:{name:'King Semun',type:'king',color:'w'},   // the user, 2026-12-29: the game is named for him
  pip:{name:'Pip',type:'pip',color:'w'},
  wren:{name:'Wren',type:'bishop',color:'w'},
  mirror:{name:'Mirror King',type:'king',color:'b'},
  magpie:{name:'Magpie',type:'magpie',color:'b'},   // the enemy's hero: the thief who took the crown's Gold
  mummy:{name:'The Mummy',type:'mummy',color:'b'},
  warden:{name:'The Gatekeeper',type:'warden',color:'b'},
};
function storyLine(who,line,px){
  const s=SPEAKERS[who]||SPEAKERS.king;
  return '<div class="story-line"><div class="story-face">'+pieceSVG(s.type,s.color,mapTheme,px||34,true)+'</div>'
    +'<div class="story-text"><b>'+s.name+'</b>'+line+'</div></div>';
}
function storyLines(list,px){return (list||[]).map(([who,line])=>storyLine(who,line,px)).join('');}

// ── CAMPAIGN PROGRESS (localStorage) ─────────────────────────────────────────
function loadCampaignProgress(){
  try{const s=localStorage.getItem('semuncraft_campaign');return s?JSON.parse(s):[];}
  catch(e){return[];}
}
function saveCampaignProgress(progress){
  try{localStorage.setItem('semuncraft_campaign',JSON.stringify(progress));}catch(e){}
  if(typeof progressEarned==='function')progressEarned();   // onto the account, when signed in (js/utils/progress.js)
}
// Which level comes next, and the campaign's menu, are in js/utils/chapters.js

// ── BRIEFING CARD ────────────────────────────────────────────────────────────
// A level's front page: where we are, what the King and Pip make of it, the objective, and the three
// stars. It is also where a finished level is read again, so replaying for a star isn't a reading task.
let briefingIdx=-1;
function showBriefing(i){
  if(!CAMPAIGN_LEVELS[i])return;
  briefingIdx=i;
  mapTheme=CAMPAIGN_LEVELS[i].theme; // the portraits are drawn in the map's own piece set
  const box=document.getElementById('briefing-box');
  fillBriefing(box,i);
  setLand(box,mapTheme);   // in the colours of its land (js/utils/chapter-land.js)
  document.getElementById('campaign-select').classList.remove('show');
  document.getElementById('briefing').classList.add('show');
  fitBriefing();
}
// one size for every stage's briefing (js/utils/fit-size.js)
function fitBriefing(){
  keepSize(document.getElementById('briefing-box'),skillsLearned().join(),CAMPAIGN_LEVELS.flatMap((l,i)=>[[i,false],[i,true],[i,'hard']]),(copy,[i,pick])=>fillBriefing(copy,i,pick));
}
function fillBriefing(box,i,pick=stagePick(i)){
  const lv=withSkills(campaignStage(i,pick)),at=part=>box.querySelector('#briefing-'+part);
  const st=lv.story||{},progress=loadCampaignProgress(),stars=progress[i]||0;
  at('title').textContent=levelLabel(i)+' · '+lv.name;
  const where=at('where');
  where.textContent=st.where||'';where.style.display=st.where?'block':'none';
  at('lines').innerHTML=storyLines(st.before);
  at('goal').innerHTML='<b>Objective</b> '+levelGoal(lv)
    +(levelTurnLimit(lv)&&!(lv.waves&&lv.surviveTurns)?' · <span class="story-dim">'+levelTurnLimit(lv)+' turns to do it</span>':'');
  at('stars').innerHTML=levelStars(lv,false)
    .map(([text],n)=>'<div class="briefing-star">'+(stars>=n+1?'★':'☆')+' '+text+'</div>').join('')+(lv.easy?easyBriefing(stars):specialBriefing(i));
  at('level').innerHTML=easyChoice(i,lv,pick);
  const skills=skillsLine(lv),sk=at('skills');
  const guide=guideFirst(i)&&hasGuide(i)?'<b>Guide</b> What is new here is shown as you play. '+GUIDE_AGAIN:'';   // js/utils/stage-guide.js
  sk.innerHTML=[guide,skills?'<b>Skills</b> '+skills:''].filter(Boolean).join('<br>');sk.style.display=sk.innerHTML?'':'none';
}
function hideBriefing(){
  document.getElementById('briefing').classList.remove('show');
  chapterOpen=chapterOf(briefingIdx);   // back to the chapter it belongs to
  showCampaignSelect();
}
function briefingBegin(){
  document.getElementById('briefing').classList.remove('show');
  if(briefingIdx>=0)startCampaignLevel(briefingIdx);
}

// ── START CAMPAIGN LEVEL ─────────────────────────────────────────────────────
function startCampaignLevel(levelIdx){
  if(!CAMPAIGN_LEVELS[levelIdx])return;
  const lv=withSkills(campaignStage(levelIdx,stagePick(levelIdx)));   // on Normal, Hard or Brutal (js/utils/easy.js, hard.js), with what the skill tree adds (js/utils/skills.js)
  campaignLevel=lv;
  campaignLevelId=levelIdx;
  campaignSkillSpent=skillsSpent(skillsLearned());   // for the special star (js/utils/special-star.js)
  setupLevel(lv);
  if(typeof undoMark==='function'){undoReset();undoMark();syncUI();}   // js/utils/undo.js
  if(typeof finaleOpening==='function'){finaleOpening();chapterEndOpening();}   // js/utils/finale-art.js and chapter-end.js: the last stages
}
// Lays a level's board out and resets the game around it. The campaign's levels use it, and so do the
// tutorial's lessons (js/tutorial.js), which are written in the same shape. `elixir` is what White starts
// with (newGame in js/engine.js reads the same field).
function setupLevel(lv){
  // the code the enemy King thinks with, ready by his first turn (js/netai.js)
  if(lv.enemy==='master'&&typeof netAiLoadCode==='function')netAiLoadCode().catch(()=>{});
  // set dynamic board size
  COLS=lv.cols;
  ROWS=lv.rows;
  // set theme
  mapTheme=lv.theme;
  setBodyTheme(lv.theme);
  // hide intro
  document.getElementById('intro').classList.add('hidden');
  hideCampaignSelect();
  // init game state
  gameMode='campaign';
  difficulty='campaign';
  // a skill still being aimed when the last stage was left
  scryMode=meteorMode=blinkMode=targetMode=false;scrySrc=meteorSrc=blinkSrc=targetSrc=-1;orderTurns=0;
  campaignLost=0;campaignKingHit=false;campaignUndone=false;campaignCheated=false;campaignEntered=0;campaignWave=0;campaignHint='';campaignDefeat='';scans=[];meteors=[];flareTiles=[];elixir={w:lv.elixir||0,b:0};mineTurns={w:0,b:0};goldSpent={w:0,b:0};springs={};resetUpgrades();orderLeft={w:ORDER_BUDGET,b:ORDER_BUDGET};
  if(lv.startUpgrades)upgrades.w=Object.assign({},lv.startUpgrades);
  pieces=new Array(ROWS*COLS).fill(null);
  tileData=new Array(ROWS*COLS).fill('');
  // place obstacles
  const obsType=themeObstacle(lv.theme);
  (lv.obstacles||[]).forEach(([r,c])=>{
    if(inB(r,c))tileData[idx(r,c)]=obsType;
  });
  // ground the level asks for by name (the jungle's undergrowth, say)
  (lv.tiles||[]).forEach(([r,c,t])=>{if(inB(r,c))tileData[idx(r,c)]=t;});
  // place white pieces
  (lv.white||[]).forEach(pd=>{
    const i=idx(pd.r,pd.c);
    pieces[i]=freshPiece(pd.type,'w');
    if(pd.type==='bishop')pieces[i].mana=2;
    if(pd.type==='pawn')pieces[i].firstMove=true;
    if(pd.fortified){pieces[i].fortified=true;pieces[i].hp=FORTIFIED_HP;pieces[i].maxHp=FORTIFIED_HP;}
    if(pd.plus){pieces[i].hp+=pd.plus;pieces[i].maxHp+=pd.plus;}
    if(pd.hero)makeHero(pieces[i],pd.hero);   // Pip (js/utils/skills.js)
    if(lv.chessMoves&&(pd.type==='king'||pd.type==='rook'))pieces[i].unmoved=true;   // may still castle (js/utils/chess-moves.js)
  });
  // place black pieces
  (lv.black||[]).forEach(pd=>{
    const i=idx(pd.r,pd.c);
    pieces[i]=SemunBoss.make(pd,COLS);   // a monster (js/utils/boss-rules.js), or null
    if(pieces[i])return;
    const st=STATS[pd.type];
    pieces[i]={type:pd.type,color:'b',hp:st.hp,maxHp:st.maxHp};
    if(pd.type==='bishop')pieces[i].mana=2;
    if(pd.type==='pawn')pieces[i].firstMove=true;
    if(pd.fortified){pieces[i].fortified=true;pieces[i].hp=FORTIFIED_HP;pieces[i].maxHp=FORTIFIED_HP;}
    if(pd.plus){pieces[i].hp+=pd.plus;pieces[i].maxHp+=pd.plus;}   // less than usual on Normal (js/utils/easy.js)
    if(pd.hero)makeHero(pieces[i],pd.hero);   // Magpie, the enemy's hero
    if(pd.beat)SemunGuards.make(pieces[i],pd,COLS);   // a guard's way round (js/utils/guard-rules.js)
    if(lv.chessMoves&&(pd.type==='king'||pd.type==='rook'))pieces[i].unmoved=true;
  });
  // reset game variables
  turn='w'; over=false; thinking=false; logLines=[]; kingSelected=false;
  whiteTargets={}; blackTargets={};
  spawnHistory=[]; blackSpawnHistory=[];
  whiteTurnCount=0; blackTurnCount=0; movedThisTurn=-1; blackMovedThisTurn=-1;
  blackLastFrom=-1; blackLastTo=-1;
  targetMode=false; targetSrc=-1;
  dragSrc=-1; dragging=false;
  animals=[]; neutralPieces={};
  animalDivs.forEach(el=>el.remove());animalDivs.clear();
  stopAnimalLoop();
  blackHitBy=[];
  exploredTiles=new Set();
  // campaign map cheat: default ON unless the level explicitly opts out
  mapCheat=(lv.mapCheatDefault===false)?false:true;
  if(typeof syncCheat==='function')syncCheat();   // js/utils/undo.js
  selectedPieces=new Set();
  // reset viewport to show entire campaign board
  resetView();
  const tc=document.getElementById('turn-counter');if(tc)tc.textContent='Turn '+turnCountText();
  document.getElementById('ghost').style.display='none';
  document.getElementById('thinking-dot').classList.remove('on');
  document.getElementById('log').textContent='';
  // campaign spawn limit override
  if(lv.allowSpawn&&lv.spawnLimit){
    // override spawnQuota to return fixed limit
  }
  if(!bgmPaused&&!bgmPlaying) startBgm();
  syncUI(); render(); resizeBoard(); render();
  setStatus(lv.name+' — '+lv.desc);
}

// ── CAMPAIGN WIN/LOSE CHECK ──────────────────────────────────────────────────
// A level's result, from White's side. Every kind of objective is read off the board and the turn
// count, so campaignResult in engine.js can answer with exactly the same rules.
//   destroy_all   no enemy piece left        destroy_king  no enemy King left
//   destroy_hero  Magpie, the enemy's hero, has fallen
//   reach         one of yours (of reachType, if set) stands on a goal square
//   steal         Pip stands on a goal square with the Gold he fetched from `loot` (js/utils/guard-rules.js); lost if he falls
//   survive       you are still there after surviveTurns turns
//   hold          you stand on a goal square once those turns are up
//   slay          the monster (`boss`) has fallen, whoever else is still there
//   defeat        `defeat` of the enemy's pieces have fallen, those `reinforce` sends in included
//   protect:type  losing your last piece of that type loses the level
// midTurn: asked by a kill, in the middle of the fighting (a volley, an order, a meteor). Any objective
// met or lost is still decided on the spot, but the deadline is not judged then: the last turn's volley
// fires in full, and the turn's checkpoints (startWhiteTurn, campaignCheckpoint, the handleCampaignEnd
// calls) judge it once the fighting is done — as campaignResult(s,midTurn) does in engine.js.
function checkCampaignWin(midTurn){
  if(!campaignLevel)return null;
  const lv=campaignLevel;
  const mine=p=>p&&p.color==='w';
  // a tutorial lesson can judge its own check first (js/tutorial.js); no campaign level has one
  if(lv.judge){const r=lv.judge();if(r)return r;}
  if(lv.protect&&!pieces.some(p=>mine(p)&&p.type===lv.protect)){campaignDefeat='You lost the one you had to keep';return 'lose';}
  const onGoal=t=>(lv.squares||[]).some(([r,c])=>{const p=pieces[idx(r,c)];return mine(p)&&(!t||p.type===t);});
  if(lv.winType==='reach'&&onGoal(lv.reachType))return 'win';
  if(lv.winType==='steal'){
    if(!pieces.some(p=>mine(p)&&p.hero)){campaignDefeat='Pip was caught';return 'lose';}
    if((lv.squares||[]).some(([r,c])=>{const p=pieces[idx(r,c)];return mine(p)&&p.loot;}))return 'win';
  }
  if((lv.winType==='survive'||lv.winType==='hold')&&whiteTurnCount>=(lv.surviveTurns||lv.turnLimit)){
    if(lv.winType==='survive')return 'win';
    if(onGoal(null)&&campaignBeaten()>=(lv.defeat||0))return 'win';   // `defeat`: and so many of them beaten too (Brutal)
  }
  // if the level has kings, king death always determines win/lose
  // whoever started the level with a King loses it by losing him
  if(lv.winType==='destroy_king'||(lv.black||[]).some(p=>p.type==='king')){
    if(lv.finale?SemunFinale.kingBeaten(lv,campaignWave,pieces):!pieces.some(p=>p&&p.color==='b'&&p.type==='king'))return 'win';   // the last stage goes on (js/utils/finale-rules.js)
  }
  if(lv.winType==='destroy_hero'&&!pieces.some(p=>p&&p.color==='b'&&p.hero))return 'win';
  if((lv.white||[]).some(p=>p.type==='king')){
    if(!pieces.some(p=>mine(p)&&p.type==='king')){campaignDefeat='Your King has fallen';return 'lose';}
  }
  // check win: destroy all enemy pieces
  if(lv.winType==='destroy_all'){
    const anyBlack=pieces.find(p=>p&&p.color==='b');
    if(!anyBlack)return 'win';
  }
  if(lv.winType==='slay'&&!pieces.some(p=>p&&p.boss))return 'win';
  // so many of them beaten, counting the ones that came in since the start (campaignReinforce)
  if(lv.winType==='defeat'&&campaignBeaten()>=lv.defeat)return 'win';
  // check lose: all white pieces destroyed
  {
    const anyWhite=pieces.find(p=>p&&p.color==='w');
    if(!anyWhite){campaignDefeat='Your army is gone';return 'lose';}
  }
  // the deadline: once your turns are spent the level is lost (campaignResult in engine.js)
  if(!midTurn&&lv.turnLimit&&whiteTurnCount>=lv.turnLimit){campaignDefeat=lv.winType==='defeat'&&lv.waves?'You beat only '+campaignBeaten()+' of the '+lv.defeat:lv.waves&&onGoal(null)?'You beat only '+campaignBeaten()+' of the '+lv.defeat:lv.waves&&lv.winType==='hold'?'None of yours stood on the '+(lv.tiles.length>1?'mine or the spring':lv.tiles[0][2])+' at the end':'Out of turns';return 'lose';}
  return null; // game continues
}

// how many of the enemy have fallen: all that started or came in since, less those still standing
function campaignBeaten(){return (campaignLevel.black||[]).length+campaignEntered-pieces.filter(p=>p&&p.color==='b').length;}
// A level's reinforcements, at the head of Black's turn (reinforce in js/engine.js, which sets out the rule):
// once no enemy is left the next wave comes in, one on each of its `at` squares, and that is Black's turn
function campaignReinforce(){
  if(campaignLevel.waves)return campaignWaveIn();   // on set turns instead (js/utils/waves.js)
  const waves=campaignLevel.reinforce;
  if(!waves||pieces.some(p=>p&&p.color==='b'))return false;
  const rf=waves[Math.min(campaignWave,waves.length-1)],came=[];
  for(const[r,c]of rf.at){
    let to=-1;
    for(let k=0;k<ROWS;k++){const j=idx(k,c);if(!pieces[j]&&!isTileBlocked(j)&&(to<0||Math.abs(k-r)<Math.abs(ROW(to)-r)))to=j;}
    if(to<0)continue;
    const st=STATS[rf.type];
    pieces[to]={type:rf.type,color:'b',hp:st.hp,maxHp:st.maxHp,rolled:true};
    if(rf.type==='pawn')pieces[to].firstMove=true;
    if(rf.delay)pieces[to].delay=true;
    campaignEntered++;came.push(to);
  }
  if(!came.length)return false;
  campaignWave++;campaignHint=rf.hint||'';
  addLog(came.length+' more '+rf.type+(came.length>1?'s':'')+(campaignLevel.defeat?' · '+campaignBeaten()+' of '+campaignLevel.defeat+' beaten':''));
  SFX.arrive(rf.type);render();came.forEach(spawnFlash);
  return true;
}
// Black's turn when it has a pawn that moves by Ambush (delayAI in js/engine.js, which sets out the rule)
function campaignDelayAI(){
  let any=false;
  for(let i=0;i<pieces.length;i++){
    const p=pieces[i];if(!p||p.color!=='b'||!p.delay)continue;
    any=true;
    let near=-1;
    for(let j=0;j<pieces.length;j++)if(pieces[j]&&pieces[j].color==='w'&&(near<0||cheb(i,j)<cheb(i,near)))near=j;
    if(near<0||pawnRange(i).includes(near))continue;
    const strike=pawnStrikeStep(i,near),to=strike>=0?strike:stepToward(i,near,'b');
    if(to<0||pieces[to])continue;
    p.order={to,turns:1};
    addLog('Black sets an ambush at '+sqName(to));
  }
  if(any)render();
  return any;
}

function handleCampaignEnd(result){
  // a tutorial lesson is run as a level too, and its card says how it went (js/tutorial.js); it looks at
  // `over` itself, to tell a result from a board since replaced
  if(isTutorialActive()){tutLevelEnd(result);return;}
  over=true;
  const lv=campaignLevel,story=lv.story||{};
  if(result==='win'){
    SFX.win();
    const conds=levelStars(lv,true);
    const stars=conds.filter(([,met])=>met).length;
    const progress=loadCampaignProgress();
    const prev=progress[campaignLevelId]||0;
    const bonus=(CAMPAIGN_CHAPTERS[chapterOf(campaignLevelId)]||{}).bonus,shut=bonus!==undefined&&!levelUnlocked(bonus,progress);
    progress[campaignLevelId]=Math.max(prev,stars);
    const bonusNow=shut&&levelUnlocked(bonus,progress);   // this win was the chapter's last
    const special=!lv.easy&&earnSpecialStar(campaignLevelId);
    saveCampaignProgress(progress);
    const gained=progress[campaignLevelId]-prev;   // new stars are points for the skill tree
    const el=document.getElementById('game-over');
    const title=document.getElementById('go-title');
    const sub=document.getElementById('go-sub');
    title.className='win';
    const ended=typeof chapterEnd==='function'&&chapterEnd();
    title.textContent=lv.finale&&lv.finale.hp?'The crown is yours!':ended?ended.won:'Victory!';title.style.textAlign='center';
    if(lv.finale&&lv.finale.hp&&typeof finaleBreakFx==='function')finaleBreakFx(null,true);
    if(ended)chapterEndFx();
    sub.innerHTML='<div class="go-stars">'+conds.map(([text,met])=>
        '<div class="'+(met?'go-star-on':'go-star-off')+'">'+(met?'★':'☆')+' '+text+'</div>').join('')+(lv.easy?easyBriefing(progress[campaignLevelId]):specialResult(campaignLevelId,special))+'</div>'
      +'<div class="go-note">Won '+(lv.easy?'on Normal ':lv.hard?'on Brutal ':'')+'in '+whiteTurnCount+' turns'+(gained?'<br>+'+pointsText(gained)+' for the skill tree'+(skillsOpen()?'':', which opens after '+levelLabel(TREE_OPENS)):'')+(!prev&&hasGuide(campaignLevelId)?'<br>Learn it again any time: Tutorial, on the title screen':'')+(campaignLevelId===TREE_OPENS&&!prev?'<br><b>The skill tree is open!</b>':'')+(bonusNow?'<br>Bonus stage open: '+CAMPAIGN_LEVELS[bonus].name:'')
        +(campaignAssist()&&!lv.easy?'<br>With '+campaignAssist()+', two stars at most':'')+'</div>'
      +storyLines(story.win,30);
    // update buttons for campaign
    const btns=document.getElementById('go-buttons');
    btns.innerHTML='';
    const next=levelAfter(campaignLevelId),chapter=chapterOf(campaignLevelId);
    if(next>=0){
      const nextBtn=document.createElement('button');
      nextBtn.className='go-btn primary';
      nextBtn.textContent=chapterOf(next)===chapter?'Next Level →':'Chapter '+(chapterOf(next)+1)+' →';
      nextBtn.onclick=()=>openCamp(campaignLevelId,next);   // a break by the fire first (js/utils/camp.js)
      btns.appendChild(nextBtn);
    }else if(CAMPAIGN_PATH.includes(campaignLevelId)){   // the path ends here; a bonus is not on it
      const endBtn=document.createElement('button');
      endBtn.className='go-btn primary';
      endBtn.textContent='The end of the story →';
      endBtn.onclick=()=>openEnding();   // js/utils/ending.js
      btns.appendChild(endBtn);
    }
    const retryBtn=document.createElement('button');
    retryBtn.className='go-btn secondary';
    retryBtn.textContent='↺ Retry';
    retryBtn.onclick=()=>{hideGameOver();startCampaignLevel(campaignLevelId);};
    btns.appendChild(retryBtn);
    const menuBtn=document.createElement('button');
    menuBtn.className='go-btn secondary';
    menuBtn.textContent='☰ Campaign';
    menuBtn.onclick=()=>goCampaign();
    btns.appendChild(menuBtn);
    el.classList.add('show');
  }else{
    SFX.lose();
    const el=document.getElementById('game-over');
    const title=document.getElementById('go-title');
    const sub=document.getElementById('go-sub');
    title.className='lose';
    title.textContent='Defeat';
    sub.innerHTML='<div class="go-note">'+(campaignDefeat||'Your army could not hold')+'</div>'+storyLines(story.lose,30);
    const btns=document.getElementById('go-buttons');
    btns.innerHTML='';
    const retryBtn=document.createElement('button');
    if(typeof finaleSecond==='function'&&finaleSecond()>=0){   // from where he stood up, not the whole stage
      const again=document.createElement('button');
      again.className='go-btn primary';again.textContent='↺ Fight him again';
      again.onclick=()=>finaleAgain();
      btns.appendChild(again);
    }
    retryBtn.className='go-btn '+(btns.children.length?'secondary':'primary');
    retryBtn.textContent=btns.children.length?'↺ From the start':'↺ Retry';
    retryBtn.onclick=()=>{hideGameOver();startCampaignLevel(campaignLevelId);};
    btns.appendChild(retryBtn);
    if(typeof undoStack!=='undefined'&&undoStack.length){
      const undoBtn=document.createElement('button');
      undoBtn.className='go-btn secondary';
      undoBtn.innerHTML='↶ Undo last move'+(campaignUndone?'':starCost());
      undoBtn.onclick=()=>{hideGameOver();undoLast();};
      btns.appendChild(undoBtn);
    }
    if(!lv.easy)btns.appendChild(easyRetryButton(lv));
    const menuBtn=document.createElement('button');
    menuBtn.className='go-btn secondary';
    menuBtn.textContent='☰ Campaign';
    menuBtn.onclick=()=>goCampaign();
    btns.appendChild(menuBtn);
    el.classList.add('show');
  }
}
