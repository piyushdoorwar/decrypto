// What the practice bots do next (BOT-02 to BOT-05). They run in the room, so they need no sign-in.
import { clueError, codeProblem, mustHave, other, TEAMS, usedClues, type Action, type Game, type Player, type State, type Team } from './rules.ts';
import { HINTS } from './hints.ts';

const DECODES = 0.85;
const INTERCEPTS = 0.15;
const NAMES_A_WORD = 0.4;

export interface Move { id: string; action: Action }

/** The next thing a bot would do, or null if they are all waiting for people. */
export function botMove(s: State, random: () => number): Move | null {
  const g = s.game;
  if (!g || s.pausedAt !== null || !s.players.some(p => !p.bot && p.goneAt === null)) return null;
  const bots = s.players.filter(p => p.bot && p.team);
  if (!bots.length) return null;
  const round = g.rounds[g.rounds.length - 1];
  /** Only bots may decide for this team when none of these people are here. */
  const people = (t: Team) => s.players.filter(p => !p.bot && p.team === t && p.goneAt === null);

  switch (s.phase) {
    case 'words': {
      const agree = bots.find(b => { const t = g.teams[b.team!]; return t.swapAskedBy && !t.swapped; });
      if (agree) return { id: agree.id, action: { type: 'swapWords' } };
      const slow = bots.find(b => !g.ready.includes(b.id));
      return slow ? { id: slow.id, action: { type: 'ready' } } : null;
    }
    case 'clues': {
      const giver = bots.find(b => round!.halves[b.team!].giver === b.id && !round!.halves[b.team!].clues);
      return giver ? { id: giver.id, action: { type: 'sendClues', clues: writeClues(g, giver.team!, round!.halves[giver.team!].code, random) } } : null;
    }
    case 'guess':
      for (const team of TEAMS) for (const kind of ['decode', 'intercept'] as const) {
        const half = round!.halves[kind === 'decode' ? team : other(team)];
        const guess = half[kind];
        if (!guess || guess.locked || guess.missed) continue;
        const may = (p: Player) => kind === 'intercept' || p.id !== half.giver;
        const helpers = bots.filter(b => b.team === team && may(b));
        const helper = helpers.find(b => b.id !== guess.proposedBy);
        if (!helper) continue;
        if (guess.proposedBy) return { id: helper.id, action: { type: 'lock', kind, digits: guess.digits } };
        if (people(team).some(may)) continue; // BOT-03: a person decides
        const right = random() < (kind === 'decode' ? DECODES : INTERCEPTS);
        return { id: helper.id, action: { type: 'lock', kind, digits: right ? half.code : wrongCode(half.code, mustHave(g.rounds.slice(0, -1).map(r => r.halves[kind === 'decode' ? team : other(team)])), random) } };
      }
      return null;
    case 'naming': {
      const { turn } = g.final!;
      const { draft } = g.teams[turn];
      const bot = bots.find(b => b.team === turn && b.id !== draft.proposedBy);
      if (!bot) return null;
      if (draft.proposedBy) return { id: bot.id, action: { type: 'nameWords', words: draft.words } };
      if (people(turn).length) return null; // BOT-03: a person decides
      const words = g.teams[other(turn)].words.map(w => (random() < NAMES_A_WORD ? w : ''));
      return { id: bot.id, action: { type: 'nameWords', words } };
    }
    case 'marking': {
      const owners = other(g.final!.turn);
      const bot = bots.find(b => b.team === owners);
      return bot && !people(owners).length ? { id: bot.id, action: { type: 'mark', marks: [false, false, false, false] } } : null;
    }
    default:
      return null;
  }
}

function pick<T>(items: readonly T[], random: () => number): T { return items[Math.floor(random() * items.length)]!; }

/** One that could be right, but is not (RND-14). */
function wrongCode(code: readonly number[], must: readonly number[], random: () => number): number[] {
  const all = [1, 2, 3, 4].flatMap(a => [1, 2, 3, 4].flatMap(b => [1, 2, 3, 4].map(c => [a, b, c])));
  return pick(all.filter(c => codeProblem(c, must) === null && c.some((d, k) => d !== code[k])), random);
}

export function writeClues(g: Game, team: Team, code: readonly number[], random: () => number): string[] {
  const used = usedClues(g, team);
  const words = g.teams[team].words;
  const out: string[] = [];
  for (const digit of code) {
    const ideas = HINTS.get(words[digit - 1]!) ?? [];
    const allowed = (clue: string) => clueError(clue, words, [...used, ...out]) === null;
    let choices = ideas.filter(allowed);
    // Six rounds can use up the ideas, so join two.
    if (!choices.length) choices = ideas.flatMap(a => ideas.filter(b => b !== a).map(b => `${a}-${b}`)).filter(allowed);
    out.push(choices.length ? pick(choices, random) : `hint${used.length + out.length + 1}`);
  }
  return out;
}
