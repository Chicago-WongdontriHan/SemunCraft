// ── THE WAITING ROOM ─────────────────────────────────────────────────────────
// Who sits where in a hosted room before its match (room.js; the page's side is js/utils/waiting-room.js): the
// players' seats, and any number of observers up to the room's limit. A member is what their line carries
// (its attachment): {id, seat, host, name, account, icon, ...}; seat is a side's colour or 'watch'.
export const SEATS = ['w', 'b'];      // one a side, in turn order
export const MAX_MEMBERS = 12;        // players and observers together

// where someone who comes in sits: the first empty player's seat, else they observe
export function freeSeat(entries) {
  return SEATS.find(s => !entries.some(e => e.seat === s)) || 'watch';
}

// may this member take that seat? an empty one, or observing
export function moveMember(entries, me, seat) {
  if (seat === me.seat) return false;
  return seat === 'watch' || (SEATS.includes(seat) && !entries.some(e => e.seat === seat));
}

const shown = e => ({ name: e.name, account: !!e.account, icon: e.icon || null });
// the players by side, as 'start' names them
export function namesOf(entries) {
  return Object.fromEntries(SEATS.map(s => [s, shown(entries.find(e => e.seat === s) || { name: 'Player' })]));
}

// the room as one member is shown it; passwords and accounts' IDs are never in it
export function lobbyEvent(game, entries, me) {
  return {
    code: game.code, title: game.title, locked: game.locked, theme: game.theme, map: game.map, blocked: game.blocked,
    timer: game.timer, started: game.started, seats: SEATS, you: me.id,
    members: entries.map(e => ({ id: e.id, seat: e.seat, host: !!e.host, ...shown(e) })).sort((a, b) => a.id - b.id),
  };
}
