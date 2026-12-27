// ── MATCHMAKER ───────────────────────────────────────────────────────────────
// One Durable Object for everyone pressing Find Match. A player who finds nobody waits; the next
// one to arrive is paired with them: both are told a fresh room code and their side (the one who
// waited hosts and plays White), and both lines close. The pair then meets in that Room.
import { DurableObject } from 'cloudflare:workers';
import { acceptSocket, answerPings, closeQuietly, newRoomCode, openSockets, sendEvent } from './protocol.js';

export class Matchmaker extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    answerPings(ctx);
  }

  async fetch(request) {
    const proto = new URL(request.url).searchParams.get('proto');
    const { server, response } = acceptSocket(this.ctx, ['waiting'], proto);
    const waiting = openSockets(this.ctx, 'waiting').find(ws => ws !== server);
    if (waiting) {
      const code = newRoomCode();
      sendEvent(waiting, 'matched', { code, role: 'host' });
      sendEvent(server, 'matched', { code, role: 'guest' });
      closeQuietly(waiting, 1000, 'matched');
      closeQuietly(server, 1000, 'matched');
    } else {
      sendEvent(server, 'waiting');
    }
    return response;
  }

  // nothing to say while searching, apart from the pings answered above
  async webSocketMessage() {}

  async webSocketClose(ws, code, reason) {
    closeQuietly(ws, code, reason);
  }

  async webSocketError(ws) {
    closeQuietly(ws, 1011, 'error');
  }
}
