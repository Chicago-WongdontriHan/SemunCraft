// ── SEMUNCRAFT MATCH SERVER ──────────────────────────────────────────────────
// The Cloudflare Worker behind online Multiplayer (js/pvp.js). GitHub Pages only serves files, so
// this pairs players and carries their moves, over an ordinary secure WebSocket that phone
// networks and firewalls let through. The game's own paths are WebSockets:
//   /match           Find Match: wait in the Matchmaker until someone else is searching
//   /room/new        Invite a Friend: a fresh room code, with this player as its host
//   /room/<CODE>     join a room: ?role=guest from a code or link; Find Match's pair add &wait=1
//                    (&timer= is the turn clock's seconds, room.js)
//   /rooms           Open Rooms: the public rooms, kept up to date (RoomList)
//   /rooms/host      a host's room on that list (title, map, a lock), for as long as this line stays open
// Any of the /room paths may carry &name=, the player's name their opponent sees, and &pw=, a hosted
// room's password (the host's sets it, a guest's must match it; room.js).
//
// Signed-in players (Google, through Firebase; js/account.js) send their token with the WebSocket
// (auth.js). Their name is then the one their account holds (Players), whatever &name= says, and the
// rooms mark it as an account's (&acct=1, with its icon, &icon=); everyone else plays as a guest under the name they typed.
// The account's own requests are plain HTTP with 'Authorization: Bearer <token>':
//   GET  /me          {name, icon}: the account's name and icon, null until chosen
//   POST /me/icon     {icon} in (one of PLAYER_ICONS, or null for none), {icon} or {error} out
//   POST /me/name     {name} in, {name} or {error: 'invalid' | 'taken'} out: choose or change it
//   POST /me/progress {stars, lessons, left, skills, skillsAt}: a device's campaign and tutorial progress in, the account's
//                     whole progress out (utils/progress.js); {clear: true} erases it on the account
//   POST /me/delete   forget the account's name, friends, progress and shared replays ({deleted: true})
//   POST /me/replay   {data} in, {code} out: hold a replay under a short code (utils/replays.js)
// anyone, signed in or not:
//   GET  /replay/<CODE>  {data}: that replay
//   GET  /comments       {comments}: all of them, for the developer's account only; /me tells that account {reader: true}
//   GET  /players        {total, players}: every account's progress and time played, for the same account (utils/playtime.js)
//   GET  /matches        {matches}: the online matches saved, and /matches/<id> {data}: one of them, for the same account (utils/matches.js)
//   POST /comment        {words, name, version} in, {sent: true} or {error} out: a comment to the developer (utils/comments.js)
// and one more WebSocket, for signed-in players with a name only:
//   /me/live          friends: the list, who is online, requests and invites (Players)
// Deploy: `wrangler deploy` in this folder (wrangler.toml). Local: `wrangler dev`.
import { Matchmaker } from './utils/matchmaker.js';
import { Players } from './utils/players.js';
import { Room } from './utils/room.js';
import { RoomList } from './utils/room-list.js';
import { bearerToken, offeredProtocols, protocolToken, verifyIdToken } from './utils/auth.js';
import { addComment, latestComments, mayReadComments, unnameComments } from './utils/comments.js';
import { MAX_REPLAY, isReplayCode } from './utils/replays.js';
import { PROTOCOL, isRoomCode, newRoomCode, originAllowed } from './utils/protocol.js';

export { Matchmaker, Players, Room, RoomList };

function players(env) {
  return env.PLAYERS.get(env.PLAYERS.idFromName('players'));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    if (!originAllowed(origin)) return new Response('Forbidden', { status: 403 });
    if (request.headers.get('Upgrade') !== 'websocket') return account(request, env, url, origin);

    // what the room is told about who connects: set here, never taken from the page
    const forward = new URL(request.url);
    forward.searchParams.delete('uid');
    forward.searchParams.delete('acct');
    forward.searchParams.delete('icon');
    forward.searchParams.delete('proto');
    if (offeredProtocols(request).includes(PROTOCOL)) forward.searchParams.set('proto', PROTOCOL);
    if (url.pathname === '/me/live') {
      const player = await verifyIdToken(protocolToken(request), env);
      if (!player) return new Response('Sign in first', { status: 401 });
      forward.searchParams.set('uid', player.sub);
      return players(env).fetch(new Request(forward, request));
    }
    // only a room and a room's listing show names; searching and looking at the list need no check
    const named = url.pathname.startsWith('/room/') || url.pathname === '/rooms/host';
    const token = named ? protocolToken(request) : '';
    const claims = token ? await verifyIdToken(token, env) : null;
    const { name, icon } = claims ? await players(env).profile(claims.sub) : {};
    if (name) {
      forward.searchParams.set('name', name);
      forward.searchParams.set('acct', '1');
      if (icon) forward.searchParams.set('icon', icon);
    }
    // a token that doesn't check out (expired, another project's) plays as a guest

    if (url.pathname === '/match') {
      return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch(new Request(forward, request));
    }
    if (url.pathname === '/rooms' || url.pathname === '/rooms/host') {
      return env.LIST.get(env.LIST.idFromName('rooms')).fetch(new Request(forward, request));
    }

    const room = url.pathname.match(/^\/room\/([^/]+)$/);
    if (!room) return new Response('Not found', { status: 404 });
    let code = room[1].toUpperCase();
    if (code === 'NEW') {
      code = newRoomCode();
      forward.searchParams.set('role', 'host');
      forward.searchParams.set('new', '1');
    } else if (!isRoomCode(code)) {
      return new Response('Not a room code', { status: 400 });
    }
    if (name) forward.searchParams.set('uid', claims.sub);   // whose match it is, if it is saved (room.js)
    forward.searchParams.set('code', code);
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(forward, request));
  },
};

