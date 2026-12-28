import { useEffect, useState, type CSSProperties } from 'react';
import { useMove } from './hooks.ts';
import type { Team } from '../rules.ts';
import { awards } from '../awards.ts';
import { forgetRoom } from './lastRoom.ts';
import { Coin, Fit, list, nameOf, rival, Symbol, Ticket } from './pieces.tsx';
import { drawResult, shareResult } from './picture.ts';
import { ReactionBar } from './Reactions.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { Story, Totals } from './story.tsx';
import { Shell } from './Shell.tsx';
import { useTeams, winsText } from './teams.tsx';

/** The winning team's coins rain down behind the words, once a game (LOOK-15). */
let rained: number | undefined;
function Rain({ game }: { game: number | undefined }) {
  const [show] = useState(() => game === undefined || rained !== game);
  useEffect(() => { rained = game; }, [game]);
  const [drops] = useState(() => Array.from({ length: 18 }, (_, k) => ({
    digit: 1 + (k % 4), left: (k * 37 + 11) % 100, delay: (k % 9) * 0.17, time: 1.9 + (k % 5) * 0.25, spin: (k % 2 ? 1 : -1) * (120 + k * 14),
  })));
 if (!show) return null;
  return (
    <div className="rain" aria-hidden="true">
      {drops.map((d, k) => (
        <div key={k} style={{ left: `${d.left}%`, animationDelay: `${d.delay}s`, animationDuration: `${d.time}s`, '--spin': `${d.spin}deg` } as CSSProperties}><Coin digit={d.digit} /></div>
      ))}
    </div>
  );
}

export function Result(play: PlayProps) {
  const { view, game, team, room, onLeave } = play;
  const { TEAM, OWN } = useTeams();
  const { move, busy, problem } = useMove(room);
  const { winner, reason } = game.result!;
  const host = view.hostId === view.you;
  const loser = winner && rival(winner);
  const score = winner && `${view.score![winner].points} points to ${view.score![loser!].points}`;
  const why = {
    points: `${score}.`,
    words: winner && `Equal points, but ${TEAM[winner]} named more words.`,
    draw: 'Both teams have the same points and named the same number of words.',
    stopped: `${nameOf(view, view.hostId)} ended the game early.`,
  }[reason];
  const words = { [team]: game.words, [rival(team)]: game.theirWords! } as Record<Team, string[]>;

  const prizes = awards(game.past);
  // Ready before the tap: phones only open the share sheet straight after one.
  const [saved, setSaved] = useState(false);
  const [picture, setPicture] = useState<File | null>(null);
  useEffect(() => {
    let current = true;
    void drawResult(view, words).then(file => { if (current) setPicture(file); });
    return () => { current = false; };
  }, []);

  return (
    <Shell {...play} table={winner} title="Game result" extra={winner && <Rain game={game.startedAt} />}
      action={host && <button className="go" disabled={busy} onClick={() => void move({ type: 'again' })}>Play again</button>} problem={problem?.message}
      notice={host ? 'Everyone goes back to the room with you.' : `Waiting for ${nameOf(view, view.hostId)} to start another game.`} foot={<>
      <button className="second" disabled={!picture} onClick={() => { if (picture) void shareResult(picture, winner && TEAM[winner]).then(setSaved); }}>Share the result</button>
      <p role="status">{saved && 'Picture saved in your downloads as decrypto-result.png.'}</p>
      <button className="link" onClick={() => { forgetRoom(); onLeave(); }}>Leave the room</button>
    </>}>
        <div><h1 className="win">{winner && <Symbol team={winner} />}{winner ? winsText(TEAM[winner]) : reason === 'draw' ? "It's a draw" : 'Game ended'}</h1><p>{why}</p></div>
        {reason !== 'stopped' && <Totals view={view} />}
        <ReactionBar room={room} />
        {prizes.length > 0 && (
          <section className="part">
            <h2 className="small">Awards</h2>
            <Ticket className="log">
              {prizes.map(({ title, who, about }) => (
                <div key={title}><h3>{title}</h3><p className="word">{list(who.map(id => nameOf(view, id)))}</p>
                  <p className="soft">{title === 'Most confusing clue' ? `"${about.clue}" fooled their own team.`
                    : title === 'Code-cracker' ? `Chose the correct numbers for ${about.count} cracked ${about.count === 1 ? 'code' : 'codes'}. Each round below also names whoever confirmed.`
                      : `${about.count} ${about.count === 1 ? 'code' : 'codes'} ${{ 'Clearest clues': 'their team got from round 2 on, and nobody cracked', 'Most often cracked': 'cracked by the other team' }[title]}.`}</p></div>
              ))}
            </Ticket>
          </section>
        )}
        {(['m', 'i'] as const).map(t => (
          <section className="part" key={t}>
            <h2 className="small">{OWN[t]} words</h2>
            <Ticket className="words">{words[t].map((w, k) => <div key={w}><Coin digit={k + 1} team={t} /><Fit>{w}</Fit></div>)}</Ticket>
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
    </Shell>
  );
}
