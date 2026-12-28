import { useRef, useState } from 'react';
import { clueError } from '../rules.ts';
import { useKept, useMove, type Game } from './hooks.ts';
import { Coin, Problem, rival, Ticket } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { HostHelp, Shell } from './Shell.tsx';
import { useTeams } from './teams.tsx';
import { HideWords } from './YourWords.tsx';
import type { Team } from '../rules.ts';

/** Every clue a team has given for one number, with the round it came from. */
export function cluesFor(game: Game, team: Team, digit: number): { clue: string; round: number }[] {
  return game.past.flatMap(r => {
    const k = r[team].code.indexOf(digit);
    const clue = r[team].clues?.[k];
    return k >= 0 && clue ? [{ clue, round: r.number }] : [];
  });
}

export function SentClues({ game, team }: Pick<PlayProps, 'game' | 'team'>) {
  const live = game.live;
  if (!live?.sentClues || !live.code) return null;
  return (
    <section className="part">
      <h2 className="small">Your code and submitted clues</h2>
      <Ticket className="slots">{live.sentClues.map((clue, k) => (
        <div key={k}><span className="word">{clue}</span><Coin digit={live.code![k]!} team={team} /></div>
      ))}</Ticket>
    </section>
  );
}

export function GiveClues(play: PlayProps) {
  const { view, game, team, room, code, hidden } = play;
  const { TEAM } = useTeams();
  const digits = game.live!.code!;
  // The code is part of the name, so a draft never carries over to a different one.
  const roomGame = game.startedAt === undefined ? code : `${code}:${game.startedAt}`;
  const [clues, setClues] = useKept<string[]>(`clues:${roomGame}:${view.round}:${digits.join('')}`, ['', '', '']);
  const [checked, setChecked] = useState([false, false, false]);
  const { move, busy, problem } = useMove(room);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const used = game.past.flatMap(r => r[team].clues ?? []);
  const errors = clues.map((c, k) => clueError(c, game.words, [...used, ...clues.slice(0, k).filter(Boolean)]));
  const ready = errors.every(e => e === null);
  const send = () => {
    if (!ready) {
      setChecked([true, true, true]);
      boxes.current[errors.findIndex(e => e !== null)]?.focus();
      return;
    }
    void move({ type: 'sendClues', clues });
  };

  return (
    <Shell {...play} table={team} title="Give a clue for each word" foot={<>
      <Problem>{problem && problem.field === null ? problem.message : null}</Problem>
      <button className="go" disabled={busy || view.pausedAt !== null || clues.some(c => !c.trim())} onClick={send}>Send clues</button>
      <HostHelp {...play} />
    </>}>
      <div><p className="task">Your turn</p><div className="row"><h1>Give a clue for each word</h1><HideWords {...play} /></div>
        <p className="sub">One word each. Clear for your team, hard for {TEAM[rival(team)]}. Once both teams send, everyone sees the clues.</p></div>
      {view.round === 1 && <p>Cracking the other team’s code starts in round 2.</p>}
      <Ticket>
        {digits.map((d, k) => {
          // A second word is pointed out at once. The rest can wait until the box is left.
          const error = (clues[k] && (checked[k] || /\s/u.test(clues[k].trim())) ? errors[k] : null) ?? (problem?.field === k ? problem.message : null);
          const past = cluesFor(game, team, d);
          return (
            <div className="clue" key={d}>
              <Coin digit={d} team={team} />
              <div>
                <label className="word" htmlFor={`clue-${k}`}>{hidden ? 'Hidden word' : game.words[d - 1]}</label>
                <input id={`clue-${k}`} ref={el => { boxes.current[k] = el; }} className="field" value={clues[k]} readOnly={view.pausedAt !== null} placeholder="One word"
                  autoComplete="off" autoCapitalize="none" enterKeyHint={k < 2 ? 'next' : 'done'} aria-invalid={error ? true : undefined} aria-describedby={`note-${k}`}
                  onChange={e => { setClues(clues.map((c, j) => (j === k ? e.target.value : c))); setChecked(checked.map((c, j) => (j === k ? false : c))); }}
                  onBlur={() => setChecked(c => c.map((x, j) => x || j === k))}
                  onKeyDown={e => { if (e.key === 'Enter') { const next = boxes.current[k + 1]; if (next) next.focus(); else e.currentTarget.blur(); } }} />
                <p id={`note-${k}`} className={error ? 'lab wrong' : 'lab soft'}>{error ?? (past.length ? `Used before: ${past.map(p => p.clue).join(', ')}` : 'No clues yet for this word')}</p>
              </div>
            </div>
          );
        })}
      </Ticket>
    </Shell>
  );
}
