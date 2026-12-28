import { DurableObject } from 'cloudflare:workers';
import { botMove } from './bots.ts';
import { act, MAX_PLAYERS, newRoom, nextTick, RuleError, tick, upgrade, view, type Action, type Peek, type State, type View } from './rules.ts';
import { PACKS } from './words.ts';
import { REACTIONS, type Reaction } from './reactions.ts';
import type { Person } from './session.ts';

/** Why the room closed a connection. The page uses these to decide whether to come back. */
export const CLOSED = {
  /** The same person opened the room somewhere else (AUTH-07). Do not reconnect. */
  moved: 4000,
  /** Nothing heard from the phone for a while. Reconnect. */
  quiet: 4002,
  /** Not allowed in: removed, or the room is full. Do not reconnect. */
  refused: 4003,
  /** The room was deleted or never existed. Do not reconnect. */
  ended: 4004,
  /** Far too many messages. The player may choose to come back. */
  flood: 4008,
} as const;

interface Saved { state: State; usedAt: number }
interface Link { id: string; openedAt: number }

/** Phones send "ping" every 20 seconds. After this long without one, the phone counts as gone. */
const QUIET = 60_000;
const MAX_MESSAGE = 2000;
/** Far beyond quick tapping: about eight a second, for ten seconds. */
const BURST = 80;
const BURST_MS = 10_000;

/** Actions a phone may send. Joining and dropping out come from the connection itself. */
const FROM_PHONE: ReadonlySet<string> = new Set<Action['type']>([
  'leave', 'setTeam', 'setLook', 'setPack', 'addBot', 'shuffle', 'setMinutes', 'setRounds', 'remove', 'start', 'swapWords', 'ready', 'begin', 'sendClues', 'draft', 'lock',
  'skip', 'replaceGiver', 'readResult', 'next', 'reviseGuess', 'holdWord', 'draftWord', 'nameWords', 'reviseWords', 'mark', 'stop', 'again',
]);

/**
 * Closes a connection, saying why in a message first. Browsers may report a close late, because
 * they wait for the network connection to drop as well, so the page acts on the message.
 */
function shut(ws: WebSocket, code: number, reason: string) {
  ws.send(JSON.stringify({ type: 'closed', code, reason }));
  ws.close(code, reason);
}

const random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

