// Who did what in a finished round, in words (UI-27, UI-28).
import { other, type Team, type View } from '../rules.ts';
import { list, nameOf } from './pieces.tsx';
import { useTeams } from './teams.tsx';

export type Past = NonNullable<View['game']>['past'][number];
type Guessed = Past['m']['intercept'];

/** The people behind a guess: whoever chose the numbers, then whoever confirmed them. */
export function crew(view: View, guess: Guessed): string {
  const people = [guess?.by, guess?.confirmedBy].filter(id => !!id).sort((a, b) => Number(b === view.you) - Number(a === view.you)); // "You and Asha"
  return list(people.map(id => nameOf(view, id)));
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
      ...(intercepted ? [`${TEAM[other(t)]} intercepted ${OWN[t]} code.`] : []),
      ...(decoded ? [] : [`${TEAM[t]} misread their own code.`]),
    ];
  });
  return said.join(' ') || 'Both codes were safe. Nobody scored.';
}

/** One team's code in a past round: who gave the clues, who decoded it, and whether it was intercepted. */
export function Story({ round, team, view }: { round: Past; team: Team; view: View }) {
  const { TEAM } = useTeams();
  const half = round[team];
  const { decoded, intercepted } = outcome(half);
  const by = (guess: Guessed) => { const names = crew(view, guess); return names ? ` by ${guess?.by === view.you || guess?.confirmedBy === view.you ? names.replace(/^You/, 'you') : names}` : ''; };
  if (!half.clues) return <span className="story">{nameOf(view, half.giver)} sent no clues, so it was a misread.</span>;
  return (
    <span className="story">
      Clues by {half.giver === view.you ? 'you' : nameOf(view, half.giver)}.{' '}
      <span className={decoded ? 'right' : 'wrong'}>{half.decode!.missed ? 'Not decoded in time' : `${decoded ? 'Decoded' : 'Misread'}${by(half.decode)}`}.</span>{' '}
      {half.intercept && (intercepted ? <b>Intercepted for {TEAM[other(team)]}{by(half.intercept)}.</b>
        : half.intercept.missed ? 'No intercept tried.' : `Not intercepted${by(half.intercept).replace(' by ', ', tried by ')}.`)}
    </span>
  );
}
