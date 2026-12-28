// The game rules, with no Cloudflare or browser code (TECH-06).
// Every function takes the time and randomness from outside, so tests can control both.

import { COLOURS, type Colour } from './colours.ts';
import { PACK_KEYS, type Pack } from './words.ts';

export type Team = 'm' | 'i';
export type Phase = 'lobby' | 'words' | 'clues' | 'guess' | 'reveal' | 'naming' | 'marking' | 'named' | 'over';
export type Minutes = 0 | 1 | 2 | 3;
export type GuessKind = 'decode' | 'intercept';
/** `words` is level on points but more words named (END-08). */
export type EndReason = 'points' | 'words' | 'draw' | 'stopped';
export type Rounds = 3 | 4 | 5 | 6;

export interface Player {
  id: string;
  name: string;
  team: Team | null;
  joinedAt: number;
  /** null while connected, otherwise when the connection was lost. */
  goneAt: number | null;
  /** A practice bot, played by the room itself (BOT-01). */
  bot?: true;
}

export interface Guess {
  /** 0 is an empty space. */
  digits: number[];
  editedBy: string | null;
  proposedBy: string | null;
  /** RND-12: the suggestion that was reopened, and by whom. */
  reopened?: { by: string; from: string; digits: number[] };
  /** Whoever made it final. Missing in rooms saved before this was recorded. */
  lockedBy?: string;
  /** RND-12: who could have confirmed, had they not been away. */
  away?: string[];
  locked: boolean;
  /** Skipped by the host, or there was nothing to guess. */
  missed: boolean;
}

/** One team's code in one round. `intercept` is the other team's guess at it. */
export interface Half {
  giver: string;
  code: number[];
  clues: string[] | null;
  decode: Guess;
  intercept: Guess | null;
}

export interface Round {
  number: number;
  halves: Record<Team, Half>;
  scored: boolean;
}

export interface Draft {
  words: string[];
  proposedBy: string | null;
  /** Who wrote what is in each box. */
  by?: (string | null)[];
  /** The box each player is writing in. One player to a box, and only while `writes` says so. */
  holds?: Record<string, { index: number; at: number }>;
}

export interface TeamState {
  order: string[];
  words: string[];
  swapAskedBy: string | null;
  swapped: boolean;
  swapDecision?: { askedBy: string; by: string; outcome: 'accepted' | 'declined' | 'withdrawn' };
  interceptions: number;
  misreads: number;
  /** The four boxes this team fills in together in the final (END-06). */
  draft: Draft;
  /** This team's final answers for the other team's words. */
  answers: string[] | null;
  /** Which of those answers count. */
  marks: boolean[] | null;
}

export interface Game {
  /** Stable for the browser's drafts, absent in games saved by older versions. */
  startedAt?: number;
  teams: Record<Team, TeamState>;
  rounds: Round[];
  ready: string[];
  readResult?: string[];
  /** Who names the words first, and whose turn it is (END-05). */
  final: { first: Team; turn: Team } | null;
  result: { winner: Team | null; reason: EndReason } | null;
}

/** What a team is called and its colour (TEAM-01). Without a name of its own, it goes by its colour. */
export interface Look { name: string | null; colour: Colour }

export interface State {
  phase: Phase;
  phaseAt: number;
  /** Set while a team is short of players (NET-05). */
  pausedAt: number | null;
  minutes: Minutes;
  rounds: Rounds;
  hostId: string | null;
  players: Player[];
  removed: string[];
  usedWords: string[];
  looks: Record<Team, Look>;
  lookChanges?: Partial<Record<Team, { by: string; before: string; name: string }>>;
  pack: Pack;
  game: Game | null;
}

export type Action =
  | { type: 'join'; name: string }
  | { type: 'disconnect' }
  | { type: 'leave' }
  | { type: 'setTeam'; team: Team; target?: string }
  | { type: 'setLook'; team: Team; name: string; colour: Colour }
  | { type: 'setPack'; pack: Pack }
  | { type: 'addBot' }
  | { type: 'shuffle' }
  | { type: 'setMinutes'; minutes: Minutes }
  | { type: 'setRounds'; rounds: Rounds }
  | { type: 'remove'; target: string }
  | { type: 'start' }
  | { type: 'swapWords'; request?: string | null; decision?: 'decline' | 'withdraw' }
  | { type: 'ready'; wordsChanged?: boolean }
  | { type: 'begin' }
  | { type: 'sendClues'; clues: string[]; code?: number[] }
  | { type: 'draft'; kind: GuessKind; digits: number[]; previous?: number[] }
  | { type: 'lock'; kind: GuessKind; digits: number[]; previous?: number[]; confirm?: boolean }
  | { type: 'reviseGuess'; kind: GuessKind; digits: number[]; proposedBy: string }
  | { type: 'skip' }
  | { type: 'replaceGiver'; team: Team }
  | { type: 'readResult'; phase: 'reveal' | 'named'; round: number; turn: Team | null }
  | { type: 'next'; force?: boolean }
  | { type: 'holdWord'; index: number | null }
  | { type: 'draftWord'; index: number; text: string; onlyIfEmpty?: boolean }
  | { type: 'nameWords'; words: string[]; previous?: string[]; confirm?: boolean }
  | { type: 'reviseWords'; words: string[]; proposedBy: string }
  | { type: 'mark'; marks: boolean[] }
  | { type: 'stop' }
  | { type: 'again' };

export interface Env {
  now: number;
  /** From 0 up to, but not including, 1. */
  random: () => number;
  words: readonly string[];
}

/** What someone signed in may know about a room before joining it (ROOM-14). `people` leaves them out, and `host` is null if it is theirs. */
export interface Peek { host: string | null; people: number; bots: number; playing: boolean; full: boolean; seated: boolean }

export const MAX_PLAYERS = 8;
export const MAX_TEAM = 4;
export const MIN_TEAM = 2;
export const WORD_POINTS = 5;
export const MAX_TEAM_NAME = 14;
/** More names than seats, in case a person shares one. */
const BOT_NAMES = ['Chintu', 'Pinky', 'Bablu', 'Guddi', 'Golu', 'Munni', 'Pappu', 'Sweety', 'Tinku', 'Rinku', 'Bittu', 'Dolly', 'Sonu', 'Monu', 'Lucky', 'Bubbly'];