// ── THE ACCOUNT'S HTTP REQUESTS ──────────────────────────────────────────────
// asked from the game's page on another site (GitHub Pages), so each answer says that page may read
// it (CORS), and the browser's question before a POST with a token (OPTIONS) is answered first
async function account(request, env, url, origin) {
  const cors = origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
  const reply = (body, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors },
  });
  const shared = url.pathname.match(/^\/replay\/([^/]+)$/);
  if (shared && request.method === 'GET') {
    const data = isReplayCode(shared[1]) ? await players(env).replay(shared[1]) : null;
    return data ? reply({ data }) : reply({ error: 'gone' }, 404);
  }
  const routes = { '/comment': 'POST', '/comments': 'GET', '/players': 'GET', '/me/replay': 'POST', '/me': 'GET', '/me/name': 'POST', '/me/icon': 'POST', '/me/progress': 'POST', '/me/delete': 'POST' };
  const match = url.pathname.match(/^\/matches(?:\/(\d{1,12}))?$/);
  const method = match ? 'GET' : routes[url.pathname];
  if (!method) return new Response('SemunCraft match server\n', { headers: { 'content-type': 'text/plain' } });
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: {
      ...cors, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
    } });
  }
  if (request.method !== method) return reply({ error: 'method' }, 405);

  const token = bearerToken(request), claims = token ? await verifyIdToken(token, env) : null;
  const store = players(env);
  if (url.pathname === '/comment') {
    // a few a minute from one address, which is counted by Cloudflare and not written down
    if (!(await env.COMMENT_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' })).success) return reply({ error: 'soon' });
    const words = await request.text();
    if (words.length > 10000) return reply({ error: 'toolong' });
    let comment = null;
    try { comment = JSON.parse(words); } catch (e) { /* refused as empty */ }
    return reply(await addComment(env.COMMENTS, comment || {}, claims ? await store.lookup(claims.sub) : null));
  }
  if (!claims) return reply({ error: 'signin' }, 401);
  const reads = () => mayReadComments(env.COMMENTS, claims.sub, name => store.idOf(name));
  if (url.pathname === '/me') {
    // signing in must not fail because the comments can't be reached
    const [profile, reader] = await Promise.all([store.profile(claims.sub), reads().catch(() => false)]);
    return reply(reader ? { ...profile, reader } : profile);
  }
  if (url.pathname === '/comments') return await reads() ? reply({ comments: await latestComments(env.COMMENTS) }) : reply({ error: 'notyours' }, 403);
  if (url.pathname === '/players') return await reads() ? reply(await store.everybody()) : reply({ error: 'notyours' }, 403);
  if (match) {
    if (!(await reads())) return reply({ error: 'notyours' }, 403);
    if (!match[1]) return reply({ matches: await store.matches() });
    const data = await store.match(Number(match[1]));
    return data ? reply({ data }) : reply({ error: 'gone' }, 404);
  }
  if (url.pathname === '/me/delete') {
    await unnameComments(env.COMMENTS, await store.lookup(claims.sub));
    return reply(await store.remove(claims.sub));
  }
  let body = {};
  const sent = await request.text();
  if (sent.length > (url.pathname === '/me/replay' ? MAX_REPLAY + 100 : 10000)) return reply({ error: 'toolong' }, 413);
  try { body = JSON.parse(sent) || {}; } catch (e) { /* no body: an empty name, refused as invalid */ }
  if (url.pathname === '/me/replay') return reply(await store.shareReplay(claims.sub, body.data));
  if (url.pathname === '/me/progress') return reply(await store.progress(claims.sub, body));
  if (url.pathname === '/me/icon') return reply(await store.setIcon(claims.sub, body.icon === null ? null : String(body.icon)));
  // a name refused is an answer, not a failure: {error} with 200, so the page's console stays clean
  return reply(await store.claim(claims.sub, String(body.name || '')));
}
