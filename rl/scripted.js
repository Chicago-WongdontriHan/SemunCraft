// ── SEMUNCRAFT SCRIPTED AI ───────────────────────────────────────────────────
// A hand-written opponent for training and for measuring a trained network against. It knows no rules of
// its own: every move it considers comes from the engine's legalActions, and every move is judged by
// playing it out on a copy of the state with the engine's own step — so a change to the rules (a unit's
// range, a splash, a price) changes what it sees without touching this file. What it does bring is a
// yardstick for "good": an evaluation of a position in Gold-equivalents that rewards
//   - material (every unit priced by what it costs to make, scaled by its health), and the two Kings' health;
//   - Gold and Elixir in hand (an Elixir counts as a Gold up to a Paladin's 3, and hardly at all beyond, so
//     a spring's income is there to be spent), and the mines and springs a plain pawn holds — a spring
//     pays half an Elixir a turn (ELIXIR_RATE), three times what a mine pays in Gold, so springs come first;
//   - pawns walking to a tile they don't hold yet, and the army closing on the enemy King, much harder
//     still with a material lead already in hand — it commits once it's actually ahead, rather than
//     building an ever bigger army than the win needed (LEAD_PUSH, below);
//   - pieces standing side by side that could merge into something dearer, each in at most one such pair;
//   - a Meteor that is still on its way (what it will hit, friend and foe alike).
// Each candidate is scored twice: right after the move (with the end-of-turn fire it triggers), and again
// after the opponent passes, so it sees what its move leaves standing in the enemy's reach — including a
// Siege shell's splash on its own pieces.
//
// It plays one of eight strategies a game (STRATEGIES below: a Rush, Knights & Paladins, Bishops & Mages,
// a Fortress that takes every tile and comes late with everything...), each a different lean on the same
// yardstick, and it defends its King first (KING SAFETY below) — a trained network once beat every game of
// it with a single early knight rush.
//
// It has the normal sight of a player with Map Cheat off, and no more. It reads the whole board — where
// the enemy stands is in the state it is handed — but the engine lets a side whose sight is limited
// (aiSight, which playTurn switches on for the side it plays) attack only what that side can see: within
// two squares of one of its pieces (three of a Guardian), along a Mage's fire, or in a Scry. So a Rook or
// a Siege shooting three or four squares out needs a spotter beside the target or a Bishop's Scry, and it
// casts a Scry when the 3x3 it lights, with an enemy in it, is worth the turn.
//
// It also gives delayed orders, one to a turn (since 2026-12-27; two pawns' before): an order takes the turn, so it
// is one more action among the rest, judged like them by what it changes once the opponent has passed.
//
// It plays the standard game for either side in either turn order. It doesn't chase a campaign level's
// objective, and keeps its King at home. Loads as a classic <script> after js/engine.js (global
// SemunScripted) or in Node, like rl/encoding.js.
//
//   chooseAction(state, opts)  the one action it would take now, for state.turn
//   playTurn(state, opts)      plays until the turn passes, like SemunEngine.botTurn; returns the events
//   opts.orders === false      gives no delayed orders (train.py's --black-orders can still keep Black's out)
//   opts.profile               the game's strategy (pickProfile, or a name from PROFILES): draw one per game
//                              and pass the same one every turn; none at all plays `balanced`
//   pickProfile(rand, name)    a strategy for one game — a random one with rand, or the named one
(function(root){
'use strict';
const E=typeof module!=='undefined'&&module.exports?require('../js/engine.js'):root.SemunEngine;

// What a full-health piece is worth, in Gold: about what it costs to make (Elixir counted as a Gold),
// nudged up so each merge is a small step forward. A helmet (1 Gold) makes a pawn worth 2.6 — three Health
// to a pawn's one, and half of a Rook — and a Rook a little more than its two parts, which is what gets
// the Rooks, and the Siege, Guardian and Mage made of them, built at all.
const VALUE={pawn:1,knight:2.6,bishop:3.9,rook:4.2,queen:7,siege:9.6,guardian:8.2,paladin:8.6,mage:10.4};
const FORTIFIED=2.6;       // a pawn in a helmet
const KING_HP=14;          // each point of a King's health
const GOLD=.8, ELIXIR=1, MANA=.4;
const ELIXIR_USE=3, ELIXIR_EXTRA=.1;   // Elixir is worth its price up to the dearest thing it buys (a Paladin's 3); a bank beyond that is mostly idle
const MINE=3, SPRING=4;    // holding one, for as long as it is held (a spring pays half an Elixir a turn, a mine a sixth of Gold)
const TOP=10;              // candidates that get the second, deeper look
// the upgrades (js/engine.js's UPGRADES, newGame's `upgrades`): what one is worth to
// the side that has it, in Gold, before its strategy's lean (`up`). Its price in Gold and Elixir is counted
// already (GOLD, elixirWorth), so a research reads as a gain only where the lean makes it worth more than it
// costs; research under way counts RESEARCHING of it. What it then does on the board (a hit of 2, a
// recruited Rook) the search sees by itself, through the engine
// Attack and Health are worth their full value to a side with two pieces of the kind it picked, less with fewer
// (upgradeWorth); which kind is bestPick's: the one its line and its army lean on most
const UPGRADE_VALUE={attack:3.8,health:2.6,masonry:3.5,deepMine:3.4,longStride:2.7,farSight:2.7,doubleMove:3.4,swiftStrip:1.5,attack2:3.8,health2:2.6};   // the second Attack and Health lean as the first (upgradeWorth, `up`)
const RESEARCHING=.85;

const elixirWorth=e=>ELIXIR*Math.min(e,ELIXIR_USE)+ELIXIR_EXTRA*Math.max(0,e-ELIXIR_USE);
// Magpie, the enemy's hero in the campaign (`hero` on a black pawn). Pip counts as a plain pawn, as he did when
// Chapter 4 was tuned, until he has any of the skill tree's Powers (js/utils/hero-rules.js): then he is worth hunting
const heroWorth=p=>1+.4*p.maxHp+(p.hero.sword?1.2:0)+(p.hero.captain?1:0)
  +(p.hero.pierce?.8:0)+(p.hero.cleave?.6:0)+(p.hero.smash?.4:0)+(p.hero.blink?1:0);
const full=p=>p.hero&&(p.color==='b'||p.hero.pierce||p.hero.cleave||p.hero.blink)?heroWorth(p):p.type==='pawn'&&p.fortified?FORTIFIED:(VALUE[p.type]||0);
const worth=p=>full(p)*(.3+.7*p.hp/p.maxHp);
const isSide=p=>!!p&&(p.color==='w'||p.color==='b');   // not the training ground's Scarecrow

// ── STRATEGIES ───────────────────────────────────────────────────────────────
// One evaluation, but not one personality: each game draws a strategy (pickProfile) that leans the same
// yardstick a different way, so it doesn't build pawns and Rooks and march every single game. A strategy
// only ever reweighs what is already being counted:
//   tech      a multiplier on what its own pieces of a type are worth — the line it climbs (Knights into
//             Paladins, Bishops into Mages, Rooks into Sieges...): merges toward them gain more, and once
//             made they're held on to
//   eco       a multiplier on holding mines and springs; seek on walking a pawn out to one
//   onset     the turn of its own, drawn from [lo,hi] once a game, before which it builds rather than
//             attacks: the push toward the enemy King is scaled by `early` until then (or until its army is
//             worth armyGoal), and by `attack` after — so some games come at you on turn 3 and others sit
//             tight, take every tile, make the top tier and only then come with everything
//   only      the top-tier units (Queen, Paladin, Guardian, Mage, Siege) it will merge into at all — leaning
//             alone wasn't enough: judged one move deep, mid-fight, a merge's own worth is small next to
//             everything else that move changes, so a Queens game kept turning its bishops into Mages and
//             its knights into Paladins. The building blocks (knight, bishop, Rook, helmet) stay open to all
//   guard     before the onset, worth of a piece kept within three squares of its own King
//   threat    how much it minds enemy pieces at its King (see kingSafety in evaluate) — every strategy
//             defends; a Fortress more than most
//   stripHunt what it is worth to it to have a bishop with the mana within reach of an enemy helmet, the
//             nearer the better (a strip itself already pays: a helmeted pawn goes from 2.6 to 1)
// `balanced` is the strategy every caller gets when it asks for none: the original single personality.
// A helmet is a sure +0.8 any turn there's a Gold for it, and the Rook line it leads to costs little Elixir, so
// a gentle lean toward anything else lost to it every time; a strategy leans hard toward its own line and
// below 1 on what it isn't (a Knights game doesn't want helmets). Mages and Paladins also need Elixir, so the
// strategies built on them hold the springs harder.
//   up        a multiplier on UPGRADE_VALUE, per upgrade: which research suits its line (only where the game
//             offers upgrades at all). Below about .75 it never pays for that one
const PROFILES={
  balanced:  {label:'Balanced',threat:1.5,up:{masonry:1.3,attack:1,deepMine:1,longStride:.8,health:1}},
  rush:      {label:'Rush',tech:{knight:1.3,fortified:.8},eco:.6,seek:.6,attack:1.6,threat:1.5,   // all forward, so it needs a sharper eye on home
              up:{attack:1.3,masonry:1,deepMine:.6,longStride:.5,health:.8}},
  // its springs held harder since orders stopped sharing a turn (2026-10-04): with one action a turn its
  // Knights won before the Elixir for a Paladin came in, in 7 games of 12
  knights:   {label:'Knights & Paladins',tech:{knight:1.5,paladin:1.7,fortified:.75,rook:.85,bishop:.9},only:['paladin'],
              eco:2.2,seek:2,onset:[25,50],early:.12,guard:.15,armyGoal:28,up:{attack:1.6,masonry:1.2,deepMine:1.2,longStride:.5,health:1.3}},
  arcane:    {label:'Bishops & Mages',tech:{knight:1.3,bishop:2,mage:2,fortified:.75,rook:.85},only:['mage'],
              eco:2,seek:1.5,onset:[25,55],early:.12,guard:.15,armyGoal:30,up:{health:1.4,deepMine:1.1,longStride:1,masonry:1.3,attack:1.1}},
  royal:     {label:'Queens & Bishops',tech:{knight:1.25,bishop:1.55,queen:2.4,fortified:.75,rook:.75},only:['queen'],
              eco:1.4,seek:1.2,onset:[20,45],early:.15,guard:.15,armyGoal:28,up:{health:1.4,deepMine:1,longStride:1.4,attack:1.3,masonry:.6}},
  siegeworks:{label:'Rooks & Sieges',tech:{fortified:1.15,rook:1.3,siege:1.6,knight:.85},only:['siege'],
              eco:1.4,seek:1.2,onset:[30,55],early:.12,guard:.25,armyGoal:32,threat:1.5,up:{masonry:1.7,attack:.9,deepMine:1,longStride:1.2,farSight:1.3,health:1.2}},
  battlemage:{label:'Rooks & Mages',tech:{knight:1.45,bishop:1.75,fortified:.9,rook:1.15,mage:2.2},only:['mage'],
              eco:2,seek:1.5,onset:[30,55],early:.12,guard:.15,armyGoal:32,up:{masonry:1.5,health:1.2,deepMine:1.1,longStride:1,attack:1}},
  fortress:  {label:'Fortress',tech:{fortified:1.1,rook:1.1,guardian:1.6,paladin:1.5,mage:1.5,siege:1.5},
              only:['guardian','paladin','mage','siege'],
              eco:2.5,seek:2,onset:[70,110],early:.03,attack:1.5,armyGoal:48,guard:.45,threat:1.6,up:{masonry:1.6,attack:1,deepMine:1.3,longStride:.8,farSight:1.2,health:1.4}},
  // the answer to a march of helmeted pawns (the user's idea, 2026-10-03): bishops early, kept as bishops (no
  // top tier at all, so none becomes a Queen), held between its King and the enemy, and drawn to the
  // helmets that come at it, to strip them
  bishopguard:{label:'Bishop Guard',tech:{knight:1.3,bishop:2.4,fortified:.8,rook:.85},only:[],
              eco:1.4,seek:1.2,onset:[40,70],early:.15,guard:.35,armyGoal:30,threat:1.6,stripHunt:.4,
              up:{deepMine:1,longStride:.8,health:1.4,attack:1.2,masonry:.5}},
};
const TOP_TIER=new Set(['queen','paladin','guardian','mage','siege']);
const PROFILE_DEFAULTS={tech:{},only:null,eco:1,seek:1,onset:[0,0],early:1,attack:1,armyGoal:Infinity,guard:0,threat:1,stripHunt:0,up:{}};
const PROFILE_NAMES=Object.keys(PROFILES);
// a strategy for one game: a name from PROFILES (or null for any of them, drawn with `rand`), with its
// onset fixed for the game. Without rand the onset is the middle of its range.
function pickProfile(rand,name){
  if(!name)name=PROFILE_NAMES[Math.floor((rand?rand():0)*PROFILE_NAMES.length)];
  if(!PROFILES[name])throw new Error('unknown strategy '+name);
  const p=Object.assign({},PROFILE_DEFAULTS,PROFILES[name],{name});
  const[lo,hi]=p.onset;
  p.onset=lo+Math.floor((rand?rand():.5)*(hi-lo+1));
  if(p.onset>hi)p.onset=hi;
  return p;
}
// whatever a caller passed as opts.profile: a picked strategy, a name, or nothing (balanced)
const BALANCED=pickProfile(null,'balanced');
function resolveProfile(p){return !p?BALANCED:typeof p==='string'?pickProfile(null,p):p;}

// what an upgrade (or its research, picked for `piece`) is worth to side c, before the strategy's lean
function upgradeWorth(s,c,id,piece){
  let v=UPGRADE_VALUE[id]||0;   // nought for what only the campaign's skill tree gives (Swift Strip, `attacks`)
  if(id==='longStride'){let n=0;for(const p of s.board)if(p&&p.color===c&&(p.type==='rook'||p.type==='bishop'||p.type==='queen'))n++;v*=.35+.25*Math.min(n,3);}   // nothing without pieces that slide
  if(id==='farSight'){let n=0;for(const p of s.board)if(p&&p.color===c&&(p.type==='rook'||p.type==='siege'))n++;v*=.35+.25*Math.min(n,3);}   // for those that shoot farther than they see
  if(id==='deepMine')v*=.35+.35*Math.min(E.heldTiles(s,c,'mine').length,2);   // nothing without mines to hold
  if(typeof piece==='string'){let n=0;for(const p of s.board)if(p&&p.color===c&&p.type===piece)n++;v*=.7+.15*Math.min(n,2);}
  return v;
}
// the kind of piece side c would pick for Attack or Health: by what it has of each, what each is worth and how its
// strategy leans on it; one its strategy never makes only if it has some already
function bestPick(s,c,id,P){
  P=resolveProfile(P);
  let best=null,top=-1;
  const first=E.UPGRADES[id].after&&s.upgrades[c][E.UPGRADES[id].after];   // a second one is for another kind
  for(const piece of E.UPGRADES[id].pieces){
    if(piece===first)continue;
    let n=0;for(const p of s.board)if(p&&p.color===c&&p.type===piece)n++;
    if(!n&&P.only&&TOP_TIER.has(piece)&&!P.only.includes(piece))continue;
    const v=(n+.3)*(P.tech[piece]||1)*Math.sqrt(VALUE[piece]);
    if(v>top){top=v;best=piece;}
  }
  return best;
}

// ── KING SAFETY ──────────────────────────────────────────────────────────────
// What enemy pieces at my King cost. The search looks one move ahead and then lets the opponent pass, so a
// piece already firing on the King does show up — but only among the few candidates it looks at twice, and
// those are picked by their first look, where a move that saves the King (stepping it beside a Knight,
// which can't hit the squares next to it; putting a pawn where it can hit the attacker) looked like nothing
// much and never made the cut. A Knight rush walked straight through that. So this is counted at every look:
//   fire     enemy pieces whose fire would land on my King as they stand — the engine's own computeActions,
//            real ranges and sight, so a Knight next to the King rightly counts for nothing
//   close    the other enemy pieces within three squares, by how near and how strong
//   guards   while either holds, up to three of mine within two squares of the King count back against it,
//            so defenders come home before the blow lands rather than after
function kingSafety(s,me,you,myKing,theirs,mine,P){
  if(myKing<0||!theirs.some(i=>E.cheb(s,i,myKing)<=4))return{fire:0,cost:0};
  let fire=0,close=0;
  const shooters=new Set();
  // a piece on its moving turn, or one that just rolled or struck by order, won't fire (holdsFire in
  // js/engine.js); it counts as close instead
  for(const a of E.computeActions(s,you))if(a.action==='attack'&&a.target===myKing&&!E.holdsFire(s.board[a.attacker])){fire++;shooters.add(a.attacker);}
  for(const i of theirs){
    const d=E.cheb(s,i,myKing);
    if(d<=3&&!shooters.has(i))close+=(d<=2?.5:.25)*Math.sqrt(full(s.board[i]));
  }
  let guards=0;
  for(const i of mine)if(E.cheb(s,i,myKing)<=2&&++guards>=3)break;
  const danger=fire*2+close;
  return{fire,cost:P.threat*Math.max(0,fire*KING_HP*.5+close*1.5-guards*Math.min(danger,3)*.4)};
}

// How good `s` is for `me`, in Gold, as strategy P sees it (resolveProfile). A finished game is worth ±1e6
// (a draw 0).
function evaluate(s,me,P){
  if(s.over)return s.winner===me?1e6:s.winner==='draw'?0:-1e6;
  P=resolveProfile(P);
  const you=me==='w'?'b':'w',B=s.board,g=E.geo(s);
  // the strategy's own line is worth more to it — only its own pieces, so the enemy's are judged plainly
  const lean=p=>P.tech[p.type==='pawn'&&p.fortified?'fortified':p.type]||1;
  let score=0,myKing=-1,theirKing=-1;
  const mine=[],theirs=[];
  for(let i=0;i<B.length;i++){
    const p=B[i];if(!isSide(p))continue;
    const own=p.color===me,sign=own?1:-1;
    if(p.type==='king'){score+=sign*KING_HP*p.hp;if(own)myKing=i;else theirKing=i;continue;}
    score+=sign*worth(p)*(own?lean(p):1);
    if(p.mana)score+=sign*MANA*p.mana;
    (own?mine:theirs).push(i);
  }
  score+=GOLD*(E.spawnRemaining(s,me)-E.spawnRemaining(s,you));
  score+=elixirWorth(s.elixir[me])-elixirWorth(s.elixir[you]);
  // the upgrades each side has, and the research it has under way (UPGRADE_VALUE; the enemy's judged plainly)
  if(s.upgradesOn)for(const[c,sign]of[[me,1],[you,-1]]){
    const up=(id,piece)=>upgradeWorth(s,c,id,piece)*(c===me?((P.up&&P.up[(E.UPGRADES[id]||{}).after||id])||1):1);
    for(const id in s.upgrades[c])score+=sign*up(id,s.upgrades[c][id]);
    const r=s.research[c];if(r)score+=sign*RESEARCHING*up(r.id,r.piece);
    // with Masonry, Gold in hand up to a Rook's price is worth a whole Gold: it buys a Rook at par, so it is
    // saved for one instead of going a Gold at a time on pawns (a search one move deep never saves up otherwise)
    if(s.upgrades[c].masonry)score+=sign*(1-GOLD)*Math.min(E.spawnRemaining(s,c),E.RECRUIT_COST.rook);
  }

  // the mines and springs: what each side holds pays every turn; pawns of mine that hold nothing go
  // looking for a tile I don't hold, the dearest first, each by its nearest free pawn
  const held=new Set(),unheld=[];
  for(let i=0;i<s.tiles.length;i++){
    const t=s.tiles[i];if(t!=='mine'&&t!=='spring')continue;
    // a dry spring (nothing left until it refills, s.springs) is worth holding onto but not fighting for
    const dry=t==='spring'&&s.springs&&s.springs[i]&&s.springs[i].stock<=0;
    const val=t==='mine'?MINE:(dry?SPRING*.25:SPRING),p=B[i];
    const holder=isSide(p)&&p.type==='pawn'&&!p.fortified?p.color:null;
    if(holder===me){score+=val*P.eco;held.add(i);}
    else{if(holder===you)score-=val;unheld.push([i,val]);}
  }
  const free=mine.filter(i=>B[i].type==='pawn'&&!B[i].fortified&&!held.has(i));
  const seekers=new Set();
  unheld.sort((a,b)=>b[1]-a[1]);
  for(const[ti]of unheld){
    let best=-1,bd=99;
    for(let k=0;k<free.length;k++){const d=E.cheb(s,free[k],ti);if(d<bd){bd=d;best=k;}}
    if(best<0)break;
    score+=.22*P.seek*(9-Math.min(bd,9));
    seekers.add(free[best]);free.splice(best,1);
  }
  // the rest of the army closes on the enemy King, ever harder as the game wears on and much harder
  // still with a material lead already in hand: approaching costs a volley (the piece that moves doesn't
  // fire), so without a push two armies would sit out of range of each other until the turn cap — and
  // without the lead term, a big enough lead had nothing pulling it toward the kill, so it just kept
  // spawning and merging instead (each spawn pays for itself in raw material, whatever the score already
  // stands at). LEAD_PUSH is high on purpose: against the old Hard AI, a gentler pull (each Gold of lead
  // worth 1/6 of a turn's push) still won 39/40 games but with a Gold-equivalent army of 43 on average
  // (max 92) by the time it did; this pull (10 per Gold of lead) wins just as often, in fewer turns, with
  // an army under a third the size (16 on average, max 30) — it commits once it's actually ahead, instead
  // of piling up far more force than the win needed
  const LEAD_PUSH=10;
  const army=mine.reduce((a,i)=>a+worth(B[i]),0);
  const lead=army-theirs.reduce((a,i)=>a+worth(B[i]),0);   // plain worth both sides: a lean isn't a lead
  // the strategy's own clock: building until its onset turn (or until the army it wanted is there), then
  // everything goes — the guard released and the push turned up to `attack`
  const attacking=s.turnCount[me]>=P.onset||army>=P.armyGoal;
  // and while its King is under fire it defends first: a lead (LEAD_PUSH) made the charge look worth more
  // than the King — a Rush that had just hit the attacking Knight for two felt far enough ahead to keep going
  // and took the next shot rather than step out of reach
  const safety=kingSafety(s,me,you,myKing,theirs,mine,P);
  score-=safety.cost;
  const push=(1+s.turnCount[me]/12+Math.max(0,lead)*LEAD_PUSH)*(attacking?P.attack:P.early)*(safety.fire?.2:1);
  if(theirKing>=0)for(const i of mine){
    if(seekers.has(i))continue;
    const p=B[i],d=E.cheb(s,i,theirKing);
    score+=push*(p.type==='pawn'?.03*(12-d):.05*Math.sqrt(full(p))*(12-d));
  }
  if(!attacking&&P.guard&&myKing>=0)for(const i of mine){
    if(seekers.has(i)||held.has(i))continue;   // the tile-holders and the pawns on their way stay out at the tiles
    const d=E.cheb(s,i,myKing);
    if(d<=3)score+=P.guard*Math.sqrt(full(B[i]))*(4-d)/4;
  }
  // a bishop with the mana for a Strip, drawn to the nearest enemy helmet (stripHunt): within reach (2 squares)
  // it can take it off next turn
  if(P.stripHunt){
    const helmets=theirs.filter(i=>B[i].type==='pawn'&&B[i].fortified);
    if(helmets.length)for(const i of mine){
      const p=B[i];if(p.type!=='bishop'||(p.mana||0)<E.STRIP_MANA)continue;
      let d=99;for(const h of helmets)d=Math.min(d,E.cheb(s,i,h));
      if(d<=5)score+=P.stripHunt*(6-d);
    }
  }
  // two of mine side by side that could merge into something dearer (Elixir and helmets counted): half of
  // what the merge would gain, so making it is always a step forward. Each piece is in at most one such
  // pair, the dearest first — a block of four Knights has one Paladin's worth of merging to do at a time,
  // not six pairs' worth, or making the merge would look like losing the rest
  const pairs=[];
  for(const i of mine){
    for(const j of g.adj8[i]){
      if(j<=i)continue;
      const b=B[j];if(!b||b.color!==me)continue;
      const r=E.mergeResultType(s,B[i],b);if(!r)continue;
      if(P.only&&TOP_TIER.has(r)&&!P.only.includes(r))continue;   // a merge this strategy never makes
      const gain=VALUE[r]*(P.tech[r]||1)-full(B[i])*lean(B[i])-full(b)*lean(b)
        -(elixirWorth(s.elixir[me])-elixirWorth(s.elixir[me]-E.elixirCost(r)));
      if(gain>0)pairs.push([gain,i,j]);
    }
  }
  pairs.sort((x,y)=>y[0]-x[0]);
  const paired=new Set();
  for(const[gain,i,j]of pairs){
    if(paired.has(i)||paired.has(j))continue;
    paired.add(i);paired.add(j);
    score+=.5*gain;
  }
  // and the strategy's own top-tier merge, its two ingredients still apart: drawn together from up to four
  // squares, more the nearer they are — otherwise a Bishop and a Rook on opposite wings never become a Mage,
  // since the bonus above only sees pieces already side by side
  if(P.only){
    const meet=[];
    for(const i of mine){
      if(paired.has(i))continue;
      for(const j of mine){
        if(j<=i||paired.has(j))continue;
        const d=E.cheb(s,i,j);if(d<2||d>4)continue;
        const r=E.mergeResultType(s,B[i],B[j]);if(!r||!P.only.includes(r))continue;
        const gain=VALUE[r]*(P.tech[r]||1)-full(B[i])*lean(B[i])-full(B[j])*lean(B[j])
          -(elixirWorth(s.elixir[me])-elixirWorth(s.elixir[me]-E.elixirCost(r)));
        if(gain>0)meet.push([gain*(5-d)/4,i,j]);
      }
    }
    meet.sort((x,y)=>y[0]-x[0]);
    for(const[w,i,j]of meet){if(paired.has(i)||paired.has(j))continue;paired.add(i);paired.add(j);score+=.25*w;}
  }
  // a Meteor still on its way: half of what it will take from whoever stands under it, either side
  for(const m of s.meteors||[])for(const t of m.tiles){
    const p=B[t];if(!isSide(p))continue;
    let loss;
    if(p.type==='king')loss=KING_HP*Math.min(2,p.hp);
    else{const hp=Math.max(0,p.hp-2);loss=worth(p)-(hp>0?full(p)*(.3+.7*hp/p.maxHp):0);}
    score+=(p.color===me?-.5:.5)*loss;
  }
  return score;
}

// the same choice every time for the same position, without touching the game's random stream
const TYPE_CODE={move:1,merge:2,target:3,heal:4,spawn:5,fortify:6,meteor:7,skip:8,order:9,scry:10,strip:11,research:12,recruit:13};
// (what a research or a recruit names, which no other action has: nought for those, so their noise is as before)
const KIND_CODE={attack:1,masonry:2,deepMine:3,longStride:7,farSight:8,doubleMove:9,health:4,knight:5,rook:6};
function noise(s,a){
  let h=((a.from|0)*73856093)^((a.to|0)*19349663)^(s.turnCount.w*83492791)^(s.turnCount.b*2654435)^((TYPE_CODE[a.type]||0)*40503)^((a.turns|0)*97)
    ^((KIND_CODE[a.upgrade||a.piece]||0)*1299709);
  h=Math.imul(h^(h>>>13),1274126177);
  return((h>>>0)%1000)/1000*.03;
}

// what it will consider: no unsieging, no heal-locks, no aimless target locks (only the Paladin, which
// fires on nothing else), and the King stays home — unless an enemy piece is within two squares of it,
// when it may step (kingSafety weighs where to: beside a Knight is out of its reach). Two kinds of action
// are picked over:
//   Scry   only a 3x3 with an enemy in it that it can't see now — reading where the enemy stands is not
//          seeing it, and a side of normal sight (aiSight) can attack only what it sees
//   orders only a pawn's, and the Siege's (its only way to move), for the next turn: any other is
//          better moved now. A pawn sent by order lands ready to fire, where a walked one holds its fire
function candidates(s,opts){
  const out=[],me=s.turn,you=me==='w'?'b':'w',B=s.board,orders=!(opts&&opts.orders===false);
  const only=resolveProfile(opts&&opts.profile).only;   // the top tier this game's strategy builds (PROFILES)
  const unseen=[],picks={};
  for(let j=0;j<B.length;j++)if(B[j]&&B[j].color===you&&!E.visible(s,j,me))unseen.push(j);
  const king=B.findIndex(p=>p&&p.color===me&&p.type==='king');
  const pressed=king>=0&&B.some((p,j)=>p&&p.color===you&&p.type!=='king'&&E.cheb(s,j,king)<=2);
  for(const a of E.legalActions(s)){
    switch(a.type){
      case'unsiege':case'healLock':continue;
      case'target':if(B[a.from].type!=='paladin')continue;break;
      case'move':if(B[a.from].type==='king'&&!pressed)continue;break;
      case'merge':{
        const r=only&&E.mergeResultType(s,B[a.from],B[a.to]);
        if(r&&TOP_TIER.has(r)&&!only.includes(r))continue;
        break;
      }
      case'scry':if(!unseen.some(j=>E.cheb(s,j,a.to)<=1))continue;break;
      // opts.upgrades, a list: the only research it may start (a test that holds it to one upgrade)
      // of the pieces an Attack or a Health could be picked for, only the best (bestPick)
      case'research':if(opts&&opts.upgrades&&!opts.upgrades.includes(a.upgrade))continue;
        if(a.piece&&a.piece!==(picks[a.upgrade]||(picks[a.upgrade]=bestPick(s,me,a.upgrade,opts&&opts.profile))))continue;break;
      case'order':{
        const p=B[a.from];
        if(!orders||a.turns!==1||p.order||B[a.to]||(p.type!=='pawn'&&p.type!=='siege'))continue;
        break;
      }
    }
    // opts.reserve {gold, elixir}: what it is saving up (a test opening with an upgrade it can't pay for yet) —
    // nothing that would leave less than that in hand
    if(opts&&opts.reserve){
      const gold=a.type==='spawn'||a.type==='fortify'?1:a.type==='recruit'?E.RECRUIT_COST[a.piece]:0;
      if(gold&&E.spawnRemaining(s,me)-gold<opts.reserve.gold)continue;
      if(a.type==='merge'){const r=E.mergeResultType(s,B[a.from],B[a.to]);if(r&&E.elixirCost(r)&&s.elixir[me]-E.elixirCost(r)<opts.reserve.elixir)continue;}
    }
    out.push(a);
  }
  return out;
}

// the state as a side of normal sight sees it: the same state if `me` already has aiSight, else a copy that does
function withSight(s){
  const me=s.turn;
  if(s.aiSight&&s.aiSight[me])return s;
  const c=E.clone(s);
  c.aiSight=Object.assign({w:false,b:false},s.aiSight,{[me]:true});
  return c;
}

// Each candidate is played on one copy of the state, and that copy is carried on through its later looks
// (the opponent's pass) instead of being played again from the start.
function chooseAction(s,opts){
  s=withSight(s);
  const me=s.turn,cand=candidates(s,opts),P=resolveProfile(opts&&opts.profile);
  if(cand.length===1)return cand[0];
  const scored=[];
  for(const a of cand){
    const c=E.clone(s);
    E.step(c,a,{trusted:true});
    if(!c.over&&c.turn===me&&E.marching(c,me))E.step(c,{type:'skip'},{trusted:true});   // Double March: weighed as if it stopped at one
    const v=evaluate(c,me,P);
    if(v>=1e6)return a;                       // wins on the spot
    scored.push({a,c,v1:v+noise(s,a)});
  }
  scored.sort((x,y)=>y.v1-x.v1);
  const top=scored.slice(0,TOP),pass=scored.find(x=>x.a.type==='skip');
  if(pass&&!top.includes(pass))top.push(pass);
  // an order changes nothing until it lands, so a pawn's is always given the deeper look
  for(const x of scored)if(x.a.type==='order'&&!top.includes(x))top.push(x);
  let best=null,bv=-Infinity;
  for(const t of top){
    if(!t.c.over&&t.c.turn!==me)E.step(t.c,{type:'skip'},{trusted:true});   // and the opponent passes
    const raw=evaluate(t.c,me,P),v=raw+.2*t.v1;
    if(v>bv){bv=v;best=t.a;}
  }
  return best;
}

// plays actions until the turn passes: a merge by a Knight's L-jump leaves it the
// same side's turn (the cap only guards against a state that never lets it end)
function playTurn(s,opts){
  const me=s.turn,events=[];
  if(!(s.aiSight&&s.aiSight[me]))s.aiSight=Object.assign({w:false,b:false},s.aiSight,{[me]:true});   // normal sight, always
  if(s.level&&s.level.finale&&E.finaleHead(s,events))return events;   // the campaign's last stage
  for(let k=0;k<8&&!s.over&&s.turn===me;k++)events.push(...E.step(s,chooseAction(s,opts),{trusted:true}));
  if(!s.over&&s.turn===me)events.push(...E.step(s,{type:'skip'},{trusted:true}));
  return events;
}

const SemunScripted={chooseAction,playTurn,evaluate,pickProfile,bestPick,PROFILES,PROFILE_NAMES};
if(typeof module!=='undefined'&&module.exports)module.exports=SemunScripted;
else root.SemunScripted=SemunScripted;
})(typeof globalThis!=='undefined'?globalThis:this);