export const TEAMS: readonly Team[] = ['m', 'i'];

const SECOND = 1000;
const MINUTE = 60 * SECOND;
/** How long a dropped phone still counts as present, so a locked screen does not pause the game. */
export const PRESENT_GRACE = 30 * SECOND;
export const GIVER_GRACE = MINUTE;
export const HOST_GRACE = MINUTE;
/** Longer in the lobby, where the host is likely to be in WhatsApp sharing the link. */
export const HOST_GRACE_LOBBY = 5 * MINUTE;
export const SKIP_AFTER_TIME = MINUTE;
export const SKIP_NO_TIMER = 3 * MINUTE;
export const RESULT_WAIT = MINUTE;
/** END-06: how long a box stays with someone who has stopped writing. */
export const HOLD_TIME = 8 * SECOND;

/** A move that is not allowed. `message` is shown to the player. */
export class RuleError extends Error {
  readonly field: number | null;
  constructor(message: string, field: number | null = null) {
    super(message);
    this.name = 'RuleError';
    this.field = field;
  }
}

export const other = (team: Team): Team => (team === 'm' ? 'i' : 'm');

const lookName = (look: Look) => look.name ?? COLOURS[look.colour].name;
const teamName = (s: State, team: Team) => lookName(s.looks[team]);

export function newRoom(now: number): State {
  return {
    phase: 'lobby', phaseAt: now, pausedAt: null, minutes: 2, hostId: null,
    players: [], removed: [], usedWords: [], game: null, ...fresh(),
  };
}

const fresh = (): Pick<State, 'looks' | 'pack' | 'rounds'> => ({ rounds: 4, looks: { m: { name: null, colour: 'marigold' }, i: { name: null, colour: 'indigo' } }, pack: 'mixed' });

/** A room saved by an earlier version lacks whatever has been added since. */
export function upgrade(saved: State): State {
  const s = { ...fresh(), ...saved };
  if (!s.game || 'final' in s.game) return s;
  // A game begun under the old ending cannot be finished under this one, so its players go back to the lobby.
  const free = structuredClone(s);
  toLobby(free, free.phaseAt);
  return free;
}

function toLobby(s: State, now: number) {
  s.game = null;
  s.lookChanges = undefined;
  for (const p of s.players) {
    if (p.team) continue;
    const [m, i] = [members(s, 'm').length, members(s, 'i').length];
    p.team = i < m ? 'i' : 'm';
  }
  setPhase(s, 'lobby', now);
}

// ---------- small helpers ----------

const need: (ok: unknown, message: string) => asserts ok = (ok, message) => {
  if (!ok) throw new RuleError(message);
};

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const find = (s: State, id: string) => s.players.find(p => p.id === id);
const members = (s: State, team: Team) => s.players.filter(p => p.team === team);
const connected = (p: Player) => p.goneAt === null;
const resultReaders = (s: State) => s.players.filter(p => p.team && !p.bot && connected(p));
const present = (p: Player, now: number) => p.goneAt === null || now - p.goneAt < PRESENT_GRACE;
const goneFor = (p: Player | undefined, now: number) => (p ? (p.goneAt === null ? 0 : now - p.goneAt) : Infinity);
const longestPresent = (s: State) => s.players.filter(p => connected(p) && !p.bot).sort((a, b) => a.joinedAt - b.joinedAt)[0];
const currentRound = (g: Game) => g.rounds[g.rounds.length - 1]!;
const emptyGuess = (): Guess => ({ digits: [0, 0, 0], editedBy: null, proposedBy: null, locked: false, missed: false });
const settled = (g: Guess | null) => g === null || g.locked || g.missed;
const sameCode = (a: number[], b: number[]) => a.length === b.length && a.every((d, i) => d === b[i]);

/** Phases in which a short-handed team pauses the game. */
const LIVE: readonly Phase[] = ['words', 'clues', 'guess', 'naming', 'marking'];

export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const text = value.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, c => (c === '\u200c' || c === '\u200d' ? c : ' '));
  return [...text.replace(/\s+/g, ' ').trim()].slice(0, max).join('');
}

