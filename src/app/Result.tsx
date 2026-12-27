import { useEffect, useState, type CSSProperties } from 'react';
import { useMove } from './hooks.ts';
import type { Team } from '../rules.ts';
import { awards } from '../awards.ts';
import { forgetRoom } from './lastRoom.ts';
import { Coin, list, nameOf, Problem, rival, Symbol, Ticket } from './pieces.tsx';
import { drawResult, shareResult } from './picture.ts';
import { ReactionBar } from './Reactions.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { Story } from './story.tsx';
import { ScoreBar } from './Shell.tsx';
import { useTeams, winsText } from './teams.tsx';

/** The winning team's coins rain down once (LOOK-15). */
function Rain() {
  const [drops] = useState(() => Array.from({ length: 18 }, (_, k) => ({
    digit: 1 + (k % 4), left: (k * 37 + 11) % 100, delay: (k % 9) * 0.17, time: 1.9 + (k % 5) * 0.25, spin: (k % 2 ? 1 : -1) * (120 + k * 14),
  })));
  return (
    <div className="rain" aria-hidden="true">
      {drops.map((d, k) => (
        <div key={k} style={{ left: `${d.left}%`, animationDelay: `${d.delay}s`, animationDuration: `${d.time}s`, '--spin': `${d.spin}deg` } as CSSProperties}><Coin digit={d.digit} /></div>
      ))}
    </div>
  );
}

export function Result({ view, game, team, room, onLeave }: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { move, busy, problem } = useMove(room);
  const { winner, reason } = game.result!;
  const host = view.hostId === view.you;
  const points = (t: Team) => view.score![t].interceptions - view.score![t].misreads;
  const loser = winner && rival(winner);
  const why = {
    interceptions: winner && `${TEAM[winner]} intercepted two of ${OWN[loser!]} codes.`,
    misreads: winner && `${TEAM[loser!]} misread their own code twice.`,
    score: winner && `Interceptions minus misreads: ${TEAM[winner]} ${points(winner)}, ${TEAM[loser!]} ${points(loser!)}.`,
    naming: winner && `The scores were level, and ${TEAM[winner]} named more of the other team's words.`,
    draw: 'Level on points, and level on naming words.',
    stopped: `${nameOf(view, view.hostId)} ended the game early.`,
  }[reason];
  const words = { [team]: game.words, [rival(team)]: game.theirWords! } as Record<Team, string[]>;

  const prizes = awards(game.past);
  // Ready before the tap: phones only open the share sheet straight after one.
  const [picture, setPicture] = useState<File | null>(null);
  useEffect(() => {
    let current = true;
    void drawResult(view, words).then(file => { if (current) setPicture(file); });
    return () => { current = false; };
  }, []);

  return (
    <div className={`screen ${winner ?? ''}`}>
      {winner && <Rain />}
      <ScoreBar view={view} right="Final" />
      <main>
        <div><h1 className="win">{winner && <Symbol team={winner} />}{winner ? winsText(TEAM[winner]) : reason === 'draw' ? "It's a draw" : 'Game ended'}</h1><p>{why}</p></div>
        <ReactionBar room={room} />
        {prizes.length > 0 && (
          <section className="part">
            <h2 className="small">Awards</h2>
            <Ticket className="log">
              {prizes.map(({ title, who, about }) => (
                <div key={title}><h3>{title}</h3><p className="word">{list(who.map(id => nameOf(view, id)))}</p>
                  <p className="soft">{title === 'Most confusing clue' ? `"${about.clue}" fooled their own team.`
                    : `${about.count} ${about.count === 1 ? 'code' : 'codes'} ${{ 'Code-cracker': 'intercepted', 'Clearest clues': 'their team got, and nobody intercepted', 'Open book': 'given away to the other team' }[title]}.`}</p></div>
              ))}
            </Ticket>
          </section>
        )}
        {(['m', 'i'] as const).map(t => (
          <section className="part" key={t}>
            <h2 className="small">{OWN[t]} words</h2>
            <Ticket className="words">{words[t].map((w, k) => <div key={w}><Coin digit={k + 1} team={t} /><span className="word">{w}</span></div>)}</Ticket>
          </section>
        ))}
        {game.past.length > 0 && (
          <section className="part">
            <h2 className="small">Every code</h2>
            <Ticket className="log">
              {game.past.map(r => (
                <div key={r.number}>
                  <h3>Round {r.number}</h3>
                  {(['m', 'i'] as const).map(t => (
                    <p key={t}><Symbol team={t} /><span className="hush">{TEAM[t]}</span><b>{r[t].code.join(' ')}</b><span>{r[t].clues?.join(', ') ?? 'No clues'}</span><Story round={r} team={t} view={view} /></p>
                  ))}
                </div>
              ))}
            </Ticket>
          </section>
        )}
      </main>
      <div className="foot">
        <Problem>{problem?.message}</Problem>
        {host ? <button className="go" disabled={busy} onClick={() => void move({ type: 'again' })}>Play again</button>
          : <p>Waiting for {nameOf(view, view.hostId)} to start another game.</p>}
        <button className="second" disabled={!picture} onClick={() => { if (picture) void shareResult(picture, winner && TEAM[winner]); }}>Share the result</button>
        <button className="link" onClick={() => { forgetRoom(); onLeave(); }}>Leave the room</button>
      </div>
    </div>
  );
}
