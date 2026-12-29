// ── OPEN ROOMS ───────────────────────────────────────────────────────────────
// One Durable Object holding the public rooms: the lobby's Open Rooms screen. Two kinds of line
// come in (match-server.js):
//   /rooms                                   a player looking: sent the list at once, and again
//                                            whenever a room opens or goes
//   /rooms/host?code=&name=&theme=&map=&blocked=&title=&locked=1&timer=
//                                            a host showing their room: listed while this line is
//                                            open, under its title, with its map (cleanMap) and a lock if it has a password
//                                            (the password itself goes only to the Room, room.js);
//                                            &acct=1 (from match-server.js) marks a signed-in host
// A waiting room (room.js) stays listed through its match, for observers: its host's line says how it stands
// ({type:'status', players, watching, playing}) at every change.
// A room is listed by its host's own open line rather than written down anywhere, so a listing can
// never outlive its host: a closed page, a dropped phone or a redeploy takes it off by itself. The
// host's page closes the line when the room ends (js/pvp.js); if two players pick the same
// room at once, the Room (room.js) seats the first and tells the other it is full.
import { DurableObject } from 'cloudflare:workers';
import { turnSeconds } from './turn-clock.js';
import { SEATS } from './waiting-room.js';
import { THEMES, acceptSocket, answerPings, cleanIcon, cleanMap, cleanName, cleanTitle, closeQuietly, isRoomCode, openSockets, sendEvent } from './protocol.js';

// more open rooms than anyone would scroll through; past it a new room is turned away ('busy')
const MAX_LISTED = 100;

export class RoomList extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    answerPings(ctx);
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/rooms') {
      const { server, response } = acceptSocket(this.ctx, ['looking'], url.searchParams.get('proto'));
      sendEvent(server, 'rooms', { rooms: this.rooms() });
      return response;
    }

    const code = (url.searchParams.get('code') || '').toUpperCase();
    const listed = openSockets(this.ctx, 'listed');
    const refusal = !isRoomCode(code) ? 'error'
      : listed.some(ws => (ws.deserializeAttachment() || {}).code === code) ? 'taken'
      : listed.length >= MAX_LISTED ? 'busy'
      : null;
    const { server, response } = acceptSocket(this.ctx, [refusal ? 'refused' : 'listed'], url.searchParams.get('proto'));
    if (refusal) {
      sendEvent(server, refusal, { code });
      closeQuietly(server, 1000, refusal);
      return response;
    }
    const theme = url.searchParams.get('theme');
    server.serializeAttachment({
      code,
      name: cleanName(url.searchParams.get('name')),
      account: url.searchParams.get('acct') === '1',
      icon: cleanIcon(url.searchParams.get('icon')),
      title: cleanTitle(url.searchParams.get('title'), url.searchParams.get('name')),
      locked: url.searchParams.get('locked') === '1',
      timer: url.searchParams.has('timer') ? turnSeconds(url.searchParams.get('timer')) : null,   // an older page says none
      theme: THEMES.includes(theme) ? theme : THEMES[0],
      ...cleanMap(url.searchParams.get('map'), url.searchParams.get('blocked')),
      since: Date.now(),
    });
    sendEvent(server, 'listed', { code });
    this.tellLooking();
    return response;
  }

  // the open rooms, longest waiting first; 'waited' is in seconds, counted on from there by the page
  rooms() {
    const now = Date.now();
    return openSockets(this.ctx, 'listed')
      .map(ws => ws.deserializeAttachment())
      .filter(Boolean)
      .sort((a, b) => a.since - b.since)
      .map(r => ({
        code: r.code, name: r.name, account: !!r.account, icon: r.icon || null, title: r.title, locked: !!r.locked, theme: r.theme,
        ...(r.status || {}), timer: r.timer ?? null, map: r.map || '', blocked: r.blocked || null,
        waited: Math.max(0, Math.round((now - r.since) / 1000)),
      }));
  }

  tellLooking() {
    const rooms = this.rooms();
    for (const ws of openSockets(this.ctx, 'looking')) sendEvent(ws, 'rooms', { rooms });
  }

  // a host's line says how their room stands; nothing else is said on either (pings are answered above)
  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > 200 || !this.ctx.getTags(ws).includes('listed')) return;
    let msg;
    try { msg = JSON.parse(message); } catch (e) { return; }
    if (!msg || msg.type !== 'status') return;
    const count = n => Math.min(99, Math.max(0, Math.floor(Number(n)) || 0));
    const status = { players: count(msg.players), seats: SEATS.length, watching: count(msg.watching), playing: !!msg.playing };
    const room = ws.deserializeAttachment();
    if (JSON.stringify(room.status) === JSON.stringify(status)) return;
    ws.serializeAttachment({ ...room, status });
    this.tellLooking();
  }

  async webSocketClose(ws, code, reason) {
    closeQuietly(ws, code, reason);
    if (this.ctx.getTags(ws).includes('listed')) this.tellLooking();
  }

  async webSocketError(ws) {
    closeQuietly(ws, 1011, 'error');
    if (this.ctx.getTags(ws).includes('listed')) this.tellLooking();
  }
}
