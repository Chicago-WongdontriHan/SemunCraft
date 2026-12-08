// ── SEMUNCRAFT MATCH SERVER ──────────────────────────────────────────────────
// The Cloudflare Worker behind online Multiplayer (js/pvp.js). GitHub Pages only serves files, so
// this pairs players and carries their moves, over an ordinary secure WebSocket that phone
// networks and firewalls let through. Every path is a WebSocket:
//   /match           Find Match: wait in the Matchmaker until someone else is searching
//   /room/new        Invite a Friend: a fresh room code, with this player as its host
//   /room/<CODE>     join a room: ?role=guest from a code or link; Find Match's pair add &wait=1
//   /rooms           Open Rooms: the public rooms, kept up to date (RoomList)
//   /rooms/host      a host's room on that list (title, map, a lock), for as long as this line stays open
// Any of the /room paths may carry &name=, the player's name their opponent sees, and &pw=, a hosted
// room's password (the host's sets it, a guest's must match it; room.js).
// Deploy: `wrangler deploy` in this folder (wrangler.toml). Local: `wrangler dev`.
import { Matchmaker } from './utils/matchmaker.js';
import { Room } from './utils/room.js';
import { RoomList } from './utils/room-list.js';
import { isRoomCode, newRoomCode, originAllowed } from './utils/protocol.js';

export { Matchmaker, Room, RoomList };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('SemunCraft match server\n', { headers: { 'content-type': 'text/plain' } });
    }
    if (!originAllowed(request.headers.get('Origin'))) return new Response('Forbidden', { status: 403 });

    if (url.pathname === '/match') {
      return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch(request);
    }
    if (url.pathname === '/rooms' || url.pathname === '/rooms/host') {
      return env.LIST.get(env.LIST.idFromName('rooms')).fetch(request);
    }

    const room = url.pathname.match(/^\/room\/([^/]+)$/);
    if (!room) return new Response('Not found', { status: 404 });
    let code = room[1].toUpperCase();
    const forward = new URL(request.url);
    if (code === 'NEW') {
      code = newRoomCode();
      forward.searchParams.set('role', 'host');
      forward.searchParams.set('new', '1');
    } else if (!isRoomCode(code)) {
      return new Response('Not a room code', { status: 400 });
    }
    forward.searchParams.set('code', code);
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(forward, request));
  },
};
