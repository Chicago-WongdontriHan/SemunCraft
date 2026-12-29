// ── TIME PLAYED, AND THE DEVELOPER'S LIST OF PLAYERS ─────────────────────────
// How long each signed-in player has played, in the Players object's database (players.js): a page adds the seconds it
// has counted (js/utils/playtime.js) to the progress it sends (`played`). Only the sum, the first day and the last time
// are kept, not when or what was played. The developer's account may read it with everybody's progress (GET /players,
// js/utils/players-list.js; mayReadComments in comments.js says whose account that is).
const FIRST_MOST = 1200;   // the most a player's first report may add, in seconds
const LEEWAY = 30;

export function createPlaytimeTable(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS playtime (uid TEXT PRIMARY KEY, secs INTEGER NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL)');
}

// no more than has gone by since the last report, so that two open pages don't count twice
export function addPlaytime(sql, uid, played, now = Date.now()) {
  if (!Number.isInteger(played) || played <= 0) return;
  const row = sql.exec('SELECT last FROM playtime WHERE uid = ?', uid).toArray()[0];
  const most = row ? Math.floor((now - row.last) / 1000) + LEEWAY : FIRST_MOST;
  sql.exec(`INSERT INTO playtime (uid, secs, first, last) VALUES (?1, ?2, ?3, ?3)
    ON CONFLICT (uid) DO UPDATE SET secs = secs + ?2, last = ?3`, uid, Math.max(0, Math.min(played, most)), now);
}

export function forgetPlaytime(sql, uid) {
  sql.exec('DELETE FROM playtime WHERE uid = ?', uid);
}

// everybody who has an account, the last to play first:
// {total, players: [{name, or null without an ID yet, since, secs, last, stars, lessons}]}
export function listPlayers(sql, most = 500) {
  const rows = sql.exec(`SELECT p.name, p.created, g.data, g.updated, t.secs, t.last
    FROM (SELECT uid FROM players UNION SELECT uid FROM progress UNION SELECT uid FROM playtime) u
    LEFT JOIN players p ON p.uid = u.uid LEFT JOIN progress g ON g.uid = u.uid LEFT JOIN playtime t ON t.uid = u.uid
    ORDER BY MAX(COALESCE(t.last, 0), COALESCE(g.updated, 0), COALESCE(p.created, 0)) DESC`).toArray();
  return { total: rows.length, players: rows.slice(0, most).map(r => {
    const got = r.data ? JSON.parse(r.data) : {};
    return { name: r.name, since: r.created, secs: r.secs || 0, last: Math.max(r.last || 0, r.updated || 0, r.created || 0), stars: got.stars || [], lessons: got.lessons || [] };
  }) };
}
