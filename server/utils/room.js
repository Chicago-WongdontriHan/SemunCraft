// ── ROOM ─────────────────────────────────────────────────────────────────────
// One Durable Object per game, named by its room code. It seats two players, a host (White, who
// deals the board) and a guest, tells both 'start' once both are in, then passes each one's
// messages to the other and tells the one left behind when the other leaves. It keeps nothing:
// the game's state lives in the two pages, as it did when they connected directly.
//
// How a player comes in (the query string of /room/<code>, set by match-server.js and js/pvp.js):
//   role=host&new=1   Invite a Friend made this code: the room must be empty ('taken' if not)
//   role=guest        typed a code or opened an invite link: the host must be there ('notfound')
//   role=...&wait=1   Find Match paired them: either may arrive first
//   &name=...         the player's name, told to the other one in 'start' (as 'opponent')
//   &acct=1           set by match-server.js, never the page: the name is a signed-in account's,
//                     told to the other player in 'start' (as 'opponentAccount'); else a guest's
//   &pw=...           a host's (with new=1): the room's password, from Open Rooms' ＋ Host a Room;
//                     a guest's: the password they typed. A guest to a room with one is turned
//                     away with 'password' until it matches ({wrong:true} once they gave one).
import { DurableObject } from 'cloudflare:workers';
import { MAX_MESSAGE, acceptSocket, answerPings, cleanName, cleanPassword, closeQuietly, openSockets, passwordHash, sendEvent } from './protocol.js';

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
      lock: role === 'host' && fresh ? hash : null,
    });
    sendEvent(server, 'joined', { code, role });
    if (others.length === 1) {
      const seated = [...others, server];
      for (const ws of seated) {
        const other = seated.find(o => o !== ws), them = other.deserializeAttachment() || {};
        sendEvent(ws, 'start', { code, role: this.ctx.getTags(ws)[0], opponent: them.name || 'Player', opponentAccount: !!them.account });
      }
    }
    return response;
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > MAX_MESSAGE) return;
    const role = this.ctx.getTags(ws)[0];
    for (const other of openSockets(this.ctx)) {
      if (other !== ws && this.ctx.getTags(other)[0] !== role) {
        try { other.send(message); } catch (e) { /* gone; its close tells the sender */ }
      }
    }
  }

  async webSocketClose(ws, code, reason) {
    this.playerLeft(ws);
    closeQuietly(ws, code, reason);
  }

  async webSocketError(ws) {
    this.playerLeft(ws);
    closeQuietly(ws, 1011, 'error');
  }

  playerLeft(ws) {
    const tags = this.ctx.getTags(ws);
    if (!ROLES.some(r => tags.includes(r))) return;
    for (const other of openSockets(this.ctx)) {
      if (other !== ws) sendEvent(other, 'left');
    }
  }
}
