// ── PLAYERS: SIGNED-IN PLAYERS' NAMES ────────────────────────────────────────
// One Durable Object holding a small table, one row per signed-in player: their account ID (the
// Firebase token's 'sub', auth.js), the name they chose, that name's key (nameKey in protocol.js,
// unique, so no two accounts share a name) and when the row was made and last renamed. Nothing else:
// no email, no games, no ratings. Guests have no row. A player who deletes their account
// (js/account.js) deletes their row, and their name is free again.
// match-server.js calls these methods directly (Durable Object RPC): lookup on every signed-in
// connection, claim and remove from the /me endpoints.
import { DurableObject } from 'cloudflare:workers';
import { accountName, nameKey } from './protocol.js';

export class Players extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (
      uid TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
      created INTEGER NOT NULL, renamed INTEGER)`);
  }

  // the player's name, or null if they have not chosen one yet
  lookup(uid) {
    const row = this.sql.exec('SELECT name FROM players WHERE uid = ?', uid).toArray()[0];
    return row ? row.name : null;
  }

  // take a name (a first one, or a new one): {name} as tidied, or {error: 'invalid' | 'taken'}
  claim(uid, typed) {
    const name = accountName(typed);
    if (!name) return { error: 'invalid' };
    const key = nameKey(name);
    const holder = this.sql.exec('SELECT uid FROM players WHERE name_key = ?', key).toArray()[0];
    if (holder && holder.uid !== uid) return { error: 'taken' };
    const now = Date.now();
    if (this.lookup(uid) !== null) {
      this.sql.exec('UPDATE players SET name = ?, name_key = ?, renamed = ? WHERE uid = ?', name, key, now, uid);
    } else {
      this.sql.exec('INSERT INTO players (uid, name, name_key, created) VALUES (?, ?, ?, ?)', uid, name, key, now);
    }
    return { name };
  }

  // forget the player (account deletion)
  remove(uid) {
    this.sql.exec('DELETE FROM players WHERE uid = ?', uid);
    return { deleted: true };
  }
}
