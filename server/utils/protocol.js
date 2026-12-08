// ── MATCH SERVER: SHARED PIECES ──────────────────────────────────────────────
// Room codes, the pages allowed to connect, and the server's own messages. The game's messages
// (type 'state' and 'rematch', from js/pvp.js) pass through untouched; the server's are
// {type:'srv', event, ...}, so the page can tell them apart.

// five letters a player can read out and type: no I, L, O, 0 or 1
export const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;

export function newRoomCode() {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

export function isRoomCode(s) {
  return typeof s === 'string' && s.length === CODE_LENGTH && [...s].every(c => CODE_CHARS.includes(c));
}

// the game's pages: the GitHub Pages site, a local preview, and the file opened from disk ('null')
const ALLOWED_ORIGINS = ['https://chicago-wongdontrihan.github.io', 'null'];
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function originAllowed(origin) {
  return origin === null || ALLOWED_ORIGINS.includes(origin) || LOCAL_ORIGIN.test(origin);
}

// a player's name as others see it (Open Rooms, the opponent's line in a match): letters, numbers,
// spaces and a little punctuation, at most 16 characters; anything else is dropped
export const NAME_MAX = 16;
export function cleanName(s) {
  const name = String(s || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu, '')
    .replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
  return name || 'Player';
}

// the grounds a host can pick in the lobby (js/pvp.js's pvpSelectTheme)
export const THEMES = ['forest', 'jungle', 'desert', 'ocean'];

// the largest game message passed on (a whole board is a few tens of kilobytes)
export const MAX_MESSAGE = 512 * 1024;

export function sendEvent(ws, event, extra) {
  try { ws.send(JSON.stringify({ type: 'srv', event, ...extra })); } catch (e) { /* already gone */ }
}

// the sockets of a Durable Object still open, those with a tag if one is given
export function openSockets(ctx, tag) {
  return ctx.getWebSockets(tag).filter(ws => ws.readyState === 1);
}

// a new WebSocket held by the Durable Object (hibernation API: it can sleep between messages)
export function acceptSocket(ctx, tags) {
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  ctx.acceptWebSocket(server, tags);
  return { client, server, response: new Response(null, { status: 101, webSocket: client }) };
}

// the page sends 'ping' every 25 s so phone networks keep the line open; the answer costs no wake-up
export function answerPings(ctx) {
  ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
}

export function closeQuietly(ws, code, reason) {
  try { ws.close(code === 1005 || code === 1006 || !code ? 1000 : code, reason || ''); } catch (e) { /* already closed */ }
}
