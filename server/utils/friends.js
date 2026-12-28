// ── FRIENDS: WHO IS FRIENDS WITH WHOM ────────────────────────────────────────
// One row per pair of signed-in players, in the Players object's database (players.js): who asked
// whom, and where it stands: 'pending', 'friends', or 'declined' (kept a week, so the one turned
// down can't ask again at once). Rows hold account IDs, so a friend who changes their name stays a
// friend; players only ever see and send names. These functions read and change the table; players.js
// tells the players concerned.
import { cleanIcon, nameKey } from './protocol.js';

export const MAX_FRIENDS = 100;
export const MAX_REQUESTS = 50;      // waiting for an answer, sent or received
const ASK_AGAIN = 7 * 24 * 3600 * 1000;

export function createFriendsTable(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS friends (
    asker TEXT NOT NULL, asked TEXT NOT NULL, state TEXT NOT NULL, since INTEGER NOT NULL,
    PRIMARY KEY (asker, asked))`);
  sql.exec('CREATE INDEX IF NOT EXISTS friends_asked ON friends (asked)');
}

// the account behind a name as typed: {uid, name}, or undefined
export function playerNamed(sql, name) {
  return sql.exec('SELECT uid, name FROM players WHERE name_key = ?', nameKey(name)).toArray()[0];
}

function pair(sql, a, b) {
  return sql.exec('SELECT * FROM friends WHERE (asker = ? AND asked = ?) OR (asker = ? AND asked = ?)', a, b, b, a).toArray()[0];
}
function drop(sql, row) {
  sql.exec('DELETE FROM friends WHERE asker = ? AND asked = ?', row.asker, row.asked);
}
function setState(sql, row, state) {
  sql.exec('UPDATE friends SET state = ?, since = ? WHERE asker = ? AND asked = ?', state, Date.now(), row.asker, row.asked);
}
function count(sql, where, ...values) {
  return sql.exec('SELECT COUNT(*) AS n FROM friends WHERE ' + where, ...values).one().n;
}
function friendCount(sql, uid) {
  return count(sql, "state = 'friends' AND (asker = ? OR asked = ?)", uid, uid);
}

export function areFriends(sql, a, b) {
  const row = pair(sql, a, b);
  return !!row && row.state === 'friends';
}

export function friendIds(sql, uid) {
  return sql.exec("SELECT asker, asked FROM friends WHERE state = 'friends' AND (asker = ? OR asked = ?)", uid, uid)
    .toArray().map(r => (r.asker === uid ? r.asked : r.asker));
}

// uid's friends and open requests: {friends: [{uid, name}], incoming: [name], outgoing: [name],
// icons: {name: icon} of all of them that have one}
export function friendLists(sql, uid) {
  const rows = sql.exec(`SELECT f.asker, f.state, p.uid, p.name, p.icon FROM friends f
    JOIN players p ON p.uid = CASE WHEN f.asker = ? THEN f.asked ELSE f.asker END
    WHERE (f.asker = ? OR f.asked = ?) AND f.state != 'declined' ORDER BY p.name_key`, uid, uid, uid).toArray();
  const pending = mine => rows.filter(r => r.state === 'pending' && (r.asker === uid) === mine).map(r => r.name);
  return {
    friends: rows.filter(r => r.state === 'friends').map(r => ({ uid: r.uid, name: r.name })),
    incoming: pending(false), outgoing: pending(true),
    icons: Object.fromEntries(rows.filter(r => cleanIcon(r.icon)).map(r => [r.name, r.icon])),
  };
}

// ask someone to be a friend, or accept their request if they asked first: {state} or {error}
export function askFriend(sql, uid, other) {
  if (uid === other) return { error: 'self' };
  const row = pair(sql, uid, other);
  if (row && row.state === 'friends') return { error: 'already' };
  if (row && row.state === 'pending' && row.asker === uid) return { state: 'pending' };
  if (friendCount(sql, uid) >= MAX_FRIENDS) return { error: 'full' };
  if (friendCount(sql, other) >= MAX_FRIENDS) return { error: 'theirfull' };
  if (row && row.state === 'pending') { setState(sql, row, 'friends'); return { state: 'friends' }; }
  if (row && row.asker === uid && Date.now() - row.since < ASK_AGAIN) return { error: 'wait' };
  if (count(sql, "state = 'pending' AND asker = ?", uid) >= MAX_REQUESTS) return { error: 'full' };
  if (count(sql, "state = 'pending' AND asked = ?", other) >= MAX_REQUESTS) return { error: 'theirfull' };
  if (row) drop(sql, row);
  sql.exec("INSERT INTO friends (asker, asked, state, since) VALUES (?, ?, 'pending', ?)", uid, other, Date.now());
  return { state: 'pending' };
}

// say yes to a request; nothing happens if it was withdrawn meanwhile
export function acceptFriend(sql, uid, other) {
  const row = pair(sql, uid, other);
  if (!row || row.state !== 'pending' || row.asked !== uid) return { error: 'gone' };
  return askFriend(sql, uid, other);
}

// end a friendship, take back a request of your own, or decline theirs
export function removeFriend(sql, uid, other) {
  const row = pair(sql, uid, other);
  if (!row || row.state === 'declined') return { error: 'gone' };
  if (row.state === 'pending' && row.asked === uid) setState(sql, row, 'declined');
  else drop(sql, row);
  return { state: 'none' };
}

export function forgetPlayer(sql, uid) {
  sql.exec('DELETE FROM friends WHERE asker = ? OR asked = ?', uid, uid);
}
