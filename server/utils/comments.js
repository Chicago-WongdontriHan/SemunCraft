// ── COMMENTS TO THE DEVELOPER ────────────────────────────────────────────────
// What a player writes in Settings → Comment (js/utils/comments.js), kept in a small D1 database only the owner of the
// Cloudflare account can read (server/read-comments.js). With the words go the player's name, whether it is an account's,
// and the game's version. No address, account ID or anything else about the device is written down.
export const MAX_COMMENT = 1000;
const A_DAY = 300;   // more in a day than players write: past it nobody is added until tomorrow

const TABLE = `CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY, at INTEGER NOT NULL, words TEXT NOT NULL, name TEXT NOT NULL, account INTEGER NOT NULL, version TEXT NOT NULL)`;
const plain = (text, most) => String(text ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, most);

// {sent: true}, or {error: 'empty' | 'toolong' | 'busy'}. `name` is the account's, or null for a guest, who gives their own
export async function addComment(db, body, name) {
  const words = plain(body.words, MAX_COMMENT + 1);
  if (!words) return { error: 'empty' };
  if (words.length > MAX_COMMENT) return { error: 'toolong' };
  await db.prepare(TABLE).run();
  const now = Date.now();
  const row = await db.prepare(`INSERT INTO comments (at, words, name, account, version)
    SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM comments WHERE at > ?6) < ?7`)
    .bind(now, words, name || plain(body.name, 24) || 'A guest', name ? 1 : 0, plain(body.version, 20), now - 864e5, A_DAY).run();
  return row.meta.changes ? { sent: true } : { error: 'busy' };
}
// an account being deleted: its comments stay, without the name
export async function unnameComments(db, name) {
  if (!name) return;
  await db.prepare(TABLE).run();
  await db.prepare(`UPDATE comments SET name = 'A deleted account', account = 0 WHERE account = 1 AND name = ?1`).bind(name).run();
}

// ── reading them in the game (Settings → Read comments) ──
// Only the developer's account may. Its player name is put in the table comment_reader by hand, through Cloudflare:
//   INSERT INTO comment_reader (name) VALUES ('...')
// The first question after that looks up that name's account ID, and from then on only the ID counts, so whoever takes the
// name later may not read. `idOf(name)` is that account's ID, or null.
const READER = 'CREATE TABLE IF NOT EXISTS comment_reader (name TEXT NOT NULL, uid TEXT)';
export async function mayReadComments(db, uid, idOf) {
  await db.prepare(READER).run();
  const row = await db.prepare('SELECT name, uid FROM comment_reader LIMIT 1').first();
  if (!row) return false;
  if (row.uid) return row.uid === uid;
  const found = await idOf(row.name);
  if (found) await db.prepare('UPDATE comment_reader SET uid = ?1 WHERE uid IS NULL').bind(found).run();
  return !!found && found === uid;
}
export async function latestComments(db) {
  await db.prepare(TABLE).run();
  return (await db.prepare('SELECT at, words, name, account, version FROM comments ORDER BY at DESC LIMIT 200').all()).results;
}
