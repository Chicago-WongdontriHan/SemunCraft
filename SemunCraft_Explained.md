# SemunCraft

## Overview

SemunCraft is a **browser-based strategy game** (no build step and no libraries; online multiplayer goes through a small match server of its own, `server/`) that combines chess-like piece mechanics with real-time-strategy elements like spawning, merging units, and map hazards.

The goal: **destroy the enemy King** while building up your army through a merge-chain system.

**To play**: open the online version at https://chicago-wongdontrihan.github.io/SemunCraft/SemunCraft.html, or double-click `SemunCraft.html` locally. No server or build step needed (multiplayer needs an internet connection).

---

## Game Board

- **9x9 grid** with alternating light/dark tiles (like a chess board, but larger). Campaign levels use their own board sizes.
- Coordinate system uses algebraic notation (a-i columns, 1-9 rows).
- **White King** starts on b2 (bottom-left area); **Black King** starts on h8 (top-right area). Each King starts with 3 pawns on the adjacent tiles closest to the enemy King.
- **Five resource tiles** share the board with them (`RESOURCE_SQUARES` in `js/state.js` and `js/engine.js`): a **gold mine at e5**, the same three squares from both Kings; and for each side a **mine** (f2 for White, d8 for Black) and an **Elixir spring** (b6 for White, h4 for Black), four squares from its own King and six from the other's — a near tile to hold and a far one to raid. The tiles and the obstacles are mirrored through the board's centre, so the race for them starts even.

---

## Pieces & Stats

