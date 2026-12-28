// ── REPLAYS SHARED ───────────────────────────────────────────────────────────
// Two tables in the Players object's database (players.js). `replays` holds the games signed-in players shared by a
// short link: the game as the page packs it (js/utils/replay-store.js; the server never opens it), under a code anyone
// with the link can fetch. Each player's newest MAX_SHARED stay; an older one makes room, and its link stops working.
// `replay_inbox` holds what friends sent each other: only the code, who sent it and when, until the receiver takes it
// off their list, MAX_INBOX at most.
import { CODE_CHARS } from './protocol.js';

export const MAX_REPLAY = 200 * 1024;    // letters; a long game is a few tens of thousand
const MAX_SHARED = 100, MAX_INBOX = 30, CODE_LENGTH = 8;

export function createReplayTables(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS replays (code TEXT PRIMARY KEY, uid TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL)');
  sql.exec('CREATE INDEX IF NOT EXISTS replays_uid ON replays (uid, at)');
  sql.exec(`CREATE TABLE IF NOT EXISTS replay_inbox (
    uid TEXT NOT NULL, code TEXT NOT NULL, sender TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (uid, code))`);
}

export function isReplayCode(s) {
  return typeof s === 'string' && s.length === CODE_LENGTH && [...s].every(c => CODE_CHARS.includes(c));
}
function newCode() {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

// {code}, the same one for a game this player shared before; or {error: 'invalid'}
export function storeReplay(sql, uid, data) {
  if (typeof data !== 'string' || data.length > MAX_REPLAY || !/^[01][\w-]{20,}$/.test(data)) return { error: 'invalid' };
  const was = sql.exec('SELECT code FROM replays WHERE uid = ? AND data = ?', uid, data).toArray()[0];
  if (was) return { code: was.code };
  const code = newCode();
  sql.exec('INSERT INTO replays (code, uid, at, data) VALUES (?, ?, ?, ?)', code, uid, Date.now(), data);
  sql.exec('DELETE FROM replays WHERE uid = ? AND code NOT IN (SELECT code FROM replays WHERE uid = ? ORDER BY at DESC, rowid DESC LIMIT ?)', uid, uid, MAX_SHARED);
  sql.exec('DELETE FROM replay_inbox WHERE sender = ? AND code NOT IN (SELECT code FROM replays)', uid);
  return { code };
}
export function readReplay(sql, code) {
  const row = sql.exec('SELECT data FROM replays WHERE code = ?', code).toArray()[0];
  return row ? row.data : null;
}

export function sendReplay(sql, uid, friend, code) {
  if (!isReplayCode(code) || !sql.exec('SELECT 1 FROM replays WHERE code = ? AND uid = ?', code, uid).toArray().length) return { error: 'gone' };
  sql.exec('INSERT OR REPLACE INTO replay_inbox (uid, code, sender, at) VALUES (?, ?, ?, ?)', friend, code, uid, Date.now());
  sql.exec('DELETE FROM replay_inbox WHERE uid = ? AND code NOT IN (SELECT code FROM replay_inbox WHERE uid = ? ORDER BY at DESC, rowid DESC LIMIT ?)', friend, friend, MAX_INBOX);
  return { state: 'sent' };
}
export function dropReplay(sql, uid, code) {
  sql.exec('DELETE FROM replay_inbox WHERE uid = ? AND code = ?', uid, String(code));
}
// what friends sent this player, newest first: [{code, name, at}]
export function replayInbox(sql, uid) {
  return sql.exec('SELECT i.code, p.name, i.at FROM replay_inbox i JOIN players p ON p.uid = i.sender WHERE i.uid = ? ORDER BY i.at DESC', uid).toArray();
}

export function forgetReplays(sql, uid) {
  sql.exec('DELETE FROM replays WHERE uid = ?', uid);
  sql.exec('DELETE FROM replay_inbox WHERE uid = ? OR sender = ?', uid, uid);
}
