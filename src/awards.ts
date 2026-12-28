// The awards on the final screen (END-10), worked out from what everyone may see by then.
import { TEAMS, type Team, type View } from './rules.ts';

type Past = NonNullable<View['game']>['past'];
export interface Award { title: string; who: string[]; about: { clue?: string; count?: number } }

/** Whoever has the most, or nobody when no one scored or more than two tie. */
function top(counts: Map<string, number>): { who: string[]; count: number } | null {
  const count = Math.max(0, ...counts.values());
  const who = [...counts].filter(([, n]) => n === count).map(([id]) => id);
  return count > 0 && who.length <= 2 ? { who, count } : null;
}

export function awards(past: Past): Award[] {
  const cracked = new Map<string, number>();
  const clear = new Map<string, number>();
  const open = new Map<string, number>();
  const add = (to: Map<string, number>, id: string) => to.set(id, (to.get(id) ?? 0) + 1);
  let confusing: { clue: string; giver: string; missed: number } | null = null;

  for (const round of past) for (const team of TEAMS) {
    const half: Past[number][Team] = round[team];
    if (!half.clues) continue;
    const hit = (guess: typeof half.intercept, k: number) => !!guess && !guess.missed && guess.digits[k] === half.code[k];
    const right = (guess: typeof half.intercept) => half.code.every((_, k) => hit(guess, k));
    const intercepted = right(half.intercept);
    if (intercepted) {
      add(open, half.giver);
      if (half.intercept!.by) add(cracked, half.intercept!.by);
    } else if (half.intercept && right(half.decode)) add(clear, half.giver);
    if (half.decode && !half.decode.missed) half.clues.forEach((clue, k) => {
      if (hit(half.decode, k)) return;
      const missed = 1 + (half.intercept && !half.intercept.missed && !hit(half.intercept, k) ? 1 : 0); // worse if nobody got it
      if (!confusing || missed > confusing.missed) confusing = { clue, giver: half.giver, missed };
    });
  }

  const out: Award[] = [];
  const give = (title: string, best: ReturnType<typeof top>) => { if (best) out.push({ title, who: best.who, about: { count: best.count } }); };
  give('Code-cracker', top(cracked));
  give('Clearest clues', top(clear));
  const worst = confusing as { clue: string; giver: string } | null;
  if (worst) out.push({ title: 'Most confusing clue', who: [worst.giver], about: { clue: worst.clue } });
  give('Most often cracked', top(open));
  return out;
}
