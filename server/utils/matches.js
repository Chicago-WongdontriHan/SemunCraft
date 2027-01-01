// ── ONLINE MATCHES, FOR THE DEVELOPER ────────────────────────────────────────
// The replays of finished online matches, in the Players object's database (players.js), so that the developer can see
// how people play (the user, 2027-01-01). Only a match whose two players both left "Save my online matches" on is kept:
// the room checks that and names the players (room.js), the page sends the game as it packs any replay
// (js/utils/match-replays.js; the server never opens it). The newest MAX_MATCHES stay, for KEEP_DAYS at most
// (Players' alarm takes the old ones out even when nobody plays). Only the developer's account reads them (GET /matches,
// /matches/<id>; mayReadComments in comments.js says whose that is). privacy.html tells the players all this.
import { MAX_REPLAY } from './replays.js';

export const MAX_MATCHES = 500, KEEP_DAYS = 90;
const KEEP_MS = KEEP_DAYS * 864e5;

export function createMatchTable(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS matches (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL,
    w TEXT NOT NULL, b TEXT NOT NULL, w_uid TEXT, b_uid TEXT, win TEXT NOT NULL, turns INTEGER NOT NULL, theme TEXT NOT NULL, data TEXT NOT NULL)`);
}

// what a page sends of a match, or null if it isn't one
export function cleanMatch(msg, themes) {
  const { data, win, turns, theme } = msg || {};
  if (typeof data !== 'string' || data.length > MAX_REPLAY || !/^[01][\w-]{20,}$/.test(data)) return null;
  return { data, win: win === 'w' || win === 'b' ? win : 'd', turns: Math.min(9999, Math.max(1, Math.floor(Number(turns)) || 1)), theme: themes.includes(theme) ? theme : themes[0] };
}

// players: {w: {name, uid}, b: {name, uid}}, uid null for a guest
export function storeMatch(sql, players, match, now = Date.now()) {
  const { w, b } = players;
  sql.exec('INSERT INTO matches (at, w, b, w_uid, b_uid, win, turns, theme, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    now, w.name, b.name, w.uid || null, b.uid || null, match.win, match.turns, match.theme, match.data);
  sql.exec('DELETE FROM matches WHERE id NOT IN (SELECT id FROM matches ORDER BY id DESC LIMIT ?)', MAX_MATCHES);
}

// takes out those past their time; when the next one is, or null with none left
export function dropOldMatches(sql, now = Date.now()) {
  sql.exec('DELETE FROM matches WHERE at <= ?', now - KEEP_MS);
  const first = sql.exec('SELECT MIN(at) AS at FROM matches').toArray()[0].at;
  return first === null ? null : first + KEEP_MS;
}

// the newest first, without the games themselves: [{id, at, w, b, wGuest, bGuest, win, turns, theme}]
export function listMatches(sql) {
  return sql.exec('SELECT id, at, w, b, w_uid IS NULL AS wg, b_uid IS NULL AS bg, win, turns, theme FROM matches ORDER BY id DESC').toArray()
    .map(({ wg, bg, ...m }) => ({ ...m, wGuest: !!wg, bGuest: !!bg }));
}
export function readMatch(sql, id) {
  const row = sql.exec('SELECT data FROM matches WHERE id = ?', id).toArray()[0];
  return row ? row.data : null;
}

// an account being deleted takes its matches with it
export function forgetMatches(sql, uid) {
  sql.exec('DELETE FROM matches WHERE w_uid = ?1 OR b_uid = ?1', uid);
}