/** One room. The only authority on its game (TECH-02). */
export class Room extends DurableObject<Env> {
  private saved: Saved | null;
  private alarmAt: number | null = null;
  private reacted = new Map<string, number[]>();
  private counts = new Map<WebSocket, { from: number; n: number }>();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.saved = ctx.storage.kv.get<Saved>('room') ?? null;
    if (this.saved) this.saved.state = upgrade(this.saved.state);
    void ctx.blockConcurrencyWhile(async () => { this.alarmAt = await ctx.storage.getAlarm(); });
    this.markMissing();
  }

  /** Makes the room. False if the code is already taken. */
  create(): boolean {
    if (this.saved) return false;
    this.save(newRoom(Date.now()));
    return true;
  }

  /** ROOM-14: what someone signed in may know before joining. Numbers, and the host's name. */
  peek(id: string): Peek | null {
    if (!this.saved) return null;
    const { players, phase, hostId } = this.saved.state;
    const seated = players.some(p => p.id === id);
    return {
      host: players.find(p => p.id === hostId && p.id !== id)?.name ?? null,
      people: players.filter(p => !p.bot && p.goneAt === null && p.id !== id).length,
      bots: players.filter(p => p.bot).length,
      playing: phase !== 'lobby' && phase !== 'over',
      full: !seated && players.length >= MAX_PLAYERS,
      seated,
    };
  }

  /** The live connection. Only our own Worker can reach this, after checking the sign-in. */
  override async fetch(request: Request): Promise<Response> {
    const person = JSON.parse(decodeURIComponent(request.headers.get('x-person-token')!)) as Person;
    const { 0: phone, 1: here } = new WebSocketPair();
    this.ctx.acceptWebSocket(here, [person.id]);
    here.serializeAttachment({ id: person.id, openedAt: Date.now() } satisfies Link);

    if (!this.saved) {
      shut(here, CLOSED.ended, 'This room has ended.');
    } else {
      try {
        const next = this.apply(person.id, { type: 'join', name: person.name });
        for (const old of this.openSockets(person.id)) {
          if (old !== here) shut(old, CLOSED.moved, 'You opened this room somewhere else.');
        }
        this.save(next);
        this.broadcast();
      } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        shut(here, CLOSED.refused, error.message);
      }
    }
    return new Response(null, { status: 101, webSocket: phone });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (!this.saved || !this.isCurrent(ws)) return;
    if (this.tooMany(ws)) return shut(ws, CLOSED.flood, 'Too many messages.');
    const { id } = ws.deserializeAttachment() as Link;
    let n: unknown = null;
    try {
      if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) throw new RuleError('That message is too long.');
      const message = parse(raw);
      n = message.n;
      if (message.action.type === 'addBot' && !this.botsAllowed) throw new RuleError('Practice bots are switched off.');
      if ((message.action.type as string) === 'react') return this.react(ws, id, n, (message.action as { emoji?: unknown }).emoji);
      if (!FROM_PHONE.has(message.action.type)) throw new RuleError('Unknown action.');
      const next = this.apply(id, message.action);
      this.save(next);
      this.broadcast(); // before the reply, so the phone already shows the new state when it hears back
      ws.send(JSON.stringify({ type: 'done', n }));
      this.dropRemoved();
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      ws.send(JSON.stringify({ type: 'refused', n, message: error.message, field: error.field }));
    }
  }

  override async webSocketClose(ws: WebSocket) {
    this.gone(ws);
  }

  override async webSocketError(ws: WebSocket) {
    this.gone(ws);
  }

  override async alarm() {
    this.alarmAt = null;
    if (!this.saved) return;
    const now = Date.now();
    if (now >= this.saved.usedAt + this.ttl) {
      for (const ws of this.openSockets()) shut(ws, CLOSED.ended, 'This room has ended.');
      this.saved = null;
      await this.ctx.storage.deleteAll(); // ROOM-13
      return;
    }
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState === WebSocket.OPEN && now - this.heardFrom(ws) >= QUIET) shut(ws, CLOSED.quiet, 'Connection lost.');
    }
    const before = JSON.stringify(this.saved.state);
    this.markMissing();
    this.saved.state = tick(this.saved.state, now);
    this.playBot(now);
    if (JSON.stringify(this.saved.state) !== before) {
      this.ctx.storage.kv.put('room', this.saved);
      this.broadcast();
    }
    this.schedule();
  }

  // ---------- inside ----------

  private get botsAllowed() { return this.env.BOTS === 'on'; }
  private get botPause() { return Number(this.env.BOT_SECONDS) * 1000; }
  private botAt: number | null = null;

  /** Lets one bot act, if its moment has come. */
  private playBot(now: number) {
    if (this.botAt === null || now < this.botAt) return;
    this.botAt = null;
    const move = botMove(this.saved!.state, random);
    if (!move) return;
    try {
      this.saved!.state = this.apply(move.id, move.action);
    } catch (error) {
      if (!(error instanceof RuleError)) throw error; // a person got there first
    }
  }

  private get ttl() { return Number(this.env.ROOM_TTL_SECONDS) * 1000; }

  private apply(id: string, action: Action): State {
    return act(this.saved!.state, id, action, { now: Date.now(), random, words: PACKS[this.saved!.state.pack].words });
  }

  /** Saves first, so that a room put to sleep comes back exactly as it was (TECH-03). */
  private save(state: State) {
    this.saved = { state, usedAt: Date.now() };
    this.ctx.storage.kv.put('room', this.saved);
    this.schedule();
  }

  private openSockets(tag?: string) {
    return this.ctx.getWebSockets(tag).filter(ws => ws.readyState === WebSocket.OPEN);
  }

  /** The newest open connection for that person is the one that counts. */
  private isCurrent(ws: WebSocket): boolean {
    const mine = ws.deserializeAttachment() as Link;
    return this.openSockets(mine.id).every(other => other === ws || (other.deserializeAttachment() as Link).openedAt <= mine.openedAt);
  }

  private broadcast() {
    if (!this.saved) return;
    const now = Date.now();
    const seats = new Set(this.saved.state.players.map(p => p.id));
    for (const ws of this.openSockets()) {
      const { id } = ws.deserializeAttachment() as Link;
      if (seats.has(id)) ws.send(JSON.stringify({ type: 'view', view: { ...view(this.saved.state, id, now), bots: this.botsAllowed } satisfies View }));
    }
  }

  /** UI-24: passed on to everyone playing, and never stored. */
  private react(ws: WebSocket, id: string, n: unknown, emoji: unknown) {
    const { phase, players } = this.saved!.state;
    const me = players.find(p => p.id === id);
    if (!me?.team || (phase !== 'reveal' && phase !== 'named' && phase !== 'over')) throw new RuleError('Reactions come after the reveal.');
    if (!REACTIONS.includes(emoji as Reaction)) throw new RuleError('Choose one of the reactions.');
    const now = Date.now();
    const recent = (this.reacted.get(id) ?? []).filter(t => t > now - 1000);
    if (recent.length < 3) { // more than that is quietly dropped
      this.reacted.set(id, [...recent, now]);
      const playing = new Set(players.filter(p => p.team).map(p => p.id));
      const message = JSON.stringify({ type: 'reaction', from: id, emoji });
      for (const to of this.openSockets()) if (playing.has((to.deserializeAttachment() as Link).id)) to.send(message);
    }
    ws.send(JSON.stringify({ type: 'done', n }));
  }

  /** Closes the connections of people the host removed, or who left. */
  private dropRemoved() {
    const { players, removed } = this.saved!.state;
    for (const ws of this.openSockets()) {
      const { id } = ws.deserializeAttachment() as Link;
      if (players.some(p => p.id === id)) continue;
      const out = removed.includes(id);
      shut(ws, out ? CLOSED.refused : 1000, out ? 'The host removed you from this room.' : 'You left the room.');
    }
  }

  private gone(ws: WebSocket) {
    this.counts.delete(ws);
    if (!this.saved) return;
    const { id } = ws.deserializeAttachment() as Link;
    if (this.openSockets(id).some(other => other !== ws)) return;
    const player = this.saved.state.players.find(p => p.id === id);
    if (!player || player.goneAt !== null) return;
    this.save(this.apply(id, { type: 'disconnect' }));
    this.broadcast();
  }

  /** After a restart, or a connection that never said goodbye, nobody may be left looking connected. */
  private markMissing() {
    if (!this.saved) return;
    const now = Date.now();
    for (const p of this.saved.state.players) {
      if (!p.bot && p.goneAt === null && !this.openSockets(p.id).length) p.goneAt = now;
    }
  }

  private heardFrom(ws: WebSocket): number {
    const ping = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0;
    return Math.max(ping, (ws.deserializeAttachment() as Link).openedAt);
  }

  private tooMany(ws: WebSocket): boolean {
    const now = Date.now();
    const count = this.counts.get(ws);
    if (!count || now - count.from > BURST_MS) {
      this.counts.set(ws, { from: now, n: 1 });
      return false;
    }
    return ++count.n > BURST;
  }

  /** Keeps one alarm for whatever comes first. Setting it costs a write, so an earlier one is left alone. */
  private schedule() {
    if (!this.saved) return;
    const now = Date.now();
    const times = [this.saved.usedAt + this.ttl];
    const step = nextTick(this.saved.state, now);
    if (step !== null) times.push(step);
    // Bots take a couple of seconds over each move. A room woken from sleep starts that wait again.
    if (this.botAt === null || this.botAt <= now) {
      this.botAt = this.botsAllowed && botMove(this.saved.state, random) ? now + this.botPause : null;
    }
    if (this.botAt !== null) times.push(this.botAt);
    // Look again when the phone heard from longest ago would count as gone.
    const heard = this.openSockets().map(ws => this.heardFrom(ws));
    if (heard.length) times.push(Math.max(Math.min(...heard) + QUIET, now + 1000));
    const at = Math.min(...times);
    if (this.alarmAt !== null && this.alarmAt <= at && this.alarmAt > now) return;
    this.alarmAt = at;
    void this.ctx.storage.setAlarm(at);
  }
}

function parse(raw: string): { n: unknown; action: Action } {
  let message: unknown;
  try {
    message = JSON.parse(raw);
  } catch {
    throw new RuleError('That message could not be read.');
  }
  const { n, action } = (message ?? {}) as { n?: unknown; action?: { type?: unknown } };
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') throw new RuleError('That message could not be read.');
  return { n: typeof n === 'number' ? n : null, action: action as Action };
}
