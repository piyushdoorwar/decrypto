import { useEffect, useState, type CSSProperties } from 'react';
import { judge, type Team } from '../rules.ts';
import { useMove } from './hooks.ts';
import { Coin, nameOf, Problem, rival, spaced, Symbol, TEAM } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { ScoreBar } from './Shell.tsx';
import { buzz, play, type Sound } from './sound.ts';

const at = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties;
const TOTAL = 5600;
const STEP = 0.42;
const VERDICT = 1.5;
const STARTS: readonly [Team, number][] = [['m', 0.2], ['i', 2.6]];

const outcome = (half: PlayProps['game']['past'][number]['m']) => {
  const right = (g: { digits: number[]; missed: boolean } | null) => !!g && !g.missed && g.digits.every((d, k) => d === half.code[k]);
  return { decoded: right(half.decode), intercepted: right(half.intercept) };
};

/** The one big moment: coins turn over one by one, then the result (UI-20). Tap to skip. */
export function Reveal({ view, game, room }: PlayProps) {
  const [done, setDone] = useState(false);
  const { move, busy, problem } = useMove(room);
  const round = game.past[game.past.length - 1]!;
  useEffect(() => {
    if (done) return;
    buzz([40, 60, 40]);
    const cues: [number, Sound][] = [];
    for (const [team, start] of STARTS) {
      const { decoded, intercepted } = outcome(round[team]);
      for (let k = 0; k < 3; k++) cues.push([start + k * STEP + 0.17, 'turnCoin']);
      cues.push([start + VERDICT, decoded ? 'decoded' : 'misread']);
      if (intercepted) cues.push([start + VERDICT + 0.45, 'intercepted']);
    }
    const timers = cues.map(([seconds, sound]) => setTimeout(() => { play(sound); if (sound === 'intercepted') buzz(120); }, seconds * 1000));
    timers.push(setTimeout(() => setDone(true), TOTAL));
    return () => timers.forEach(clearTimeout);
  }, [done]);
  const { m, i } = view.score!;
  const verdict = judge(m, i, round.number);
  const next = verdict === null ? 'Next round' : verdict === 'level' ? 'Settle the tie' : 'See the result';
  const host = view.hostId === view.you;

  return (
    <div className={`screen ${done ? '' : 'play'}`} onClick={() => setDone(true)}>
      <ScoreBar view={view} hideScore right="Codes revealed" />
      <main className="still">
        <h1 className="hush">Round {round.number}, codes revealed</h1>
        {STARTS.map(([t, start]) => <Half key={t} team={t} round={round} start={start} view={view} />)}
        <table className="tally late" style={at(4.8)}>
          <thead><tr><th scope="col">After round {round.number}</th><th scope="col">Interceptions</th><th scope="col">Misreads</th></tr></thead>
          <tbody>{(['m', 'i'] as const).map(t => (
            <tr key={t}><th scope="row"><span className="t"><Symbol team={t} />{TEAM[t]}</span></th><td>{view.score![t].interceptions}</td><td>{view.score![t].misreads}</td></tr>
          ))}</tbody>
        </table>
      </main>
      <div className="foot late" style={at(5.1)}>
        <Problem>{problem?.message}</Problem>
        {host ? <button className="go" disabled={busy} onClick={() => void move({ type: 'next' })}>{next}</button>
          : <p>Waiting for {nameOf(view, view.hostId)} to go on.</p>}
      </div>
    </div>
  );
}

function Half({ team, round, start, view }: Pick<PlayProps, 'view'> & { team: Team; round: PlayProps['game']['past'][number]; start: number }) {
  const half = round[team];
  const them = TEAM[rival(team)];
  const { decoded, intercepted } = outcome(half);
  return (
    <section className="rev">
      <h2 className="who"><Symbol team={team} />{TEAM[team]}'s code</h2>
      <div className="trio">
        {half.code.map((d, k) => <div key={d} style={at(start + k * STEP)}><Coin digit={d} team={team} big /></div>)}
        {half.clues?.map((c, k) => <span className="word" key={k}>{c}</span>)}
      </div>
      <div className="verdict late" style={at(start + VERDICT)}>
        <p><strong className={decoded ? 'right' : 'wrong'}>{decoded ? 'Decoded' : 'Misread'}</strong>
          <span>{!half.clues ? 'No clues were sent' : half.decode!.missed ? 'No guess in time' : decoded ? `Clues by ${half.giver === view.you ? 'you' : nameOf(view, half.giver)}` : `${TEAM[team]} guessed ${spaced(half.decode!.digits)}`}</span></p>
        {half.intercept && half.clues && (intercepted
          ? <p className="stamp" style={at(start + VERDICT + 0.45)}><strong>Intercepted</strong><span>by {them}</span></p>
          : <p><span>{half.intercept.missed ? `${them} made no guess` : `${them} guessed ${spaced(half.intercept.digits)}`}</span></p>)}
      </div>
    </section>
  );
}