/** For comparing clues: ignores case, spacing and Latin accents, but keeps Hindi vowel signs. */
export function plain(text: string): string {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// ---------- clues (RND-05, RND-06) ----------

/** RND-05: no spaces, and nothing used in place of one. Hyphens and apostrophes belong to some words. */
export const oneWord = (text: string) => /^[\p{L}\p{M}\p{N}\u200c\u200d]+(?:['\u2019-][\p{L}\p{M}\p{N}\u200c\u200d]+)*[.!?]*$/u.test(text.trim());

const letters = (text: string) => [...plain(text).replace(/[^\p{L}\p{M}\p{N}]/gu, '')];

/** Whether two words differ by one letter: changed, added or missing. */
function oneLetterApart(a: readonly string[], b: readonly string[]): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let k = 0;
  while (k < a.length && a[k] === b[k]) k++;
  const [x, y] = [a.slice(k).join(''), b.slice(k).join('')];
  const [x1, y1] = [a.slice(k + 1).join(''), b.slice(k + 1).join('')];
  return x1 === y1 || x1 === y || x === y1;
}

/** RND-06: a clue that gives the word away by its letters instead of its meaning. */
export function tooClose(clue: string, word: string): boolean {
  const [a, b] = [letters(clue), letters(word)];
  const [c, w] = [a.join(''), b.join('')];
  if (a.length >= 3 && (w.startsWith(c) || w.endsWith(c))) return true;
  if (a.length >= 5 && w.includes(c)) return true;
  if (a.length >= 4 && b.length >= 4 && oneLetterApart(a, b)) return true;
  if (a.length < 5 || b.length < 5) return false;
  return a.slice(0, 5).join('') === b.slice(0, 5).join('')
    || (a.length >= 6 && (w.includes(a.slice(1).join('')) || w.includes(a.slice(0, -1).join(''))));
}

export function clueError(clue: string, ownWords: readonly string[], usedClues: readonly string[]): string | null {
  const text = cleanText(clue, 200);
  if (!text) return 'Write a clue here.';
  if ([...text].length > 40) return 'Use 40 characters or fewer.';
  if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(text)) return 'Use words, not emojis.';
  if (!/\p{L}/u.test(text)) return 'Use at least one letter.';
  if (!oneWord(text)) return 'Only one word is allowed.';
  const flat = plain(text);
  const own = ownWords.find(word => flat.includes(plain(word)));
  if (own) return `That clue contains your word ${own}. Try another.`;
  const near = ownWords.find(word => tooClose(text, word));
  if (near) return `That is too close to your word ${near}. Try another.`;
  const clueKey = (value: string) => plain(value).replace(/[.!?]+$/, '').replaceAll('’', "'");
  const key = clueKey(text);
  if (usedClues.some(used => {
    const past = clueKey(used);
    return past === key || (/^[a-z]{3,}$/u.test(past) && key === `${past}s`) ||
      (/^[a-z]{3,}$/u.test(key) && past === `${key}s`);
  })) return 'Your team has already used that clue or its plural. Try another.';
  return null;
}

export const usedClues = (g: Game, team: Team): string[] => g.rounds.flatMap(r => r.halves[team].clues ?? []);

// ---------- dealing ----------

/** SET-01, SET-03: no repeats in a room until the list runs out. */
function dealWords(s: State, count: number, env: Env, avoid: readonly string[]): string[] {
  let pool = env.words.filter(w => !s.usedWords.includes(w) && !avoid.includes(w));
  if (pool.length < count) {
    s.usedWords = [...avoid];
    pool = env.words.filter(w => !avoid.includes(w));
  }
  const dealt = shuffled(pool, env.random).slice(0, count);
  s.usedWords.push(...dealt);
  return dealt;
}

const DIGITS = [1, 2, 3, 4] as const;

/** RND-02a: the digits this team left out of its last code, which its next one must have. */
export function mustHave(past: readonly { code: readonly number[]; clues: readonly string[] | null }[]): number[] {
  const last = past.findLast(half => half.clues);
  return last ? DIGITS.filter(d => !last.code.includes(d)) : [];
}

/** Why these three digits cannot be a team's code, or null (RND-02, RND-02a, RND-14). */
export function codeProblem(code: readonly number[], must: readonly number[]): string | null {
  if (DIGITS.some(d => code.filter(x => x === d).length > 2)) return 'Use a number at most twice.';
  const missing = must.filter(d => !code.includes(d));
  return missing.length ? `The code must have ${must.join(' and ')} in it, because ${must.length > 1 ? 'they were' : 'it was'} left out last time.` : null;
}

const mustOf = (g: Game, team: Team) => mustHave(g.rounds.filter(r => r.scored).map(r => r.halves[team]));

/** RND-02: a code to start from, with three different digits. */
function suggestCode(must: readonly number[], env: Env, not?: readonly number[]): number[] {
  const rest = shuffled(DIGITS.filter(d => !must.includes(d)), env.random);
  const code = shuffled([...must, ...rest].slice(0, 3), env.random);
  return not && sameCode(code, [...not]) ? [code[1]!, code[2]!, code[0]!] : code;
}

/** RND-01: the next in the fixed order, passing over anyone who is away. */
function giverAfter(s: State, team: Team, last: string | null, here: (p: Player) => boolean): string {
  const order = s.game!.teams[team].order;
  const start = last === null ? 0 : order.indexOf(last) + 1;
  const queue = order.map((_, k) => order[(start + k) % order.length]!);
  const next = queue.find(id => { const p = find(s, id); return p && here(p); });
  return next ?? queue.find(id => find(s, id)) ?? queue[0]!;
}

function setPhase(s: State, phase: Phase, now: number) {
  if (s.game && (phase === 'reveal' || phase === 'named')) s.game.readResult = [];
  s.phase = phase;
  s.phaseAt = now;
  s.pausedAt = null;
}

function startRound(s: State, env: Env) {
  const g = s.game!;
  const last = g.rounds.length ? currentRound(g) : null;
  const half = (team: Team): Half => ({
    giver: giverAfter(s, team, last ? last.halves[team].giver : null, p => present(p, env.now)),
    code: suggestCode(mustOf(g, team), env),
    clues: null,
    decode: emptyGuess(),
    intercept: g.rounds.length > 0 ? emptyGuess() : null, // RND-10: none in round 1
  });
  g.rounds.push({ number: g.rounds.length + 1, halves: { m: half('m'), i: half('i') }, scored: false });
  setPhase(s, 'clues', env.now);
}

function startGame(s: State, env: Env) {
  const words = dealWords(s, 8, env, []);
  const team = (t: Team, own: string[]): TeamState => ({
    order: members(s, t).map(p => p.id), words: own, swapAskedBy: null, swapped: false,
    interceptions: 0, misreads: 0,
    draft: { words: ['', '', '', ''], proposedBy: null }, answers: null, marks: null,
  });
  s.game = {
    startedAt: env.now,
    teams: { m: team('m', words.slice(0, 4)), i: team('i', words.slice(4)) },
    rounds: [], ready: [], final: null, result: null,
  };
  setPhase(s, 'words', env.now);
}

// ---------- who may guess ----------

/** END-06: the box this player is writing in right now, or null. */
export function writes(draft: Pick<Draft, 'holds'>, p: Pick<Player, 'id' | 'goneAt'>, now: number): number | null {
  const hold = draft.holds?.[p.id];
  return hold && p.goneAt === null && now - hold.at < HOLD_TIME ? hold.index : null;
}

/** The half that a team's guess belongs to: its own for a decode, the other team's for an intercept. */
const halfFor = (r: Round, team: Team, kind: GuessKind) => r.halves[kind === 'decode' ? team : other(team)];

/** RND-09, RND-10: the clue-giver sits out the decode, but may help intercept. */
function mayGuess(r: Round, p: Player, kind: GuessKind): boolean {
  return p.team !== null && (kind === 'intercept' || r.halves[p.team].giver !== p.id);
}

function connectedGuessers(s: State, r: Round, team: Team, kind: GuessKind) {
  return members(s, team).filter(p => connected(p) && mayGuess(r, p, kind));
}

function readDigits(value: unknown, complete: boolean): number[] {
  need(Array.isArray(value) && value.length === 3 && value.every(d => Number.isInteger(d) && d >= 0 && d <= 4),
    'Choose three numbers from 1 to 4.');
  const digits = value as number[];
  const chosen = digits.filter(d => d > 0);
  need(DIGITS.every(d => chosen.filter(x => x === d).length <= 2), 'Use a number at most twice.');
  need(!complete || chosen.length === 3, 'Choose three numbers first.');
  return [...digits];
}

// ---------- scoring and the end (END-01 to END-08) ----------

const count = (marks: readonly boolean[] | null) => (marks ?? []).filter(Boolean).length;

/** Points from the rounds: codes cracked, and codes the other team misread (END-01, END-02). */
export const roundPoints = (teams: Record<Team, Pick<TeamState, 'interceptions' | 'misreads'>>, team: Team) =>
  teams[team].interceptions + teams[other(team)].misreads;

export interface Total { points: number; words: number }

/** Who has won once both teams have had their turn (END-08). */
export function decide(m: Total, i: Total): { winner: Team | null; reason: EndReason } {
  const gap = m.points - i.points;
  if (gap) return { winner: gap > 0 ? 'm' : 'i', reason: 'points' };
  const more = m.words - i.words;
  return more ? { winner: more > 0 ? 'm' : 'i', reason: 'words' } : { winner: null, reason: 'draw' };
}

const total = (g: Game, team: Team): Total => {
  const words = count(g.teams[team].marks);
  return { words, points: roundPoints(g.teams, team) + words * WORD_POINTS };
};

/** END-07: close enough to count by itself. */
export function sameWord(answer: string, word: string): boolean {
  const flat = (text: string) => plain(text).replace(/[^\p{L}\p{M}\p{N}]/gu, '');
  const [a, b] = [flat(answer), flat(word)];
  if (!a) return false;
  if (a === b || a === `${b}s` || b === `${a}s`) return true;
  if (b.length < 7) return false;
  return oneLetterApart([...a], [...b]);
}

function scoreRound(s: State, now: number) {
  const g = s.game!;
  const r = currentRound(g);
  for (const team of TEAMS) {
    const half = r.halves[team];
    if (!half.decode.locked || !sameCode(half.decode.digits, half.code)) g.teams[team].misreads++;
    if (half.intercept?.locked && sameCode(half.intercept.digits, half.code)) g.teams[other(team)].interceptions++;
  }
  r.scored = true;
  setPhase(s, 'reveal', now);
}

function afterClues(s: State, now: number) {
  const r = currentRound(s.game!);
  for (const team of TEAMS) {
    const half = r.halves[team];
    if (half.clues) continue;
    half.decode.missed = true; // TIME-03: no clues counts as a misread
    if (half.intercept) half.intercept.missed = true;
  }
  setPhase(s, 'guess', now);
  afterGuess(s, now);
}

function afterGuess(s: State, now: number) {
  const r = currentRound(s.game!);
  if (TEAMS.every(t => settled(r.halves[t].decode) && settled(r.halves[t].intercept))) scoreRound(s, now);
}

function finish(s: State, winner: Team | null, reason: EndReason, now: number) {
  s.game!.result = { winner, reason };
  setPhase(s, 'over', now);
}

function startFinal(s: State, env: Env) {
  const g = s.game!;
  const gap = roundPoints(g.teams, 'm') - roundPoints(g.teams, 'i');
  const first: Team = gap ? (gap > 0 ? 'm' : 'i') : env.random() < 0.5 ? 'm' : 'i';
  g.final = { first, turn: first };
  setPhase(s, 'naming', env.now);
}

/** The answers the game accepts without asking anyone. */
const sureMarks = (g: Game, t: Team): boolean[] => g.teams[other(t)].words.map((w, k) => sameWord(g.teams[t].answers?.[k] ?? '', w));

function sendAnswers(s: State, now: number) {
  const g = s.game!;
  const team = g.teams[g.final!.turn];
  team.answers = [...team.draft.words];
  const sure = sureMarks(g, g.final!.turn);
  if (team.answers.every((a, k) => !a || sure[k])) setMarks(s, sure, now); // nothing for the owners to decide
  else setPhase(s, 'marking', now);
}

function setMarks(s: State, marks: boolean[], now: number) {
  s.game!.teams[s.game!.final!.turn].marks = marks;
  setPhase(s, 'named', now);
}

/** After a turn's result has been shown (END-08). */
function afterTurn(s: State, now: number) {
  const g = s.game!;
  const { first, turn } = g.final!;
  if (turn !== first) {
    const { winner, reason } = decide(total(g, 'm'), total(g, 'i'));
    finish(s, winner, reason, now);
  } else {
    g.final!.turn = other(first);
    setPhase(s, 'naming', now);
  }
}

// ---------- time ----------

/** When the current step's timer runs out, or null with no timer. */
export function endsAt(s: State): number | null {
  return ['clues', 'guess', 'naming', 'marking'].includes(s.phase) && s.minutes ? s.phaseAt + s.minutes * MINUTE : null;
}

/** When the host may skip the wait (TIME-03, TIME-04). */
export function skipAt(s: State): number | null {
  if (!['clues', 'guess', 'naming', 'marking'].includes(s.phase)) return null;
  const end = endsAt(s);
  return end === null ? s.phaseAt + SKIP_NO_TIMER : end + SKIP_AFTER_TIME;
}

const shortTeam = (s: State, now: number) => TEAMS.some(t => members(s, t).filter(p => present(p, now)).length < MIN_TEAM);

/** Things that follow from time passing or people coming and going. */
function settle(s: State, now: number) {
  const host = s.hostId ? find(s, s.hostId) : undefined;
  if (goneFor(host, now) >= (s.phase === 'lobby' ? HOST_GRACE_LOBBY : HOST_GRACE)) {
    const heir = longestPresent(s);
    if (heir) s.hostId = heir.id;
    else if (!host) s.hostId = s.players.find(p => !p.bot)?.id ?? null;
  }
  const short = LIVE.includes(s.phase) && shortTeam(s, now);
  if (short && s.pausedAt === null) s.pausedAt = now;
  if (!short && s.pausedAt !== null) {
    s.phaseAt += now - s.pausedAt; // the timer does not run while paused
    s.pausedAt = null;
  }
}

/** The next moment at which `tick` could change something, or null. */
export function nextTick(s: State, now: number): number | null {
  const times: number[] = [];
  for (const p of s.players) {
    if (p.goneAt === null) continue;
    if (LIVE.includes(s.phase) && p.team) times.push(p.goneAt + PRESENT_GRACE);
    if (p.id === s.hostId) times.push(p.goneAt + (s.phase === 'lobby' ? HOST_GRACE_LOBBY : HOST_GRACE));
  }
  const later = times.filter(t => t > now);
  return later.length ? Math.min(...later) : null;
}

export function tick(state: State, now: number): State {
  const s = structuredClone(state);
  settle(s, now);
  return s;
}

// ---------- actions ----------

/** Applies one player's action and returns the new state. Throws RuleError and changes nothing if it is not allowed. */
export function act(state: State, playerId: string, action: Action, env: Env): State {
  const s = structuredClone(state);
  if (action.type !== 'join') need(find(s, playerId), 'You are not in this room.');
  settle(s, env.now);
  apply(s, playerId, action, env);
  settle(s, env.now);
  return s;
}

function apply(s: State, id: string, a: Action, env: Env) {
  const now = env.now;
  const g = s.game;
  const isHost = s.hostId === id;
  const hostOnly = () => need(isHost, 'Only the host can do that.');
  const during = (...phases: Phase[]) => need(phases.includes(s.phase), 'That step is over.');
  const running = () => need(s.pausedAt === null, 'The game is paused until both teams have two players.');
  const myTeam = (): Team => {
    const p = find(s, id)!;
    need(p.team && s.phase !== 'lobby', 'You are waiting for the next game.');
    return p.team;
  };

  switch (a.type) {
    case 'join': {
      need(!s.removed.includes(id), 'The host removed you from this room.');
      const name = cleanText(a.name, 20) || 'Player';
      const back = find(s, id);
      if (back) {
        back.goneAt = null;
        back.name = name;
        return;
      }
      if (s.players.length >= MAX_PLAYERS) {
        // In the lobby, someone who left a while ago gives up their place.
        const away = s.phase === 'lobby'
          ? s.players.filter(p => p.id !== s.hostId && !p.bot && goneFor(p, now) >= MINUTE).sort((x, y) => x.goneAt! - y.goneAt!)[0]
          : undefined;
        need(away, 'This room is full.');
        s.players = s.players.filter(p => p !== away);
      }
      const [m, i] = [members(s, 'm').length, members(s, 'i').length];
      s.players.push({
        id, name, joinedAt: now, goneAt: null,
        team: s.phase === 'lobby' ? (i < m ? 'i' : 'm') : null, // ROOM-09: others wait
      });
      s.hostId ??= id;
      return;
    }

    case 'disconnect': {
      find(s, id)!.goneAt ??= now;
      return;
    }

    case 'leave': {
      const p = find(s, id)!;
      if (s.phase === 'lobby' || !p.team) s.players = s.players.filter(x => x !== p);
      else p.goneAt ??= now; // NET-06: the seat stays open
      return;
    }

    case 'setTeam': {
      during('lobby');
      const target = a.target ?? id;
      if (target !== id) hostOnly();
      need(a.team === 'm' || a.team === 'i', 'Choose a team.');
      const p = find(s, target);
      need(p, 'That player has left.');
      if (p.team === a.team) return;
      need(members(s, a.team).length < MAX_TEAM, `${teamName(s, a.team)} is full.`);
      p.team = a.team;
      return;
    }

    case 'setLook': { // TEAM-01 to TEAM-03
      during('lobby');
      need(a.team === 'm' || a.team === 'i', 'Choose a team.');
      need(isHost || find(s, id)!.team === a.team, 'Only that team or the host can change this.');
      need(typeof a.colour === 'string' && Object.hasOwn(COLOURS, a.colour), 'Choose one of the colours.');
      const theirs = s.looks[other(a.team)];
      need(a.colour !== theirs.colour, 'The other team has that colour.');
      const name = cleanText(a.name, MAX_TEAM_NAME);
      need(!name || /[\p{L}\p{N}]/u.test(name), 'Use at least one letter or number.');
      // A name that is just the colour stays tied to it.
      const own = plain(name) === plain(COLOURS[a.colour].name) ? null : name || null;
      const look: Look = { name: own, colour: a.colour };
      need(plain(lookName(look)) !== plain(lookName(theirs)), 'The other team has that name.');
      const before = s.looks[a.team];
      if (before.name === look.name && before.colour === look.colour) return;
      s.looks[a.team] = look;
      (s.lookChanges ??= {})[a.team] = { by: find(s, id)!.name, before: lookName(before), name: lookName(look) };
      return;
    }

    case 'setPack': { // SET-06
      during('lobby');
      hostOnly();
      need(PACK_KEYS.includes(a.pack), 'Choose one of the word sets.');
      s.pack = a.pack;
      return;
    }

    case 'addBot': {
      during('lobby');
      hostOnly();
      need(s.players.length < MAX_PLAYERS, 'This room is full.');
      const name = BOT_NAMES.find(n => !s.players.some(p => p.name === n))!;
      const [m, i] = [members(s, 'm').length, members(s, 'i').length];
      s.players.push({ id: `bot:${name}`, name, joinedAt: now, goneAt: null, bot: true, team: i < m ? 'i' : 'm' });
      return;
    }

    case 'shuffle': {
      during('lobby');
      hostOnly();
      const mixed = shuffled(s.players, env.random);
      mixed.forEach((p, k) => { p.team = k < Math.ceil(mixed.length / 2) ? 'm' : 'i'; });
      return;
    }

    case 'setMinutes': {
      during('lobby');
      hostOnly();
      need([0, 1, 2, 3].includes(a.minutes), 'Choose off, 1, 2 or 3 minutes.');
      s.minutes = a.minutes;
      return;
    }

    case 'setRounds': { // END-04
      during('lobby');
      hostOnly();
      need([3, 4, 5, 6].includes(a.rounds), 'Choose 3, 4, 5 or 6 rounds.');
      s.rounds = a.rounds;
      return;
    }

    case 'remove': {
      hostOnly();
      need(a.target !== id, 'You cannot remove yourself.');
      const p = find(s, a.target);
      need(p, 'That player has left.');
      s.players = s.players.filter(x => x !== p);
      if (!p.bot) s.removed.push(p.id); // the same bot may be added again
      if (!g || !p.team) return;
      const team = g.teams[p.team];
      team.order = team.order.filter(x => x !== p.id);
      g.ready = g.ready.filter(x => x !== p.id);
      if (team.swapAskedBy === p.id) team.swapAskedBy = null;
      const half = g.rounds.length ? currentRound(g).halves[p.team] : null;
      if (s.phase === 'clues' && half && half.giver === p.id && !half.clues && members(s, p.team).some(connected)) passClues(s, p.team, env);
      if (s.phase === 'words') maybeBegin(s, env);
      return;
    }

    case 'start': {
      during('lobby');
      hostOnly();
      const problem = startProblem(s);
      need(!problem, problem ?? '');
      for (const p of s.players) if (!connected(p)) p.team = null;
      startGame(s, env);
      return;
    }

    case 'swapWords': {
      during('words');
      running();
      const t = myTeam();
      const team = g!.teams[t];
      need(!team.swapped, 'Your team has already changed its words.');
      const askedBy = team.swapAskedBy;
      if (a.request !== undefined) need(a.request === askedBy, 'The request changed. Check what your team is asking for.');
      if (a.decision === 'withdraw' || a.decision === 'decline') {
        need(askedBy && (a.decision === 'withdraw' ? askedBy === id : askedBy !== id), 'That request is no longer available.');
        team.swapDecision = { askedBy, by: id, outcome: a.decision === 'decline' ? 'declined' : 'withdrawn' };
        team.swapAskedBy = null;
        maybeBegin(s, env);
        return;
      }
      if (!team.swapAskedBy || team.swapAskedBy === id) {
        team.swapAskedBy = id;
        team.swapDecision = undefined;
        return;
      }
      team.swapDecision = { askedBy: team.swapAskedBy, by: id, outcome: 'accepted' };
      team.words = dealWords(s, 4, env, [...team.words, ...g!.teams[other(t)].words]);
      team.swapped = true;
      team.swapAskedBy = null;
      g!.ready = g!.ready.filter(x => find(s, x)?.team !== t);
      return;
    }

    case 'ready': {
      during('words');
      running();
      const team = g!.teams[myTeam()];
      if (a.wordsChanged !== undefined) need(a.wordsChanged === team.swapped, 'Your words changed. Read the new words before tapping Ready.');
      need(!team.swapAskedBy, 'Decide on the new words before getting ready.');
      if (!g!.ready.includes(id)) g!.ready.push(id);
      maybeBegin(s, env);
      return;
    }

    case 'begin': { // SET-05: the host does not have to wait for everyone
      during('words');
      hostOnly();
      running();
      for (const t of TEAMS) g!.teams[t].swapAskedBy = null; // nor for an answer about new words
      startRound(s, env);
      return;
    }

    case 'sendClues': {
      during('clues');
      running();
      const t = myTeam();
      const r = currentRound(g!);
      const half = r.halves[t];
      need(half.giver === id, 'You are not giving clues this round.');
      need(!half.clues, 'Your clues are already sent.');
      need(Array.isArray(a.clues) && a.clues.length === 3, 'Write three clues.');
      // A page opened before codes could be chosen sends none, and keeps the suggested one.
      if (a.code !== undefined) {
        const code = readDigits(a.code, true);
        const wrong = codeProblem(code, mustOf(g!, t));
        need(!wrong, wrong ?? '');
        half.code = code;
      }
      const used = usedClues(g!, t);
      const clean: string[] = [];
      a.clues.forEach((clue, k) => {
        const problem = clueError(String(clue ?? ''), g!.teams[t].words, [...used, ...clean]);
        if (problem) throw new RuleError(problem, k);
        clean.push(cleanText(clue, 40));
      });
      half.clues = clean;
      if (TEAMS.every(x => r.halves[x].clues)) afterClues(s, now); // RND-08: shown together
      return;
    }

    case 'draft':
    case 'reviseGuess':
    case 'lock': {
      during('guess');
      running();
      need(a.kind === 'decode' || a.kind === 'intercept', 'Choose a guess.');
      const t = myTeam();
      const r = currentRound(g!);
      const p = find(s, id)!;
      need(mayGuess(r, p, a.kind), 'You wrote these clues, so your team guesses without you.');
      const guess = halfFor(r, t, a.kind)[a.kind];
      need(guess, 'There is no intercepting in round 1.');
      need(!settled(guess), 'That guess is already locked.');
      // Before anything else, or two taps at once would be blamed on whoever came second.
      if (a.type !== 'reviseGuess' && a.previous !== undefined) {
        need(Array.isArray(a.previous) && sameCode(a.previous, guess.digits), 'A teammate changed the numbers at the same time. Check them.');
      }
      const digits = readDigits(a.digits, a.type === 'lock');
      const changed = !sameCode(digits, guess.digits);
      const suggested = guess.proposedBy;
      if (a.type === 'reviseGuess') {
        need(suggested && suggested === a.proposedBy && !changed, 'The suggestion changed. Check the latest guess.');
        guess.proposedBy = null;
        guess.reopened = { by: id, from: suggested, digits };
        return;
      }
      if (suggested) {
        need(a.type === 'lock' && a.confirm !== false && !changed, 'A guess is already suggested. Confirm it or change it.');
      } else if (a.type === 'lock') {
        need(!a.confirm, 'That suggestion changed. Check the latest guess.');
      }
      if (changed) {
        guess.digits = digits;
        guess.editedBy = id;
      }
      if (a.type === 'draft') return;
      const alone = connectedGuessers(s, r, t, a.kind).every(x => x.id === id);
      if (alone || (guess.proposedBy && guess.proposedBy !== id)) {
        guess.locked = true;
        guess.lockedBy = id;
        guess.away = guess.proposedBy && guess.proposedBy !== id ? []
          : members(s, t).filter(x => x.id !== id && !connected(x) && mayGuess(r, x, a.kind)).map(x => x.id);
        guess.proposedBy ??= id;
        afterGuess(s, now);
      } else {
        guess.proposedBy = id;
        guess.reopened = undefined;
      }
      return;
    }

    case 'skip': {
      during('clues', 'guess', 'naming', 'marking');
      hostOnly();
      running();
      need(now >= skipAt(s)!, 'Give them a little longer.');
      if (s.phase === 'clues') afterClues(s, now);
      else if (s.phase === 'guess') {
        for (const half of Object.values(currentRound(g!).halves)) {
          for (const guess of [half.decode, half.intercept]) if (guess && !guess.locked) guess.missed = true;
        }
        afterGuess(s, now);
      } else if (s.phase === 'naming') sendAnswers(s, now); // END-08a
      else setMarks(s, sureMarks(g!, g!.final!.turn), now);
      return;
    }

    case 'replaceGiver': {
      during('clues');
      hostOnly();
      running();
      need(a.team === 'm' || a.team === 'i', 'Choose a team.');
      const half = currentRound(g!).halves[a.team];
      need(!half.clues, 'Those clues are already sent.');
      need(goneFor(find(s, half.giver), now) >= GIVER_GRACE, 'Give them a little longer to come back.');
      passClues(s, a.team, env);
      return;
    }

    case 'readResult': {
      during('reveal', 'named');
      myTeam();
      need(a.phase === s.phase && a.round === g!.rounds.length && a.turn === (g!.final?.turn ?? null), 'There is a new result to read.');
      const read = g!.readResult ??= [];
      if (!read.includes(id)) read.push(id);
      return;
    }

    case 'next': {
      during('reveal', 'named');
      hostOnly();
      need(resultReaders(s).every(p => p.id === id || g!.readResult?.includes(p.id)) ||
        (a.force === true && now >= s.phaseAt + RESULT_WAIT), 'Give everyone time to read the result.');
      if (s.phase === 'named') afterTurn(s, now);
      else if (g!.rounds.length < s.rounds) startRound(s, env);
      else startFinal(s, env);
      return;
    }

    case 'holdWord':
    case 'draftWord':
    case 'reviseWords':
    case 'nameWords': {
      during('naming');
      running();
      const t = myTeam();
      need(g!.final!.turn === t, 'It is the other team\'s turn.');
      const { draft } = g!.teams[t];
      if (a.type === 'holdWord' || a.type === 'draftWord') {
        const holds = draft.holds ??= {};
        if (a.type === 'holdWord' && a.index === null) { delete holds[id]; return; }
        const index = a.index!;
        need(Number.isInteger(index) && index >= 0 && index < 4, 'Choose one of the four words.');
        const text = a.type === 'draftWord' ? cleanText(a.text, 40) : null;
        if (text !== null && draft.words[index] === text) { if (holds[id]) holds[id] = { index, at: now }; return; }
        need(!draft.proposedBy, 'Answers are already suggested. Confirm them or change them.');
        const writer = s.players.find(x => x.id !== id && writes(draft, x, now) === index);
        need(!writer, `${writer?.name} is writing in that box.`);
        if (text === null || holds[id]) holds[id] = { index, at: now };
        if (text === null || (a.type === 'draftWord' && a.onlyIfEmpty && draft.words[index])) return;
        draft.words[index] = text;
        (draft.by ??= [null, null, null, null])[index] = text ? id : null;
        return;
      }
      need(Array.isArray(a.words) && a.words.length === 4, 'Name four words. Leave one empty if you are not sure.');
      const words = a.words.map(w => cleanText(w, 40));
      const changed = words.some((w, k) => w !== draft.words[k]);
      if (a.type === 'reviseWords') {
        need(draft.proposedBy && draft.proposedBy === a.proposedBy && !changed, 'The suggestion changed. Check the latest answers.');
        draft.proposedBy = null;
        return;
      }
      if (draft.proposedBy) {
        need(a.confirm !== false && !changed, 'Answers are already suggested. Confirm them or change them.');
      } else {
        need(!a.confirm, 'That suggestion changed. Check the latest answers.');
        if (a.previous !== undefined) {
          const previous = a.previous;
          need(Array.isArray(previous) && previous.length === 4 &&
            draft.words.every((word, k) => word === previous[k] || word === words[k]), 'A teammate changed the answers. Check the latest words.');
        }
        words.forEach((w, k) => { if (w !== draft.words[k]) (draft.by ??= [null, null, null, null])[k] = w ? id : null; });
        draft.words = words;
      }
      draft.holds = {};
      const alone = members(s, t).filter(connected).every(p => p.id === id);
      if (alone || (draft.proposedBy && draft.proposedBy !== id)) sendAnswers(s, now);
      else draft.proposedBy = id;
      return;
    }

    case 'mark': {
      during('marking');
      running();
      const { turn } = g!.final!;
      need(myTeam() !== turn, 'The other team checks your answers.');
      need(Array.isArray(a.marks) && a.marks.length === 4 && a.marks.every(x => typeof x === 'boolean'), 'Mark all four answers.');
      const sure = sureMarks(g!, turn);
      setMarks(s, a.marks.map((ok, k) => sure[k]! || (ok && g!.teams[turn].answers![k] !== '')), now); // END-07: never fewer than the game accepted
      return;
    }

    case 'stop': {
      need(g && s.phase !== 'lobby' && s.phase !== 'over', 'There is no game to end.');
      hostOnly();
      finish(s, null, 'stopped', now);
      return;
    }

    case 'again': {
      during('over');
      hostOnly();
      toLobby(s, now);
      return;
    }

    default:
      throw new RuleError('Unknown action.');
  }
}

/** NET-04: a new clue-giver gets a new code, because the first one has been seen. */
function passClues(s: State, t: Team, env: Env) {
  const half = currentRound(s.game!).halves[t];
  const next = giverAfter(s, t, half.giver, connected);
  need(next !== half.giver && connected(find(s, next)!), 'Nobody else on that team is here to give clues.');
  half.giver = next;
  half.code = suggestCode(mustOf(s.game!, t), env, half.code);
}

function maybeBegin(s: State, env: Env) {
  const playing = s.players.filter(p => p.team && present(p, env.now));
  if (TEAMS.some(t => s.game!.teams[t].swapAskedBy)) return;
  if (!shortTeam(s, env.now) && playing.every(p => s.game!.ready.includes(p.id))) startRound(s, env);
}

/** ROOM-07: why the game cannot start yet, or null. */
export function startProblem(s: State): string | null {
  const needs = TEAMS.flatMap(t => {
    const missing = MIN_TEAM - members(s, t).filter(connected).length;
    return missing > 0 ? [`${teamName(s, t)} needs ${missing} more ${missing === 1 ? 'player' : 'players'}.`] : [];
  });
  return needs.join(' ') || null;
}

// ---------- what one player may see (TECH-04) ----------

const publicPlayer = (p: Player) => ({ id: p.id, name: p.name, team: p.team, connected: connected(p), goneAt: p.goneAt, bot: p.bot === true });
/** After the reveal. `by` chose the numbers, and `confirmedBy` is the teammate who agreed, if there was one (UI-27, END-10). */
const openGuess = (x: Guess | null) => x && {
  digits: x.digits, missed: x.missed, by: x.editedBy,
  confirmedBy: x.lockedBy && x.lockedBy !== x.editedBy ? x.lockedBy : null,
  away: x.away ?? [],
};
const openLook = (look: Look) => ({ name: lookName(look), colour: look.colour });

export type View = ReturnType<typeof view> & {
  /** Whether the host may add practice bots here. */
  bots: boolean;
};

/** Everything sent to one player's phone. Nothing here may be secret from that player. */
export function view(s: State, id: string, now: number) {
  const me = find(s, id);
  if (!me) throw new RuleError('You are not in this room.');
  const g = s.game;
  const base = {
    teams: { m: openLook(s.looks.m), i: openLook(s.looks.i) }, pack: s.pack, lookChanges: s.lookChanges ?? {},
    now, phase: s.phase, minutes: s.minutes, rounds: s.rounds, you: id, hostId: s.hostId,
    players: s.players.map(publicPlayer),
    endsAt: endsAt(s), skipAt: skipAt(s), pausedAt: s.pausedAt,
    startProblem: s.phase === 'lobby' ? startProblem(s) : null,
  };
  if (!g) return { ...base, waiting: false, round: 0, score: null, game: null };

  const standing = (t: Team) => ({ ...total(g, t), rounds: roundPoints(g.teams, t) });
  const score = { m: standing('m'), i: standing('i') };
  const shared = { ...base, waiting: me.team === null, round: g.rounds.length, score };
  if (me.team === null) return { ...shared, game: null }; // ROOM-09

  const mine = me.team;
  const theirs = other(mine);
  const over = s.phase === 'over';
  const own = g.teams[mine];
  const round = g.rounds.length ? currentRound(g) : null;

  const ownGuess = (x: Guess | null) => x && {
    digits: x.digits, editedBy: x.editedBy, proposedBy: x.proposedBy, reopened: x.reopened, locked: x.locked, missed: x.missed,
    lockedBy: x.lockedBy, away: x.away ?? [],
  };
  const live = round && !round.scored ? {
    givers: { m: round.halves.m.giver, i: round.halves.i.giver },
    cluesSent: { m: !!round.halves.m.clues, i: !!round.halves.i.clues },
    code: round.halves[mine].giver === id ? round.halves[mine].code : null, // RND-03
    sentClues: round.halves[mine].giver === id ? round.halves[mine].clues : null,
    clues: s.phase === 'guess' ? { m: round.halves.m.clues, i: round.halves.i.clues } : null, // RND-08
    decode: ownGuess(round.halves[mine].decode),
    intercept: ownGuess(round.halves[theirs].intercept),
    must: { m: mustOf(g, 'm'), i: mustOf(g, 'i') }, // RND-02a
    // The other team's progress, never its digits (RND-11).
    theyLocked: { decode: settled(round.halves[theirs].decode), intercept: settled(round.halves[mine].intercept) },
  } : null;

  const past = g.rounds.filter(r => r.scored).map(r => {
    const open = (t: Team) => {
      const h = r.halves[t];
      return { giver: h.giver, code: h.code, clues: h.clues, decode: openGuess(h.decode), intercept: openGuess(h.intercept) };
    };
    return { number: r.number, m: open('m'), i: open('i') };
  });

  const turn = g.final?.turn;
  const answered = (t: Team) => g.teams[t].answers && {
    words: g.teams[t].answers!, marks: g.teams[t].marks, sure: sureMarks(g, t),
  };
  const final = g.final && {
    ...g.final,
    draft: s.phase === 'naming' && turn === mine ? own.draft : null, // END-06: never the other team's
    m: answered('m'), i: answered('i'),
  };

  return {
    ...shared,
    game: {
      startedAt: g.startedAt,
      words: own.words,
      theirWords: over ? g.teams[theirs].words : null, // END-08a
      swap: { askedBy: own.swapAskedBy, done: own.swapped, decision: own.swapDecision },
      reading: (s.phase === 'reveal' || s.phase === 'named') ? {
        read: g.readResult ?? [],
        waiting: resultReaders(s).filter(p => p.id !== s.hostId && !g.readResult?.includes(p.id)).map(p => p.id),
        forceAt: s.phaseAt + RESULT_WAIT,
      } : null,
      ready: g.ready,
      live, past, final,
      result: g.result,
    },
  };
}