| Piece | Glyph | HP | Movement | Attack |
|-------|-------|----|----------|--------|
| **Pawn** | ♙/♟ | 1 | 1 step, any of 8 directions; 2 squares dead ahead, or 2 along its own rank either way, on its first move | The **4 squares diagonally beside it**, never straight ahead or sideways (2026-12-27; all 8 before). It still moves and merges in all 8 directions. An enemy you can see **straight beside** one of your pawns carries a **struck-through sword** on the edge the two share, larger while that pawn is in hand; tapping it or dropping the pawn on it says why, and costs no turn (`pawnBlocked` in `js/movement.js`, 2026-12-28) |
| **Fortified Pawn** | ♙/♟ in a helmet | 3 | As a pawn | As a pawn |
| **Knight** | ♘/♞ | 4 | L-shape jump (2+1), jumps over pieces | L-shape range |
| **Paladin** | ♘/♞ (twin knights) | 3 | L-shape jump (2+1), jumps over pieces | L-shape range; **always destroys** the target, and the Paladin **leaps onto the cleared square** as part of the attack. **Never fires on its own** — it only strikes a target the player has locked themselves (drag or right-click), unlike every other piece, which auto-fires at whatever's in range. No merges, no delayed orders |
| **Bishop** | ♗/♝ | 3 (2 until 2026-10-04: at 3 Gold, a Knight and a pawn, it had half a Knight's HP) | Diagonal up to 2 squares (sliding) | Diagonal up to **3** (sliding; `BISHOP_REACH`, 2 until 2026-12-28), and it heals and sees as far along its diagonals; also heals allies, and strips enemy helmets by itself, with mana |
| **Rook** | ♖/♜ | 4 | Cardinal up to 2 squares (sliding) | Cardinal up to 3 squares, **piercing** (goes through pieces) |
| **Guardian** | ♖/♞ (knight in a tower) | 5 | Cardinal up to 2 squares (sliding), like a rook | **Every square a rook or a knight could hit from there** — a straight cardinal shot **flies clear to the farthest tile it can reach and damages every piece along that whole line** (friendlies spared), not only the one it was aimed at; a knight's-reach shot hits only the target. Keeps a **farther watch than most pieces (3 squares, not 2)**. No merges, no delayed orders |
| **Queen** | ♛ | 5 | All 8 directions up to 2 squares (sliding) | All 8 directions up to 2 squares (not L-shapes); not blocked by pieces or obstacles |
| **King** | ♔/♚ | 5 | Adjacent 1 step | Adjacent; also **spawns new pawns** |
| **Siege Tower** | 🏰 | 4 | **One square, ordered a turn ahead** | Cardinal, **2 to 4 squares away — never the square right beside it**, **2 damage, lobbed clean over everything** — obstacles and pieces alike (`siegeRange` in `js/constants.js`, `siegeLine` in `js/engine.js`) — and the **shell bursts**: every piece on the 8 squares around the one it hit takes **1**, friend or foe alike, so a hit catches the whole 3×3, 2 in the middle and 1 around it (`siegeSplash` in `js/combat.js` and `js/engine.js`). It never steps anywhere of its own accord: a move is given as a **delayed order** to an adjacent square (`orderTargets` in `js/actions.js`), it rolls there at the head of the next turn, and **it does not fire on the turn it is ordered, nor on the turn it moves** (its order is always one turn ahead, so the turn it is given is its moving turn and it holds its fire then, like any piece; then `runOrders` marks it `rolled`, the attacks that turn pass it over, and the next `turnUpkeep` clears the mark). Right-click it (or tap it twice) to un-siege back into two rooks, each with the tower's current HP (one rook if no tile next to it is free). |
| **Mage** | ✦ | 3 | Diagonal up to 2 squares (sliding), like a bishop | Eight fire trajectories, shaped like the '상' (elephant) piece in Korean janggi (one orthogonal step, then two more continuing the same diagonal — trimmed short rather than dropped where the board's edge cuts across it, so it still fires with whatever length is left); hitting an enemy anywhere on a trajectory **burns the whole line** for 1 damage each, friendlies spared, drawn regardless of where along it the enemy stands, as a wall of fire that catches tile by tile down the line and lingers a turn afterward (cosmetic, no extra damage). **Sees along its own trajectories even through fog it hasn't otherwise explored** — its own flame lights the way. Has **mana** (max 2, regenerates like a bishop's); for 2 mana, casts a **Meteor** instead of attacking (below). No merges, no delayed orders |

---

## The Merge Chain

The core progression mechanic. Drag one piece onto an adjacent ally to merge them into a stronger unit:

```
♙ + ♙  -->  ♘  (Pawn + Pawn = Knight)
♙(fortified) + ♙  -->  ♖  (Fortified Pawn + Pawn = Rook; two fortified pawns make one too)
♙ + ♘  -->  ♗  (Pawn + Knight = Bishop)
♘ + ♘  -->  ♞♞ (Paladin)  (Knight + Knight = Paladin, for 3 Elixir)
♘ + ♗  -->  ♛  (Knight + Bishop = Queen)
♖ + ♖  -->  🏰  (Rook + Rook = Siege Tower, for 1 Elixir)
♖ + ♘  -->  ♖♞ (Guardian)  (Rook + Knight = Guardian, for 1 Elixir)
♗ + ♖  -->  ✦  (Bishop + Rook = Mage, for 2 Elixir)
```

- Merged pieces spawn at full HP for their new type; a new Bishop or Mage starts with 1 mana.
- A Knight can also merge with a piece one L-jump away, and that merge doesn't use up your turn — a
  Guardian's own merge partners (adjacent only, since it moves like a rook) come from that same knight
  merge-partner scan, restricted to its own reach.
- Dragging a Bishop onto a Knight asks whether to heal it or merge into a Queen; onto a Rook, whether to heal it or merge into a **Mage**.
- **The top tier costs Elixir**, paid at the moment of merging (`ELIXIR_COST` in `js/state.js` and `js/engine.js`): **Paladin 3, Mage 2, Guardian 1, Siege 1**. Without the Elixir the two pieces simply don't merge. With a Rook at 3 Gold, that puts a Paladin at 4 Gold + 3 Elixir, a Guardian at 5 + 1, a Mage at 6 + 2 and a Siege Tower at 6 + 1 — against a Queen's 5 Gold and no Elixir. The Mage is drawn as the Bishop rising out of a short tower, the design from the title screen (`pieces/combined/make.js`, shipped to the game in `pieces/units-art.js` by `node pieces/combined/make-game-units.js`).
- A fortified pawn merges only with a pawn, into a **Rook** — 3 Gold, one helmet and one plain pawn (two fortified pawns make a Rook too, at 4). Two plain pawns still make a Knight, so the helmet is what decides between the two.
- The **Paladin** (twin knights) and **Guardian** (a knight rising out of a short rook tower) are drawn the same way as the Mage — designs from `pieces/combined/make.js`, the title screen's own art, shipped to the game in `pieces/units-art.js`.
- **Paladin, Guardian and Mage take no delayed orders** (only pawns do; `ORDER_TYPES` in `js/state.js` and `js/engine.js`): each is a piece whose attack already resolves in one committed motion (a kill-and-leap, a line of damage, a spell), so there is nothing left for an order to book ahead of time.
- The **Merge** button merges the piece in hand: at once if it has one partner, or by a tap on the one you want if it has more. With nothing in hand it makes the merge that is ready if there is only one, and otherwise asks you to tap a piece (`doMergeAll` in `js/actions.js`).

---

## Spawning

- The **King** spawns pawns on adjacent empty tiles: click the King, then an empty tile next to it (or press **Spawn** to place one on the free tile closest to the enemy King).
- **Gold** starts at **8** and earns **a sixth a turn**, and a sixth more for every turn that ends with a pawn of yours on the **gold mine** (`8 + (turnCount + mineTurns) / 6`, `GOLD_START` / `GOLD_TURNS` in `js/state.js`, written the same way in `js/engine.js` so both land on the same number — turns are counted as whole numbers and divided once, never summed in sixths). A pawn from the King costs 1 Gold, so spawning waits until a whole Gold is in hand. The AI earns Gold on the same terms.
- **Fortify** spends 1 Gold from the same purse: the selected pawn becomes a **fortified pawn** — the same pawn for moving and attacking, but with **3 HP**; it merges only with a pawn, into a Rook (the helmet was paid for, so never into a Knight), and can't work a spring or a mine. Its armour **mends 1 HP five turns after the last hit it took** (`FORTIFIED_MEND`, counted in `turnUpkeep` / the engine's `upkeep` from the turn of the hit, so a pawn left alone climbs back to 3 HP), drawn with an iron helmet and a heater shield in its team’s colour. It takes the pawn’s turn, as spawning takes the King’s, and a pawn is fortified only once (`fortifyAt` in `js/actions.js`, `fortify` in `js/engine.js`; `goldSpent` keeps the count). Levels without spawning have no Gold, so no fortifying either. The AI doesn’t fortify yet.
- **Strip** (2026-10-02, the answer to a march of helmeted pawns; **automatic since 2026-12-28**, at the user's word: "automatically applied each turn if available ... it should not take any turn"): **at the end of its side's turn, just before the volley, every bishop** with at least **1 mana** (`STRIP_MANA`) takes the helmet off **one enemy fortified pawn within 2 squares of it, in any direction** — the 5×5 around it, over pieces and obstacles alike, but only a pawn it can see and not one in undergrowth cover (`stripReach`) — **for good**. There is nothing to press, and it costs neither the turn nor the bishop's shot: a bishop that moved this turn strips from where it now stands, and the volley that follows can hit the bare pawn at once. With several helmets in reach it takes the healthiest, then the nearest, then the first on the board. The pawn is a plain 1-HP pawn again (a wounded one too), it can **never be fortified again**, nor go into a Rook, and it wears a **cracked helmet** in the top right corner of its square (`stripped` on the piece; `STRIP_BADGE_SVG` in `js/render.js`). Each strip spends the mana, resets the mana clock a heal or a Scry resets, and brings the bishop out of any undergrowth cover it was in. So a bishop near helmets rarely saves up the 2 mana a Scry needs. The code is `autoStrip` in `js/actions.js` and in `js/engine.js`, checked against each other by the parity tests; the browser waits `STRIP_BEAT` before the volley so the helmet is seen to come off. Every AI's bishops do it too, Easy, Medium and Hard included. Until 2026-12-28 it was an action with a button beside Scry, and took the turn as a heal does; what the notes below measured about strips dates from then.
- Spawning is your only way to create new units -- everything else comes from merging. Campaign levels don't allow spawning.

---

## The Spring and the Mine

Five tiles on the board are worth holding (`RESOURCE_TILES`, `RESOURCE_SQUARES` in `js/state.js`), and only **plain pawns** work them — a pawn parked on one is a pawn that fights nowhere else, so holding all five costs most of an army:

- A **gold mine** (e5, f2, d8) pays by being held: every turn that ends with a pawn of yours on one adds **another sixth of Gold**, so income runs from +0.17 with none to **+0.67** with all three (**+1.17** with the Deep Mine upgrade, which doubles what each mine pays) (`mineTurns`, `heldTiles`; credited by `creditResources` in `endTurn` / `finishBlackTurn` and in the engine's `finishTurn`). While a pawn stands on one the tile pulses gold with a large **+0.16** badge on its top edge, and the Gold line in the panel lights up with the raised rate.
- An **Elixir spring** (b6, h4) pays the same way, every turn that ends with a pawn of yours on one banking **half an Elixir** (`ELIXIR_RATE`, 0.5) — but a spring is a well, not a tap (2026-09-27): it holds **`SPRING_CAP` (3) Elixir of its own**, full at the start of the game, and pays out of that reservoir, not endlessly. Six turns of holding one (`3 / 0.5`) runs it dry. A spring below its cap gains **1 Elixir back every `SPRING_REFILL` (5) turns** it goes undisturbed — a steady drip, not a one-time wait-then-snap-to-full — and being drawn from resets that countdown, so it only climbs while left alone, whether or not anyone is currently standing on it; abandoning a drained spring lets it recover, but the other side can't hurry it along either. This is tracked as a plain per-spring countdown rather than a shared timestamp (`cooldown` in `js/state.js` / `js/engine.js`), on purpose: in real PvP each browser only ever knows its own side's turn count (`turnsOf`), so a clock the two peers could disagree about would let the same spring drift out of sync between them. The tile pulses green with a **+0.5** badge while it still has some left, and a grey **dry** badge once it doesn't; a second badge in the opposite corner (bottom-left) always shows the current stock as **X/3**, dry or full, fog or not — a hover tooltip alone doesn't reach a phone (`js/render.js`'s `springStockBadge`; `springTip` still gives the fuller wording on hover, for a mouse). A Paladin's 3 Elixir is still six turns of holding a spring at full (three with both), but a second Paladin from the *same* spring means waiting out its regen first.
- Elixir is banked on its own (`elixir`) and pays for the top tier: **Paladin 3, Mage 2, Guardian 1, Siege 1** (`ELIXIR_COST`).
- Both kinds of tile only work for a **plain pawn** (a fortified pawn earns nothing there), and say so: until one stands on a tile, it carries a badge with **the game's own pawn, in your colour** (white or black), ringed green (spring) or gold (mine) — a knight or a fortified pawn parked there still shows it, because it earns nothing. Under fog the badge sits larger in the middle of the square, as the tile's landmark, and hovering the square explains the tile (`pawnNeededBadge`, `RESOURCE_TIPS` in `js/render.js`).
- All five are **landmarks**: a coloured dot marks each one through the fog, because both sides know where they are from the start.
- Both sides are paid the same way, automatically, so neither the built-in AI nor the trained networks need a move for it. `fortify` and `meteor` are left out of the networks' action map (`legalMap` in `rl/encoding.js`) until they are trained again. Likewise the networks see a Mage, Paladin or Guardian on the queen's, knight's or rook's channels respectively (`TYPE_ALIAS` in the same file) until they are trained with channels of their own, and Black's built-in AI's own range table (`js/ai.js`, the counter-attack and repositioning heuristics) has no case for any of the three, so it falls back to treating them as adjacent-range only when judging whether a threat is already covered. The built-in AI pays Elixir for its merges like anyone else (`bMerge` in `js/ai.js` and `js/engine.js`), so it fields a Paladin only once a pawn of its own has stood on a spring for three turns.

---

## Bishop Healing & Mana

- Bishops have a **mana** resource (max 2).
- Dragging a Bishop onto a wounded friendly unit on its diagonal **heals 2 HP** (up to max HP) and costs 1 mana. Healing only occurs when the player explicitly spends their turn on it.
- Mana regenerates: **+1 mana every 3 turns** after the bishop last healed.
- If the player did not spend the turn healing with a bishop, that bishop automatically attacks enemies within its attack range.

---

## Combat System

- **Drag-to-target**: Drag a piece onto an enemy to lock it as that piece's target (this uses your turn). You can also right-click a piece and then click a target, which doesn't use your turn.
- **Auto-attacks**: At the end of a turn, pieces with enemies in range automatically fire — except the **Paladin**, whose lance is too final to trust to auto-targeting: it only strikes a target the player has locked themselves (dragged onto, or right-clicked), and otherwise holds its ground even with an enemy in range.
- Attack damage is 1 per hit, except the Siege Tower's: 2 on the square it hits and 1 on each of the 8 around it, whoever is standing there — its own side included.
- The piece that moved or healed this turn doesn't auto-attack.
- **Targeting**: a locked target in range comes first. Otherwise a piece prefers the enemy King, then an enemy no other piece is already firing at, then the lowest-HP enemy (bishops: the King, then the lowest HP).
- You can't target enemies hidden by fog of war.

---

## Delayed Orders

An order is a move written down for later. Only a **pawn, fortified or not**, can be delayed, and by **1 turn
at most** (the user, 2026-12-27; before that a pawn's order could be 3 turns ahead, and a Knight, Bishop, Rook
or Queen could take one too). With **Delay 1**, the pawn's next move is not made now: it is booked for the
start of your next turn (`MAX_DELAY`, `ORDER_BUDGET`, `ORDER_TYPES` in `js/state.js` and `js/engine.js`).

- **The button** (`bumpDelay` in `js/actions.js`, `canDelay` in `js/state.js`): shown only for a pawn, it goes
  between 0 and 1. It starts every turn at 0, and goes back to 0 when another kind of piece, or none, is in
  hand (`dropStaleDelay`). While it is on, the squares the pawn can reserve are ringed amber instead of green,
  and the pawn can't merge.
- **The Siege Tower** has no Delay button, but its one-square roll, its only way to move, is still an order
  underneath: drag it to a square beside it and it gets there at the start of your next turn.
- **What it costs**: the **whole turn**, so there is **one order a turn** (the user, 2026-12-27). The turn passes by
  itself as soon as the order is given (`placeOrder`; in the engine the `order` action simply ends the turn). Under
  the hood it is still an order budget of one a turn, `ORDER_COST` saying what an order takes of it, now all of it.
  Before: until 2026-10-04 a pawn's order cost half the budget and any one action could go beside it, which was most
  of the pawn march's tempo; from then until 2026-12-27 the other half could go only on a second pawn's order.
- **Where**: any square the piece could move to **if the board were empty** (`orderTargets`, which takes
  every other piece off and asks the ordinary movement code). An order reserves a square, not a path, and
  whoever is standing there today may well be gone by the time it comes due — so a pawn ordered onto
  another pawn does not merge with it now, it goes there later if the square has cleared.
- **Its moving turn**: the last turn a piece stands on its old square — when its order has one turn
  left, and goes off at the head of its side's next turn — it **holds its fire**: it shoots from the
  square it lands on, not from the one it is leaving (2026-10-02; `heldFire` in `js/game.js`, `holdsFire`
  in the engine): the turn the order is given. One piece, one shot a turn: before this, a pawn ordered a turn ahead fired
  from its old square that turn and from its new one the next, so sending pawns by order beat walking
  them — a walked piece gives up its shot — and the trained network's whole plan was a march of helmeted
  pawns by order.
- **When it comes due**: an order counts down at the start of its side's turn and is carried out the
  moment it reaches nought — at the **head of that turn**, before its side does anything else
  (`runOrders`, from `turnUpkeep`, mirrored in the engine's `upkeep`). The move plays out where you can
  watch it, so the rest of the turn is decided on the board as it then stands. Then:
  - the square is **empty and still reachable** → the piece moves there (and the square flashes amber),
    and it **fires from its new square** at the end of that same turn, never from the one it left: the
    order lands at the head of its side's turn, so it has already arrived by the time that side's volley
    goes off (2026-10-02). Only a **Siege Tower** holds its fire that turn — it spent the turn rolling.
    (On 2026-09-28 every arriving piece was made to hold its fire; that was the wrong reading of "attack
    only after the move is done" and was put back);
  - an **enemy** stands there and it is in reach → the move becomes an **attack** (1 damage — it can
    finish a game), and that strike is the piece's **one shot** that turn: it doesn't fire again in the
    volley from the square it never left. A siege tower's ordered square is always the one beside it,
    which its shell can't reach, so an enemy there simply makes its order lapse;
  - a **friend** stands there, or the piece can no longer reach it → the order simply **lapses**, and the
    log says so.
- **On the board**: your piece with an order out keeps an amber ring, and the square it is going to shows
  a **ghost of that piece with the turns left on it** (`orderMarks` in `js/render.js`) — a 0 means it goes
  off at the end of this turn. Only your own orders are drawn; an enemy's are as hidden as the rest of its
  plans. Two orders on one square draw the one that arrives first.
- **Black orders too**: `order` is a normal action in the engine, so the built-in AI and the trained
  networks use it (`order` is left out of their action map in `rl/encoding.js` until they are trained
  with it).

---

## Fog of War

- You only see tiles within 2 squares of your own pieces — except a **Guardian**'s farther watch (3 squares), a **Bishop**'s diagonals (3 squares, up to the first piece or obstacle) and a **Mage**'s own fire trajectories (any distance along one of its eight lines, lit by its own flame), both a standing property of the piece, not something cast (`isTileVisible`/`tileVisibility` in `js/state.js`, `visible` in `js/engine.js`).
- Tiles you've never seen are covered in solid grey. Tiles you've seen before but can't see now are under a see-through grey veil with their terrain faded: terrain shows, enemy pieces don't.
- The grey has a slight tint of each map's colour (`fogCover` in `js/scenery.js`), and the minimap shows fog in the same colours.
- **The AI has normal sight, whatever Map Cheat says** (Map Cheat is for the person at the screen). In a regular single-player game (Easy, Medium, Hard) **Black's attacks reach only tiles Black can see**: within 2 squares of one of its pieces (3 of a Guardian, 3 along a Bishop's diagonals), lit by its own scry, or along its Mage's fire. It still *reads* where your pieces stand — the networks are handed the whole board — but a Rook or a Siege shooting 3 or 4 squares out needs a spotter beside its target or a Bishop's scry, exactly as yours do. That is why Scry matters to the AI too. Implemented in `aiSightLimited` and `visibleTo` (`js/state.js`, used by `computeActions` in `js/combat.js` and `getDragDests` in `js/movement.js`) and, in the engine, by the `aiSight` option of `newGame`; `AI_SIGHT` in `js/state.js` turns it off. The campaign, the training ground and PvP keep their own rules (the campaign's enemies still see the whole map). The AI vs AI mode gives both networks normal sight.
- **Scrying** (`scry` in engine.js, `castScry` in actions.js): a bishop may spend **both** its mana to light **any 3x3 on the board**, seen or not — scrying has no range — for its next **2 turns**. It costs the bishop's turn, like a heal, so its mana is a fork: heal 2 HP, or see nine tiles. The lit squares carry a blue ring and a countdown. To cast, tap the bishop and press **Scry** on the board (or in the panel): the whole board glows, and a tap on any square lights the 3x3 around it. A tap on the board’s edge lights the full 3x3 just inside it rather than a clipped one, and with a mouse the 3x3 is previewed before the click (`scryArea`, `scryCenterFor` in `js/actions.js`). It also sees into the jungle's undergrowth: an enemy hiding in the lit 3x3 shows up and can be hit while the light lasts. The opponent isn't told. Online the Scry stays on the caster's own page, which counts it down as their turn begins (`takeState` in `js/pvp.js`); until 2026-12-28 nothing did, and it never ran out.
- **Map Cheat** turns fog off. Regular games start with it off; so do nine campaign stages (`mapCheatDefault:false`: Coin by Coin, The Toll Road, Two Roads, The Long Night and all of Chapter 4). The other campaign stages and the tutorial's lessons start with it on (the Fog lesson turns it off). In the campaign, **a coming wave's marks and the outlines of the goal squares show through the fog** (`campaignMark` in `js/render.js`).
- **Meteor** (`castMeteor` in `js/actions.js`, the `meteor` action in `js/engine.js`): a Mage may spend **both** its mana to drop a meteor on a **2×2**, aimed by its **middle**: the tap picks the corner where four squares meet nearest it (`meteorAnchorFromPoint` in `js/drag.js`), and the meteor lands on those four. The corner has to be **within 2 squares of the Mage**, so every square the meteor lands on is **within 3** of it: the 2×2 has to lie inside the 7×7 around the Mage, which is lit up on the board while aiming (`METEOR_REACH`, `meteorArea` / `meteorReach` in `js/state.js` and `js/engine.js`). The reach is the same distance out in every direction, and it doesn't depend on sight — fog or no fog, and however far the Mage's fire trajectories run. A tap anywhere else just puts the meteor away, the same as tapping outside a Scry's reach. With a mouse the 2×2 it would land on is also previewed under the pointer, the same way Scry's own 3x3 is (`showMeteorPreview` in `js/drag.js`). The engine's `meteor` action names the 2×2 by its top-left square. It strikes **2 of the caster's own turns later**, dealing **2 damage to every piece on the 2×2**, friend or foe alike. From the moment it's cast, the target tiles carry a pulsing fire ring and a turn countdown, drawn through fog **for both sides** — a meteor is a bright enough warning that hiding it would be pointless — so the opponent has those two turns to clear the square or accept the hit. When it comes due the turn waits for it: the rock is seen to fall for about 1.2 s and **the damage lands as it hits the ground**, with a flash, a shockwave, rubble and a jolt of the board (`landMeteors`, `meteorFall` in `js/utils/meteor.js`; past 2x in the training ground there is no fall). Online, pending meteors travel with each turn and the other player sees the same fall (`mm`, `ht` in `js/pvp.js`); before 2026-12-27 they weren't sent, so a meteor called online never came down. After it strikes, the same ground **keeps smouldering for one more turn** — cosmetic only, no further damage — the same lingering mark a Mage's own fire trajectory leaves (`flareTiles` in `js/state.js`, `s.flares` in `js/engine.js`).

---

## Zoom & Minimap

- Zoom is continuous, from the whole board (1x) up to 4x. Pinch with two fingers, turn the mouse wheel over the board, or press **🔍+ / 🔍−**; the wheel and a pinch zoom around the point under your fingers, the buttons around the middle of the board.
- When the board is bigger than its frame, drag it to slide the view (one finger, or the mouse anywhere that isn't one of your own pieces). The arrows around the board still slide it a square at a time (hold to keep going), and dragging one of your own pieces still moves that piece.
- The whole board is always drawn inside a frame that clips it, so zooming and sliding never change what the game knows; while a pinch or a drag is in progress the board is only moved and scaled, and the squares are laid out again at the new size when it ends (`applyBoardView` / `previewBoardView` / `commitBoardView` in `js/resize.js`, the gestures in `js/drag.js`).
- The minimap in the right panel shows the whole map, your fog, and a box around the part you are looking at. On phones, where that panel is hidden, the same map sits at the left of the button strip under the board at all times, so the strip never changes size; the box appears on it once you zoom in. Tapping either one jumps the view there.

---

## Turn Flow (Single-Player)

1. **White's orders come due**: the ones that counted down to nought move or strike, before anything else, and the board is left for White to read.
1. **White's turn**: Player moves/merges/spawns/heals/sets a target — or books a delayed order, which leaves the turn in hand until the order budget runs out.
2. **White auto-attacks** fire (excluding the piece that moved or healed).
3. **Black's orders come due**, newborn highlights clear and its bishops/Mages regain mana — the same start-of-turn upkeep White just had, now for Black.
4. **Black AI** takes its action (spawn, merge, or move).
5. **Black auto-attacks** fire (excluding the piece that just moved or healed) — Black used to fire *before* choosing its move instead, which meant nothing was ever excluded and it effectively got a free shot every round White never gets (fixed 2026-09-28).
6. Return to step 1, for White.

---

## AI

- **Single Player** (🌿 Easy, ⚔ Medium, 🔥 Hard): Black is a neural network trained by reinforcement learning (see Trained AI Opponents below). Easy and Medium are early checkpoints of the first training run; Hard is the network from the end of an 8-hour continuation.
  - **Easy** (update 100): beats the built-in Easy AI in about 90% of games but loses to the built-in Hard AI.
  - **Medium** (update 400): beats the built-in Hard AI in about 75% of games.
  - **Hard** (update 10,547): beats the built-in Hard AI in 99.7% of games, and the network it continued from (update 929) in 98.7%.
- **Built-in AI** (`ai.js`): the scripted opponents. They play the campaign, and Single Player turns if the trained network can't load. Easy (`easy_rook_rush`) spawns pawns, merges to knights, merges to a rook, then charges.
- **Built-in Hard AI** picks one strategy at random at game start. The strategy decides what to merge and when to spawn:
  - `pawn_troops` -- Swarm with pawns (up to 6), no merging.
  - `knight_attack` -- Merge pawns into up to 3 knights.
  - `pawn_knight` -- Up to 2 knights with pawn support.
  - `bishop_pawn` -- Build up to 2 bishops (and the knights to make them).
  - `rook_pawn` -- Climb the merge chain to a rook and a queen.
- A pawn hits only diagonally, so every built-in AI walks one to a square diagonal to its target when it is a step from one, rather than straight at it (`pawnStrikeStep` in `js/movement.js` and `js/engine.js`).
- When its strategy has nothing to merge or spawn, the built-in Hard AI moves with `hardTacticalAI`: one piece per turn, farthest from your King first so the army arrives together; pieces already in attack range hold position.
- **Campaign** uses `campaignAI`: no spawning; it repositions threatened pieces (to counter-attack or retreat), otherwise advances toward your King (or your nearest piece if there's no King).
- **Reactive behavior** (the built-in AI): When a black piece is hit and the AI cannot attack back from its current position, it either moves a piece that can counter-attack the attacker, or flees from the position under attack. The choice is random, but if the attacking piece's HP is no higher than the victim's, the AI prefers attacking.

---

## Map Themes

Four selectable themes that change visuals, obstacles, ambient wildlife, and background music. Forest is the default:

| Theme | Obstacle | Neutral Animal | Aggressive Animal | Special |
|-------|----------|----------------|-------------------|---------|
| **Forest** | Trees (🌳) | Deer (🦌, 2HP) | Wolf (🐺, 1HP) | -- |
| **Jungle** | Palms (🌴, half of them drawn as water holes) and temple ruins (🏛) | Monkey (🐒, 2HP) | Snake (🐍, 1HP) | Patches of undergrowth (🌿) hide the pieces standing in them (below) |
| **Desert** | Sandstone (🟧) | Camel (🐪, 3HP) | Mummy (🧟, 2HP) | One sandstone block is a pyramid the mummy starts next to |
| **Ocean** | Sea Rocks (🪨) | Crab (🦀, 1HP) | Shark (🦈, 2HP) | A tornado (🌪, 3HP) roams and occasionally spawns an enemy 2HP pawn |

- Obstacles are **impassable** and stop bishop, rook and Siege Tower attacks. Queens and knights fire over them.
- Obstacles are placed in small clusters, avoiding the first/last 3 rows (king zones), then **mirrored through the centre of the board** so neither side is nearer to cover, to the spring or to the mine; the map always keeps a cardinal and a diagonal route between the two King zones (when one is cleared, its mirror goes with it). The jungle places its palm clumps first, then one small temple ruin, then two or so patches of undergrowth.
- **Water holes** (jungle only, appearance): a palm square is drawn either as the palm or as a water hole — muddy bank, lily pad, reeds. It is the same impassable tile either way; the square itself picks which (`scHash` in `js/scenery.js`, as the ground stickers do), so no game randomness is touched and the two can fall unevenly on a board whose blocked squares are mirrored.
- **Undergrowth** (jungle only): walkable tiles that don't block movement or shots. **A piece standing in undergrowth is hidden from the other side for as long as it stands there** (2026-12-28, the user's rule; until then it gave itself away by firing or being hit), even from a piece right next to it, unless a bishop of that side scries it: it isn't drawn and isn't on the minimap, with Map Cheat on too. **Once it attacks from the bush or is hit in it, it shows as a half-transparent figure** until it leaves that square (`hiddenFromView`; the user, later the same day), but it stays in cover: **nothing fires at it by itself**, nor does a bishop strip it. It can still attack out of cover. But **any piece can be aimed at a bush in its range by hand**, by tap, drag or right-click: every bush you can't see into carries the red mark, empty or not, so the mark gives nothing away (`bushAims`). The shot lands on whoever is in there; on an empty bush it is wasted (the log says nobody was there), and that piece does not fire at anything else that turn. An aim at a bush lasts **one volley** (`dropBushAims`): to shoot again, aim again. Where the piece could also walk in, a small chooser asks **Attack the bush** or **Move in**; if someone turns out to be hiding there, moving in becomes an attack, as a delayed order's does. This applies with or without fog (AI vs AI and the training ground always draw hidden pieces faintly). **An AI's side** has no chooser: it aims back by itself at a piece that has given itself away by firing from its bush or being hit in it, until that piece leaves the square (`exposedAt`, stale-checked once a turn in `turnUpkeep` / the engine's `upkeep`), and never at one that hasn't. Which sides people play: `playedByHand` (movement.js), `byHand` (engine.js, off by default, so training is unchanged). The rule lives in `inCover` / `isConcealedFrom` (movement.js) and `inCover` / `concealed` (engine.js), and the trained AI's observation leaves hidden pieces out too.
- **An order that arrives on a hidden enemy's square** discovers it regardless of cover and strikes it, the same as any other order that finds an enemy where it was reserved to go (`rawAttack` in `getDragDests` / `getDests`, which keeps a concealed square in for this one purpose — `runOrders` in js/game.js and js/engine.js). Every other way of picking a target still can't reach a piece it can't see.
- The board is drawn to match the pieces (`js/scenery.js`): flat rounded tiles with a thin gap, a small sticker low on some free tiles (grass, leaves and toadstools in the forest; monstera, vines, puddles and hibiscus in the jungle; dunes and cacti in the desert; ripples, starfish and coral in the ocean) and a drawing that fills each impassable tile. Which sticker a tile gets is a hash of its row and column, so a map always looks the same and no game random numbers are used.
- **Animals are switched off** for now: `ANIMALS_ON` in `js/constants.js` (and the same switch in `js/engine.js`). Map generation still draws the same random numbers for them, so boards and enemy strategies are unchanged, but nothing is placed and the roaming loop never starts. The system stays in `js/animals.js`.
- When switched on, animals roam in real time: two neutral and one aggressive per map. Any piece can attack them; aggressive animals bite adjacent pieces, and animals sometimes bump pieces aside. Campaign levels and multiplayer games never had them.

### Named maps (2026-09-28)

Play vs AI's pre-game screen (opened by the title screen's **⚔ Play vs AI** button — called Single Player before 2026-12-05 and Quick Match until 2026-12-06 — before **Start Game**) picks the **opponent** and then a **map** from a grid of small square tiles, grouped Random / Curated / My Maps (`js/maps.js`). Since 2026-12-06 each tile is the map in miniature, its theme's light and dark squares with the obstacles dark (`drawMapThumb` in `js/game.js`) and its name along the bottom; a Random tile shows the theme's empty ground with a **?** and is labelled by its theme alone. Before that, the maps were full-width bars:

- **Random** — one entry per theme (Forest/Jungle/Desert/Ocean), each a fresh `generateMap()` roll every game, exactly as maps always worked before this existed.
- **Curated** — five named, fixed layouts shipped with the game (Open Plains, Twin Ridges, Ironwall, The Narrows, Crossfire), each one obstacle list frozen from the same generator (so each already has a guaranteed rook path and bishop path between the two King zones) and a theme baked in — picking a map also picks its skin, there's no separate theme choice for a named map. Open Plains has no obstacles at all (since 2026-12-08; it had four near the middle before).
- **My Maps** — anything saved from **Training mode's Map tab**: build a ground there (its existing obstacle-placement brushes — pick a tile, tap the board, tap again to clear), then **💾 Save Map**, name it, and it's written to the browser's own storage (`localStorage`, key `semuncraft-custom-maps`) and shows up in this same list from then on. Only a 9x9 ground can be saved — Play vs AI never plays any other size.

A map only ever fixes the obstacle layout and the theme; the mines and springs, the roaming animals and everything else `generateMap()` places are exactly the same regardless of which map is chosen (`placeResourcesAndExtras` in `js/themes.js`, shared by both the random path and a fixed map's `loadMap` in `js/maps.js`).

---

## Campaign

Four chapters, each adding one thing to the last (the user's plan, 2026-12-28; `CAMPAIGN_CHAPTERS` in `js/utils/chapters.js`). All four are built (the last on 2026-12-28): 28 stages and a bonus, two of them against Magpie, the enemy's hero, and two against monsters (2026-12-29).

| Stage | Level | Place | Board | Map | Objective |
|---|-------|---|-------|-----|-----------|
| **1** | **Small Fights** | | | | *No King, no Gold: win with the pieces you have, on 5x5 or smaller* |
| 1-1 | Pawn Against Pawn | 0 | 5x3 | Forest | Defeat 4 pawns with one: a pawn, then two, then one that moves by Delay |
| 1-2 | The Helmet | 1 | 5x3 | Forest | Destroy the fortified pawn with two pawns |
| 1-3 | Horse and Mitre | 2 | 5x3 | Forest | Destroy the knight and the bishop with three pawns |
| 1-4 | The Rook Gate | 3 | 5x3 | Forest | Destroy two rooks with a knight and two fortified pawns |
| 1-5 | Horse and Tower | 4 | 5x5 | Forest | Destroy the queen and the bishop with a rook and a knight |
| 1-6 | Green Silence | 8 | 5x5 | Forest | Destroy every enemy piece (undergrowth hides them) — brings in the **Guardian** (rook and knight, 1 Elixir) |
| 1-7 | Wren's Fire (was The Spring) | 9 | 5x5 | Forest | Destroy every enemy piece — brings in the **Mage** (bishop and rook, 2 Elixir) |
| 1-8 | The Last Wall (was Island Siege) | 10 | 5x5 | Forest | Destroy every enemy piece — brings in the **Paladin** (two knights, 3 Elixir) |
| Bonus | Clash in the Dunes | 6 | 8x8 | Desert | Destroy the enemy King (no merging; armies set up as in chess, and pieces **move as in chess**) |
| **2** | **The King Returns** | | | | *The King makes pawns, from the Gold given at the start and no more: nothing comes in by the turn. In every stage the third star is a King who is never hit* |
| 2-1 | First Coins | 12 | 5x5 | Desert | Destroy a knight and two pawns with a King and 3 Gold |
| 2-2 | The Mint | 5 | 5x5 | Desert | Hold the Mint floor for 10 turns with a King and 3 Gold, against a queen and two rooks |
| 2-3 | Coin by Coin | 13 | 6x6 | Desert | Destroy two knights and two bishops with a King and 3 Gold |
| 2-4 | Twin Forts | 14 | 7x5 | Desert | Destroy two knights and two Siege Towers with a King, a rook, 4 Gold and 1 Elixir — brings in the **Siege Tower** (two rooks, 1 Elixir) |
| 2-5 | The Toll Road | 15 | 7x7 | Desert | Destroy a queen, two rooks and three fortified pawns with a King and 6 Gold |
| 2-6 | The Mummy | 27 | 7x7 | Desert | Defeat the Mummy, a monster with 15 Health, with a King and 9 Gold, inside 50 turns |
| **3** | **Hold the Land** | | | | *Mines and springs, held against waves. The second star is a King who is never hit, the third a plain pawn on every mine and spring as the level ends* |
| 3-1 | The Lone Mine | 16 | 7x7 | Jungle | Hold the mine for 12 turns (3 waves, which go for your weakest piece) with a King, a pawn and 1 Gold |
| 3-2 | Wren's Spring | 17 | 7x7 | Jungle | Hold the spring for 15 turns (5 waves) with a King, a pawn and 2 Gold |
| 3-3 | Two Roads | 18 | 7x7 | Jungle | Hold the mine or the spring for 18 turns (5 waves, left and right) with a King, a pawn and 3 Gold |
| 3-4 | The Helmet March | 19 | 7x7 | Jungle | Hold the mine for 18 turns (4 waves, nearly all fortified pawns) with a King, a pawn and 2 Gold |
| 3-5 | The Gold Thief | 25 | 7x7 | Jungle | Defeat Magpie (5 Health, hits for 2; a rook, a knight and a pawn guard him) with a King, a knight, a pawn and 3 Gold, inside 35 turns |
| 3-6 | The Long Night | 20 | 7x7 | Jungle | Hold the mine or the spring for 25 turns (6 waves, from every side) with a King, a pawn and 3 Gold |
| **4** | **Take His Crown** | | | | *An enemy King with Gold of his own. Your upgrades are the skill tree's. The third star is a King who is never hit, but for 4-5* |
| 4-1 | The Outer Isle | 21 | 7x7 | Ocean | Destroy the enemy King (2 Gold, plays Balanced) with 9 Gold |
| 4-2 | Black Sails | 30 | 7x8 | Ocean | Protect the King for 20 turns on an island, with a rook, a knight, a bishop and 3 Gold, against seven boatloads of pirates. The third star is at most 5 pirates ashore at the end. Map Cheat starts off |
| 4-3 | The Sea Wall | 22 | 7x8 | Ocean | Destroy the enemy King (2 Gold, Rooks & Sieges) through the gap in a wall, with 8 Gold |
| 4-4 | Magpie's Revenge | 26 | 7x8 | Ocean | Defeat Magpie at full strength (6 Health, hits for 2 in all 8 directions; two rooks, a knight, a bishop and a helmet beside him, 3 Gold) with 8 Gold, inside 60 turns. Map Cheat starts off |
| 4-5 | The Tide | 23 | 8x8 | Ocean | Destroy the enemy King (2 Gold, Rush, three fortified pawns) with 10 Gold |
| 4-6 | The Kraken | 29 | 8x8 | Ocean | Defeat the Kraken, a monster with 22 Health that stays in the sea along the top two rows, with a King, a queen, two rooks, two knights, a bishop and 8 Gold, inside 50 turns. Map Cheat starts off |
| 4-7 | Three at the Gate | 28 | 7x8 | Ocean | Defeat a Guardian, a Mage and a Paladin (Rush, no Gold) with two rooks, a knight, a bishop, 8 Gold that never grow and 3 Elixir. The third star is a Guardian, Mage or Paladin of your own at the end. Map Cheat starts off |
| 4-8 | The Mirror Citadel | 24 | 9x9 | Ocean | Destroy the Mirror King (8 Gold, Fortress, and he researches too) with 12 Gold |

- **Order and stars:** a level's *place* in `CAMPAIGN_LEVELS` is where its stars are kept, in the browser (localStorage) and on a signed-in player's account, so it never changes and a new level goes at the end of that list; the chapters say in what order they are played. Each level opens the next (`levelUnlocked`), a level once won stays open, and a chapter's **bonus** opens when the chapter is won and nothing waits for it. The menu shows one chapter open at a time, at first the one you are in.
- **Objectives** (`checkCampaignWin` in campaign.js, mirrored by `campaignResult` in engine.js, both reading only the board and the turn count): `destroy_all`, `destroy_king`, `reach` (a piece — of `reachType`, if set — stands on one of the level's `squares`), `survive` (last `surviveTurns` turns out), `hold` (stand on a goal square once those turns are up), `destroy_hero` and `slay` (Magpie or the monster has fallen), `defeat` (that many of the enemy have fallen, reinforcements included), plus `protect` (losing your last piece of that type loses the level). Goal squares glow gold on the board. A level can also place named ground with `tiles`, which is how the jungle levels grow their undergrowth.
- **Enemy behaviour** (`enemy` on a level, in both `campaignAI`s): *hunter* (the default) walks at your King, or at your nearest piece if you have none; *raider* goes for your weakest piece (Green Silence). Two more are there for a level to use, though none does since 2026-12-28: *turtle* holds the ground it was given and only answers threats, and *net* hands Black to a trained network (on the finale's small board it played worse than the hunter). A Siege Tower of the enemy's never moves: it is a gun on a wall. *master* (Chapter 4) hands Black to the scripted AI of the Master difficulty, always with the level's `strategy` (js/netai.js; rl/scripted.js's `PROFILES`): he starts with `enemyGold`, which grows as yours does, spawns, merges, works the mines and springs, and sees only what a player would. `upgrades` on a level lists what you may research (`true`: all four) and `enemyUpgrades` what he may. In the headless engine `botTurn` plays such a level with the hunter; a Node tool that wants the real opponent calls `SemunScripted.playTurn` with the level's strategy.
- **Chess moves** (`chessMoves` on a level; `js/utils/chess-moves.js`, mirrored in engine.js; 2026-12-28): on Clash in the Dunes both armies move as in chess — rooks, bishops and queens any distance until something is in the way, pawns one square forward (two on their first move), never sideways or back — while every attack keeps its usual rule and range. **Castling** (2026-12-29, the user's request; `castleMoves`): a King who hasn't moved goes two squares toward a rook that hasn't either (`unmoved` on the pieces), and the rook lands on the square he crossed; the way must be clear, no enemy may have the square he leaves, crosses or lands on in range, and neither piece fires that turn. No promotion, and nothing is taken by moving onto it. Black plays it with an AI of its own (`chessAI`), which weighs what a piece could hit from a square, what could hit it there, and the way to your King.
- **Reinforcements** (`reinforce:[{type, at, delay, hint}]` on a level; `campaignReinforce` in campaign.js, `reinforce` in engine.js): once no enemy is left, Black's next turn brings in the next wave, one on each `at` square (or the nearest free square of that column); the last wave repeats until the level is decided. Coming in is the whole turn: they neither move nor fire until the next one. A wave's `hint` stands in the status line on your turns.
- **Waves on set turns** (`waves:[{turn, units:[[type, r, c, helmet]]}]` on a level, Chapter 3; `js/utils/waves.js`, `waveIn` in engine.js): Black's turn after White's `turn`th brings the wave in, each piece on its square or the free one nearest it, and that is his whole turn (pieces already in range still fire). For the **2 turns** before it, the pieces' shapes stand in red where they will land with the turns left, the status line names them, and the turn counter reads "Turn 5 of 12". These levels are won by standing on the mine or the spring (`hold`, any piece) once the turns are up, with your King alive.
- **The skill tree** (2026-12-28, the user's request; `js/utils/skills.js`; the campaign only): **every star won is a skill point**, counted from the stars each time, so stars won before it existed count too. The **Skill Tree** button at the top of the campaign's page opens four trees of six skills, costing **2, 4, 4, 8, 10 and 12** points (40 a tree, 160 for everything; there are 75 stars). The first three are small (½ Gold, 1 Elixir, 1 Health) and the last three strong (2 Gold, a Knight or a Rook by the King, and all the upgrades of the other games): the user's wish, so that the tree doesn't make Chapter 2 too easy while Chapter 3 is really hard without it. The first opens the next two, both of those together open the two strong ones, and the last needs both of these. It is laid out like Diablo 2's (the user's wish): a tab for each tree, square icons joined by arrows that turn gold, the cost in each icon's corner box, and a box describing the skill under the mouse or the one tapped. Only the layout is Diablo 2's: the colours, frames, lettering and full-colour pieces are the game's own, here and on the campaign page (the user, 2026-12-28; it was grey stone for an hour). **Reset skills** gives every point back, free. The picks are kept in the browser (`semuncraft_skills`) and, signed in, on the account: the newest choice, a reset included, replaces the others whole.
- **Pip, the hero** (2026-12-28, the user's request; the fourth tree, *Hero*): the story's pawn, fighting beside the King on every stage of Chapters 2 to 4, in silver plate over a red cape since 2026-12-29 (the user: the hood he wore before "looks like a thief"): an open helm with a red tuft, a steel buckler and a longsword from the start; then a red shield with the King's crown, a gold-hilted greatsword and, as captain, a gold-banded helm with a great plume and a gold shoulder. **Pip Joins**: a pawn with 2 Health. **Big Breakfast** and **Stout Boots**: 1 more each. **Pip's Shield**: 2 more, 6 in all. **Pip's Sword**: hits for 2. **Captain Pip**: strikes all 8 squares around him instead of the 4 diagonals. Otherwise he is a pawn: he works mines and springs and takes delayed orders, but he never merges and wears no helmet. If he falls he is gone for that stage and back on the next. He is never in Chapter 1 (nor its bonus), online or in Play vs AI. On the piece he is `hero:{hp, shield, sword, captain}` (`makeHero` in `js/utils/skills.js` and `js/engine.js`; drawings by `heroArt` in `pieces/pieces.js`). First Coins could be won by skipping every turn with him, or with the Royal Tower, so a Rook more comes for the one and a Siege Tower for the other (`skillFoes` on the level, which the briefing says).
- **Monsters** (2026-12-29, the user: "a monster which is very strong and attack pattern changes every 4-5 turns"): one black piece with a great deal of Health that goes round its patterns, 4 turns of each, and strikes only squares it marked beforehand. How it fights is one file for both games, `js/utils/boss-rules.js` (`SemunBoss`; the engine requires it); `bossTurn` (engine.js) and `bossAct` (`js/utils/boss.js`) play it out, and `js/utils/boss-art.js` draws it. A level asks for one with `{type:'mummy', r, c, hp}` on its `black` list and `winType:'slay'`: its fall wins, whatever else is left.
  - **The turn:** yours, your volley, then the monster (what it marked is struck, then it moves and marks the next squares), then the rest of Black's pieces and their volley. Marks show in red, through fog too, with the turns left on them. The status line and a box in the left panel say the pattern, how long it lasts, what it means and what is next (one line on phones).
  - **Its Health:** a Paladin does 3 to it instead of destroying it and stays where it is; a Meteor does its usual 2. It never merges and never fires in the volley. From half Health on it marks one more line, grave or tentacle each time. Everything it remembers is plain data on its piece, `p.boss` (nested lists, so a copy needs `SemunBoss.copy`).
  - **The Mummy:** *Bandages*: two straight lines out of him, those with the most to hit, 1 damage, stopped by stones; every other turn he steps toward your nearest piece. *The Dead Rise*: he stands still and two graves open every other turn; a pawn climbs out a turn later unless a piece stands on it. *Sand Burst*: everything within 2 squares of him, marked 2 turns ahead, 2 damage.
  - **The Kraken:** it lives on `sea` tiles, the open water: nothing walks there, but shots fly over it (`stopsShot`), and both the sea and a monster are seen through any fog. After each pattern it dives and comes up at the next of its three `lairs`; bubbles show where. *Tentacles*: every other turn one rises under each of your two best pieces, 2 damage, 2 turns after the mark. *Tidal Wave*: two rows a turn, from the shore down, 1 damage; the two squares behind a rock stay dry. *Ink*: only a piece within 2 squares can hit it, while it lashes one half of the cloud and then the other for 1.
  - **How hard:** over 100 simulated games without skills, a simple player (one move ahead, some mistakes) wins 49% against the Mummy and 50% against the Kraken on Normal, and 77% and about 80% on Easy; a careful one who reads the marks 98 to 100%. Skipping every turn never wins, whatever the skills (`tests/easy.test.js`).
- **Pirates** (`pirates:true` on a stage; `js/utils/pirates.js`): Black's pieces wear pirate dress (`pirateArt`, only a picture: the rules see ordinary pieces), and each piece of the wave about to land has a boat with black sails on the sea in front of its square, one square nearer every turn, seen through the fog with the red landing mark. The landing itself is `waves`. Simulated over 100 games without skills, a simple player wins 51% on Normal and 70% on Easy, a careful one 85%; skipping, only making pawns or only running away never wins without skills.
- **Magpie, the enemy's hero** (2026-12-29, the user's request): the thief who emptied the crown, in the hood and cape Pip used to wear, in Black's colours (drawings `magpie`, `magpie-s`... in `pieces/pieces.js`; `heroArt` picks by colour). He is a black piece with the same `hero:{hp, shield, sword, captain}` on a level's `black` list, and every hero rule holds for him in the browser and in the engine. Both his stages use `winType:'destroy_hero'`: his fall wins it, whoever else is left. The scripted AI plays them (`enemy:'master'`, with no King and so no new pieces); it looks a turn ahead and his fall loses the game, so it never walks him into pieces that only wait, and skipping every turn never wins. It counts him as worth 3 to 6 Gold (`heroWorth` in `rl/scripted.js`); Pip still counts as a pawn, as when Chapter 4 was tuned. Tap Magpie and he answers, and the status line says what he can do. Simulated over 60 games, a simple player wins The Gold Thief 35% of the time with no skills and 42 to 58% with 20 to 24 points, and Magpie's Revenge 37% and 42 to 67%; on Easy 52 to 78% and 70 to 80%. A player who sees one reply ahead, with no skills at all, wins 83% and 63%, so both special stars can be won.
- **Obstacles and fog** (2026-12-29, the user's request): half of the stages that Chapters 2 to 4 had then have obstacles: Twin Forts, The Toll Road (a road between two walls), Two Roads (palms between the roads), The Helmet March (the way in narrows to three squares), The Sea Wall, The Tide and The Mirror Citadel. None stands on a goal, a mine, a spring, a wave's landing square or beside a King at the start. Chapter 1 has none of this. The stages with obstacles or fog were tuned again with simulated players who see only what a player sees: a simple one / a careful one, without skills, wins about 30–47% / 80–98% in Chapter 2's two fogged stages, 5–18% / 41–51% in Chapter 3's three, and 44–73% / 50–93% in Chapter 4; on Easy 50–77% / 83–98% in Chapters 2 and 3, and more in Chapter 4. Skipping every turn, or leaving one piece on the goal, won none of them, with up to 50 skill points. The Toll Road's purse went from 6 to 9 Gold for its walls and fog.
- **Chapter 2's Gold is fixed** (`spawnLimit`; the user, 2026-12-28): its last three stages used to grow by a sixth a turn. The starting Gold stayed the same; a simulated player who looks a few turns ahead, without skills, still won 72, 60 and 72 of 72 games (Coin by Coin, Twin Forts, The Toll Road), and a simple one 20, 10 and 22 of 24.
- **How hard, with and without skills** (2026-12-28, simulated: a simple player who doesn't look ahead / one who sees one reply ahead): Chapter 3 without skills is won 4–8% / 17–54% of the time, with 36–50 points spent mostly 20–60% / 65–100%. Its stages start with 1 to 3 Gold, a King and one pawn for that. Chapter 4: 8–33% / 38–71% without, 33–79% / mostly 75–100% with 58 points spent. Skipping every turn wins nothing in Chapters 2 to 4.

  | | Treasury | Army | Tactics | Hero |
  |---|---|---|---|---|
  | 2 | **Loose Change**: +½ Gold (+1 in Chapter 2, where it never grows) | **Thick Crown**: King +1 Health | **Lookout**: waves show 1 turn sooner | **Pip Joins** |
  | 4 | **Pocket Gold**: +½ Gold (+1 in Chapter 2) | **Sturdy Pawns**: starting pawns +1 Health | **Long View**: +5 turns on the limit | **Big Breakfast**: Pip +1 Health |
  | 4 | **Elixir Drop**: +1 Elixir | **Veterans**: other starting pieces +1 Health | **Swift Strip**: Bishops strip two helmets a turn | **Stout Boots**: Pip +1 Health |
  | 8 | **Royal Purse**: +2 Gold | **Royal Guard**: a Knight by the King | **Long Stride** | **Pip's Shield**: Pip +2 Health |
  | 10 | **Deep Mine** | **Health +1** for every piece but pawns and the King | **Sharp Lances**: Attack +1 for Knights and Bishops | **Pip's Sword**: Pip hits for 2 |
  | 12 | **Masonry** | **Royal Tower**: a Rook by the King | **Heavy Stones**: Attack +1 for Rooks, Queens, Guardians and Mages | **Captain Pip** |

  **The upgrades of the other games are here, and nowhere else in the campaign** (2026-12-28, the user: "so that user never upgrade in game"): Chapter 4 had the Upgrades panel for a day and lost it. Health and Attack +1 name whole lists of pieces here (`upgrades.w.healths`, `upgrades.w.attacks`, read by `upgradeFor`), not one kind each. Masonry works from the King's own chooser. Only the Mirror King of the last stage still researches (`enemyUpgrades`).

  A skill changes only what a level starts with: `withSkills` returns a copy of the level with more `gold`, `elixir` or `turnLimit`, `plus` health on pieces, a Knight, a Rook or Pip more, and `startUpgrades`, which `setupLevel` and the engine's `newGame` both read; the rules are untouched. Skills work **only on levels with a King of yours** (Chapters 2 to 4 and the bonus): with a little more Health, skipping every turn won five of Chapter 1's fights.
- **A pawn that moves by Delay** (`delay` on a wave; `campaignDelayAI`, `delayAI`): it orders a step toward your nearest piece each turn, so it lands and fires in the same turn, and holds its ground to fire once one is diagonally beside it. Its target square is drawn on the board, which no other enemy order is. Level 1's last wave is one of these, and the answer is an order of your own to a square diagonal to its target.
- A level's own pieces can wear a helmet (`fortified:true`).
- Whoever **started** the level with a King loses it by losing him — a level where only you have a King is not already won.
- You lose if all your pieces (or your King, on levels with Kings) are destroyed, **or if the level's turns run out**. The deadline is a rule, checked in `checkCampaignWin` (campaign.js) and mirrored in `campaignResult` (engine.js), so the engine ends a level exactly where the game does.
- A level can start White with Elixir (`elixir`, read by `setupLevel` and the engine's `newGame`): Twin Forts, Green Silence, Wren's Fire and The Last Wall each give exactly what their new piece costs, as the first Mirror Citadel gave 5, for a Mage and a Paladin (out of play, it keeps place 11). `spawnLimit` fixes the Gold for the whole level (**First Coins** and **The Mint** have 3), while `gold` only sets what White starts with, and it grows as in a game (**Coin by Coin** 3, **Twin Forts** 4, **The Toll Road** 6). The first Twin Forts, two rooks and no King, is out of play and keeps place 7.
- **Three stars**, shown before the level and scored after it (`levelStars` in campaign.js): winning at all, winning inside `par` (well inside the deadline), and the level's own challenge — lose no piece, keep your King untouched, or beat a tighter turn count (`CHALLENGES`). The counters behind them (`campaignLost`, `campaignKingHit`) are in state.js.
- **Easy and Normal** (2026-12-29, the user's request; `js/utils/easy.js`): each stage's briefing has an **Easy** and a **Normal** button; the last pick stays for the next stages (`semuncraft_campaign_easy`, this browser only). Normal is the stage as `CAMPAIGN_LEVELS` has it. Easy is a copy with what `EASY` changes (`campaignStage`), before the skills are added: a helmet more or 1 to 2 less Health on the enemy's pieces in Chapter 1, more Gold (and turns) and weaker enemies in Chapter 2, more Gold and smaller waves in Chapter 3, and in Chapter 4 more Gold for you, none for him at the start, and a King with 2 or 3 less Health. Easy opens the next stage like Normal does, gives **2 stars at most** (winning, and the second star's condition) and no special star; a stage keeps its best result. A stage lost on Normal offers *Try on Easy*. Stars are skill points, so by Chapter 3 an Easy player has 28 at most (42 on Normal). Simulated, a simple player who doesn't look ahead wins 35 to 80% of most Easy stages and one who sees a reply ahead mostly 75 to 100%; The Last Wall, whose Paladin those players can't aim, was measured with a third one (26 of 30, against 3 of 30 on Normal). Skipping every turn never wins, with any skills (`tests/easy.test.js`); on four Chapter 1 stages that took a tree or other starting squares.
- **The special star** (2026-12-28, the user's request; `js/utils/special-star.js`): a fourth, blue star for winning a stage with few skills: **none** learned in Chapter 2 and on the bonus stage, at most **10 points** of them in Chapter 3 and **20** in Chapter 4 (`special` on each chapter). Chapter 1's stages without a King have none, since skills do nothing there. It gives no skill point. What counts is the skills learned when the stage was started. It shows on the campaign's page, the briefing and the win card. On the account these stars travel among the tutorial's lessons (`special-12`), so the server needed no change, and Reset progress erases them too.
- **The ending** (2026-12-29, the user's request; `js/utils/ending.js`): the Victory card of the last stage on the path (`CAMPAIGN_PATH`) leads to a page of its own: the story's last talk (`ENDING`), congratulations with the stages and stars won, and a thank-you to the player.
- **Undo** (2026-12-29, the user's request; `js/utils/undo.js`): a button beside Restart on campaign stages takes back your last move and the enemy's answer, as often as you like, and a lost stage's card has one too. The whole game is copied at the start of each of your turns (`undoState`: a new global that a stage's rules use has to be added there; anything on a piece is copied with it). **A stage won with Undo gives two stars at most and no special star**, and so does **Map Cheat** switched on where the stage starts with it off (`mapCheatDefault:false`); where it starts on, it is free. The buttons say "max ★★" until used, Restart clears it, and Easy, which has two stars anyway, loses nothing (`campaignAssist`, `levelStars`).
- **The camp** (2026-12-29, the user's request; `js/utils/camp.js`): after a won stage, **Next Level** leads to the King's camp instead of straight into the next stage: two lines by the fire (`CAMPS`, by the stage just won, never naming the next one), the skill points to spend with a button to the skill tree, and on to the next briefing. The first camp of a chapter names it.
- **Back to the campaign** (2026-12-29): on a stage the panel's Menu button is **Campaign** and leads to the campaign's page (`goCampaign` in ui.js), as do the result cards; the logo still leads to the main menu.
- **The briefing card** (`showBriefing`) is a level's front page: where you are, two lines of dialogue, the objective with its deadline, and the three stars. Choosing a level opens it instead of starting at once, so a finished level can be read again without replaying it. Defeat says what went wrong ("Out of turns", "Your King has fallen").

### The story: The Hollow Crown

The King's Gold is stolen, so no new pawns can be minted — which is why the early levels have no spawning — and the Mirror Court, your own pieces in black, marches out of the wood. A small cast carries it (`SPEAKERS` in campaign.js, each drawn with its own piece art): the **King** (tired, practical), **Pip** the first pawn (eager, asks what the player is thinking), **Wren** the bishop (keeper of the Elixir spring) the **Mirror King** (your words, turned cold; he speaks when you lose) and **Magpie** (the thief who took the Gold; cheerful about it). A level shows at most two lines before it and one after.

---

## Playing It as a Phone App

The game installs as a home-screen app (a Progressive Web App): no App Store, no Apple account, and every commit reaches the phone by itself.

- **iPhone / iPad**: open https://chicago-wongdontrihan.github.io/SemunCraft/SemunCraft.html in **Safari**, tap **Share** (the square with an arrow), then **Add to Home Screen** (if there is an **Open as Web App** switch, leave it on), then **Add**. The SemunCraft icon opens the game full-screen, without Safari's bars.
- **Android**: open the same link in Chrome and choose **Install app** (or **Add to Home screen**) from the menu.
- **New players are shown how** (2026-12-29, the user's request; `js/utils/install.js`): opening the link inside a chat app (Slack, Messenger, WhatsApp, Instagram and others, told by the browser's user agent) shows a guide over the game: *Open in Safari* / *Open in Chrome*, or copying the link, since no page can install itself from there. In a phone's real browser a new player sees the steps for the home screen once, with a real **Install** button where Android's browser offers one. **Play here instead** is always there, and **Get the app** on the title screen opens it again. A link to a room, friend or replay is not used up inside the chat app: it is held until *Play here* or opened in the real browser, where such links go straight to their game without the guide. Some apps open links in Safari's own sheet, which looks just like Safari to a page, so those players get the Safari steps.
- **Updates**: the app loads the live site, so a new commit shows up the next time it is opened (GitHub Pages takes about a minute to publish, and a copy of the old page can linger for up to ten minutes). A game left open in the background checks when it comes back to the front, and every ten minutes, and offers **A new version of SemunCraft is ready → Reload** (`js/update.js`, which compares the `?v=` tag of the live page with its own).
- **Saved progress**: the installed app keeps its own storage, separate from Safari's, so campaign stars earned in the browser don't carry over.
- **Files**: `manifest.webmanifest` (name, start page, standalone display, colours, icons), the `<link rel="manifest">` / `apple-touch-icon` / `apple-mobile-web-app-*` tags in `SemunCraft.html` and `index.html`, and `icons/` — the White King and a pawn on a Forest board, drawn from the game's own pieces by `node img/make-app-icons.js` (it renders the PNGs with a headless Chrome or Edge). There is no service worker, so the game needs a connection; that is also what keeps every launch on the newest version.

---

## The Training Ground

A sandbox off the main menu (`js/training.js`). The board is either being **built** or being **played**,
and the palette says which — the two buttons at its top. Nothing ends here: when a king falls the log
says so and play carries on.

- **Edit**: a **tap** puts down whatever is in hand, a **drag carries the piece under it to any square**
  (the sandbox has no rules about where a piece may stand — and it carries the piece even with something
  else in hand, because a tap is how you place), and the **right button lifts** whatever is on a square —
  the unit first, the tile under it next. On an empty square a drag slides a zoomed-in board, as it does
  in a game.
- **Play**: every click is an ordinary game move again — move, merge, order, target, spawn.
- **The palette** takes the left panel's place, where the list of your units normally is, and reads at the same
  size as the Gold and Elixir counts above it. **Edit / Play** sits above everything — the Play button
  turns into **Pause** once the AI has a side, so a match can be stopped from wherever you are — and
  under it three tabs, **Units**, **Map** and **Play**, whose names the panel's header takes:
  - **Units**: a **White / Black** switch, every unit in the game (pawn, fortified pawn, knight,
    paladin, bishop, rook, guardian, siege, queen, mage, king) and a **Scarecrow**, **Default** — the
    line-up a normal game opens with, dealt onto whatever board is laid out — and **Clear units**.
    The **Scarecrow** is the sandbox's own target dummy, for trying the other units' attacks on: **5 HP**,
    on **neither side** (colour `n`, `NEUTRAL` in `js/constants.js`), so it comes out the same whichever
    colour is picked, it never moves, merges, takes an order or fires, and **both sides fire at it** —
    every "can this be hit" check asks whether a piece is anyone not of the attacker's side (`isFoe` in
    `js/constants.js` and `js/engine.js`). It takes every hit like any other piece — but the
    hit that would floor it stands it **straight back up at full health** instead (`standUp` in
    `js/constants.js` and `js/engine.js`, called wherever damage lands). Each hit floats up off it as a
    number, and the log says what it took, where that left it, and its running total (`scarecrowHit` in
    `js/combat.js`). A Paladin's lance strikes it for its full health without leaping in, since there is
    no cleared square to leap to.
  - **A side with nothing on the board skips its turn**: when the turn passes to a side with no units
    while the other side has some (the Scarecrow counts for neither), it goes straight back
    (`trainSideIdle` / `trainPassIdle` in `js/training.js`, from `trainAfterPass`, and on switching to
    **Play**), so a board of one colour plays turn after turn of that side. With both sides empty the
    turn passes as usual.
  - **Map**: the board's two sides on their own counters (**3 to 12 each way**; a new size lays out fresh
    ground with the two kings on it, since the pieces cannot follow it), the four **maps**, and the
    ground itself: the **Elixir spring**, the **gold mine** and the map's own tiles, the impassable ones
    carrying a no-entry mark.
  - **Play**: **AI White** and **AI Black**, **which AI** they are (Easy, Med, Hard — the same trained
    networks Single Player uses — or Bot, the engine's built-in one, which needs no download), how fast
    it plays (**Speed 1× to 8×**, off the same 700 ms beat an AI vs AI match keeps, and on a single timer
    so the turns cannot stack up), and the two purses: **Gold** and **Elixir** for the side in hand, with
    a **∞ Purses** switch that fills both and empties them again.

  An **eraser** and **Drop brush** sit at the foot of every tab. Pick something and tap a square, or drag
  it from the palette onto the board. A unit replaces whatever stands there, a tile is taken away by
  tapping it again, and only one king a side: placing another moves it.
- **Changing the map** changes only the look. Every unit keeps its square, the spring and the mine keep
  theirs, and each obstacle becomes that map's own kind: a tree turns into a palm, a dune, a sea rock.
  Anything the new map has no name for (the jungle's undergrowth, elsewhere) is cleared away, and its
  animals do not follow it. The music does, so the jungle's piphat starts as soon as the jungle does.
- **The AI can take a side** — or both, which plays a match out of the arrangement you built. Both the
  networks and the built-in bot play Black, so White's turn is handed to them on a board with the colours
  swapped; the move that comes back is played through the game's own handlers, exactly as a tap would be
  (`trainAiTurn`, which fetches `js/engine.js` and the chosen model on demand, and lets the built-in bot
  stand in while a network is still coming).
- **With one side yours and the fog on**, the board stays at **your** view while the AI takes its turn:
  `viewColor()` (js/state.js) is the side the AI has *not* taken, and the fog, the explored squares and
  the board's own marks all follow it rather than the side to move.
- **With both sides the AI's and the fog on**, the view follows whoever is to move (`viewColor()` falls
  through to `myColor()`, which is `turn` in training) — so a merge's own turn doesn't hand over, and the
  view with it, until its flash has actually finished playing (`MERGE_ANIM_MS` in js/constants.js; the
  same beat the `knightLJump` case, which keeps the turn, has no reason to wait for).
- **Both sides' resources** are on show here, as they are in an AI vs AI match — a game shows only your
  own. Each colour keeps its own Gold, its own turn count and its own spawn ledger (`turnsOf`,
  `spawnLedger` in `js/state.js`), so one king spawning does not empty the other's purse.
- **The window stays filled** whatever shape the board is: the panels keep the height the screen gives
  them, and a wide, shallow board sits in the middle of that rather than shrinking the whole UI into a
  strip (`resizeBoard` in `js/resize.js`).
- On a phone the palette wraps into the strip above the board rather than disappearing with the cards.
- The fog is lifted at the start (Map Cheat is on) — a sandbox with fog over it would hide its own
  experiment — and the ordinary panel, resources, merges, orders and auto-attacks all behave exactly as
  they do in a game, because it *is* the game with the AI taken out (`myColor` returns whichever side is
  to move, `endTurn` hands over the way it does in multiplayer, and the turn button says whose turn it
  is passing on).

---

## Multiplayer (PvP)

- **Any two devices, any networks** (2026-12-06): the players meet through the game's own **match server** (`server/`, a Cloudflare Worker) over an ordinary secure WebSocket, which phone networks and firewalls let through. It replaced PeerJS, whose direct browser-to-browser links (WebRTC through free public relays) failed between some networks and could only find rooms open on the same device.
- **The lobby** (`js/pvp.js`): **⚔ Find Match** pairs you with whoever else is searching (a timer counts while you wait; the one who waited plays White). **🔗 Invite a Friend** gets a 5-letter **game code** and a link to send (**📤 Send Link** opens the phone's share sheet; **📋 Copy** copies it); the friend opens the link, which joins at once, or types the code under **Have a code?**. The inviter's screen must stay open until the friend is in. Codes use letters and digits that can't be misread (no I, L, O, 0 or 1).
- **🏛 Open Rooms** (2026-12-06): the public rooms, so players can choose who to play. Each row is a room's **title**, with a **🔒** beside it if it needs a password or a **🔓** if anyone can join, then its host's name, map (a small picture of it, and its name) and how long they have waited, longest waiting first; the list updates by itself while the screen is open. **Play ›** on an open row joins that room; on a locked one it first asks for the password (a wrong one says so and lets you try again). If someone else got there first, or the host left, the list says so and stays open. A room comes off the list the moment its game starts, its host presses ✕ Back, or its host's page or line goes.
- **＋ Host a Room** (titles and passwords 2026-12-08) opens a form: a **Room title** already filled with an example to keep or type over ("Friendly match", "A duel at dawn"…; a title of your own is offered again next time), an optional **Password** (empty leaves the room open; the button's line says which), and the **Map**: the same tiles as Play vs AI (Random, Curated and your own My Maps; `js/utils/map-tiles.js`, 2026-12-28), remembered on this device. The guest is sent the board, so your own maps work too. **🏛 Open the Room** lists it until someone picks it; its screen shows the title, the room's code (so a friend can join it as an invite) and the password to pass on. ✕ Back there takes the room down and returns to the form as you left it. Titles keep letters, numbers, spaces and `. _ ' - ! ? , & # : ( ) +`, at most 24 characters; passwords are at most 16 characters, spaces at either end dropped. Typing the code of a locked room asks for its password too.
- **The waiting room** (2026-12-29, the user's request, after StarCraft 2's; `js/utils/waiting-room.js`, `server/utils/waiting-room.js`): a hosted room and an invite both open as a waiting room. It shows the title, map, timer and code (**Send link** / **Copy**), a **White** and a **Black** seat, and the **Observers**, at most 12 people in all. The first to come sit down, later ones observe, and anyone may move to an open seat or to the observers, the host too. The host's **⚔ Start Match** works once both seats are taken; White's page deals the room's map, whoever hosts. If the host leaves before that, the room closes. Find Match still starts at once.
- **Observing** (2026-12-29): the room stays on Open Rooms while it is played (**playing now · Observe ›**), and whoever joins then, there or by its code, observes. An observer sees the whole board without fog, both sides' units, Gold and Elixir and the turn timer, and can press nothing in the game; the board changes as each turn ends. Observers may come and go without the players noticing; a rematch is shown to them too, and when a player leaves the match ends for everyone. The Room keeps each side's last board (until the match ends) to show an observer who comes late, and passes nothing an observer sends on to the players. With a match server from before waiting rooms, rooms start by themselves when the second player comes.
- **Your name** (top of the lobby, kept on this device; a random "Player 123" until changed): what Open Rooms shows for you and what your opponent sees, whichever way you met. During a match the status line names the opponent ("You play White vs Alice", "Alice's turn…", "Alice left the game"). Names keep letters, numbers, spaces and `. _ ' -`, at most 16 characters; the server tidies them the same way.
- **Sign in with Google** (2026-12-08; optional, guests still play): under the name box, through Firebase Authentication (`js/account.js`). A signed-in player chooses a player name once (prefilled with their guest name, or their Google first name if that was still "Player 123"); it is theirs alone, since no two accounts may share a name, whatever the case, spaces or `. _ ' -`, and it follows them to every device they sign in on. Names of 2+ characters, not starting "Guest" and not "Player". **Change ID**, **Sign out** and **Delete account** (Google asks to confirm; the server forgets the name and Firebase the account) sit under it, with a link to the **Privacy** page (`privacy.html`). Opponents and Open Rooms show an account's name with **✓** and a guest's with **(guest)** ("You play White vs Carol (guest)", "Alice ✓ · 🌲 Forest"), so a guest can type any name but can't pass for an account. On a first visit the title screen asks once, before any game: **Sign in with Google** or **Play as a guest** (`acctWelcome`; the account box borrows the lobby's account row). After that the line under the main menu (**Playing as a guest · Sign in**, or your name) opens the same box, and **Settings** shows who you are with **Sign out** or **Sign in**. Firebase's code loads from Google only when sign-in is offered (or at the start, for a player signed in last time); offline or blocked, everyone plays as a guest. `FIREBASE_CONFIG` in `js/account.js` holds the Firebase web app's config (public identifiers); while it is `null` the sign-in row is hidden.
- **ID and icon** (2026-12-28, the user's request; `js/utils/player-icons.js`): a signed-in player's unique name is their **ID**, and the menus call it that. **Pick an icon** in the account box and the lobby offers a fixed pool: the game's twelve pieces (the helmet pawn and Pip among them), each in White and Black, or **None**. The icon shows beside the ID in the menus, on Open Rooms, on friends' lists and invites, and in the turn banner of an online match while it is that player's turn; a player with none shows only their ID, and guests have none. The server keeps the choice (`POST /me/icon`, the `icon` column) and takes only the pool's (`PLAYER_ICONS` in `server/utils/protocol.js`, the same list as the page's). With a match server from before icons the button is hidden.
- **Progress on the account** (2026-12-27; `js/utils/progress.js`, `server/utils/progress.js`): while signed in, campaign stars and tutorial lessons are kept on the account too. The device sends what it has (`POST /me/progress`) on signing in, whenever something is earned, and on coming back to the page or online; the server keeps the best stars and every lesson and sends back the whole, so nothing earned on any device is lost. The skill tree's picks go along (2026-12-28): the newest choice stands (`skillsAt`). A guest's progress joins the first account signed in on that browser. When a different account signs in there, its own progress is shown and the first one's is put aside for its owner.
- **Reset progress** (2026-12-28; Settings, `resetAsk` in `js/ui.js`): asks once more, then erases the campaign stars, skill picks and passed lessons: a guest's in this browser, an account's on every device. The account counts its resets, and progress a device sends from before the last one is left out, or the best-of-both rule would bring it back. If the server can't be reached, nothing is erased.
- **👥 Friends** (2026-12-27; `js/utils/friends.js`, for signed-in players, hidden with sign-in): **Add** asks a player by their ID, or **🔗 Share my friend link** sends a link (`?friend=NAME`) that opens the screen with your name filled in. They **Accept** or **Decline**; only then are you on each other's lists, which follow the accounts to every device. The list shows who is online, in a match or offline. **Invite** asks a friend who is online: "Ana invites you to play · Join / Not now" pops up over whatever they have open, and says so if joining would end their game. A friend who is offline gets **Send link**, the usual invite link. There are no phone notifications: an invite pops up only while the friend has the game open. ✕ removes a friend from both lists; someone declined can't ask again for a week, though the one who declined may ask them. At most 100 friends and 50 open requests each way. Pressed before sign-in is finished, Friends shows the missing step (sign in, or save an ID) and opens by itself once it is done (`frWanted`).
  - On the server the **Players** object also keeps the friendships (`server/utils/friends.js`), by account ID, so a new name changes nothing. Pages see only names. Each signed-in page keeps a line open to it (`/me/live`): the line itself is what "online" means, and requests, the list and invites travel on it. An invite carries an ordinary room's code. A player signed in last time is signed in again as the page opens (`acctResume`), so friends can see and invite them without the lobby being opened.
- **The server** only seats the two players and passes their messages along: a **Matchmaker** Durable Object pairs the Find Match players and names a room; each game is a **Room** Durable Object, named by its code, that tells both players `start` (with the other's name) once both are in and tells one when the other leaves; one **RoomList** Durable Object holds Open Rooms; one **Players** Durable Object holds signed-in players' names (a SQLite table: Firebase account ID, name, a unique name key, when made and renamed; no email) and their friendships. A signed-in page sends its Firebase ID token with each WebSocket as a protocol (`auth.<token>` beside `semuncraft`, so it stays out of the address); the Worker checks it against Google's published keys (RS256, this Firebase project, not expired; `server/utils/auth.js`), then tells the room the account's name and that it is one (`&acct=1`), whatever the page typed. The account's own requests (`GET /me`, `POST /me/name`, `POST /me/delete`) are plain HTTP with the token as a Bearer header. `FIREBASE_PROJECT_ID` in `wrangler.toml` is the project whose tokens count; under `wrangler dev`, `server/.dev.vars` swaps in a test project and a test key (`tests/fixtures/auth-test-key.json`) that the tests sign tokens with, trusted for that test project only. A hosted room's password goes only to its Room, which keeps a SHA-256 hash of it (with the room's code) on the host's seat and turns away a guest whose password doesn't match (`password`, with `wrong` once they gave one) without telling the host; the list only knows whether a room is locked. A host's room is listed by a second line the host's page keeps open to it (`/rooms/host`), not written down anywhere, so a listing can't outlive its host. It keeps no game state but a waiting room's last boards (for observers), so there is no reconnecting: a player who leaves, closes the page or loses the line ends the match, and the other gets **You Win!** with "Your opponent left the game" (or **Disconnected**, if it was their own line) and a **⚡ New Match** button. The page pings every 25 seconds so mobile networks keep the line open. Only the game's pages may connect (the GitHub Pages site, a local preview, the file opened from disk). Deploy with `wrangler deploy` in `server/`; `tests/match-server.test.js` checks a local (`wrangler dev`) or the deployed server, and `?server=ws://127.0.0.1:8787` on the page's link points the game at a local one.
- Host plays White and deals the board (pieces, terrain and theme, on the map picked in Host a Room's form or behind the lobby's **🗺 Your map** button, which Find Match and invites use); guest plays Black.
- Each turn, the player acts, that player's pieces auto-attack (excluding the piece that moved or healed), and then the game state is sent to the opponent. Each side fires once per round.
- **The turn timer** (2026-12-28; `js/utils/turn-clock.js`, `server/utils/turn-clock.js`): each turn has a limit, **45 seconds** in Find Match; whoever hosts a room or an invite picks **Off, 45 s or 90 s** (remembered on the device, shown on Open Rooms). The countdown is in the turn banner on both screens, red with a tick for your last 10 seconds, and stops while a played turn's shots are shown. When it runs out the turn is **skipped**, so the pieces still fire; **three in a row lose the game**, and a turn played in time clears the count. The Room keeps the time (its alarm, 1.5 s of grace for the line) and tells the pages; the page whose turn it is plays the skip, and one that has gone to sleep misses turns until it loses. A page too old to know the clock (`&clock=1`) plays without one. Only online games are timed.
- Fog of war applies to both players.
- **Play On** (on the game-over card of a plain game — not a campaign level, a PvP match or AI vs AI): the game is decided, but the board is still there. It hands the turn back to White and the pieces fight on without the king that fell; nothing else ends a plain game, so it runs until the other king goes too, and then you can play on again (`keepPlaying` in `js/game.js`). With no king of your own, Spawn is greyed out.
- **Rematch** deals a new board from the host; a guest's Rematch asks the host for one. Going back to the menu ends the match.

---

## Audio

- **Medieval BGM** (`js/music.js`): each map theme has its own dance tune in a medieval mode -- a lively D Dorian estampie (forest), a slow E Phrygian lament (desert) and a lilting 6/8 A Aeolian carol (ocean) — the jungle plays something else entirely (below). A small synthesized band plays it: recorder, shawm, fiddle and harp take turns on the melody over lute chords or harp arpeggios, a bass, a drone and bells, with a pop drum beat: kick, a snare backbeat and hi-hats (on the beat in the quieter section, every eighth note in the fuller one), tom fills at section ends and crash cymbals on section starts. The dance's two sections trade instruments each time the tune repeats, and repeats add ornaments and a second voice a fifth below. No audio files needed.
- **SFX**: All sound effects are synthesized in real-time (move, attack, hit, heal, win, lose, etc.).
- **Piece voices** (`PIECE_VOICES` in `js/audio.js`): every piece type has its own voice, heard when one arrives (a spawned pawn, a merged piece, the rooks of an unsieged tower) and, sinking, when one falls: a squeaky pip for the pawn, hoofbeats and a whinny for the knight, chapel bells for the bishop, a stone thud and a low horn for the rook, a trumpet fanfare for the queen, a deep horn over a drum for the king and iron clanks with a cannon boom for the siege tower. Both sides' pieces use them, and every heal (a bishop's drop, a locked heal at the end of the turn, Black's heals) plays a warm, rising healing chime.
- **The pieces speak** (2026-12-28, the user: "when user clicks it, it speaks shortly with their voice, just like starcraft"; `js/utils/voices.js`): selecting a piece of yours has it answer with a short line. Every kind has its own lines, pitch, pace and opening sound (`PIECE_LINES`): the fortified pawn, the King with Masonry and Pip too. The words are spoken by the device's own English voices (`speechSynthesis`), so they sound a little different from one device to the next; a device with none, or a browser that drops the line, gets a babble of vowels at the piece's pitch instead (`babble`). A piece never says the same line twice running, the piece clicked last cuts off the one before, and after 4 answers in a row from one piece it gets cross. The SFX volume rules it, and at 0 nobody speaks. Only your own pieces speak, on a click, not on a drag.
- **The music starts with the app** (`bgmAutoStart` in `js/audio.js`, called on load): it plays over the title screen, not from the first game, with **a march of its own** (`MEDIEVAL_TUNES.title`, 2026-12-29, the user's request; also in the menus and the camp between two stages), and a stage or game fades over to its map's tune (`bgmTheme`, `bgmSwitch`). A browser only lets sound out after the page has been touched — always so on a phone — so when the audio is held back it starts on the first touch, click or key anywhere, the title screen's own buttons included; notes scheduled meanwhile wait silently, because a held context's clock doesn't run. Coming back to the app resumes the tune, since a phone suspends audio in the background.
- **The jungle’s piphat** (`thaiPhrase`, `THAI` in `js/music.js`): the jungle left the band for a Thai ensemble. Its tuning is **seven equal steps to the octave**, as Thai instruments are tuned, so every degree falls between the Western ones — that, more than the notes, is what makes it sound Thai (`tuning:'equal7'`). A **khong wong** gong circle carries the melody a note to the beat, a **ranat ek** runs above it on hardwood bars in octaves and neighbours, a **pi nai** reed holds a line over every fourth beat, the **ching** keeps time (ringing on the weak beats, damped on the strong), and **klong** drums play the cycle under it. There is no drone and no harmony: `bgmSetDrone` fades the hurdy-gurdy out for this map and back in for the others.
- Volume controls for BGM and SFX are available in the settings modal.

---

## Tutorial

**Learn to Play** (rebuilt 2026-12-06, `js/tutorial.js`): six Basic lessons and five Advanced ones, each on a small board of its own. A lesson is written as data in the shape of a campaign level and laid out by the campaign's own loader (`setupLevel` in `js/campaign.js`), so it plays on the game's real rules. Most lessons have a few guided steps, each finished by something the player does, and end in a **check**: a small puzzle with a turn limit that only the lesson's rule solves. Failing a check restarts it with a hint. Black is scripted (`tutBlackTurn`): its pieces hold and fire, walk at the nearest piece of yours, or march on your King, one piece a turn. A **dummy** is a target that never fires. In the Delayed orders and Siege Tower stages a pawn **paces** to and fro at the back (`tutPace`, about 1.6 s a turn, 2026-12-28), so the enemy's turn can be seen passing before an ordered piece moves. A stage with an `intro` explains itself in a box first.

| | Lesson | Board | It teaches | Check |
|---|---|---|---|---|
| 1 | One move, then everyone fires | 5x5 | auto-fire, 1 damage a shot; a piece that moved holds its shot; drag-to-aim and right-click aim | **The Duel**: a pawn hits only diagonally; let the hunting pawn step into reach first |
| 2 | The King and Gold | 5x6 | spawning (1 Gold), a pawn's 2-square first move, Gold +1/6 a turn, winning by the King | **Three shots**: two pawns and your own King between them kill a 3-HP King in one volley, before he hits any of them (a hit on your King loses since 2026-12-28; skipping won before) |
| 3 | Merging | 6x6, 5x5 | Knight (L, jumps), Bishop (L-merge costs no turn, heal, mana), Queen (heal-or-merge chooser; shoots over trees) | **Three shapes**: three targets, one move per piece |
| 4 | Helmets and Rooks | 6x6 | Fortify (1 Gold, 3 HP, mending), helmet + plain pawn = Rook, the Rook's shot through pieces | **Behind the wall**: aim the Rook past a pawn line at a Bishop |
| 5 | Fog | 7x7 | sight 2, unseen/veiled squares, spotting for a shooter, Scry | **Find them**: two hidden pawns |
| 6 | Mines and Springs | 7x7 | mine income, spring +0.5 Elixir, cap 3 and refill, the Elixir prices | **Buy a Siege**: start with 0.5 Elixir (2026-12-28), take one turn on the spring for the other half, merge Rooks into a Siege Tower, shell three targets |
| A1 | Delayed orders | 6x6, 5x5 | Delay, one order a turn, landing at the start of the turn, holding fire on the moving turn | **The Duel, reversed**: order in to beat a guard |
| A2 | Stripping helmets | 6x6, 7x7 | Strip happening by itself at the end of the turn (1 mana, within 2) | **The helmet march**: walk the Bishop over from the far corner, then shoot three marching helmets, stripped one a turn, before one hits the King (the Bishop started beside him until 2026-12-28, and skipping won) |
| A3 | Siege and Guardian | 7x7 | Siege range and splash, its order-only roll, unsiege; the Guardian's reach, marked on a board of scarecrows (a straight shot runs on through the line, a Knight's-jump shot hits one) | **Guardian**: one straight shot through three targets |
| A4 | Paladin and Mage | 7x7 | the lance (fires only when aimed, always kills, leaps), the Mage's fire lines, then its reach marked on a board of scarecrows (a hit burns a whole line) | **Meteor**: one meteor, and the pawn walked out from under it |
| A5 | Upgrades | 7x7, 6x6 | researching Attack +1 for Knights from the panel (3 Gold, the whole turn, one at a time, the countdown; `upgradePick` holds the pick to the Knight), then Masonry, Deep Mine (hold a mine and watch it pay double), Long Stride (a Rook crosses the board where a pawn lights it) and Health +1 for Bishops, each already researched (`has`) on a board to try it | **The right upgrade**: two Rooks of 4 HP in 7 turns with one Knight to shoot them, which only Attack +1 for Knights does |

The two **reach** stages use the training ground's **Scarecrow** (`board.scarecrows`; the Guardian's stage has them on the top four rows only since 2026-12-28, starts from a Rook and a Knight to merge at the bottom, and asks for a shot at the farthest one in reach): one on every free square, belonging to neither side, never falling, showing each hit it takes. The piece stands in the middle, where its whole range fits on the board, and every square it can hit is tinted (`tutReachAt`, read by `render`). It fires once a turn at one target, so the marks show the whole range at once and a shot or two shows how a line is hit. `fireRange` (`js/movement.js`) is the one list of where each piece can fire: `computeActions` picks its target from it, and right-click aiming marks it (until 2026-12-06, aiming a Knight, Paladin, Guardian or Siege marked the 8 squares around it instead).

The title screen's gold **📖 Learn to Play** (first visit) and the small **📖 Tutorial** (after it) both open a choice of **Basic** or **Advanced** (`tutShowMenu`), each with its count of lessons passed (`semuncraft-tutorial-passed`); picking one opens its lesson list (`tutShowList`), and **↺ Back** goes up a step. The card's **☰ Lessons** opens the list of the half being played. When a stage is cleared, a **box asks what is next** (2026-12-28; `tutShowResult`): **Next stage** (or the next lesson), **↺ Restart** or **☰ Main menu**, with the stage's closing words; its ✕ leaves the finished board to look at. A **failed** stage opens the same box with the reason and the hint, to **Try again** or go to the main menu. A skipped stage doesn't ask. After Basic lesson 6 it and the card offer two ways on: **Advanced lessons** (the first of them starts) and **▶ Campaign** (the next level's briefing). The card has **↺ Restart**, **☰ Lessons** and **✕ Leave**; a button pressed while a turn is still being played out acts once the turn has finished. On a desktop the card lies over the left panel; on a phone held upright it sits under the buttons, the board giving it room and the tools a lesson does not use put away (until 2026-12-27 it covered Skip turn). A check's turn limit is kept off the level and read once White's volley is over (`tutJudge`). It was built that way while the campaign's win check still stopped a last turn's volley at its first kill, which a kill no longer does (`checkCampaignWin(true)`, 2026-12-06).

---

## UI Layout

- **Main menu** (2026-12-05; `renderIntroMenu` in `js/ui.js`): in order of importance. One **gold button** for what to do next — **📖 Learn to Play** on a first visit, until the tutorial has been ended any way (`semuncraft-tutorial-done` in `localStorage`; someone with a won campaign level or a match against the AI already played counts as not new either), then **▶ Start / Continue Campaign** with the next level's number and name under it, opening the **campaign page** (`openCampaign` in `js/utils/chapters.js`; the user's request, 2026-12-28): stars and stages won so far, the Skill Tree, and the stages, laid out like Diablo 2's waypoint window with the four chapters as tabs across the top and the next stage marked, and once every level is won **🏰 Campaign** with the stars so far. Under it the ways to play — **🏰 Campaign** (first visit only, while the gold button is the tutorial), **⚔ Play vs AI**, **⚡ Multiplayer** — and the tools in a small row at the bottom: **📖 Tutorial** (once played), **🛠 Training**, **🤖 AI vs AI**. There is **no map theme on the title screen**: each mode picks its ground where its map is — Play vs AI's map list, the Multiplayer lobby's own **Your map, when you play White** row (`pvpSelectTheme` in `js/pvp.js`; a guest plays on the host's), AI vs AI's theme button, Training's Map tab; the campaign and the tutorial bring their own. The old menu (six equal buttons and a Map Theme row) is kept on the git branch `old-menu`. The **SemunCraft** logo goes back to this menu from anywhere (`logoHome` in `js/ui.js`): in a game, over a pop-up such as Settings or the end-of-game screen, and on the title screen, where it closes whatever menu is open. Every menu box has a **✕** at its top right (`MENUS` in `js/ui.js`) that closes it outright, where **↺ Back** goes up one step.
- **Play vs AI** (`js/game.js`): the **opponent** first, in two ladders side by side, each weakest at the top — **Difficulty** (🌿 Easy, ⚔ Medium, 🔥 Hard, 👑 Master) and **Challengers**, networks that each play a style of their own (✂ Strip, 🧠 Trained, 🛡️ Guardians, ⚡ Rush, ordered by their games against Master and each other) — with a line on the one picked always on screen under them (`SP_OPPONENTS`). Then the **map**, then **▶ Start Game**. The match started last (opponent and map) is set up again next visit (`semuncraft-quick-match`); a saved map since deleted falls back to Random Forest.
- **Campaign menu**: the level list is sized from the same `--tw` (title width) the main menu uses, so its names, numbers and stars scale with the screen and read at the menu’s size rather than at a fixed 10–13px.
- **Title screen**: the SemunCraft title over a war scene drawn from the game's own pieces, including the combined-unit designs (Guardian, Paladin, Mage) and cannons: *Battle Lines* on wide screens (two armies on a rolling checkerboard field, each king on its castle roof) and *The Clash* on tall ones (the armies meeting with spears, cannonballs and smoke). The scenes are `img/title-wide.svg` and `img/title-tall.svg`, drawn by `node img/make-title-wallpapers.js`. The menu sits on a translucent card and scales with the screen.
- **Design** (the `--leather-*`, `--gold*`, `--parch*` and `--btn-*` tokens at the top of `SemunCraft.html`): everything outside the board is one system — leather panels in the map's own colour behind a gold frame, section headers on gold ribbons with a notched foot, bevelled plaque buttons (solid gold for the main one on a panel), and sunken boxes for anything that shows a value. A map theme only re-sets the tokens, so the panels, bars, buttons, popups, the settings card, the tutorial card and the overlays all follow it. Button icons are drawn in one line style in `UI_ICONS` (`js/ui.js`) and requested with `data-icon`, so no button falls back to an emoji.
- **Font**: all UI text uses Lilita One (`fonts/LilitaOne.woff2`, SIL Open Font License in `fonts/OFL.txt`) through the `--ui-font` variable; room/peer IDs and the API key field stay monospace so similar characters stay distinct.
- **Top bar**: Game title, the large **turn banner** in the middle (`syncTurnBanner` in `js/ui.js`: gold "Your turn", red "Enemy's turn" or "Opponent's turn" online, White's / Black's turn in Training and AI vs AI; with the turns played so far after it; on a phone it shares the first row with the logo), status text, and ⚙ Settings (account, volumes, optional Anthropic API key).
- **Left panel**: In a campaign stage, its objective first (and its turn limit, if it has one; `renderStageGoal` in `js/utils/chapters.js`), all stage long. The Gold and Elixir counters and paginated unit reference cards (in the training ground the cards give way to the unit palette) (the fortified pawn has a card of its own). The counters are measured after every render (`fitResources` in `js/ui.js`): the panel first takes any width the board isn't using, then the line shrinks a step at a time, and the names go before a number could ever be cut.
- **Resources** (`renderResources` in `js/ui.js`): **Gold** is what the King spends to spawn pawns and what fortifying costs (8 to start, a sixth a turn, a sixth more while a pawn holds the mine, 1 each, so the count is often a fraction), and **Elixir** is what a pawn draws from a spring — a bishop’s mana is its own heal charge, not this. On desktop each resource has **a line of its own** — icon, name, count, and for Gold this turn’s income (+0.17, lit gold and higher for every mine held), and for Elixir the springs held — and AI vs AI shows White and Black in two columns. On a phone the two sit side by side in the strip above the board, which stays one line.
- **Center**: The game board with HP pips, bishop mana pips, coordinate labels, and pan arrows when zoomed in (the board can also be dragged to slide it).
- **Right panel**: **Menu | Settings** at the top (Menu, like the logo, asks **Leave this game?** first while a game against the AI, a campaign level or an online match is being played: `leaveToMenu` in `js/ui.js`; in a campaign level a **Restart** button joins them and starts the level over at once, on your own turn: `restartLevel`; the move hint used to be here — Settings opens the audio card, so a game needs no ⚙ button of its own; the fixed one stays on the title screen), then the **Delay** counter — a block one and a half columns wide and two rows tall, pressed often when it's up — then the action buttons, then Map View (minimap, zoom, Map Cheat). **The rest of the panel holds only what the piece in hand can do** (`syncPieceButtons` in `js/ui.js`, called from every render): **Spawn** only while the King is up, **Fortify** only for a plain pawn, the piece’s own action (**Scry (2)** for a bishop, **Meteor** for a Mage) only when it has one, **Delay** only for a pawn (`canDelay`, the same condition the on-board chooser uses), **Cancel** only while a Scry, Strip, Meteor or target lock is waiting for its target (`cancelSkill` in `js/actions.js`, Esc too: nothing is spent and the piece stays in hand), **Merge** while a merge is ready, and the turn button (**Skip turn**, or **End White's turn** in the training ground) always. Nothing is shown greyed out for a piece it does not belong to. AI vs AI swaps the player’s buttons for Pause, Speed and New Match.
- **Bottom bar**: Game log and an AI "thinking" indicator dot. The log, the flashes, the sounds and the sliding pieces tell an enemy's action only where you can see it (`squareSeen` in `js/state.js`, `netAiDescribe` in `js/netai.js`); otherwise the log says "Black acts out of sight". Online, only the fighting's lines are sent to the other player (`sharedLog`).
- **One action a turn**: from the moment an action is given until the turn passes, volleys included, the board and buttons take no input (`lockTurn` in `js/state.js`).
- **Mobile**: In portrait, the resource counters become a strip above the board, kept to one line (two in AI vs AI would push the board down; AI vs AI's own White/Black AI picker is the one row it adds under the strip), and the status line is clipped to one line for the same reason and the buttons wrap into finger-sized rows below it (unit cards, minimap and hint are hidden). The status line wraps, and the board keeps its full size when zoomed in: the pan arrows are hidden (drag the board instead) and the small map in the button strip below shows where the view is. A double tap never zooms the page (the board has its own pinch zoom). On short landscape screens the side panels shrink and the layout is centered. Touch devices get touch wording (tap a siege tower twice instead of right-clicking).

### Replays

(2026-12-28, the user's request.) Every regular game (Play vs AI and Multiplayer) is saved on the device when it ends. The result card has **Watch replay**, **Keep replay** and **Share replay**, and **🎞 Replays** on the title screen lists them: the latest **50** by themselves, and up to **100** marked ☆ to keep, which stay until deleted. A game left half way is not saved.

- **What is recorded** (`js/utils/replay-record.js`): not the moves but the whole board as each change left it, both sides', only the differences, with the shots of each volley, Gold, Elixir and upgrades. So a replay plays the same after a rule changes. `render()` calls `replayCapture`. Online each page knows only its own Gold and sees the other's turn only as it ended, so the mover's frames travel with the board (`rp` in `broadcastState`), and both players get the same replay. An older page sends none; that side's turns are then one step each.
- **Watching** (`js/utils/replay-view.js`): `gameMode` is `'replay'` and the recorded boards are put on the real one, without fog. Play, step, a slider, three speeds. Leaving puts back everything as it was, so the result card is still there; an online opponent's rematch closes the replay.
- **Sharing**: a link that carries the whole packed game after its `#` (about 2,000 to 5,000 letters), or a file, opened with Replays → Open a file. No server is needed and nobody has to sign in. Whatever comes in is rebuilt by `replayCheck` from only what belongs in a replay.
- **With the match server** (`server/utils/replays.js`): signed-in players get a short link (`?replay=CODE`) and can send a replay straight to a friend, who finds it under Replays → From friends. The page shows this only when the server's friends list says it holds `replays`, which it does since 2026-12-29. The newest 100 shared per player are held; deleting the account deletes them.
- `tests/replays.test.js` plays games against the AI and online and holds the replay against what was on screen.

### Encyclopedia

**Settings → Encyclopedia** (2026-12-28, the user's request; `js/utils/encyclopedia.js`) explains every piece, upgrade, skill and rule of the board, a tab for each. Each piece has a little board of the squares it moves to and attacks, asked of the movement code itself (`encyReach`). HP and prices come from the constants, upgrades from `UPGRADES` / `UPGRADE_TEXT` and skills from `SKILL_TREE`, so only the words about pieces and rules are written there: **change them when a rule changes**. `tests/encyclopedia.test.js` checks that no piece is missing and that the recipes and Elixir costs are the game's own.

### Controls

- Drag a piece onto a highlighted tile. On touch screens you can also tap a piece, then tap a tile.
- **The King with Masonry looks it** (2026-12-28, the user's request; `king-m` in `pieces/pieces.js`, chosen by `typeArt`): a battlement crown, a little tower on each shoulder, and a gold hem and medal. Both sides' Kings, researched or from the skill tree.
- Click the King, then an adjacent tile, to spawn. The King opens an on-board **Spawn / Move** chooser. With Masonry ready, Spawn (there or in the panel) swaps it for **Pawn (1) / Knight (3) / Rook (4) / Cancel** (2026-12-28).
- Dropping (or tapping) a bishop onto one of your knights asks **Heal** or **Merge → Queen** (onto a rook, with the Elixir: **Merge → Mage (2 Elixir)**) on the same kind of on-board chooser (`showDropChoice` in `js/actions.js`); a tap anywhere else puts it away.
- Tapping one of your pawns or bishops opens the same kind of chooser for it: **Fortify (1 Gold)** while it is a plain pawn, **Scry (2 mana)** for a bishop (`syncPieceChooser` in `js/actions.js`). It sits past the piece’s reach (a pawn’s 3x3, a bishop’s 5x5) on its own side of the board, so it never covers a square the piece can act on. The side panel’s buttons follow every tap too (`syncPieceButtons`, called from `render`).
- **Delay**: with a pawn in hand, press **Delay** so it reads 1, then move the pawn as usual.
  A Mage's **Meteor** button sits above the Mage's head the same way (2026-12-28), dimmed with its mana count until it has 2.
  The same button sits on the pawn's own square, above its head (`syncDelayChip`; on a phone's small squares a clock and the number alone, across the top half of the square, with the pawn drawn a little smaller below), so
  it need not be reached for across the panel — the move is written down instead of made, and your turn is still yours until the order budget runs out. Pressing it again turns it off (`bumpDelay`, `placeOrder` in `js/actions.js`).
- Select 2-3 pawns/knights (click them, or drag a box over them from an empty tile) and drag one to move them together.
- Right-click a piece, then click a target, to lock a target. Right-click (or tap twice) a Siege Tower to un-siege.
- **Esc** clears the current selection.

---

## Project Structure

The codebase is split into functional files for maintainability. All JS files use classic `<script>` tags (no ES modules), so it works via `file://` with a double-click.

```
SemunCraft/
  SemunCraft.html       -- Entry point: HTML structure, CSS, loads all scripts
  index.html            -- the site root: opens SemunCraft.html
  privacy.html          -- what the game keeps about players (Sign in with Google)
  manifest.webmanifest  -- makes the game installable on a phone's home screen
  icons/                -- the app icons (SVG sources and PNGs), from img/make-app-icons.js
  SemunCraft_Explained.md
  arXiv/
    SemunCraft_old.html -- Original single-file version (untracked backup)
  pieces/               -- Piece artwork, one set per map theme
    pieces.js           -- pieceSVG(): piece silhouettes, team colours with per-type tints,
                           outline/halo, faces
    forest.js           -- forest colours and ground (grass, flower)
    jungle.js           -- jungle colours and ground (monstera leaf, hibiscus)
    desert.js           -- desert colours and ground (sand, cactus)
    ocean.js            -- ocean colours and ground (ripples, bubbles)
    preview.html        -- gallery of every set plus a solid-silhouette check
  js/
    constants.js        -- Board dimensions (COLS/ROWS, 9x9 by default), coordinate helpers
                           (idx, ROW, COL, adj8, kJumps), range functions, piece glyphs & stats
    state.js            -- Global state: game state (pieces, turn, over), spawn quotas, drag
                           state, viewport, fog of war, campaign, PvP and AI state, piece cards
    audio.js            -- Web Audio API: audio context, all SFX (spawn, attack, merge,
                           heal, etc.), volume controls
    music.js            -- Medieval background music: per-theme tunes played by a synthesized
                           band (recorder, shawm, fiddle, harp, lute, bass, drone, bells)
                           over a drum groove (startBgm, stopBgm)
    utils/chess-moves.js -- pieces moving as in chess on a chessMoves level, and Black's AI there
    movement.js         -- isTileBlocked(), getDragDests() (valid moves/merges/attacks/heals
                           per piece), BFS pathfinding (stepToward, getPath), queenRange()
    themes.js           -- THEMES object (forest/jungle/desert/ocean tile types, colors, animals),
                           generateMap()
    scenery.js          -- tileArt(): the sticker drawn on each board tile (scenery on free
                           tiles, a full drawing on impassable ones)
    render.js           -- render() (rebuilds the visible board DOM: fog, action guide, highlights),
                           sqElAt(), flashSq(), spawnFlash(), mergeFlash()
    combat.js           -- sqCenter(), attack animations (emoji projectiles, the pawn's
                           sword swing, SVG cannonball), computeActions() (auto-targeting),
                           executeActions(), applyActions(), showDeath()
    animals.js          -- Neutral animal system: startAnimalLoop(),
                           updateAnimals() (roaming, biting, pushing pieces),
                           renderAnimalOverlay(), mummy SVG builder
    actions.js          -- Player action execution: executeDrop() (move/merge/attack/heal/
                           group move), handleClick() (king spawn, selection, tap-to-move),
                           doSpawn(), doMergeAll(), doSkip(), animatePieceMove(),
                           targeting (right-click, unsiege)
    ui.js               -- syncUI(), addLog(), setStatus(), showMoveHint() (Easy mode),
                           game over / rematch / menu, Map Cheat toggle,
                           zoom and pan buttons, renderMinimap()
    tutorial.js         -- Learn to Play: TUT_LESSONS (six Basic, five Advanced, as level
                           data), tutLoadStage(), tutPoll(), tutCheckAction(), tutBlackTurn(),
                           tutLevelEnd(), Basic / Advanced (tutShowMenu), lists (tutShowList)
    campaign.js         -- CAMPAIGN_LEVELS, briefing, startCampaignLevel(),
                           checkCampaignWin(), handleCampaignEnd() (stars, saved progress)
    utils/turn-clock.js -- Online: the turn timer's countdown, the skip when time is up, a host's choice
    pvp.js              -- online multiplayer: myColor(), isMyTurn(), broadcastState(),
                           onPeerData(), the line to the match server (onlineOpen,
                           ONLINE_CONN), lobby (Your name / Find Match / Open Rooms, its
                           Host a Room form and room passwords / Invite a Friend / join by code)
    account.js          -- Sign in with Google (Firebase): the lobby's account row, the
                           account's name, its token for the match server
    utils/chapters.js   -- The campaign's four chapters: order, unlocking and the campaign's page
    utils/replay-record.js -- replays: writes a regular game down, and checks one that comes in
    utils/replay-store.js  -- replays: the ones on this device, packing, links
    utils/replay-view.js   -- replays: the list, the viewer, the share box
    utils/encyclopedia.js -- Settings → Encyclopedia: every piece, upgrade, skill and rule
    utils/undo.js       -- the campaign's Undo button, and what Undo and Map Cheat cost in stars
    utils/camp.js       -- the camp between two campaign stages: story and skill points
    utils/ending.js     -- the page after the last stage: the story's end and a thank-you
    utils/special-star.js -- the campaign's fourth star, for winning with few skills
    utils/skills.js     -- The campaign's skill tree: points, skills, what they add to a level, and its menu
    utils/waves.js      -- Chapter 3's waves: arriving on set turns, and their warning on the board
    utils/pirates.js    -- the pirate stage: Black's pieces in pirate dress, and the boats on their way ashore
    utils/boss-rules.js -- how the campaign's monsters fight, for the browser and the engine alike
    utils/boss.js       -- a monster's turn in the browser
    utils/boss-art.js   -- the monsters' drawings, marks, blows, sounds and their box in the left panel
    utils/voices.js     -- What each piece says when you click it, and how
    utils/install.js    -- the guide that gets a phone player out of a chat app and onto the home screen
    utils/unit-list.js  -- "Your units" in the left panel: how many of each kind of piece you have on the
                           board (both sides in AI vs AI; not on upright phones)
    utils/upgrades.js   -- The five upgrades: their rules in the browser, and the Upgrades panel
    utils/waiting-room.js -- a hosted room before its match, and observing one
    utils/player-icons.js -- the icon a signed-in player picks, and showing players' icons
    utils/progress.js   -- campaign and tutorial progress kept on a signed-in player's account
    utils/meteor.js     -- A meteor's fall and blast, and the turn waiting for it (landMeteors)
    utils/map-tiles.js  -- the maps as tiles to tap, for Play vs AI and the lobby
    utils/fit-size.js   -- menus and pop-ups keep one size, their longest text's (keepSize)
    utils/friends.js    -- Friends: the lobby's list and requests, the line to the match
                           server that shows who is online, the invite pop-up
    ai.js               -- Black AI: aiAct() (who plays Black's turn), pickStrategy(), the
                           built-in AI (Hard build orders strategy_*, easy_rook_rush,
                           hardTacticalAI(), reactiveAI(), campaignAI(), fallbackAI())
    game.js             -- Core game flow: startGame(), initGame(), startWhiteTurn(),
                           turnUpkeep(), endTurn() (single-player: white attacks -> black
                           attacks -> AI turn; PvP: mover's attacks -> send state),
                           finishBlackTurn()
    drag.js             -- Input handling: mouse/touch drag listeners on the board,
                           box selection (multi-select pieces), ghost element
    resize.js           -- resizeBoard() (responsive desktop/mobile layout), window
                           resize/load/keydown event listeners
    engine.js           -- Headless rules engine: the same rules with no DOM or timers and
                           seeded randomness, for AI training, tests and the trained AI (see
                           Headless Engine below)
    nn.js               -- the trained policy network in plain JavaScript; runs the weights
                           in models/
    netai.js            -- trained AI: loads the engine, network and weights when needed and
                           plays Black's turn in Single Player (see Trained AI Opponents below)
    aivsai.js           -- AI vs AI mode: watch the two most-trained networks play (see
                           AI vs AI below)
    update.js           -- offers a reload when a newer version is live (the phone app)
  server/               -- the match server for online multiplayer (a Cloudflare Worker; see
                           Multiplayer above)
    wrangler.toml       -- the Worker, its four Durable Objects and the Firebase project
    match-server.js     -- the Worker: routes /match, /room/<code> and /rooms to them,
                           checks sign-ins, answers /me
    .dev.vars           -- wrangler dev only: the test project and test key
    utils/matchmaker.js -- Matchmaker: pairs the players pressing Find Match
    utils/room.js       -- Room: one per game, seats host and guest (checking a hosted
                           room's password), passes messages
    utils/room-list.js  -- RoomList: Open Rooms, the public rooms, their titles and locks
    utils/players.js    -- Players: signed-in players' names, one each, unique; the
                           friends' line (who is online, invites)
    utils/progress.js   -- the progress table: a device's progress put together with the account's
    utils/replays.js    -- replays shared by a short code or sent to a friend
    utils/waiting-room.js -- who sits where before a hosted match, and what each is shown
    utils/friends.js    -- the friends table: asking, accepting, declining, removing
    utils/auth.js       -- checks a Firebase ID token (Google's keys, this project)
    utils/protocol.js   -- room codes, players' and accounts' names, room titles and
                           passwords, allowed pages, the server's own messages
  models/               -- trained networks for the browser, written by rl/export_web.py
    easy.js, medium.js  -- early checkpoints, played by the Easy and Medium difficulties
    ai-1.js, ai-2.js    -- the two most-trained networks (Hard plays ai-1)
  rl/                   -- Reinforcement learning environment (see Reinforcement Learning
                           Environment below)
    encoding.js         -- board -> network input planes and network output -> engine
                           action, seen from one side, in two versions (1: the networks in
                           models/ today, 2: the current rules); also loads in the browser
    worker.js           -- Node process running games for Python (JSON lines on stdin/stdout)
    scripted.js         -- hand-written opponent for training and testing a network (see
                           Scripted Opponent below); loads in Node or as a classic script
    levels.js           -- reads the campaign levels from js/campaign.js for Node tools
    semuncraft_env.py   -- SemunCraftVecEnv: many games stepped at once across workers
    ppo.py              -- policy/value network and masked PPO (PyTorch); also a quick
                           learning check
    train.py            -- curriculum and self-play training with checkpoints and
                           evaluation games (see Training below)
    export_web.py       -- exports trained networks to models/ and checks js/nn.js against
                           PyTorch (see AI vs AI below)
    test_env.py         -- Python tests and speed benchmark for the environment
    test_ppo.py         -- PPO tests and a policy-head speed benchmark
  tests/                -- Node.js tests for the engine, the RL encoding and the network
    original-game.js    -- loads the game's rule scripts in Node with a fake DOM and a
                           virtual clock
    parity.test.js      -- plays identical games through the original code and the
                           engine and compares the state after every action
    online.test.js      -- two pages exchanging the online messages: a Scry and a Meteor count down
                           and land the same as in the engine
    netai.test.js       -- Single Player games with Black's moves applied by js/netai.js,
                           compared with the engine after every turn
    engine.test.js      -- determinism, rule invariants and speed of the engine
    encoding.test.js    -- action indices, the rotated view for Black, observation
                           planes and the worker protocol
    nn.test.js          -- js/nn.js against PyTorch, run by rl/export_web.py
    match-server.test.js -- both players of each way in, over real WebSockets, against a
                           local or the deployed match server
```

### Headless Engine

`js/engine.js` holds the game rules without the browser: no DOM, no timers, and all randomness drawn from a seed stored in the game state, so games can be simulated fast and replayed exactly. It loads as a classic script (global `SemunEngine`) or in Node (`require('./js/engine.js')`). The regular game still runs its own rules: the engine runs AI vs AI and applies the trained AI's moves in Single Player, and the parity tests keep the two in step.

```js
const E = require('./js/engine.js');
const s = E.newGame({ seed: 42, mode: 'pvp' }); // also: difficulty, theme, level, fog, aiSight, maxTurns
const actions = E.legalActions(s);              // [{ type, from, to }, ...]
E.step(s, actions[0]);                          // applies it plus any end-of-turn attacks; returns events
E.botTurn(s);                                   // classic mode only: Black's turn by the built-in AI
const copy = E.clone(s);                        // fully independent, down to a piece's pending order
// a state rebuilt from the browser game's variables (js/netai.js), and one action applied without
// the attacks that follow it; continues is true when the same side moves again (knight L-jump merge)
const t = E.fromSnapshot({ cols: 9, rows: 9, board, tiles, turn: 'b', turnCount, spawns, targets, hitBy, acted });
const { events, continues } = E.act(t, E.legalActions(t)[0]);
```

- **Modes:** `classic` is the single-player order (White acts, White fires, Black fires, Black acts). In `pvp`, each side acts and then its own pieces fire, the same for both colors, which suits self-play.
- **Actions:** `move`, `merge`, `target` (lock onto an enemy), `heal`, `healLock` (a bishop dropped on a wounded adjacent knight, choosing Heal), `spawn`, `unsiege` and `skip`. After a knight's L-jump merge the same side moves again.
- **Built-in AI:** Easy, the five Hard strategies and the campaign AI are ported with their quirks and draw random numbers in the same order as `ai.js`.
- **Not modelled yet:** animals, group moves and free right-click targeting. The engine also refuses spawns in campaign levels; the game only disables the Spawn button there, so clicking the King still spawns.
- **Tests** (need Node.js, not the game): `node tests/parity.test.js [seeds] [section]`, `node tests/netai.test.js [games]` and `node tests/engine.test.js [games]`. Random self-play runs at about 90,000 actions per second on one CPU core.

### Upgrades

Five upgrades a side researches once, from its King, each for the whole side and the rest of the game. They began as an engine-only trial (2026-12-06) and have been in the browser game since 2026-12-27: `UPGRADES` in `js/engine.js` and, for the page, `js/utils/upgrades.js`, which the parity tests hold together.

- **Where they are on:** Play vs AI, online games, the training ground and AI vs AI (`upgradesAllowed`). The campaign has them as skills in its skill tree instead, and the tutorial plays without them; both hide the panel, and only the tutorial's Upgrades lesson shows it (its board's `upgrades` and `has`). In the engine they are off unless `newGame`'s `upgrades` option (`true`, or `{w, b}`) or a snapshot's `upgradesOn` turns them on, so training runs are unchanged.
- **The Upgrades panel** sits between Actions and Map View (`renderUpgrades`): five square picture boxes in one line (four until Long Stride), each with a picture (2026-12-28: a sword, a heart and a broken helmet at speed, with no piece in them, since Attack and Health are for any piece; Masonry has its Rook and a sign in the corner). A number is the turns left and a green box with a tick is ready. The mouse over a box, or a finger held on it, shows its card (name, what it does, price) for as long as it stays there. A click or a quick tap pins the card open with the Research button, since starting one spends the turn. Attack +1 and Health +1 show the pieces to pick from there; Research waits until one is tapped, and the box then wears the picked piece. With Masonry ready, its pinned card and the King's own chooser both offer Knight (3) and Rook (4). On a phone the four are one row of the button strip; in AI vs AI each box can carry both sides' marks (W and B).
- **State:** `upgrades` and `research` in `js/state.js`, reset with each game, carried by `netAiSnapshot`, `trainEngineState` and, online, by `broadcastState` (`up`, `rs`).

| Upgrade | Price | Research | Effect |
|---|---|---|---|
| **Attack +1** (`attack`) | 3 Gold | 4 turns | **One type of piece the side picks** (`ATTACK_PIECES`: Knight, Bishop, Rook, Queen, Guardian, Mage) deals 2 instead of 1 to the piece it aims at: in the volley, by a lock, and by an order's strike (`hitDamage`). What else its shot catches (a Mage's line, a Guardian's path) still takes 1. Not for pawns, the Siege (2 already) or the Paladin (kills outright). |
| **Health +1** (`health`) | 2 Gold | 4 turns | **One type of piece the side picks** (`HEALTH_PIECES`: any but pawns and the King) has 1 more HP: those on the board gain it as the research comes due, wounded or not, and every one made later has it (`maxHpOf`, `freshPiece`). |
| **Masonry** | 2 Gold (1 Elixir too until 2026-12-08) | 5 turns | The King may recruit a Knight for 3 Gold or a Rook for 4 (`RECRUIT_COST`, the parts and 1 more) onto a free square beside him (`recruit`). The new piece holds its fire that turn, as a merge's does. |
| **Deep Mine** (`deepMine`) | 2 Gold | 4 turns | Every gold mine the side holds pays **double**: a third of a Gold a turn, not a sixth (`mineRate`). Nothing without a plain pawn on a mine, so it is countered by raiding them. Took Swift Strip's place on 2026-12-28, at the user's word; that is now only a campaign skill (above). |
| **Long Stride** (`longStride`) | 2 Gold | 4 turns | The side's Rooks, Bishops and Queens move **any distance** along their lines, as in chess, until a piece, an obstacle or the first square their side can't see (`slideReach`, `beyondSight`); the first 2 squares are always open. Attacks, and the Guardian and the Mage, are unchanged. A piece that moves still holds its fire that turn. The user's idea, 2026-12-28. |
| **Attack +1 again** (`attack2`) | 4 Gold | 4 turns | The same, for a **second type of piece** (2026-12-28). Only once the first is ready (`after`), and never for the type the first was picked for, so no piece gets more than +1 and each upgrade covers two types at most. |
| **Health +1 again** (`health2`) | 3 Gold | 4 turns | The same as above, for Health. |

**Why a second type and not +2 (2026-12-28):** a Knight that hits for 3 kills a helmeted pawn or a Bishop in one shot, which would make helmets, healing and Health +1 count for little. The second pick shares the first's box, name and words in the panel; the box then shows both pieces.

**Attack +1 and Health +1 replaced Lance and Long Diagonal on 2026-12-28**, at the user's word. Lance (2 Gold) had Knights deal 2 to a helmeted pawn; Long Diagonal (2 Gold) gave bishops the reach of 3 that every bishop now has without an upgrade, in the campaign and tutorial too. The pick is made as the research starts and is for good: `upgrades[c].attack` holds the type (`true` for the other two upgrades) and `research[c].piece` holds it while it runs. It is no secret: the log tells the other side as the research starts (`netAiDescribe`; online, `tellPicks`) and as it comes ready, and the card names it. The trained networks learned with bishops of reach 2 and have not been retrained.

- **Research rules** (`research`): starting one takes the turn, as a spawn does, so never on top of a pawn's order. One runs at a time. It counts down at the head of the side's own turns (`tickResearch`, from `upkeep`, like an order) and is ready when it reaches nought. The King keeps spawning while it runs.
- **Master** (`rl/scripted.js`) researches when an upgrade is worth more to its strategy than its price. Each upgrade is worth `UPGRADE_VALUE` in Gold, times the strategy's lean `up` (Knights lean to Attack, Rooks & Sieges and Fortress to Masonry, Bishop Guard to Health; Fortress and Knights & Paladins most to Deep Mine, whose worth grows with the mines held, and Queens & Bishops and Rooks & Sieges to Long Stride, by the pieces that slide; below about 0.75 it never buys that one). The piece for Attack or Health is `bestPick`'s, by what it has of each, their worth and its strategy's `tech`, and the upgrade is worth less with fewer than two of them (`upgradeWorth`). Research under way counts `RESEARCHING` of it. With Masonry, Gold in hand up to a Rook's price counts as a whole Gold, so it saves up for one. `opts.upgrades` (a list) holds it to the research named, and `opts.reserve` (`{gold, elixir}`) keeps it saving for one it can't pay yet.
- **The card keeps one size** (2026-12-28, the user: "any menu/pop ups should not change the size when the description sentence has more lines"). `keepSize` (`js/utils/fit-size.js`) draws every text a box can show in a hidden copy of it and gives the box the tallest one's height. The same goes for Play vs AI's line on the opponent, a chapter's line, the skill tree's box, a stage's briefing, the tutorial's card and stage box, the question before leaving a game and the lobby's status line. A new menu whose text changes should call it too, and `refitSizes` for one that stays open while the window changes.
- **Tests:** `node tests/parity.test.js 40 upgrades` plays the browser's upgrades against the engine's. `node tests/upgrades.test.js [games]` covers each rule, that everything stays off unless asked, random games with them on, and that Master picks its own line's upgrade.
- **Matches:** `node rl/upgrade_match.js mirror|rush` (worker threads; see the top of the file). `mirror` is the price check: Master against Master on one strategy, side A opening with one upgrade and B never researching, each seed played with A as White and as Black. `rush` plays Rush (`models/rush.js`, temperature 0.5) against Master: without upgrades, with Master researching freely, or with Master opening with each one. `nets` gives a trained network (Strip, Guardians, Trained), which can't research, the upgrades free from turn 1 and plays it against Rush. The variant `all` is the upper bound in any mode: side A starts with all four, free and ready. `--price id=gold/elixir/turns` tries other prices without editing the engine, and `--max-turns` moves the draw (both sides' turns together, 300 by default).
- **Attack and Health, price check (2026-12-28):** mirror, 144 games each at 150 turns a side: Attack +1 scored 51% and Health +1 53%, so each is worth about its price (one standard error is about 4 points). Too few games for each strategy to say more.
- **Deep Mine, price check (2026-12-28):** mirror, 288 games a price at 150 turns a side (one standard error is about 3 points): 51% at 1 Gold, 45% at 2, 44% at 3, 47% free (it still takes the first turn). It pays for itself, about 7 Gold a game, though Master works only one mine every third turn (0.33 held a turn). Master gains little from any extra Gold (a flat extra sixth a turn for nothing scored 42–49% too), so these games can't settle the price for a player, who may hold two or three mines: with one mine held all the time it takes 12 turns to earn its 2 Gold back, with two 6.
- **Long Stride, price check (2026-12-28):** mirror on the five strategies that build these pieces: 50% ready from turn 1 at no cost (480 games), 44% researched at 2 Gold and at 3, 40% at 4 (240 games each). About 2–3 long moves a game, and no quicker wins, so no sign of a rush at the King. Master looks one move ahead and gets little out of reach; a person may get more.
- **What the first four did (2026-12-06, with Lance and Long Diagonal, at the first prices: Masonry and Swift Strip also cost 1 Elixir):**
  - **Price check** (mirror, 432 games an upgrade; side A's score, a draw counted as half a win):

    | Upgrade | 150 turns a side | 300 turns a side |
    |---|---|---|
    | Lance | 50% | 48% |
    | Masonry | 51% | 50% |
    | Swift Strip | 49% | 47% |
    | Long Diagonal | 54% | 51% |

    So for Master each one is worth about its price and no more. The one strong pairing is Bishop Guard with Long Diagonal (63% and 68%). At 150 turns a side Master-vs-Master games are drawn 63% of the time, at 300 only 21%: most of those draws are slow wins.
  - **Against Rush** (216 games a variant; Master's wins-draws-losses):

    | Master's upgrades | Result |
    |---|---|
    | none | 3-17-196 |
    | research of its own choosing | 6-13-197 |
    | opening with Lance | 4-16-196 |
    | opening with Masonry | 0-14-202 |
    | opening with Swift Strip | 1-14-201 |
    | opening with Long Diagonal | 4-15-197 |
    | all four, free, from turn 1 | 9-25-182 |

    Masonry and Swift Strip were ready in only about a third of those games, around turn 23, because of their Elixir.
  - **Networks given the upgrades against Rush** (Strip, Guardians and Trained together, 72 games a variant): 1-6-65 without, 3-4-65 with all four free. Strip stripped 3.9 helmets a game with Swift Strip, against 3.1 without.
  - **Conclusion:** as built, the upgrades are fair for their price but don't break the march, even given away. Neither Master nor a network not trained on them gets anything out of them against Rush.
- **Without the Elixir (2026-12-08, the prices in the table):** Masonry and Swift Strip are now ready on turn 5 and turn 4 of every game. Before, they were ready around turn 21–22, in about 90% of Master-vs-Master games and only about a third of the games against Rush.
  - **Price check** (side A's score, the first prices → now):

    | Upgrade | 150 turns a side | 300 turns a side |
    |---|---|---|
    | Masonry | 51% → 54% | 50% → 52% |
    | Swift Strip | 49% → 53% | 47% → 54% |

    Both are now slightly better than their price, about one to two standard errors.
  - **Against Rush** (Master's wins-draws-losses, the first prices → now):

    | Master's upgrades | Result |
    |---|---|
    | none | 3-17-196 (unchanged) |
    | research of its own choosing | 6-13-197 → 2-17-197 |
    | opening with Masonry | 0-14-202 → 2-14-200 |
    | opening with Swift Strip | 1-14-201 → 4-15-197 |

    Master now uses them: with Masonry it recruited 0.48 Knights and 0.48 Rooks a game (0.08 and 0.02 before), and with Swift Strip it made 2.5 swift strips a game (0.3 before). Left to choose, it researches Masonry in 56% of games and Swift Strip in 36%, ready by turn 10. Against Rush it still loses about 92% of games, as before.

All of these matches were played before a delayed order became a pawn's alone and one turn at most (2026-12-27), so the numbers are for the older rule.

### Reinforcement Learning Environment

`rl/` turns the engine into a training environment for Python. Games run in Node worker processes (`rl/worker.js`, found on PATH, in `%LOCALAPPDATA%\Programs\node-v*-win-x64`, or through `SEMUNCRAFT_NODE`), and `rl/semuncraft_env.py` steps many of them at once. The Python side needs only NumPy; `rl/ppo.py` also needs PyTorch.

```python
import numpy as np
from semuncraft_env import SemunCraftVecEnv, sample_legal

rng = np.random.default_rng()
with SemunCraftVecEnv(num_envs=64, config={"mode": "classic", "levels": [0, 1]}) as env:
    obs = env.reset()                    # (64, 54, 11, 11) float32 in [0, 1]
    masks = env.action_masks()           # (64, 19240) bool, True = legal
    obs, rewards, dones, infos = env.step(sample_legal(masks, rng))
```

- **Turn order and opponents:** `mode` picks the turn order: `"classic"` is the single-player order (each side acts, then fires, its mover excluded — Black used to fire before acting until 2026-09-28) and `"pvp"` the networked one. `opponent` is `"bot"` (the built-in AI; classic only, with the agent on White; set `difficulty` or campaign `levels`), `"scripted"` (`rl/scripted.js`, below: either colour in either mode, standard games only), `"random"`, or `"external"`: a Python function `(obs, masks, env_ids) -> actions` that picks the other side's moves, such as a copy of the network for self-play. `on_new_game(env_index)` runs whenever a game starts, for example to choose its opponent. Against a random, scripted or external opponent, `agentColor` picks the agent's side (random by default) and `agentBlack` how often a random side comes out Black (0.5 by default; training uses 0.67, because the game's AI plays Black). `blackOrders: false` takes Black's delayed orders away in the classic order (the agent's and its opponent's, scripted or a network; White's stay), for the reason under Training. Classic games default to the bot, pvp games to a random player.
- **Sight:** `aiSight` (on by default) gives every side normal sight: its attacks, its target locks and its Meteors reach only what it can see (within 2 squares of one of its pieces, 3 of a Guardian, lit by a Scry, or along a Mage's fire), fog or not. The observation still shows where the enemy stands (`fog` is what hides pieces); the **visible** plane shows the side's real sight, so a network can learn to spot and to Scry. Campaign levels keep their own rules.
- **Encoding versions** (`rl/encoding.js`): a network is played in the version it was trained on. **Version 2** (the latest, the default everywhere) covers the current rules; **version 1** is what the networks in `models/` today were trained on, kept so they still play. `createEncoder({version})` picks one; the worker takes `encoding` in its `init` message (`SemunCraftVecEnv(..., encoding=)`) and reports `channels`, `slots` and `onBoard`; `ENCODINGS` in `rl/semuncraft_env.py` lists them for Python. `rl/export_web.py` writes a network's version into its meta (`encoding`, `onBoard`), and `js/netai.js` builds the matching encoder for each model (a model without one is version 1, played with its old all-ones visible plane).
- **View:** the agent always sees the board from its own side. For Black the board is rotated 180° and own and enemy swap, so one network can play both colors. Boards sit in the top-left corner of an 11×11 grid, so every campaign level fits.
- **Observation, version 2** (54 channels): own and enemy pieces by type (22: pawn, **helmeted pawn**, knight, bishop, rook, queen, king, siege, **mage, paladin, guardian**); HP as a fraction and out of 5; bishop/mage mana; pawns that can still double-step; a Siege that rolled this turn (it doesn't fire); own pieces hidden in undergrowth; own and enemy target locks (the locking piece and the locked square); own and enemy **delayed orders** (the piece and the square it's headed for, by turns left); own and enemy **Meteors on their way** (by turns left); obstacles, undergrowth, **mines and springs**; board cells; the cells the side can see; own and enemy **Gold** and **Elixir**; the **order budget** left this turn; turns taken out of the cap; whether merging and spawning are allowed; whether the turn order is classic; and whether the agent moves first each round (White in the classic order, where the two sides don't take their turns the same way). Enemy pieces, locks and orders show only where the side's fog lets it see (with fog off, everywhere) and not inside undergrowth.
- **Actions, version 2** (11×11×159 + 1 = 19,240): each cell (the piece's own square) has 81 slots for "act on the square up to 4 rows and 4 columns away" — move onto an empty tile, merge with a friendly piece, lock onto an enemy, heal a wounded ally, and on the piece's own square unsiege a tower or **put a helmet on a pawn**; then "spawn a pawn here", "**Scry** the 3×3 centred here", "**Meteor** on the 2×2 whose top-left corner (as the side sees the board) is here", and 75 **order** slots, 5×5 destinations for each delay of 1–3 turns (every piece that takes orders moves at most 2 squares). The last index is skip. A bishop on a wounded adjacent knight means heal; to get a Queen, merge the knight onto the bishop. A Scry or Meteor names only where it lands: if two casters could cast it, the one with nothing to shoot at this turn casts it, then the nearer. Only a target lock more than 4 squares away has no slot. Mask out illegal actions.
- **Version 3** (2026-10-03, the latest; 55 channels, 11×11×160 + 1 = 19,361 actions): version 2 with one channel and one slot more, both at the end so a version-2 network's weights keep their places — channel 54 marks a pawn whose helmet a bishop **stripped** (own or enemy, where the side sees it), and slot 159 of each cell is **"strip the helmet on this square"**, named like a Scry by the square it acts on (when two bishops could strip the same helmet, `legalMap` picks one the way it picks a caster). **Since 2026-12-28 bishops strip by themselves**, so that slot is never offered; it stays so the trained networks still load. `upgrade_state` in `rl/ppo.py` grows a version-2 network into it: the new channel's weights start at nought, so it plays exactly as it did, and the Strip slot starts with nought weights and the average bias of the 81 offset slots, an ordinary action's odds. `rl/train.py --resume <v2 checkpoint> --to-encoding 3` does that, starts Adam over, and grows the league's older snapshots the same way as they load. Version 2 stays for the networks trained on it.
- **Version 1** (32 channels, 11×11×82 + 1 = 9,923 actions): 7 piece types (a Mage, Paladin or Guardian shows on the queen's, knight's or rook's channel, a helmeted pawn as a pawn), no Gold/Elixir/tiles/orders/Meteor planes, and no slots for Scry, orders, helmets or the Meteor.
- **Rewards:** +1 for a win, −1 for a loss, 0 for a draw at `maxTurns` (both sides' turns together, 300 by default). `shaping` adds a potential-based bonus for material (what each piece costs now, in Gold with an Elixir as one, × its health) and King health. Gold and Elixir in hand count for nothing, so spending them — a spawn, a helmet, a top-tier merge — reads as a gain and the shaping pushes the army to be built. (The first version-2 run counted them, which made buying neutral and hoarding rewarded, and that network hardly built anything.) With `gamma` set to the learner's discount it doesn't change which play is best.
- **Tests:** `node tests/encoding.test.js` checks, for both versions, that every legal action gets an index that decodes back to it, that Black's rotated view matches White's view of the mirrored board (orders, Meteors, Scry, Gold and Elixir included), the observation planes, and the worker protocol. `python rl/test_env.py` tests the Python side, checks `ENCODINGS` against the worker, and measures speed with random actions (64 games on 16 workers): about 8,600 agent moves per second against the built-in AI and about 2,000 against the scripted AI, whose turns take ~3.5 ms each. `python rl/test_ppo.py` tests the PPO pieces on both network shapes.
- **Learning check:** `python rl/ppo.py --levels 0 --minutes 5` trains a small convolutional network (4 residual blocks, about 320,000 parameters) with masked PPO and prints its win rate as it goes. With 64 games in parallel on an RTX 4080 it trains at about 8,000 moves per second. On Pawn School the win rate went from 4% to 100% in about 40 seconds. In the standard game against the Easy AI (`--difficulty easy --shaping 0.5 --minutes 10`) it went from 2% to over 90% in under 2 minutes, and from about 4½ minutes on it won 99–100% of games, in about 19 moves each. The Easy AI is a simple scripted rush with little defense, so this shows the setup learns, not that the agent is strong.

### Scripted Opponent

`rl/scripted.js` (global `SemunScripted` in a browser, or `require` in Node) is a small hand-written player for measuring a trained network and, if wanted, for training against. It is **not** the campaign AI in `ai.js`, which keeps playing the campaign and Single Player fallback. It carries no rules of its own: every move it considers comes from `legalActions`, and each is judged by playing it on `E.clone(state)` with `E.step`, once for the move and again after the opponent passes (so it sees what its move leaves in the enemy's reach, a Siege shell's splash on its own pieces included). When a rule changes (a range, a splash, a price, the spring rate), what it sees changes with it; only the constants at the top of the file are judgement calls.

- **What it values**, in Gold: each unit at about what it costs to make (scaled by its health), the two Kings' health, Gold and Elixir in hand (an Elixir counts as a Gold up to a Paladin's 3 and hardly at all beyond, so a spring's income is there to be spent), and every mine and spring a plain pawn holds. Springs come first: at `ELIXIR_RATE` 0.5 a spring pays three times what a mine pays — a dry one (its own reservoir spent, `s.springs`) only a quarter of that, worth holding but not fighting for until it refills. Free pawns walk to a tile nobody holds; the rest of the army closes on the enemy King, harder as the game goes on and harder still with a material lead already in hand (2026-09-27: without the lead term, a big enough lead had nothing pulling it toward the kill, and every spawn paid for itself in raw material regardless, so a dominant position could just keep spawning and merging instead of finishing — against the trained network this meant draws in about half its games, at 200+ turns each; with the lead term, those became mostly wins instead, in fewer turns). Two of its pieces side by side that could merge into something dearer are worth half the merge's gain, **each piece in one such pair only**: counted per pair, a block of four Knights made merging look like losing five other pairs, and it built almost no Paladins. A Meteor still on its way counts against whoever stands under it, either side.
- **Normal sight:** it has the sight of a player with Map Cheat off, and no more. It reads the whole board it is handed, but the engine lets a side with `aiSight` attack only what it sees, so a Rook or Siege firing 3 or 4 squares out needs a spotter next to the target or a Scry. `playTurn` switches `aiSight` on for the side it plays, and `chooseAction` plans as if it were on. It Scrys only a 3×3 with an enemy it can't see in it, and judges the Scry by what its pieces then hit at the end of the turn. It picks up the Rook → Siege / Guardian / Mage chain because a helmeted pawn (`FORTIFIED`, 2.6) and a Rook (4.2) are priced to make it worth building.
- **Delayed orders:** one to a turn, since an order takes the turn (2026-12-27). It is one more action among the rest: played out, then judged by what it changes once the opponent has passed, like every action given the deeper look (a pawn's or Siege's order always gets that look, since it changes nothing until it lands). Only orders for pawns and the Siege are considered. A pawn sent by order lands ready to fire, where a walked one holds its fire. When two pawns could be ordered in a turn, Master compared the best two orders together with its best ordinary action; with one it holds fewer mines and springs early on, and its Knights & Paladins made a Paladin in 10 of 24 games against Hard (18 before), still winning 22 of the 24. **The networks were trained with two orders a turn** and now play with one: in 24 games each against Master (300 turns a side, upgrades on), Rush won 13 and drew 9, Trained won 21 and drew 3, Guardians won 15 and drew 7, Strip won 1 and drew 17.
- **What it leaves out:** campaign objectives, `unsiege`, heal-locks, target locks (except the Paladin's, which fires on nothing else), longer orders, and moving its King — unless an enemy piece is within two squares of it.
- **Strategies (2026-10-02):** each game it draws one of eight strategies (`PROFILES`, `pickProfile`) and keeps it to the end, so it no longer builds helmets and Rooks and marches every game. A strategy only reweighs the same evaluation: `tech` leans toward its own line of units (and below 1 against what it isn't), `only` names the top-tier units (Queen, Paladin, Guardian, Mage, Siege) it will merge into at all, `eco`/`seek` how hard it holds mines and springs, and `onset` (drawn per game from a range) the turn before which it builds rather than attacks — or until its army reaches `armyGoal`; `guard` keeps pieces home until then. Measured against the old built-in Hard AI, 10-12 games each:

  | Strategy | What it fields | First strike | Tiles held |
  |---|---|---|---|
  | Balanced | the original: helmets, Rooks, a Siege (what any caller gets when it names no strategy) | turn ~6 | 0.5 |
  | Rush | helmets, Rooks, some knights, all forward from turn 1 | turn ~7-16 | 0.2 |
  | Knights & Paladins | ~3 knights, ~2.6 Paladins | turn ~26 | 1.8 |
  | Bishops & Mages | ~2 knights, ~2 bishops, ~2 Mages, few Rooks | turn ~27 | 1.6 |
  | Queens & Bishops | knights, bishops, queens (~0.7 a game) | turn ~22 | 1.0 |
  | Rooks & Sieges | Rooks and ~2 Sieges | turn ~22 | 1.1 |
  | Rooks & Mages | ~3 Rooks, ~1.7 Mages | turn ~28 | 1.4 |
  | Fortress | holds the tiles, then Sieges, Paladins, Guardians, Mages, and comes with everything late | turn ~52-61 | 2.4-2.9 |
  | Bishop Guard | bishops early and kept as bishops (no top tier at all), held between its King and the enemy and drawn to enemy helmets to strip them (`stripHunt`) — the user's answer to the march of helmeted pawns (2026-10-03) | late (turn 40-70) | — |

  Bishop Guard does strip: against the Rush network (`v3-strip2` update 34,556) it took off 2.2 helmets a game, in 17 games of 24 — Rush peaks at about three — but it still lost 21 of 24 (Balanced, on the same maps, 23 of 24). Two stronger versions, more bishops and a tighter guard, or a harder pull toward the helmets, lost 24 and 23 of 24: every pawn turned into a bishop is a pawn missing from the defence while the march comes on, and a bishop's strip was its whole turn (until 2026-12-28). Master's one-move search may simply not be the player to show what stripping can do — but as it stands it is no answer to the march, so no network has been trained against it yet.

  In a Single Player game Master draws its strategy on its first move and says which in the log ("Master plays: Fortress"); in AI vs AI each Master side draws one per match. Leaning alone wasn't enough: judged one move deep, mid-fight, a merge's own worth is small next to everything else that move changes, so the `only` list and a "rendezvous" pull (a strategy's own top-tier ingredients drawn together from up to four squares apart) are what made the lines actually appear.
- **King defense (2026-10-02):** the network trained under the fixed turn order (`v2-turnfix`) beat every game of this AI with one early knight rush. The search had two blind spots: the King could never move, and a move that saved it looked like nothing much at the first look, so it never made the shortlist that gets the second, deeper look. `kingSafety` now counts, at every look, each enemy piece whose fire would land on its King (the engine's own `computeActions`, so a Knight standing *next to* the King — out of its own L-reach — rightly counts for nothing), the others within three squares, and up to three of its own pieces near the King against them; the King may step when pressed; and while its King is under fire the drive toward the enemy King is cut to a fifth, defend first. Against `v2-turnfix` (24 games a strategy, the network sampling at temperature 1, with arriving orders firing as of 2026-10-02 — which makes its pawn-order rush stronger), Master went from losing every game to winning most with every strategy: Knights & Paladins 22-1, Bishops & Mages 23-1, Queens & Bishops 23-0, Fortress 20-1, Rooks & Mages 19-3, Rush 18-5, Balanced 18-6, Rooks & Sieges 17-6 (wins-losses, the rest draws). Balanced and Rooks & Sieges carry `threat:1.5` because at the default they only broke even. `tests/scripted.test.js` hunts the King with a lone Knight in three setups for three strategies: the Knight dies and the King takes no hit.
- **Use:** `chooseAction(state)` for `state.turn`, `playTurn(state)` until the turn passes (like `botTurn`), `evaluate(state, colour, profile)`; both take `{orders: false}` to leave its orders out and `{profile}` for the game's strategy (`pickProfile(rand)` once a game, or a name; none at all is `balanced`). The worker's `scriptedProfile` (`"random"` by default) does the drawing per game and records it as the game's `scenario.strategy`, and `rl/train.py`'s evaluation splits its results against the scripted AI by strategy as well as by colour. In the worker, `opponent: "scripted"` plays either colour in either turn order. It is deterministic (a position-hash tie-break instead of the game's random stream) and takes about 1.5 ms a decision, 3.5 ms a turn (each candidate is played on one copy of the state, carried through its later looks).
- **Strength:** 24 of 24 against a random player in both turn orders and as either colour; against the old built-in AI as White in the classic order, about 37 wins in 40 against Easy and 35 in 40 against Hard (both sides on normal sight), a mixed army (about 2 Paladins, 4–5 Rooks, half a Siege and a Mage a game) and 3 to 6 helmets. Its Scry is rare (about 0.3 a game against Hard): most fights are inside two squares, where everyone already sees. The deployed Hard network (as Black, against it as White) wins 18 of 30 with normal sight and 18 of 30 without, so the new rule costs that network nothing measurable. Against the trained network (48 games each colour), tuning the lead term's own strength (`LEAD_PUSH`) from no pull at all up to 10 per Gold of lead: no pull won 22 and drew 26 (as White, averaging 233 turns) and won 34, drew 14 (as Black, 242 turns), with a Gold-equivalent army of about 43 (up to 92) by the time it won; `LEAD_PUSH=10` wins 43 and draws 0 (as White, 91 turns), wins 40 and draws 1 (as Black, 117 turns), with an army of about 16 (up to 30) — not just fewer draws but a smaller, faster win, because it commits once it's actually ahead instead of piling up far more force than the win needed. A gentler pull (1/6 of a turn's push per Gold, tried first) split the difference: fewer draws than no pull at all, but the army stayed about the same size (43) as never pulling, since a real opponent keeps building too and the pull only firms up once the game is already lopsided. A cap on total army worth past a multiple of the enemy's own (tried and dropped) ran into the same problem from the other side, and it discouraged perfectly good merges into a dearer piece along with it. `node tests/scripted.test.js` checks legality and repeatability, that nothing it fires on is out of its sight, a 90% win rate against a random player, no more losses than wins against the built-in AI, that it spawns, holds tiles and builds Elixir-tier units, that it Scrys a Queen a Siege could then hit, that it gives orders, two pawns to a turn and nothing beside them, that a dominant position keeps closing the distance to the enemy King rather than only building, and speed.
- **`clone` and orders:** writing it turned up that `clone` (and `fromSnapshot`) shared a piece's pending `order` object with the original, so a simulated turn counted the real order down. They copy it now, and `tests/engine.test.js` checks it.

### Training

`rl/train.py` trains one network in three stages, moving on once it wins often enough. Every game is played in the classic turn order with normal sight (`aiSight`), and a new run observes and acts in encoding version 2 (`--encoding`; a resumed run keeps its checkpoint's version, and the runs before version 2 count as version 1):

1. **Easy:** White against the Easy AI, until it wins 90% of its last 400 games. A version-2 network gets there in about 2 minutes.
2. **Hard:** White against the Hard AI (a random strategy each game), with a quarter of the games still against Easy, until it wins 75% — about a minute more.
3. **League:** most games are self-play in the single-player turn order; the rest are against the scripted AI (`--league-scripted`, 10%), Easy (`--league-easy`, 5%) and Hard (`--league-hard`, 15%). Where the opponent allows either color (self-play, the scripted AI) the agent plays Black two games in three (`--black-share`), because the game's AI plays Black, and this is where it learns to.

There is no stage against the scripted AI on purpose. The first version-2 run had one, and a fresh network cannot beat it at all: the stage ate 37 of the run's 60 minutes without a single win, and because half of those games were as Black with no win among them, the network learned to *stall* as Black — 89% draws against a random White over 290 turns, while winning 97% as White. The scripted AI stays a small league share (so there are wins to learn from) and the yardstick in evaluations. The same run also gave orders in 70–93% of its moves and hardly built an army: orders take 75 of the 159 action slots, so an untrained policy starts there. A fresh network now starts with its order, Scry and Meteor logits lowered (`SLOT_BIAS` in `rl/ppo.py`), which makes its first policy roughly even over kinds of action (orders about 19% of moves instead of 60%). That was not enough by itself: the second run (`v2-second`, 30 minutes) still gave orders in 67–81% of its moves and still stalled as Black (34% wins and 66% draws against a random White, over 250 turns, while winning 98% as White in 43 turns).

The cause is a rule of the single-player order, not the training: all orders come due once a round, at the start of White's turn (`turnUpkeep` in `js/game.js`, `upkeep` in the engine). A White pawn that arrives by order fires in White's volley that same round, before anything can shoot it. A Black pawn that arrives by order is shot at in White's volley *before* Black's volley. Built as the same position for each colour in the engine, White's ordered pawn kills the enemy pawn and then dies, and Black's just dies. Orders are a trap for Black, and a network that leans on them for White and gives Black the same policy learns to stall. (PvP is symmetric: each side's orders come due at the start of its own turn.) The rule is left as it is, and training deals with it: **Black's orders are left out at first** (`--black-orders later`, the default; `always` and `never` too), for the agent and for its opponent alike, until Black wins `--black-orders-winrate` (35%) of its self-play games over `--window` games, at least `--black-orders-min-updates` (300) league updates in, or after `--black-orders-max-updates` (3,000) league updates whatever it wins. Then they are switched on for both sides (logged as "Black may give orders now", and the `black_orders` column of `log.csv`), and the network learns where they are safe, for instance onto squares no enemy piece can hit. The scripted AI as Black follows the same switch. Evaluations use whichever rule is in force. A self-play opponent is the current network (`--latest-prob`, half the games), one of the last `--pool` (10) snapshots, or, with `--hall-every N`, a hall of fame of snapshots from every N-th update that are never dropped (`--hall-prob`). Only 4 recent snapshots and 1 hall-of-fame network are in play at a time, swapped every 10 updates (`--active-opponents`, `--refresh-opponents`), so each step runs only a handful of networks.

A stage also ends after 400 updates without reaching its win rate. Games against the scripted AI are about four times slower to simulate than against the built-in one, and every step waits for the slowest worker, so the trainer now spreads games over up to 28 workers (`--workers`; this machine has 32 cores). Shaping starts at 0.5 and fades to 0 over the first 400 league updates, leaving only win/loss rewards. The network has 6 residual blocks of 96 channels (about a million parameters) and plays 192 games at a time. On CUDA it trains in bfloat16 mixed precision with channels-last tensors, about 2.7× faster per minibatch than float32 on an RTX 4080. `--lr-end` and `--entropy-end` lower the learning rate and the entropy bonus linearly over the run's `--minutes`.

`--draw-penalty` and `--turn-penalty` (both 0 by default, `worker.js`) push back against turtling. Win +1, loss −1 and a draw worth exactly 0 leave a network with a dominant, safe position no reason to risk attacking to finish the game rather than sitting on the lead until `maxTurns` — the 8-hour `v2-long` network does this (2026-09-27): it out-builds Easy and Hard but often wins by building an army and closing in only slowly, and a game it should win can time out a draw instead. `--draw-penalty` makes a draw cost something, scaled up further by any material lead the agent still held when the turn cap was reached (a draw that was always going to be level isn't punished as hard as one it should have won) — but capped at `DRAW_FLOOR` (−0.5, half of a loss's −1): losing must always cost far more than any draw, or a large enough lead would make throwing the game away look better than a mere draw, which is backwards. (The first version of this had no cap: a lead past about 2.3 — a handful of extra decent pieces, not an extreme case — already made a draw cost more than losing outright at the recommended `--draw-penalty 0.3`.) `--turn-penalty` is a small constant cost on every one of the agent's own decisions, so winning in fewer moves is worth a little more than winning slowly. Neither touches `info["outcome"]` (still 0/1/−1) or the win-rate stats and stage promotions built from it — only the reward PPO trains on. A 30-minute check resumed from `v2-long` with `--draw-penalty 0.3 --turn-penalty 0.005` cut its draws against the scripted AI from 56%/47% (White/Black) to 19%/8%, and its games got shorter (244→199 turns as White, 256→142 as Black) — it stopped stalling. But its win rate against the scripted AI fell too (0%→0%, losses 42%/53%→81%/92%): 30 minutes was enough to make it stop turtling, not enough to relearn how to press the attack well, and this check run also reset the learning rate and entropy bonus to their un-annealed defaults instead of continuing from `v2-long`'s converged values (`lr` 5e-5, `entropy_coef` 0.002), which likely added noise of its own. A longer continuation should carry those forward (e.g. `--lr 5e-5 --entropy 0.003`, annealing further) rather than resetting them.

`--resource-bonus` (0 by default; `resourceBonus` in `worker.js`) pays the agent, once each of its turns, that much for every mine or spring it holds beyond the number its opponent holds, counted after the opponent has had its turn to contest them. It fades linearly to 0 over `--resource-anneal` updates (2,000 by default), counted from the start of the run — a resumed run starts it over at full weight. It exists because nothing else in the reward ever paid for the economy: once the material shaping had faded, only wins counted, and in self-play both copies of the network rushed, so a pawn sent to hold a mine was a pawn missing from the attack and was punished before the tile could pay off. After about seven hours of mostly-self-play training across two runs (2026-10-02), the network held 0.03 tiles a turn against Master's 0.42 and had never built a high-tier piece. The bonus is a temporary push to hold tiles long enough to find out what they are worth; once it is gone, the network keeps holding them only if that wins games. Every map has five resource tiles, so at the weight first tried, 0.003, holding three more than the opponent for a 50-turn game is worth about 0.45, under half a win.

`--merge-bonus` (0 by default; `mergeBonus` in `worker.js`) pays the agent for each merge it makes, times what the merge makes (`MERGE_TIER`: a Knight or Rook 1, a Bishop 2, the Queen and the top tier 3), with its next reward; unsieging a Siege takes the Siege's back, so splitting one and merging it again earns nothing. It fades out over `--merge-anneal` updates (2,000 by default) from the start of the run, like `--resource-bonus`. It was added on 2026-10-03 because the networks had stopped merging altogether — a march of helmeted pawns needs no merges — and a network that never merges never has a bishop, so encoding 3's Strip (above) went unused: in about 38,000 positions against Master the network never once had a strip to make. With it, the network made one Knight a game — from its two starting pawns, the cheapest merge there is — and stopped there, never making the Bishop. So `--bishop-bonus` (`bishopBonus` in `worker.js`) sets what a merge that makes a Bishop pays instead of its tier, fading with `--merge-bonus` over `--merge-anneal`; the run that followed used 0.4 a Bishop against 0.1 a Knight, fading over 4,000 updates. Two more bonuses fade the same way: `--strip-bonus` (`stripBonus`) pays for each helmet the agent strips, and `--elixir-unit-bonus` (`elixirUnitBonus`) for each merge that makes a unit costing Elixir, times its Elixir (a Paladin 3, a Mage 2, a Guardian or a Siege 1; unsieging takes a Siege's back). They came on the user's word (2026-10-04, "strip has not been properly used so far"), after the Queen army had shown that a bonus alone teaches a habit that lasts only as long as it pays — the march came back within about 1,500 updates of the bonus ending — and a Bishop Guard Master that stripped 2.2 helmets a game still lost 21 of 24 to the march. Weighted by Elixir, though, that bonus paid most for the Paladin, the cheapest of the four to build, and the run built Paladins and nothing else (and, once the bonuses were gone, found the Paladin's one-hit kill on the King). So `--elixir-unit-weights` (`elixirUnitWeights`) sets what each unit counts for instead — `paladin=1,siege=4,guardian=3,mage=4` with `--elixir-unit-bonus 0.25` pays a Mage or a Siege 1.0, a Guardian 0.75 and a Paladin 0.25 (the user, 2026-10-04) — and `--rook-bonus` (`rookBonus`) pays for a merge that makes a Rook, as `--bishop-bonus` does for a Bishop: a Mage, a Guardian and a Siege all start from a Rook, a Rook from a helmeted pawn, and the networks had long stopped buying helmets, so with the 3-HP Bishop they built eleven Bishops a game and stripped three or four helmets, one Rook short of a Mage every time.

```bash
python rl/train.py --minutes 60
python rl/train.py --resume <run folder>/latest.pt --minutes 60
# the 8-hour continuation behind the Hard AI
python rl/train.py --resume <run folder>/latest.pt --minutes 480 --lr-end 5e-5 --entropy-end 0.002 --league-easy 0.05 --league-hard 0.15 --pool 20 --snapshot-every 100 --latest-prob 0.4 --hall-every 1000 --hall-prob 0.2 --eval-every 500
```

- **Output:** a new folder under `%LOCALAPPDATA%\semuncraft-rl\runs` (outside Google Drive) with `log.csv` (win rates by opponent, entropy, learning rate, speed), `eval.csv`, `snapshots/` (every `--snapshot-every` updates, 50 by default, plus `league_start.pt` and `run_start_<update>.pt`), `latest.pt` (everything needed to resume) and `final.pt` (the network's weights).
- **Evaluation:** every 200 updates (`--eval-every`), 100 games from the same seeds each time against Easy, against Hard (with win rates by strategy) and against the scripted AI (by color); in the league stage also, by color, against the network from the start of the league, the network from the start of this run (twice: sampling moves as in training, and with the trained network always playing its most likely move) and the network from the previous evaluation.
- **Stopping:** a run ends after `--minutes`. `latest.pt` is saved with every snapshot, so killing the process loses at most one snapshot interval.
- **Version 2 runs so far:** `v2-first` (60 minutes, the four-stage trainer described above) reached 98% against Easy and 92% against Hard but 0% against the scripted AI and stalled as Black; it was not exported. The networks in `models/` are still the version 1 ones below until a run beats them.
- **The runs behind the browser AIs:** the first run (60 minutes) passed the Easy stage at update 99 and the Hard stage at 365, then played the league until update 929 (11.4M training moves); Easy and Medium are its updates 100 and 400. The 8-hour continuation started from its last network and reached update 10,547 (129.6M training moves, 3.05M games, about 4,200 moves per second). From update 1,500 on, it won 93–100% of its evaluation games against the built-in Hard AI and 90–100% against the network it started from; at its last two evaluations it won every game against Easy and Hard and 98–100% against its starting network.

### Trained AI Opponents

Single Player has eight difficulties. **Easy**, **Medium** and **Hard** are unchanged, below. **Trained** and **Master**, added 2026-09-27, use the current version-2 pipeline: **Trained** plays `models/trained.js`, the network in training now: the `v3-halfturn` run at update 44,800 (2026-10-04), Rush retrained under the half-turn order rule (after a pawn's order, only another pawn's order or the end of the turn), mostly by self-play with Master's strategies in 15% of its games, just after its fading bonuses for stripping helmets, for Bishops and for Elixir units (`--strip-bonus 0.5 --bishop-bonus 0.2 --elixir-unit-bonus 0.25`, faded out over its first 4,000 updates) ran out. While they paid it stopped marching pawns, held the springs and built an army of **Paladins** (update 43,000: about 9.5 a game, five on the board at once; 20-3-1 against Master in 24 games, about 126 turns each; it hardly stripped, 0.25 a game). Once they were gone it found that a Paladin's hit — which takes all of whatever it strikes (`dmg = t.hp`) — **kills a King outright**: two Knights, 3 Elixir from a spring by about its eighth turn, a Paladin by about its tenth, and a target lock on the enemy King. Against Master it won 23 and drew 1 of 24, in about 23 of its turns a game (update 44,200: 24-0 in 13); head to head it beat Rush 17-7 and the Paladin army it came from (update 40,500) 21-0-3. (Before it, Trained was update 40,500 of the same run, the Paladin army, 11-6-7 against Master; and before that the `v3-strip2` run at update 32,000, an army of **Queens** — each a Knight and a Bishop — that held the gold mines and had stopped buying helmets; it beat Master 60% under the old order rule and, untrained, Rush 19-4-1 under the half-turn rule.) **Rush** (⚡, added 2026-10-03, kept on the user's word for its rushing) plays `models/rush.js`, the strongest network yet: the `v3-rook2` run's last (update 51,467, 2026-10-05), trained under the half-turn order rule and the 3-HP Bishop. The `v3-rook` run before it (from `v3-halfturn` update 43,000) paid fading bonuses for Rooks (`--rook-bonus`), for Mages, Sieges, Guardians and Paladins weighted 1.0, 1.0, 0.75 and 0.25 (`--elixir-unit-weights`), for Bishops and for strips; while they paid it built first an army of Bishops that stripped three or four helmets a game, then, once it had found the helmet that a Rook needs, Rooks, Sieges, Mages and Guardians — right as the bonuses ran out (update 47,700) a Guardian army that held the most mines and springs of any network yet and beat Master 10-0-2 — and then, on wins alone, it went back to the march of helmeted pawns, now two pawn orders every turn. It beat Master in all 24 of 24 games, in about 49 of its turns each, and in head-to-head games the Rush before it (`v3-elite` update 40,132) 23-1 and Trained (`v3-halfturn` update 44,800) 23-1. (Earlier Rushes: `v3-elite` update 40,132, `v3-strip2` update 34,556, `v3-merge` update 28,600.) **Strip** (✂, 2026-10-04) plays `models/strip.js`, the `v3-elite` run at update 36,000, caught mid-way through fading bonuses for stripping helmets and for Elixir units: it builds bishops (about ten a game, three on the board at once) and strips about four helmets a game against Master — but plays slow and draws, 1 win, 7 losses and 16 draws in 24 games against Master; it is there to show the bishop's Strip in use (once the bonuses had faded, the same run went back to the march). **Guardians** (🛡️, 2026-10-05) plays `models/guardians.js`, the `v3-rook` run at update 47,700, caught just as its fading bonuses for Rooks, Mages, Guardians, Sieges, Bishops and strips ran out: an army of **Guardians** (about three a game, two on the board at once) that holds more mines and springs than any network before it (1.4 tiles a turn). It beat Master 10-0-2 in 12 games, and head to head drew even with the Rush before the current one (8-7-1) and beat Trained 9-5-2; on wins alone the same run went back to the march, and the current Rush beats it 14-2. It is there to show the Guardian army in play. All four play at temperature 0.5 (earlier Trained networks: `v2-long` update 4,983, `v2-final` update 11,248, `v2-turnfix` update 17,702, `v2-vsmaster` update 18,900 — the march under the old rule, where an ordered pawn still fired from its old square the turn it was ordered — `v2-resource` update 23,847, `v2-resource15` update 27,330, the first to hold mines, and `v3-merge` update 28,600, the first Rush); **Master** is the scripted AI (`rl/scripted.js`, above) itself, plugged into the same one-action-at-a-time interface as a network (`NETAI_LEVELS.master`, `model: null`) — it beats the old Easy and Hard AIs (about 37/40 and 35/40) and loses about four games in five to Trained. Both give delayed orders and use Scry like any other network or the scripted AI standalone.

In Single Player a trained network plays Black. **Easy** plays `models/easy.js` (update 100 of the first training run) and **Medium** `models/medium.js` (update 400); both pick moves by sampling their policy, as in training. **Hard** plays `models/ai-1.js`, the last network of the 8-hour run (update 10,547), at temperature 0.25, and **Trained** `models/trained.js` at temperature 0.5 (not tuned the way Hard's was): it leans toward its most likely moves but keeps some variety. Over 1,000 games each against itself playing normally, temperatures 0, 0.05, 0.25, 0.5 and 1 scored within a few points of each other, and 0.25 scored best (53%, counting draws as half); at every temperature it beat the built-in Hard AI in 99.5–99.7% of games. It beats the network the run started from (update 929) in 98.7% of games, Medium and Easy in 99.8–99.9%, and its own checkpoints from updates 10,000, 9,000, 8,000 and 6,000 by 54–36, 57–30, 64–22 and 80–9 (wins–losses per 100 games; the rest were draws).

- **How a turn works:** `js/netai.js` turns the game's variables (pieces, terrain, turn counters, spawns, target locks) into an engine state with `SemunEngine.fromSnapshot`, the network picks a legal move, and `SemunEngine.act` applies just that move. The board and target locks are copied back into the game, the move is animated and logged, and the game's own `finishBlackTurn()` carries on, so attacks and upkeep still run through the original code. After a knight's L-jump merge the network moves again. `tests/netai.test.js` plays games through this path (random moves stand in for the network) and checks the game against the engine after every turn.
- **Who plays Black** (`aiAct()` in `ai.js`): the scripted enemy in the tutorial, the built-in campaign AI in the campaign, and the trained network (or, on Master, the scripted AI) otherwise. If a network — or, on Master, the scripted AI's code — can't load, the built-in AI plays the turn.
- **Loading:** starting a game loads the engine, `rl/encoding.js`, `js/nn.js`, `rl/scripted.js` and (Easy through Trained) that difficulty's weights (2.8 MB) in the background; if Black's first turn comes first, the status shows "Loading the AI…" until they arrive. A move takes about 100 ms for a network; Master's is the scripted AI's own decision, about 2 ms. Each side reads the whole board, as in training, but attacks only what Black can see (normal sight, `aiSightLimited` — Easy through Master all count as Single Player for this), and doesn't see animals. Each model is played in the encoding version its meta names (`netAiEncoderFor`); Easy, Medium and Hard are version 1, Trained is version 2.
- **Changing the models:** the difficulty → model table is `NETAI_LEVELS` at the top of `js/netai.js`; an entry with `model: null` (Master) plays `SemunScripted.chooseAction` directly instead of a network. `python rl/export_web.py --checkpoints <run folder>/snapshots/update_000100.pt <run folder>/snapshots/update_000400.pt --names easy medium` writes Easy and Medium; `--checkpoints <run>/latest.pt --names trained --out models` (an absolute `--out`, or Node's `require` in `tests/nn.test.js` can't find the file on Windows) writes Trained; `--run <run folder>` writes `ai-1` and `ai-2` (see below).

### AI vs AI

**🤖 AI vs AI** on the main menu shows two of Play vs AI's opponents playing each other on the map theme its own **🌲 Forest** button names (in the actions panel, next to New Match: a tap moves on to the next theme and deals a new match on it, the score carrying on; remembered with the AI picks — `aiVsAiCycleTheme` in `js/aivsai.js`), and the result screen keeps a running score for White and for Black.

- **Who plays:** right under the resources, White and Black each have **🧠 Trained / 👑 Master / ⚡ Rush / ✂ Strip / 🛡️ Guardians** buttons (three and two on a phone) (`#aivsai-pick`, `aiVsAiPick` in `js/aivsai.js`): **Trained** is the current version-2 network, **Master** the scripted AI (`rl/scripted.js`), and both sides may pick the same one — Trained against itself, or two Masters, each playing its own strategy. The default is Trained (White) against Master (Black); the picks are remembered in the browser (`localStorage`, a convenience — a blocked storage just means the default). A pick starts a fresh match with the new pairing and starts the score over, since a match or a score half played by another AI wouldn't mean much; each side keeps its colour from match to match. On a phone they sit under the resource strip, each side's five buttons beside its name, three and two. `AIVSAI_CHOICES` lists the `NETAI_LEVELS` entries (`js/netai.js`) offered. `aiVsAiLabel` names each side on the status line: a network with its training update from the model's own meta, Master with the strategy it drew for this match. Both sides play at temperature 1 ("as trained"), not each difficulty's own tuned sampling.
- **How it runs:** matches are simulated by `js/engine.js` (the game's rules, checked by the parity tests) and drawn on the normal board: pieces slide, hits flash and the log lists every move, including a helmet, an order, a Scry or a Meteor. Both AIs play in the single-player turn order with normal sight (`aiSight`, so a Rook or Siege needs a spotter or a Scry, same as Single Player); the viewer sees the whole board (Map Cheat is forced on) and there are no animals.
- **Controls:** Pause, Speed (1×, 2×, 4× or 8×; at 4× and faster, animations and sounds are skipped) and New Match take the place of Spawn, Merge and the turn button. Menu ends the match.
- **Files:** `js/aivsai.js` is the mode; it calls `netAiChoose` (`js/netai.js`) for whichever of the two is to move, the same function Single Player uses, so a scripted side (Master) or a network of any encoding version works without special-casing here. The first time it starts, it loads `js/engine.js`, `rl/encoding.js`, `js/nn.js`, `rl/scripted.js` and each side's weights, if it has any (half precision, 2.8 MB). This works on GitHub Pages and from a double-clicked `SemunCraft.html`.
- **Updating the AIs:** `python rl/export_web.py --run <run folder>` exports a run's two most-trained networks as `ai-1` and `ai-2` (`ai-1` also plays Hard) and checks `js/nn.js` against PyTorch on real positions; `--checkpoints <path> --names <name> --out <absolute path to models>` exports one network under any name (Trained's `models/trained.js` was made this way — an absolute `--out` matters on Windows, or `tests/nn.test.js`'s `require` can't find the file). Bump the `?v=` version in `SemunCraft.html` when you publish new weights or change `js/aivsai.js`/`js/netai.js` — a browser that already loaded the page under the old `?v=` keeps its cached copies of these files until it does.

### Script Load Order

The scripts are loaded in a specific order in `SemunCraft.html` because later files depend on globals/functions from earlier ones:

1. `constants.js` -- everything depends on `idx`, `adj8`, `ROWS`, `COLS`
2. `state.js` -- declares all globals (`pieces`, `turn`, `animals`, etc.); `utils/upgrades.js` follows it (every later file calls it only while a game runs)
3. `audio.js` -- `SFX` object and the audio context used by many modules; `utils/voices.js` follows it and adds `SFX.speak`
4. `music.js` -- `startBgm` / `stopBgm` (uses the audio context from audio.js)
5. `pieces/pieces.js`, then `pieces/forest.js`, `jungle.js`, `desert.js`, `ocean.js` -- `pieceSVG` used by render, drag, actions, combat and ui
6. `movement.js` -- `isTileBlocked`, `getDragDests` needed by render/combat
7. `themes.js` -- `THEMES`, `generateMap` needed by game init
8. `scenery.js`, then `render.js` -- `tileArt()` for each tile; `render()`, `flashSq()` needed by combat/actions
9. `combat.js` -- `computeActions`, `executeActions` needed by game turn flow
10. `animals.js` -- animal loop functions needed by game init
11. `actions.js` -- `executeDrop`, `handleClick` needed by drag handlers
12. `ui.js` -- `syncUI`, `setStatus` needed by game/tutorial
13. `tutorial.js` -- tutorial system (calls render, actions, UI)
14. `campaign.js` -- level data and campaign flow (calls render, UI); `utils/chapters.js` follows it (which level comes next, the menu)
15. `training.js` -- the training ground's palette and its brush (calls render, UI; `trainingMode` itself lives in state.js so the rest of the game can see it)
15. `pvp.js` -- `myColor`, `isMyTurn` needed by game/drag
16. `ai.js` -- AI strategies (calls combat, movement, render)
17. `game.js` -- `initGame`, `endTurn` (orchestrates everything)
18. `drag.js` -- event listeners (calls executeDrop, handleClick)
19. `resize.js` -- window listeners (calls resizeBoard, render)
20. `netai.js` -- trained AI (called by `ai.js` and `game.js` during play; loads `engine.js`, `rl/encoding.js`, `nn.js` and the trained weights only when a game needs them)
21. `aivsai.js` -- AI vs AI mode (calls render, UI and animation helpers; gets the networks from `netai.js`)
22. `update.js` -- stands alone: checks the live page's version and shows the reload banner

---

## Other Technical Details

- No build step, no frameworks. Works offline via `file://`, except multiplayer (the match server).
- **Web hosting (GitHub Pages)**: every path is relative, so the game runs under the `/SemunCraft/` subfolder; all external resources use HTTPS; `index.html` forwards the site root to `SemunCraft.html`.
- **Releases**: the local `<script>` tags in `SemunCraft.html` end in `?v=<version>`. Bump it on every release -- GitHub Pages lets browsers cache files for 10 minutes, and the version keeps a returning visitor from mixing old cached scripts with new ones.
- **Browser support**: current Chrome, Edge, Firefox and Safari. The layout needs at least Chrome/Edge 87, Firefox 66 or Safari 14.1 (iOS 14.5). Hiding the game controls behind the mobile title screen needs Chrome 105, Firefox 121 or Safari 15.4 and is simply skipped on older versions. On iPhones, the ring/silent switch mutes the game's Web Audio sound.
- All rendering is **DOM-based** (no canvas) -- each square is a grid cell with CSS classes for highlighting.
- Drag-and-drop is implemented via mouse/touch events with a floating ghost element; on touch screens the drag starts on touchstart so iOS doesn't cancel the gesture.
- Attack animations use flying emoji projectiles, SVG cannonballs and SVG arrow overlays. The Mage's own attack draws a wall of flame down its whole trajectory, tile by tile from the caster outward, rather than a single flash at the end (`svgFireLine`/`svgFlameShape` in `js/combat.js`). The Siege Tower fires a **flaming shell** in a high arc, trailing fire and embers, that bursts into flame on the square it hits — and the fire **runs out to the 8 squares around it**, the ones its splash damages, the straight neighbours a beat ahead of the corners, each catching, burning a moment and dying down (`svgFireShell`); the damage lands as the fire reaches them. A Rook's shot is still a plain cannonball with a small burst (`svgCannonball`). The Guardian's spiked ball — a big iron ball most of a third of a square across, with eight conical spikes — flies to the farthest tile its shot can reach on a cardinal hit — the same tile the path damage extends to — and stops at its one target on an L-jump hit, which has no such line (`svgSpikedBall`). Shots in flight are drawn on `#wep-overlay` at **z-index 8**: over every piece they pass (piece art is 1, HP pips 5, a piece on an obstacle 6) and under the fog (9), so a shot into the fog goes out of sight like anything else there. A pawn (and a fortified pawn, the same drawing in a helmet) swings its own sword instead: the blade sweeps **120°**, from 30° back over the shoulder to 90° forward, and the pawn goes with it — stepping back as the blade lifts and driving forward through the blow, along the line to that enemy whichever way it lies, diagonals included — the sword is drawn and turned on its own (`pieceSword` / `pieceWithoutSword` in `pieces/pieces.js`, turning about the hand). The drawing is mirrored for an enemy on the left, so the sword hand always leads and the shield falls to the hand on the far side (`attackAnim` in `js/combat.js`), and the blade is heard cutting the air as it comes round (`SFX.swing`, its rush scheduled across the strike).
- Board auto-resizes to fit the viewport, with separate portrait and landscape mobile layouts.
- Pieces are drawn as SVG from the `pieces/` folder. Each type has its own cute silhouette and size: a small round pawn holding a sword and a buckler (fortified: an iron helmet and a heater shield in its team’s colour), a horse-head knight, a mitred bishop with a green healing cross and a staff, a castle rook, a slim queen with long hair, a tall three-point crown and a sceptre, a broad bearded king under a flat crown with a cross, and a stub tower with a cannon barrel out of the roof for the siege tower. Bodies use the team colour (light White, dark Black) with a slight tint per type -- knights bluish, bishops greenish, rooks brick, queens pink, kings gold, siege towers stone. A dark outline plus a contrasting halo keeps them readable on any tile. Map themes only change crown/gem colours and the ground under each piece: grass and a flower (jungle), sand and a cactus (desert), ripples and bubbles (ocean). Open `pieces/preview.html` to see every set, including a solid-silhouette check.
- The three combined units are composited rather than drawn from scratch (`pieces/combined/make.js`): the **Mage** is a bishop rising out of a short rook tower, staff in hand; the **Paladin** is twin knights, the front one a half-step ahead; the **Guardian** is a knight rising out of a short rook tower, the same way the Mage does. `node pieces/combined/make-game-units.js` bakes all three, in every colour and map theme, into `pieces/units-art.js`, which `pieceSVG` (`pieces/pieces.js`) reads before falling back to `PIECE_SHAPES` — so these three are the one place a piece's board art isn't just its own entry in that table. Re-run it after changing `pieces/pieces.js`, a theme set, or `pieces/combined/make.js` itself. The same drawings are what stand in the title screen's armies (`img/make-title-wallpapers.js`).
