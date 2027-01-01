// ── ROOM ─────────────────────────────────────────────────────────────────────
// One Durable Object per game, named by its room code. It seats two players, White (who deals the
// board) and Black, tells both 'start', then passes each one's messages to everyone else and tells
// those left behind when a player leaves. The game's state lives in the pages; the room keeps the turn
// clock (turn-clock.js) and, for observers who come later, the last board each side sent, until it ends.
//
// Two kinds of room. Find Match's pair start at once. A room somebody hosts (&lobby=1) is a WAITING ROOM
// first (waiting-room.js): up to MAX_MEMBERS people come and go, each in a player's seat or observing, and see
// each other ('lobby', at every change); the host starts the match when both seats are taken. Anyone who
// comes after that observes: they are told 'start' as 'watch' and sent the game as it stands. An observer
// is sent everything the players are, and nothing an observer sends is passed on.
//
// How a player comes in (the query string of /room/<code>, set by match-server.js and js/pvp.js):
//   lobby=1           the page knows the waiting room: a host's (with new=1) makes the room one; a guest without
//                     it is told 'full', and one with it may add &watch=1 to observe. The host's also says what
//                     the room shows: &title=, &theme=, &map=, &blocked= (as Open Rooms' listing, room-list.js)
//   big=1             the page knows games of 3 and 4 players: a host's lets the room be one, and then only
//                     pages that know them are let in (an older one is told 'full')
//   ai=hard&seat=b&by=3   an AI that the player with id 3 adds to an empty seat before the match ('full' if it is taken)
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
//   &rt=1            the page knows real time (realtime.js); an older one is told 'full' by a room set to it
//   &save=1           this player lets their matches be saved for the developer (matches.js); 'start' says whether
//                     this one is to be (saves), which takes both, and then a page sends it as {type:'match-save'}
//   &uid=...          from match-server.js: the account's ID, for a saved match only
//   &timer=...        a host's (with new=1): seconds a turn, 0 for none. Find Match's is always 45.
//                     'start' tells both what it is (timer)
import { DurableObject } from 'cloudflare:workers';
import { TURN_DEFAULT, alarmAt, clockEvent, newClock, onActed, onAlarm, onState, turnSeconds } from './turn-clock.js';
import { MAX_MEMBERS, SEATS, aiLevel, aiName, cheatOn, freeSeat, lobbyEvent, mayRemove, moveMember, namesOf, ready, seatsOf, setGame } from './waiting-room.js';
import { cleanMatch } from './matches.js';
import { pickReferee, setPace } from './realtime.js';
import { MAX_MESSAGE, THEMES, acceptSocket, answerPings, cleanIcon, cleanMap, cleanName, cleanPassword, cleanTitle, closeQuietly, openSockets, passwordHash, sendEvent } from './protocol.js';

