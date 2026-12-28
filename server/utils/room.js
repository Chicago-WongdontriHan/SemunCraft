// ── ROOM ─────────────────────────────────────────────────────────────────────
// One Durable Object per game, named by its room code. It seats two players, a host (White, who
// deals the board) and a guest, tells both 'start' once both are in, then passes each one's
// messages to the other and tells the one left behind when the other leaves. The game's state lives
// in the two pages, as it did when they connected directly; all the room keeps is the turn clock
// (turn-clock.js), until the players leave.
//
// How a player comes in (the query string of /room/<code>, set by match-server.js and js/pvp.js):
//   role=host&new=1   Invite a Friend made this code: the room must be empty ('taken' if not)
//   role=guest        typed a code or opened an invite link: the host must be there ('notfound')
//   role=...&wait=1   Find Match paired them: either may arrive first
//   &name=...         the player's name, told to the other one in 'start' (as 'opponent')
//   &acct=1           set by match-server.js, never the page: the name is a signed-in account's,
//                     told to the other player in 'start' (as 'opponentAccount'); else a guest's
//   &icon=...         also from match-server.js: the account's icon (as 'opponentIcon')
//   &pw=...           a host's (with new=1): the room's password, from Open Rooms' ＋ Host a Room;
//                     a guest's: the password they typed. A guest to a room with one is turned
//                     away with 'password' until it matches ({wrong:true} once they gave one).
//   &clock=1          the page knows the turn clock; with an older page in the game there is none
//   &timer=...        a host's (with new=1): seconds a turn, 0 for none. Find Match's is always 45.
//                     'start' tells both what it is (timer)
import { DurableObject } from 'cloudflare:workers';
import { TURN_DEFAULT, alarmAt, clockEvent, newClock, onActed, onAlarm, onState, turnSeconds } from './turn-clock.js';
import { MAX_MESSAGE, acceptSocket, answerPings, cleanIcon, cleanName, cleanPassword, closeQuietly, openSockets, passwordHash, sendEvent } from './protocol.js';

const ROLES = ['host', 'guest'];

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    answerPings(ctx);
  }

  async fetch(request) {
    const url = new URL(request.url);
    const code = url.searchParams.get('code') || '';
    const role = url.searchParams.get('role');
    const fresh = !!url.searchParams.get('new');
    const password = cleanPassword(url.searchParams.get('pw'));
    // hashed first, so that from reading the seats to taking one nothing waits and no one slips in
    const hash = password ? await passwordHash(code, password) : null;
    const others = openSockets(this.ctx).filter(ws => ROLES.some(r => this.ctx.getTags(ws).includes(r)));
    // the host's seat holds the room's lock (the hash of its password), if it has one
    const host = others.find(ws => this.ctx.getTags(ws).includes('host'));
    const lock = host && (host.deserializeAttachment() || {}).lock;
    const refusal = !ROLES.includes(role) ? 'error'
      : fresh && others.length ? 'taken'
      : others.length >= 2 || others.some(ws => this.ctx.getTags(ws).includes(role)) ? 'full'
      : role === 'guest' && !url.searchParams.get('wait') && !others.length ? 'notfound'
      : role === 'guest' && lock && hash !== lock ? 'password'
      : null;
    // a refused line gets no seat, so its closing tells nobody that a player left
    const { server, response } = acceptSocket(this.ctx, [refusal ? 'refused' : role], url.searchParams.get('proto'));
    if (refusal) {
      sendEvent(server, refusal, refusal === 'password' ? { code, wrong: !!password } : { code });
      closeQuietly(server, 1000, refusal);
      return response;
    }

    server.serializeAttachment({
      name: cleanName(url.searchParams.get('name')),
      account: url.searchParams.get('acct') === '1',
      icon: cleanIcon(url.searchParams.get('icon')),
      lock: role === 'host' && fresh ? hash : null,
      clock: url.searchParams.get('clock') === '1',
      timer: role !== 'host' ? null : fresh ? turnSeconds(url.searchParams.get('timer'), this.env.TEST_TIMERS) : TURN_DEFAULT,
    });
    sendEvent(server, 'joined', { code, role });
    if (others.length === 1) {
      const seated = [...others, server], entries = seated.map(ws => ws.deserializeAttachment() || {});
      const timer = entries.every(e => e.clock) ? (entries.find(e => e.timer !== null) || {}).timer || 0 : 0;
      // written first, so a move can't come in before its clock is there (nothing else runs meanwhile)
      await this.ctx.storage.deleteAlarm();
      if (timer) await this.ctx.storage.put('clock', newClock(timer));
      else await this.ctx.storage.delete('clock');
      for (const ws of seated) {
        const other = seated.find(o => o !== ws), them = other.deserializeAttachment() || {};
        sendEvent(ws, 'start', { code, role: this.ctx.getTags(ws)[0], opponent: them.name || 'Player', opponentAccount: !!them.account, opponentIcon: them.icon || null, timer });
      }
    }
    return response;
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > MAX_MESSAGE) return;
    const role = this.ctx.getTags(ws)[0];
    if (!ROLES.includes(role)) return;
    let msg = null;
    try { msg = JSON.parse(message); } catch (e) { /* passed on as it is */ }
    if (msg && msg.type === 'acted') {   // for the clock alone
      await this.timed(clock => onActed(clock, role === 'host' ? 'w' : 'b', msg.skipped, Date.now()));
      return;
    }
    for (const other of openSockets(this.ctx)) {
      if (other !== ws && this.ctx.getTags(other)[0] !== role) {
        try { other.send(message); } catch (e) { /* gone; its close tells the sender */ }
      }
    }
    if (msg && msg.type === 'state') await this.timed(clock => onState(clock, msg, Date.now()));
  }

  // changes the game's clock, if it has one: kept, its alarm set, and both players told
  async timed(change) {
    const clock = await this.ctx.storage.get('clock');
    if (!clock || !change(clock)) return;
    await this.keepClock(clock);
    this.tellPlayers('clock', clockEvent(clock, Date.now()));
  }

  async keepClock(clock) {
    await this.ctx.storage.put('clock', clock);
    const at = alarmAt(clock);
    if (at === null) await this.ctx.storage.deleteAlarm(); else await this.ctx.storage.setAlarm(at);
  }

  tellPlayers(event, extra) {
    for (const ws of openSockets(this.ctx)) if (ROLES.includes(this.ctx.getTags(ws)[0])) sendEvent(ws, event, extra);
  }

  // a turn has run out (or the alarm was early: set it again)
  async alarm() {
    const clock = await this.ctx.storage.get('clock');
    if (!clock || clock.over) return;
    const told = onAlarm(clock, Date.now());
    await this.keepClock(clock);
    if (!told) return;
    const { event, ...extra } = told;
    this.tellPlayers(event, extra);
    this.tellPlayers('clock', clockEvent(clock, Date.now()));
  }

  async webSocketClose(ws, code, reason) {
    await this.playerLeft(ws);
    closeQuietly(ws, code, reason);
  }

  async webSocketError(ws) {
    await this.playerLeft(ws);
    closeQuietly(ws, 1011, 'error');
  }

  async playerLeft(ws) {
    const tags = this.ctx.getTags(ws);
    if (!ROLES.some(r => tags.includes(r))) return;
    for (const other of openSockets(this.ctx)) {
      if (other !== ws) sendEvent(other, 'left');
    }
    // the match is over, and its clock with it
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}
