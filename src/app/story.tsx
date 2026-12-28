// Who did what in a finished round, in words (UI-27, UI-28).
import { other, WORD_POINTS, type Team, type View } from '../rules.ts';
import { list, nameOf, Symbol } from './pieces.tsx';
import { useTeams } from './teams.tsx';

export type Past = NonNullable<View['game']>['past'][number];
type Guessed = Past['m']['intercept'];

/** The people behind a guess: whoever chose the numbers, then whoever confirmed them. */
export function crew(view: View, guess: Guessed): string {
  const people = [guess?.by, guess?.confirmedBy].filter(id => !!id).sort((a, b) => Number(b === view.you) - Number(a === view.you)); // "You and Asha"
  return list(people.map(id => nameOf(view, id)));
}

/** RND-12: why one person decided alone, when someone could have confirmed. */
export function absent(view: View, guess: Guessed): string {
  const away = guess && !guess.missed ? guess.away : [];
  return away.length ? `. ${list(away.map(id => nameOf(view, id)))} ${away.length === 1 && away[0] !== view.you ? 'was' : 'were'} away` : '';
}

export function outcome(half: Past['m']) {
  const right = (g: Guessed) => !!g && !g.missed && g.digits.every((d, k) => d === half.code[k]);
  return { decoded: right(half.decode), intercepted: right(half.intercept) };
}

/** The round in a sentence or two. */
export function useHeadline(round: Past): string {
  const { TEAM, OWN } = useTeams();
  const said = (['m', 'i'] as const).flatMap(t => {
    const { decoded, intercepted } = outcome(round[t]);
    return [
      ...(intercepted ? [`${TEAM[other(t)]} cracked ${OWN[t]} code.`] : []),
      ...(decoded ? [] : [`${TEAM[t]} got their own code wrong.`]),
    ];
  });
  return said.join(' ') || 'Both codes were safe. No points.';
}

/** One team's code in a past round: who gave the clues, who decoded it, and whether it was cracked. */
export function Story({ round, team, view }: { round: Past; team: Team; view: View }) {
  const { TEAM } = useTeams();
  const half = round[team];
  const { decoded, intercepted } = outcome(half);
  const by = (guess: Guessed) => { const names = crew(view, guess); return names ? ` by ${guess?.by === view.you || guess?.confirmedBy === view.you ? names.replace(/^You/, 'you') : names}` : ''; };
  if (!half.clues) return <span className="story">{nameOf(view, half.giver)} sent no clues, so the other team got the point.</span>;
  return (
    <span className="story">
      Clues by {half.giver === view.you ? 'you' : nameOf(view, half.giver)}.{' '}
      <span className={decoded ? 'right' : 'wrong'}>{half.decode!.missed ? 'Not decoded in time' : `${decoded ? 'Decoded' : 'Misread'}${by(half.decode)}`}.</span>{' '}
      {half.intercept && (intercepted ? <b>Cracked for {TEAM[other(team)]}{by(half.intercept)}.</b>
        : half.intercept.missed ? 'Nobody tried to crack it.' : `Not cracked${by(half.intercept).replace(' by ', ', tried by ')}.`)}
    </span>
  );
}

/** Points a team earned in one round (END-01, END-02). */
export const earned = (round: Past, team: Team) => {
  const theirs = outcome(round[other(team)]);
  return Number(theirs.intercepted) + Number(!theirs.decoded);
};

/** The points before the result now being shown, for a player who has not watched it yet. */
export function scoreBefore(view: View): Record<Team, number> {
  const { past, final } = view.game!;
  const round = view.phase === 'reveal' ? past[past.length - 1] : undefined;
  const before = (team: Team) => {
    const words = view.phase === 'named' && final!.turn === team ? final![team]!.marks!.filter(Boolean).length : 0;
    return view.score![team].points - (round ? earned(round, team) : 0) - words * WORD_POINTS;
  };
  return { m: before('m'), i: before('i') };
}

/** How each team's points add up. During the rounds, `round` adds what the last one was worth. */
export function Totals({ view, round }: { view: View; round?: Past }) {
  const { TEAM } = useTeams();
  const words = ['naming', 'marking', 'named', 'over'].includes(view.phase);
  const head = round ? [`After round ${round.number}`, 'This round', 'Points'] : words ? ['', 'Round points', 'Word points', 'Total'] : [`Round ${view.round}`, 'Points'];
  return (
    <table className={words ? 'tally final-tally' : 'tally'}>
      <thead><tr>{head.map((h, k) => <th scope="col" key={k}>{h || <span className="hush">Team</span>}</th>)}</tr></thead>
      <tbody>{(['m', 'i'] as const).map(t => {
        const s = view.score![t];
        const cells = round ? [earned(round, t) ? `+${earned(round, t)}` : '0', s.points] : words ? [s.rounds, s.points - s.rounds, s.points] : [s.points];
        return <tr key={t}><th scope="row"><span className="t"><Symbol team={t} />{TEAM[t]}</span></th>{cells.map((c, k) => <td key={k}>{c}</td>)}</tr>;
      })}</tbody>
    </table>
  );
}