const ROLES = ['host', 'guest'];
const ROLE_OF = { w: 'host', b: 'guest', r: 'guest', u: 'guest', watch: 'watch' };
const BOARDS = SEATS.map(s => 'board:' + s);
const entryOf = ws => ws.deserializeAttachment() || {};
const SAVE_GAP = 5000, SAVE_MOST = 50;   // matches one line may save: no faster than they can be played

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
    const game = (await this.ctx.storage.get('game')) || null;   // a waiting room's: {title, theme, map, blocked, timer, started}
    const others = this.members();
    // the host's seat holds the room's lock (the hash of its password), if it has one
    const host = others.find(ws => entryOf(ws).host);
    const lock = host && entryOf(host).lock;
    let refusal = !ROLES.includes(role) ? 'error'
      : fresh && others.length ? 'taken'
      : game ? (url.searchParams.get('lobby') !== '1' || (game.big && url.searchParams.get('big') !== '1') || (game.pace && url.searchParams.get('rt') !== '1') || others.length >= MAX_MEMBERS ? 'full' : role === 'host' ? 'error' : null)
      : others.length >= 2 || others.some(ws => entryOf(ws).host === (role === 'host')) ? 'full'
      : role === 'guest' && !url.searchParams.get('wait') && !others.length ? 'notfound'
      : null;
    const ai = role === 'guest' ? aiLevel(url.searchParams.get('ai')) : null, aiSeat = url.searchParams.get('seat');
    if (!refusal && ai && !(game && game.big && !game.started && moveMember(others.map(entryOf), {}, aiSeat, seatsOf(game)) && aiSeat !== 'watch')) refusal = 'full';
    if (!refusal && role === 'guest' && lock && hash !== lock) refusal = 'password';
    // a refused line gets no seat, so its closing tells nobody that a player left
    const { server, response } = acceptSocket(this.ctx, [refusal ? 'refused' : 'in'], url.searchParams.get('proto'));
    if (refusal) {
      sendEvent(server, refusal, refusal === 'password' ? { code, wrong: !!password } : { code });
      closeQuietly(server, 1000, refusal);
      return response;
    }

    const waitingRoom = !!game || (fresh && url.searchParams.get('lobby') === '1');
    const seat = ai ? aiSeat : !waitingRoom ? (role === 'host' ? 'w' : 'b')
      : (game && game.started) || url.searchParams.get('watch') === '1' ? 'watch' : freeSeat(others.map(entryOf), seatsOf(game || {}));
    server.serializeAttachment({
      id: 1 + Math.max(0, ...others.map(ws => entryOf(ws).id || 0)),
      seat,
      host: role === 'host',
      name: ai ? aiName(ai, others.map(entryOf)) : cleanName(url.searchParams.get('name')),
      ...(ai ? { ai, by: Number(url.searchParams.get('by')) || 0 } : {}),
      account: url.searchParams.get('acct') === '1',
      icon: cleanIcon(url.searchParams.get('icon')),
      lock: role === 'host' && fresh ? hash : null,
      clock: url.searchParams.get('clock') === '1',
      rt: url.searchParams.get('rt') === '1',
      save: !ai && url.searchParams.get('save') === '1',
      uid: ai ? null : url.searchParams.get('uid'),
      timer: role !== 'host' ? null : fresh ? turnSeconds(url.searchParams.get('timer'), this.env.TEST_TIMERS) : TURN_DEFAULT,
    });
    sendEvent(server, 'joined', { code, role, lobby: waitingRoom });
    if (waitingRoom) {
      if (!game) {
        await this.ctx.storage.put('game', {
          code, title: cleanTitle(url.searchParams.get('title'), url.searchParams.get('name')), locked: !!hash,
          theme: THEMES.includes(url.searchParams.get('theme')) ? url.searchParams.get('theme') : THEMES[0],
          ...cleanMap(url.searchParams.get('map'), url.searchParams.get('blocked')),
          timer: turnSeconds(url.searchParams.get('timer'), this.env.TEST_TIMERS), started: false,
          big: url.searchParams.get('big') === '1', size: 2,
        });
      }
      await this.tellLobby();
      if (game && game.started) await this.catchUp(server, game);
      return response;
    }
    if (others.length === 1) {
      const seated = [...others, server], entries = seated.map(entryOf);
      const timer = entries.every(e => e.clock) ? (entries.find(e => e.timer !== null) || {}).timer || 0 : 0;
      // written first, so a move can't come in before its clock is there (nothing else runs meanwhile)
      await this.ctx.storage.deleteAlarm();
      if (timer) await this.ctx.storage.put('clock', newClock(timer));
      else await this.ctx.storage.delete('clock');
      const saves = this.agree(seated);
      for (const ws of seated) {
        const other = seated.find(o => o !== ws), them = entryOf(other);
        sendEvent(ws, 'start', { code, role: ROLE_OF[entryOf(ws).seat], opponent: them.name || 'Player', opponentAccount: !!them.account, opponentIcon: them.icon || null, timer, saves });
      }
    }
    return response;
  }

  // everyone in the room, players and observers; not those being turned away
  members() { return openSockets(this.ctx, 'in').filter(ws => entryOf(ws).seat !== 'done'); }

  // ── the waiting room ──
  async tellLobby(gone) {
    const game = await this.ctx.storage.get('game');
    if (!game) return;
    const members = this.members().filter(ws => ws !== gone), entries = members.map(entryOf);
    for (const ws of members) sendEvent(ws, 'lobby', lobbyEvent(game, entries, entryOf(ws)));
  }

  // {type:'aiout', id} sends an AI away (mayRemove). {type:'seat', seat} from anyone moves them; the host's 'size', 'teams' and 'cheat' and anyone's 'team' set the game up
  // (setGame in waiting-room.js); {type:'start'} from the host begins, every seat taken
  async lobbyMessage(ws, msg, game) {
    if (game.started) return;
    const members = this.members(), me = entryOf(ws);
    if (msg.type === 'aiout') {
      const gone = members.find(o => entryOf(o).id === msg.id);
      if (!gone || !mayRemove(me, entryOf(gone))) return;
      sendEvent(gone, 'removed');
      closeQuietly(gone, 1000, 'removed');
      gone.serializeAttachment({ ...entryOf(gone), seat: 'done' });
      await this.tellLobby();
    } else if (msg.type === 'seat' && moveMember(members.map(entryOf), me, msg.seat, seatsOf(game))) {
      ws.serializeAttachment({ ...me, seat: msg.seat });
      await this.tellLobby();
    } else if (game.big && (msg.type === 'pace' ? setPace(game, me, msg, members.map(entryOf)) : setGame(game, me, msg))) {
      await this.ctx.storage.put('game', game);
      // fewer seats: whoever sat in one that is gone takes another, or observes
      for (const other of members) {
        const e = entryOf(other);
        if (e.seat !== 'watch' && !seatsOf(game).includes(e.seat)) other.serializeAttachment({ ...e, seat: freeSeat(members.map(entryOf), seatsOf(game)) });
      }
      await this.tellLobby();
    } else if (msg.type === 'start' && me.host) {
      const entries = members.map(entryOf);
      if (!ready(game, entries)) return;
      game.started = true;
      game.sides = namesOf(entries, seatsOf(game));   // who plays, for observers to come
      if (game.pace) game.referee = pickReferee(entries, seatsOf(game)).id;
      await this.ctx.storage.put('game', game);
      if (game.timer && !game.pace) await this.ctx.storage.put('clock', newClock(game.timer, seatsOf(game).length > 2));
      const saves = seatsOf(game).length === 2 && this.agree(members.filter(o => entryOf(o).seat !== 'watch'));
      for (const other of members) this.tellStart(other, game, entries, saves);
      await this.tellLobby();
    }
  }

  // a match of two begins: if both let it be saved, each one's line remembers who played, since the one left behind may be
  // the one to send it, after the room has forgotten everything
  agree(seated) {
    const entries = seated.map(entryOf);
    if (entries.length !== 2 || !entries.every(e => e.save)) return false;
    const side = s => { const e = entries.find(x => x.seat === s); return { name: e.name, uid: e.uid || null }; };
    const match = { w: side('w'), b: side('b') };
    for (const ws of seated) ws.serializeAttachment({ ...entryOf(ws), match, saved: 0, savedAt: 0 });
    return true;
  }

  async saveMatch(ws, msg) {
    const me = entryOf(ws), now = Date.now(), match = me.match && cleanMatch(msg, THEMES);
    if (!match || me.saved >= SAVE_MOST || now - me.savedAt < SAVE_GAP) return;
    ws.serializeAttachment({ ...me, saved: me.saved + 1, savedAt: now });
    await this.env.PLAYERS.get(this.env.PLAYERS.idFromName('players')).saveMatch(me.match, match);
  }

  tellStart(ws, game, entries, saves) {
    const { seat } = entryOf(ws), sides = game.sides || namesOf(entries, seatsOf(game)), them = sides[seat === 'w' ? 'b' : 'w'];
    sendEvent(ws, 'start', {
      code: game.code, role: ROLE_OF[seat], timer: game.pace ? 0 : game.timer, ...(game.pace ? { pace: game.pace, at: Date.now(), referee: entryOf(ws).id === game.referee } : {}), cheat: cheatOn(game), ...(saves ? { saves } : {}), sides, map: { theme: game.theme, name: game.map, blocked: game.blocked },
      ...(seatsOf(game).length > 2 ? { seat, teams: game.teams, gone: game.gone || [] } : seat === 'watch' ? {} : { opponent: them.name, opponentAccount: them.account, opponentIcon: them.icon }),
    });
  }

  // an observer who comes once the match is on: who plays, each side's last board (the older first), the clock
  async catchUp(ws, game) {
    this.tellStart(ws, game, this.members().map(entryOf));
    if (game.pace) { if (this.board) try { ws.send(this.board); } catch (e) { /* gone already */ } return; }   // else the next beat brings one
    const boards = await this.ctx.storage.get(BOARDS), last = await this.ctx.storage.get('last');
    for (const side of [...SEATS.filter(s => s !== last), ...(last ? [last] : [])]) {
      const board = boards.get('board:' + side);
      if (board) try { ws.send(board); } catch (e) { /* gone already */ }
    }
    const clock = await this.ctx.storage.get('clock');
    if (clock) sendEvent(ws, 'clock', clockEvent(clock, Date.now()));
  }

  // the board a side sent, for observers to come; a new game (after one that was decided) forgets the old one's
  async keepBoard(side, message, over) {
    if (await this.ctx.storage.get('over')) await this.ctx.storage.delete(BOARDS);
    await this.ctx.storage.put({ ['board:' + side]: message, last: side, over: !!over });
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > MAX_MESSAGE) return;
    if (!this.ctx.getTags(ws).includes('in')) return;
    let msg = null;
    try { msg = JSON.parse(message); } catch (e) { /* passed on as it is */ }
    if (msg && msg.type === 'match-save') { await this.saveMatch(ws, msg); return; }   // also from a player whose opponent has gone
    const { seat } = entryOf(ws);
    const game = await this.ctx.storage.get('game');
    if (game && msg && ['seat', 'start', 'size', 'teams', 'team', 'cheat', 'aiout', 'pace'].includes(msg.type)) { await this.lobbyMessage(ws, msg, game); return; }
    if (game && game.pace && game.started) { await this.realtime(ws, game, msg, message); return; }
    if (seat === 'watch' || seat === 'done' || (game && !game.started)) return;
    if (msg && msg.type === 'acted') {   // for the clock alone
      await this.timed(clock => onActed(clock, seat, msg.skipped, Date.now()));
      return;
    }
    for (const other of this.members()) {
      if (other !== ws) {
        try { other.send(message); } catch (e) { /* gone; its close tells the sender */ }
      }
    }
    if (game && msg && msg.type === 'state') await this.keepBoard(seat, message, msg.over);
    if (msg && msg.type === 'state') await this.timed(clock => onState(clock, msg, Date.now()));
  }

  // ── a real-time game (realtime.js) ──
  async realtime(ws, game, msg, message) {
    const me = entryOf(ws), referee = this.referee(game);
    if (!msg || me.seat === 'done') return;
    if (msg.type === 'order' || msg.type === 'rematch') {
      if (me.seat === 'watch' || !referee) return;
      try { referee.send(JSON.stringify({ ...msg, by: me.seat, at: Date.now() })); } catch (e) { /* gone; its close names another */ }
    } else if (ws !== referee) return;
    else if (msg.type === 'rtno') {
      const to = this.members().find(o => entryOf(o).seat === msg.to);
      if (to) try { to.send(message); } catch (e) { /* gone */ }
    } else if (msg.type === 'state') {
      this.board = message;
      for (const other of this.members()) try { other.send(message); } catch (e) { /* gone */ }
      // the beats go on as long as a game does
      const beat = await this.ctx.storage.get('beat');
      if (msg.over && beat) { await this.ctx.storage.delete('beat'); await this.ctx.storage.deleteAlarm(); }
      else if (!msg.over && !beat) await this.nextBeat(Date.now() + game.pace * 1000);
    }
  }

  referee(game) { return this.members().find(o => entryOf(o).id === game.referee); }

  async nextBeat(at) {
    await this.ctx.storage.put('beat', at);
    await this.ctx.storage.setAlarm(at);
  }

  // the page that refereed has gone: another takes over from the board it last had
  async newReferee(gone, game) {
    if (!game || !game.pace || !game.started || entryOf(gone).id !== game.referee) return;
    const left = this.members().filter(o => o !== gone), next = pickReferee(left.map(entryOf), seatsOf(game));
    if (!next) return;
    game.referee = next.id;
    await this.ctx.storage.put('game', game);
    sendEvent(left.find(o => entryOf(o).id === next.id), 'referee', { at: Date.now() });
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
    for (const ws of this.members()) sendEvent(ws, event, extra);
  }

  // a turn has run out (or the alarm was early: set it again)
  async alarm() {
    const beat = await this.ctx.storage.get('beat');
    if (beat) {
      const game = await this.ctx.storage.get('game'), referee = game && this.referee(game), now = Date.now();
      if (!game) return;
      if (referee) sendEvent(referee, 'beat', { at: now });
      await this.nextBeat(Math.max(beat + game.pace * 1000, now + 500));
      return;
    }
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
    if (!this.ctx.getTags(ws).includes('in')) return;
    const game = await this.ctx.storage.get('game'), me = entryOf(ws);
    if (me.seat === 'done') return;
    await this.newReferee(ws, game);
    // before the match the room lives as long as its host is there; during it, as long as both players are
    if (game && !(game.started ? SEATS.includes(me.seat) : me.host)) { await this.tellLobby(ws); return; }
    // one of three or four going is out, and the others play on (js/utils/big-game.js) while any of them is there
    if (game && game.started && seatsOf(game).length > 2 && this.members().some(o => o !== ws && SEATS.includes(entryOf(o).seat))) {
      game.gone = [...(game.gone || []), me.seat];
      await this.ctx.storage.put('game', game);
      for (const other of this.members()) if (other !== ws) sendEvent(other, 'left', { name: me.name, seat: me.seat });
      await this.tellLobby(ws);
      return;
    }
    for (const other of this.members()) {
      if (other === ws) continue;
      sendEvent(other, game && !game.started ? 'hostleft' : 'left', { name: me.name, seat: me.seat });
      if (game) other.serializeAttachment({ ...entryOf(other), seat: 'done' });   // it is over: their own leaving says nothing more
    }
    // the match is over, and its clock with it
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}
