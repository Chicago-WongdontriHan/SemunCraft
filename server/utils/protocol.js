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

// a hosted room's title on Open Rooms: what a name may hold plus a little more punctuation, at most
// 24 characters; with none, the host's name ("Ana’s room")
export const TITLE_MAX = 24;
export function cleanTitle(s, hostName) {
  return cleanText(s) || cleanName(hostName) + '’s room';
}
function cleanText(s) {
  return String(s || '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'!?,&#:()+-]/gu, '')
    .replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX).trim();
}

// a hosted room's password: anything typed, without spaces at either end, at most 16 characters;
// none ('') leaves the room open. The Room keeps only a hash of it with the room's code.
export const PASSWORD_MAX = 16;
export function cleanPassword(s) {
  return String(s || '').trim().slice(0, PASSWORD_MAX);
}
export async function passwordHash(code, password) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code + '\n' + password));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

// a signed-in player's name: tidied as any name is, then at least 2 characters and not one a guest
// could be mistaken for ('Guest…', 'Player'). Two accounts can't share a name: nameKey is what must
// differ, so case, spaces and . _ ' - don't count ('Ana Bell' and 'ana_bell' are the same name).
export function accountName(s) {
  const name = cleanName(s);
  const key = nameKey(name);
  return name.length >= 2 && key.length >= 2 && !/^guest/.test(key) && key !== 'player' ? name : null;
}
export function nameKey(name) {
  return String(name || '').normalize('NFKC').toLowerCase().replace(/[\s._'-]+/g, '');
}

// the icons a signed-in player may show beside their name: the game's pieces, White's or Black's (the same pool as
// PLAYER_ICONS in js/utils/player-icons.js); anything else is none (null)
const ICON_PIECES = ['pawn', 'fortified', 'knight', 'paladin', 'bishop', 'rook', 'siege', 'guardian', 'queen', 'mage', 'king', 'pip'];
export const PLAYER_ICONS = ['w', 'b'].flatMap(c => ICON_PIECES.map(p => c + '-' + p));
export function cleanIcon(s) { return PLAYER_ICONS.includes(s) ? s : null; }

// the grounds a host's map can be on (js/maps.js)
export const THEMES = ['forest', 'jungle', 'desert', 'ocean'];

// a host's map as Open Rooms shows it: its name (tidied as a title is, '' from an older page), and its
// obstacles' squares on the 9x9 board, sent as '30.31.47'; null for a Random map, laid out when the game starts
export function cleanMap(name, blocked) {
  const map = cleanText(name);
  if (!map || blocked === null) return { map, blocked: null };
  const squares = String(blocked).split('.').filter(n => /^\d{1,2}$/.test(n)).map(Number).filter(n => n < 81);
  return { map, blocked: [...new Set(squares)] };
}

// the largest game message passed on (a whole board is a few tens of kilobytes)
export const MAX_MESSAGE = 512 * 1024;

export function sendEvent(ws, event, extra) {
  try { ws.send(JSON.stringify({ type: 'srv', event, ...extra })); } catch (e) { /* already gone */ }
}

// the sockets of a Durable Object still open, those with a tag if one is given
export function openSockets(ctx, tag) {
  return ctx.getWebSockets(tag).filter(ws => ws.readyState === 1);
}

// the WebSocket protocol the game's pages offer (with 'auth.<token>' when signed in, auth.js); the
// server names it back, as a browser requires once a page offered any. match-server.js passes it on
// to the Durable Objects as ?proto=, and older pages that offer none are answered with none.
export const PROTOCOL = 'semuncraft';

// a new WebSocket held by the Durable Object (hibernation API: it can sleep between messages)
export function acceptSocket(ctx, tags, protocol) {
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);
  ctx.acceptWebSocket(server, tags);
  const headers = protocol === PROTOCOL ? { 'Sec-WebSocket-Protocol': PROTOCOL } : {};
  return { client, server, response: new Response(null, { status: 101, webSocket: client, headers }) };
}

// the page sends 'ping' every 25 s so phone networks keep the line open; the answer costs no wake-up
export function answerPings(ctx) {
  ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
}

export function closeQuietly(ws, code, reason) {
  try { ws.close(code === 1005 || code === 1006 || !code ? 1000 : code, reason || ''); } catch (e) { /* already closed */ }
}
