// ── THE WAITING ROOM ─────────────────────────────────────────────────────────
// Who sits where in a hosted room before its match (room.js; the page's side is js/utils/waiting-room.js): the
// players' seats, and any number of observers up to the room's limit. A member is what their line carries
// (its attachment): {id, seat, host, name, account, icon, ...}; seat is a side's colour or 'watch'.
// The host picks how many players (`size`: 2, and with pages that know such games 3 or 4). With 3 or 4 `teams` says
// who is with whom, {w:1, b:2, ...}: the host picks how many teams (2 up to a team each) and puts players in them,
// and a player may change their own.
import { allKnow } from './realtime.js';

export const SEATS = ['w', 'b', 'r', 'u'];      // White, Black, Red, Blue
export const seatsOf = game => SEATS.slice(0, game.size || 2);
// A seat may be an AI's (js/utils/ai-seats.js): a member whose line is held by the page of the player who added it.
// Its line carries `ai`, its level, and `by`, that player's id; it is seated only where it was asked for
export const AI_LEVELS = ['easy', 'medium', 'hard', 'master'];
export const aiLevel = v => (AI_LEVELS.includes(v) ? v : null);
// "Hard AI", and "Hard AI 2" beside one of its kind
export function aiName(level, entries) {
  const base = level[0].toUpperCase() + level.slice(1) + ' AI', taken = entries.map(e => e.name);
  let name = base;
  for (let k = 2; taken.includes(name); k++) name = base + ' ' + k;
  return name;
}
// the host may send any AI away, a player the ones they added
export function mayRemove(me, them) { return !!them && !!them.ai && (me.host || them.by === me.id); }
export const MAX_MEMBERS = 12;        // players and observers together

// where someone who comes in sits: the first empty player's seat, else they observe
export function freeSeat(entries, seats) {
  return seats.find(s => !entries.some(e => e.seat === s)) || 'watch';
}

// may this member take that seat? an empty one, or observing
export function moveMember(entries, me, seat, seats) {
  if (seat === me.seat) return false;
  return seat === 'watch' || (seats.includes(seat) && !entries.some(e => e.seat === seat));
}

// everyone on their own, or shared out in turn among fewer teams
export function evenTeams(seats, count) {
  return Object.fromEntries(seats.map((s, i) => [s, 1 + i % count]));
}

// the host's {type:'size'}, {type:'teams'} and {type:'cheat', on} (may players use Map Cheat? yes unless the host says no), and a player's or the host's {type:'team', seat, team}: true if it changed the game
export function setGame(game, me, msg) {
  if (msg.type === 'size') {
    if (!me.host || ![2, 3, 4].includes(msg.size) || msg.size === (game.size || 2)) return false;
    game.size = msg.size;
    game.count = game.size;
    game.teams = evenTeams(seatsOf(game), game.size);
    return true;
  }
  if (msg.type === 'cheat') {
    if (!me.host || typeof msg.on !== 'boolean' || msg.on === cheatOn(game)) return false;
    game.cheat = msg.on;
    return true;
  }
  const seats = seatsOf(game), count = teamCount(game);
  if (seats.length < 3) return false;
  if (msg.type === 'teams') {
    if (!me.host || !Number.isInteger(msg.count) || msg.count < 2 || msg.count > seats.length) return false;
    game.count = msg.count;
    game.teams = evenTeams(seats, msg.count);
    return true;
  }
  if (msg.type !== 'team' || !seats.includes(msg.seat) || !(me.host || me.seat === msg.seat)) return false;
  if (!Number.isInteger(msg.team) || msg.team < 1 || msg.team > count) return false;
  game.teams[msg.seat] = msg.team;
  return true;
}
export function cheatOn(game) { return game.cheat !== false; }
export function teamCount(game) { return game.count || seatsOf(game).length; }

// can the match begin? every seat taken, and somebody in every team
export function ready(game, entries) {
  const seats = seatsOf(game);
  if (!seats.every(s => entries.some(e => e.seat === s))) return false;
  return seats.length < 3 || new Set(seats.map(s => game.teams[s])).size === teamCount(game);
}

const shown = e => ({ name: e.name, account: e.ai ? null : !!e.account, icon: e.icon || null });
// the players by side, as 'start' names them
export function namesOf(entries, seats) {
  return Object.fromEntries(seats.map(s => [s, shown(entries.find(e => e.seat === s) || { name: 'Player' })]));
}

// the room as one member is shown it; passwords and accounts' IDs are never in it
export function lobbyEvent(game, entries, me) {
  return {
    code: game.code, title: game.title, locked: game.locked, theme: game.theme, map: game.map, blocked: game.blocked,
    timer: game.timer, started: game.started, seats: seatsOf(game), you: me.id,
    ...(game.big ? { teams: seatsOf(game).length > 2 ? game.teams : null, count: teamCount(game), cheat: cheatOn(game), ais: true, ready: ready(game, entries), ...(allKnow(entries) || game.pace ? { pace: game.pace || 0 } : {}) } : {}),
    members: entries.map(e => ({ id: e.id, seat: e.seat, host: !!e.host, ...shown(e), ...(e.ai ? { ai: e.ai, by: e.by } : {}) })).sort((a, b) => a.id - b.id),
  };
}
