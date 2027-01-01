// ── ONLINE MATCHES ONCE SAVED ────────────────────────────────────────────────
// For part of 2027-01-01 finished online matches were saved for the developer; the user then asked for none to be, for
// the storage it would take. Nothing is added here any more and nobody can read it. What is left sees the few that were
// saved out: gone KEEP_DAYS after they were played (Players' alarm, players.js), or with the account of either player,
// as those players were told. From 2027-04-02 on the table is empty, and this file can go.
const KEEP_MS = 90 * 864e5;

export function createMatchTable(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS matches (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL,
    w TEXT NOT NULL, b TEXT NOT NULL, w_uid TEXT, b_uid TEXT, win TEXT NOT NULL, turns INTEGER NOT NULL, theme TEXT NOT NULL, data TEXT NOT NULL)`);
}
// takes out those past their time; when the next one is, or null with none left
export function dropOldMatches(sql, now = Date.now()) {
  sql.exec('DELETE FROM matches WHERE at <= ?', now - KEEP_MS);
  const first = sql.exec('SELECT MIN(at) AS at FROM matches').toArray()[0].at;
  return first === null ? null : first + KEEP_MS;
}
export function forgetMatches(sql, uid) {
  sql.exec('DELETE FROM matches WHERE w_uid = ?1 OR b_uid = ?1', uid);
}
