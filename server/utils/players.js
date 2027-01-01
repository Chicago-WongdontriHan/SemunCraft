// ── PLAYERS: SIGNED-IN PLAYERS' NAMES, FRIENDS AND PROGRESS ──────────────────
// One Durable Object holding a small table, one row per signed-in player: their account ID (the
// Firebase token's 'sub', auth.js), the name they chose, that name's key (nameKey in protocol.js,
// unique, so no two accounts share a name), the icon they picked (cleanIcon) and when the row was made and last renamed; and beside it
// the friends table (friends.js) and the campaign and tutorial progress (progress.js) with the time played (playtime.js). Nothing else: no
// email, no ratings, and no games but the replays a player chose to share (replays.js) and the online matches both players let be saved (matches.js). Guests have no row. A player who deletes their account (js/account.js)
// deletes their row, friendships, progress, time played, shared replays and saved matches, and their name is free again.
// match-server.js calls these methods directly (Durable Object RPC): lookup on every signed-in
// connection, claim, setIcon, progress and remove from the /me endpoints.
//
// The friends' line, /me/live (js/utils/friends.js): a signed-in player's page keeps one open while
// the game is, which is what "online" means; who is online is never written down. The page sends
//   {type:'add'|'accept'|'remove', name}   ask, accept; end, take back or decline (friends.js)
//   {type:'busy', busy}                    in an online match, so not to be invited
//   {type:'invite', name, code}            ask a friend into the room this page has just opened
//   {type:'uninvite'}                      the room is gone (also when the line closes)
//   {type:'answer', name, code, join}      an invited player's Join or Not now
//   {type:'replay', name, code}            send a friend a replay this player has shared
//   {type:'replay-drop', code}             take one a friend sent off this player's list
// and is sent, as the server's events: 'friends' (the whole list, at first and at every change),
// 'result' ({action, name, state | error}), 'invite' ({name, icon, code}) and 'uninvited' ({name, code}), 'declined' ({name}),
// 'replay' ({name}: a friend just sent one). 'friends' carries the replays friends sent, too.
import { DurableObject } from 'cloudflare:workers';
import { acceptFriend, areFriends, askFriend, createFriendsTable, forgetPlayer, friendIds, friendLists, playerNamed, removeFriend } from './friends.js';
import { createMatchTable, dropOldMatches, forgetMatches, listMatches, readMatch, storeMatch } from './matches.js';
import { addPlaytime, createPlaytimeTable, forgetPlaytime, listPlayers } from './playtime.js';
import { createProgressTable, forgetProgress, mergeProgress } from './progress.js';
import { createReplayTables, dropReplay, forgetReplays, readReplay, replayInbox, sendReplay, storeReplay } from './replays.js';
import { acceptSocket, accountName, answerPings, cleanIcon, closeQuietly, isRoomCode, nameKey, openSockets, sendEvent } from './protocol.js';

// more pages of one player than anyone has open
const MAX_LINES = 10;
const lineTag = uid => 'uid:' + uid;

