// ── REAL-TIME GAMES ──────────────────────────────────────────────────────────
// A waiting room's host may have the match played in real time: one move every `pace` seconds from every player, in the
// order in which they reach this server (the page's side, and the rules, are in js/utils/realtime.js). The Room (room.js)
//   stamps each player's order with their side and this clock's time, and passes it to one page, the referee's
//   passes what the referee sends (the board after every order) to everyone, the referee's own page too, so that the
//     player there sees it no sooner; and a refusal ('rtno') to the one it is for
//   rings a beat for the referee every `pace` seconds while a game is on, by which everything counted in turns goes
//   names the referee: a player's page, not an AI's, the first there is; and another if it goes
export const PACES = [0, 4, 5, 8];     // 0: in turns

// the host's {type:'pace', secs}: true if it changed the game
export function setPace(game, me, msg, entries) {
  if (!me.host || !PACES.includes(msg.secs) || msg.secs === (game.pace || 0) || !allKnow(entries)) return false;
  game.pace = msg.secs;
  return true;
}
// a page from before real time can't play it: the host isn't offered it while one is in the room
export function allKnow(entries) { return entries.every(e => e.rt); }

// who referees, among the lines still there: the host if they can, else the first player, else an observer
export function pickReferee(entries, seats) {
  const people = entries.filter(e => !e.ai && e.rt && e.seat !== 'done');
  return people.find(e => e.host) || seats.map(s => people.find(e => e.seat === s)).find(Boolean) || people[0] || null;
}
