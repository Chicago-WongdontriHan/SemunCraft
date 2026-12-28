// ── PROGRESS: THE CAMPAIGN AND THE TUTORIAL ──────────────────────────────────
// One row per signed-in player, in the Players object's database (players.js): the best stars on each
// campaign level, the tutorial lessons passed, and whether the tutorial has been left once (the title
// screen then stops putting it first). A page sends what its device has and gets back the two put
// together, so nothing earned on any device is lost and the order they arrive in doesn't matter.
// The campaign's skill picks (js/utils/skills.js) are a choice, not something earned: they can be taken back,
// so the newest one stands whole, by the time the page gives it (`skillsAt`). A page that knows nothing of
// skills sends none and changes none; which skills there are, and their prices, is the page's to check.
const MAX_LEVELS = 100, MAX_LESSONS = 100, MAX_SKILLS = 50;

export function createProgressTable(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS progress (uid TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL)');
}

// what a page sent, with anything that isn't progress left out:
// {stars: [0-3], lessons: [id], left: bool, skills: [id], skillsAt: ms, 0 when never picked}
function tidy(sent) {
  const p = sent && typeof sent === 'object' ? sent : {};
  const stars = (Array.isArray(p.stars) ? p.stars : []).slice(0, MAX_LEVELS)
    .map(n => (Number.isInteger(n) && n >= 0 && n <= 3 ? n : 0));
  const lessons = (Array.isArray(p.lessons) ? p.lessons : [])
    .filter(id => typeof id === 'string' && /^[a-z0-9-]{1,24}$/i.test(id));
  // a clock running ahead can't hold on to its choice for longer than that
  const picked = Array.isArray(p.skills) && Number.isInteger(p.skillsAt) && p.skillsAt > 0;
  const skills = picked ? [...new Set(p.skills.filter(id => typeof id === 'string' && /^[a-z0-9-]{1,24}$/i.test(id)))].slice(0, MAX_SKILLS) : [];
  return { stars, lessons, left: p.left === true, skills, skillsAt: picked ? Math.min(p.skillsAt, Date.now()) : 0 };
}

// keep the best of what the account has and what was sent, and return it
export function mergeProgress(sql, uid, sent) {
  const row = sql.exec('SELECT data FROM progress WHERE uid = ?', uid).toArray()[0];
  const had = tidy(row ? JSON.parse(row.data) : null), got = tidy(sent);
  const pick = got.skillsAt > had.skillsAt ? got : had;
  const both = {
    stars: Array.from({ length: Math.max(had.stars.length, got.stars.length) }, (_, i) => Math.max(had.stars[i] || 0, got.stars[i] || 0)),
    lessons: [...new Set([...had.lessons, ...got.lessons])].slice(0, MAX_LESSONS),
    left: had.left || got.left,
    skills: pick.skills,
    skillsAt: pick.skillsAt,
  };
  const data = JSON.stringify(both);
  if (!row || row.data !== data) {
    sql.exec('INSERT OR REPLACE INTO progress (uid, data, updated) VALUES (?, ?, ?)', uid, data, Date.now());
  }
  return both;
}

export function forgetProgress(sql, uid) {
  sql.exec('DELETE FROM progress WHERE uid = ?', uid);
}
