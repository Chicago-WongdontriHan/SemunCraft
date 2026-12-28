// ── THE TURN CLOCK ───────────────────────────────────────────────────────────
// A game's limit on each turn, kept by its Room (room.js) so that both pages go by one clock. The page
// whose turn it is plays the skip itself when told its time is up ('timeup'); three misses in a row
// lose the game ('forfeit'), which is also what ends a match against a page that has gone to sleep.
// The page's side is js/utils/turn-clock.js.
//
// The Room stores one record (it can sleep between moves; its alarm is the clock's deadline):
//   secs      seconds a turn
//   turn      'w' or 'b': whose turn is being timed
//   deadline  when it runs out (ms)
//   acted     that player has played, and their volley is being shown: the clock is stopped
//   skipped   ...and it was the page's own skip, after a timeup
//   missed    {w, b}: turns run out in a row
//   over      the game is decided: nothing is timed until a new board (a rematch)

export const TURN_CHOICES = [0, 45, 90];
export const TURN_DEFAULT = 45;       // Find Match's, and a host's who names none
export const MISSES_LOSE = 3;
const GRACE = 1500;                   // the line's delay, and a move already on its way
const VOLLEY = 30000;                 // the longest a played turn may take to be shown and sent on

// a host's choice (?timer=); `test` (wrangler dev --var TEST_TIMERS:1) lets the tests use short turns
export function turnSeconds(raw, test) {
  const n = Number(raw);
  if (raw === null || raw === '' || !Number.isInteger(n)) return TURN_DEFAULT;
  return TURN_CHOICES.includes(n) || (test && n > 0 && n <= 90) ? n : TURN_DEFAULT;
}

export function newClock(secs) {
  return { secs, turn: null, deadline: 0, acted: false, skipped: false, missed: { w: 0, b: 0 }, over: true };
}

function begin(clock, turn, now) {
  clock.turn = turn;
  clock.deadline = now + clock.secs * 1000;
  clock.acted = clock.skipped = false;
}

// when the Room's alarm should ring, or null for never
export function alarmAt(clock) {
  return clock.over ? null : clock.deadline + (clock.acted ? 0 : GRACE);
}

// what the pages are told: whose turn, and the time left (none while it is stopped or the game is over)
export function clockEvent(clock, now) {
  const running = !clock.over && !clock.acted;
  return { turn: clock.over ? null : clock.turn, secs: clock.secs, left: running ? Math.max(0, clock.deadline - now) : null };
}

// a board one page sends the other (type 'state'): true if it changed the clock
export function onState(clock, msg, now) {
  if (msg.over) {
    if (clock.over) return false;
    clock.over = true;
    return true;
  }
  if (msg.turn !== 'w' && msg.turn !== 'b') return false;
  if (clock.over) {                   // a new board
    clock.over = false;
    clock.missed = { w: 0, b: 0 };
  } else if (msg.turn === clock.turn) return false;
  else if (!clock.skipped) clock.missed[clock.turn] = 0;
  begin(clock, msg.turn, now);
  return true;
}

// the player being timed has played ({type:'acted', skipped}); once a turn
export function onActed(clock, color, skipped, now) {
  if (clock.over || clock.acted || color !== clock.turn) return false;
  clock.acted = true;
  clock.skipped = !!skipped;
  clock.deadline = now + VOLLEY;
  return true;
}

// the alarm: null if it is early or nothing is timed, else the event to tell both pages
export function onAlarm(clock, now) {
  if (clock.over || now < alarmAt(clock) - 50) return null;
  const turn = clock.turn, missed = ++clock.missed[turn];
  if (missed >= MISSES_LOSE) {
    clock.over = true;
    return { event: 'forfeit', loser: turn };
  }
  begin(clock, turn, now);            // a page that never answers misses the next one too
  return { event: 'timeup', turn, missed, of: MISSES_LOSE };
}