export class Players extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (
      uid TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
      created INTEGER NOT NULL, renamed INTEGER)`);
    // icons came later (2026-12-28): a table from before has no column for them
    if (!this.sql.exec('PRAGMA table_info(players)').toArray().some(c => c.name === 'icon')) this.sql.exec('ALTER TABLE players ADD COLUMN icon TEXT');
    createFriendsTable(this.sql);
    createProgressTable(this.sql);
    createPlaytimeTable(this.sql);
    createReplayTables(this.sql);
    createMatchTable(this.sql);
    answerPings(ctx);
  }

  // the player's name, or null if they have not chosen one yet
  lookup(uid) {
    const row = this.sql.exec('SELECT name FROM players WHERE uid = ?', uid).toArray()[0];
    return row ? row.name : null;
  }

  // whose name that is: their account ID, or null
  idOf(name) {
    const row = this.sql.exec('SELECT uid FROM players WHERE name_key = ?', nameKey(name)).toArray()[0];
    return row ? row.uid : null;
  }

  // what others see of the player: {name, icon}, each null until chosen
  profile(uid) {
    const row = this.sql.exec('SELECT name, icon FROM players WHERE uid = ?', uid).toArray()[0];
    return row ? { name: row.name, icon: cleanIcon(row.icon) } : { name: null, icon: null };
  }

  // pick an icon from the pool, or null for none: {icon}, or {error: 'invalid' | 'noname'}
  setIcon(uid, icon) {
    if (icon !== null && cleanIcon(icon) === null) return { error: 'invalid' };
    if (this.lookup(uid) === null) return { error: 'noname' };
    this.sql.exec('UPDATE players SET icon = ? WHERE uid = ?', icon, uid);
    this.tellAll(uid);   // friends see the new icon
    return { icon };
  }

  // take a name (a first one, or a new one): {name} as tidied, or {error: 'invalid' | 'taken'}
  claim(uid, typed) {
    const name = accountName(typed);
    if (!name) return { error: 'invalid' };
    const key = nameKey(name);
    const holder = this.sql.exec('SELECT uid FROM players WHERE name_key = ?', key).toArray()[0];
    if (holder && holder.uid !== uid) return { error: 'taken' };
    const now = Date.now();
    if (this.lookup(uid) !== null) {
      this.sql.exec('UPDATE players SET name = ?, name_key = ?, renamed = ? WHERE uid = ?', name, key, now, uid);
      this.tellAll(uid);   // friends see the new name
    } else {
      this.sql.exec('INSERT INTO players (uid, name, name_key, created) VALUES (?, ?, ?, ?)', uid, name, key, now);
    }
    return { name };
  }

  // a device's campaign and tutorial progress in, the account's whole progress out; no name is needed
  // (`played`: the seconds played since it last sent any)
  progress(uid, sent) {
    addPlaytime(this.sql, uid, sent && sent.played);
    return mergeProgress(this.sql, uid, sent);
  }

  // everybody's progress and time played, for the developer (match-server.js checks who asks)
  everybody() { return listPlayers(this.sql); }

  // a shared replay: in, by a player with a name, and out, by anyone with its code
  shareReplay(uid, data) { return this.lookup(uid) === null ? { error: 'invalid' } : storeReplay(this.sql, uid, data); }
  replay(code) { return readReplay(this.sql, code); }

  // an online match: in, from its room (room.js), and out, to the developer (match-server.js checks who asks)
  async saveMatch(players, match) {
    storeMatch(this.sql, players, match);
    await this.alarm();
  }
  matches() { return listMatches(this.sql); }
  match(id) { return readMatch(this.sql, id); }
  // the only alarm here: the oldest saved match has had its time
  async alarm() {
    const next = dropOldMatches(this.sql);
    if (next !== null) await this.ctx.storage.setAlarm(next);
  }

  // forget the player (account deletion)
  remove(uid) {
    const listed = friendLists(this.sql, uid);
    const others = [...listed.friends.map(f => f.uid),
      ...[...listed.incoming, ...listed.outgoing].map(name => playerNamed(this.sql, name).uid)];
    for (const ws of this.lines(uid)) this.lineGone(ws, 1000, 'deleted');
    forgetPlayer(this.sql, uid);
    forgetProgress(this.sql, uid);
    forgetPlaytime(this.sql, uid);
    forgetReplays(this.sql, uid);
    forgetMatches(this.sql, uid);
    this.sql.exec('DELETE FROM players WHERE uid = ?', uid);
    for (const other of others) this.tell(other);
    return { deleted: true };
  }

  // ── the friends' line ──
  // ?uid= is set by match-server.js from the checked token, never by the page
  async fetch(request) {
    const url = new URL(request.url);
    const uid = url.searchParams.get('uid');
    if (!uid || this.lookup(uid) === null) return new Response('No player name', { status: 403 });
    if (this.lines(uid).length >= MAX_LINES) return new Response('Too many pages', { status: 429 });
    const { server, response } = acceptSocket(this.ctx, [lineTag(uid)], url.searchParams.get('proto'));
    server.serializeAttachment({ uid, busy: false, invite: null });
    this.tellAll(uid);
    return response;
  }

  lines(uid) { return openSockets(this.ctx, lineTag(uid)); }

  status(uid) {
    const lines = this.lines(uid);
    return !lines.length ? 'offline' : lines.some(ws => ws.deserializeAttachment().busy) ? 'playing' : 'online';
  }

  // a player's list, to each of their open pages
  tell(uid) {
    const lines = this.lines(uid);
    if (!lines.length) return;
    const { friends, incoming, outgoing, icons } = friendLists(this.sql, uid);
    const list = { friends: friends.map(f => ({ name: f.name, status: this.status(f.uid) })), incoming, outgoing, icons, replays: replayInbox(this.sql, uid) };
    for (const ws of lines) sendEvent(ws, 'friends', list);
  }
  // the player, and everyone whose list shows them online or not
  tellAll(uid) {
    this.tell(uid);
    for (const friend of friendIds(this.sql, uid)) this.tell(friend);
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > 1000) return;
    let msg;
    try { msg = JSON.parse(message); } catch (e) { return; }
    if (!msg || typeof msg !== 'object') return;
    const line = ws.deserializeAttachment(), { uid } = line;

    if (msg.type === 'busy') {
      if (line.busy === !!msg.busy) return;
      ws.serializeAttachment({ ...line, busy: !!msg.busy });
      this.tellAll(uid);
      return;
    }
    if (msg.type === 'uninvite') { this.withdraw(ws); return; }
    if (msg.type === 'replay-drop') { dropReplay(this.sql, uid, msg.code); this.tell(uid); return; }
    if (!['add', 'accept', 'remove', 'invite', 'answer', 'replay'].includes(msg.type)) return;

    const other = playerNamed(this.sql, String(msg.name || ''));
    if (msg.type === 'answer') { if (other) this.answer(ws, uid, other.uid, msg); return; }
    const result = !other ? { error: 'unknown' }
      : msg.type === 'invite' ? this.invite(ws, uid, other.uid, msg.code)
      : msg.type === 'replay' ? this.passReplay(uid, other.uid, msg.code)
      : { add: askFriend, accept: acceptFriend, remove: removeFriend }[msg.type](this.sql, uid, other.uid);
    sendEvent(ws, 'result', { action: msg.type, name: other ? other.name : String(msg.name || '').slice(0, 16), ...result });
    if (!['invite', 'replay'].includes(msg.type) && other && !result.error) { this.tell(uid); this.tell(other.uid); }
  }

  // pass a room's code to a friend's open pages; the room itself is an ordinary one (room.js)
  invite(ws, uid, friend, code) {
    this.withdraw(ws);
    if (!isRoomCode(code) || !areFriends(this.sql, uid, friend)) return { error: 'notfriends' };
    const status = this.status(friend);
    if (status !== 'online') return { error: status };
    ws.serializeAttachment({ ...ws.deserializeAttachment(), invite: { to: friend, code } });
    for (const other of this.lines(friend)) sendEvent(other, 'invite', { ...this.profile(uid), code });
    return { state: 'invited' };
  }
  passReplay(uid, friend, code) {
    if (!areFriends(this.sql, uid, friend)) return { error: 'notfriends' };
    const result = sendReplay(this.sql, uid, friend, code);
    if (!result.error) {
      this.tell(friend);
      for (const other of this.lines(friend)) sendEvent(other, 'replay', { name: this.lookup(uid) });
    }
    return result;
  }
  withdraw(ws) {
    const line = ws.deserializeAttachment();
    if (!line.invite) return;
    ws.serializeAttachment({ ...line, invite: null });
    for (const other of this.lines(line.invite.to)) sendEvent(other, 'uninvited', { name: this.lookup(line.uid), code: line.invite.code });
  }
  // only the player invited can answer, and once; their other pages drop the question
  answer(ws, uid, inviter, msg) {
    for (const host of this.lines(inviter)) {
      const line = host.deserializeAttachment();
      if (!line.invite || line.invite.to !== uid || line.invite.code !== msg.code) continue;
      host.serializeAttachment({ ...line, invite: null });
      if (!msg.join) sendEvent(host, 'declined', { name: this.lookup(uid) });
      for (const mine of this.lines(uid)) if (mine !== ws) sendEvent(mine, 'uninvited', { name: this.lookup(inviter), code: msg.code });
    }
  }

  lineGone(ws, code, reason) {
    this.withdraw(ws);
    closeQuietly(ws, code, reason);
  }
  async webSocketClose(ws, code, reason) {
    this.lineGone(ws, code, reason);
    this.tellAll(ws.deserializeAttachment().uid);
  }
  async webSocketError(ws) {
    this.lineGone(ws, 1011, 'error');
    this.tellAll(ws.deserializeAttachment().uid);
  }
}
