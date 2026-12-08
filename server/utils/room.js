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
import { DurableObject } from 'cloudflare:workers';
import { MAX_MESSAGE, acceptSocket, answerPings, cleanName, closeQuietly, openSockets, sendEvent } from './protocol.js';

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
    const others = openSockets(this.ctx).filter(ws => ROLES.some(r => this.ctx.getTags(ws).includes(r)));
    const refusal = !ROLES.includes(role) ? 'error'
      : url.searchParams.get('new') && others.length ? 'taken'
      : others.length >= 2 || others.some(ws => this.ctx.getTags(ws).includes(role)) ? 'full'
      : role === 'guest' && !url.searchParams.get('wait') && !others.length ? 'notfound'
      : null;
    // a refused line gets no seat, so its closing tells nobody that a player left
    const { server, response } = acceptSocket(this.ctx, [refusal ? 'refused' : role]);
    if (refusal) {
      sendEvent(server, refusal, { code });
      closeQuietly(server, 1000, refusal);
      return response;
    }

    server.serializeAttachment({ name: cleanName(url.searchParams.get('name')) });
    sendEvent(server, 'joined', { code, role });
    if (others.length === 1) {
      const seated = [...others, server];
      for (const ws of seated) {
        const other = seated.find(o => o !== ws);
        sendEvent(ws, 'start', { code, role: this.ctx.getTags(ws)[0], opponent: (other.deserializeAttachment() || {}).name || 'Player' });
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
