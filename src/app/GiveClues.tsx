import { useRef, useState } from 'react';
import { clueError, codeProblem } from '../rules.ts';
import { useKept, useMove, type Game } from './hooks.ts';
import { Coin, Fit, list, rival, Ticket } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { Shell } from './Shell.tsx';
import { play as sound } from './sound.ts';
import { useTeams } from './teams.tsx';
import { HideWords } from './YourWords.tsx';
import type { Team } from '../rules.ts';

/** Every clue a team has given for one number, with the round it came from. */
export function cluesFor(game: Game, team: Team, digit: number): { clue: string; round: number }[] {
  return game.past.flatMap(r => (r[team].clues ?? []).flatMap((clue, k) => (r[team].code[k] === digit ? [{ clue, round: r.number }] : [])));
}

export function SentClues({ game, team }: Pick<PlayProps, 'game' | 'team'>) {
  const live = game.live;
  if (!live?.sentClues || !live.code) return null;
  return (
    <section className="part">
      <h2 className="small">The clues you sent, and your code</h2>
      <Ticket className="slots">{live.sentClues.map((clue, k) => (
        <div key={k}><Fit>{clue}</Fit><Coin digit={live.code![k]!} team={team} /></div>
      ))}</Ticket>
    </section>
  );
}

export function GiveClues(play: PlayProps) {
  const { view, game, team, room, code, hidden } = play;
  const { TEAM } = useTeams();
  const dealt = game.live!.code!;
  const must = game.live!.must[team];
  // The suggested code is part of the name, so a draft never carries over to a different round.
  const roomGame = game.startedAt === undefined ? code : `${code}:${game.startedAt}`;
  const [draft, setDraft] = useKept<{ digits: number[]; clues: string[] }>(`code:${roomGame}:${view.round}:${dealt.join('')}`, { digits: dealt, clues: ['', '', ''] });
  const { digits, clues } = draft;
  const [checked, setChecked] = useState([false, false, false]);
  const [choosing, setChoosing] = useState<number | null>(null);
  const { move, busy, problem } = useMove(room);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const paused = view.pausedAt !== null;
  const used = game.past.flatMap(r => r[team].clues ?? []);
  const errors = clues.map((c, k) => clueError(c, game.words, [...used, ...clues.slice(0, k).filter(Boolean)]));
  const wrongCode = codeProblem(digits, must);
  const ready = !wrongCode && errors.every(e => e === null);
  const leftOut = [1, 2, 3, 4].filter(d => !digits.includes(d));
  const setClue = (k: number, text: string) => setDraft({ digits, clues: clues.map((c, j) => (j === k ? text : c)) });
  const setChecks = (k: number, on: boolean) => setChecked(all => all.map((c, j) => (j === k ? on : c)));
  /** RND-04: another number means another word, so its clue starts again. */
  const choose = (k: number, d: number) => {
    setChoosing(null);
    if (d === digits[k]) return;
    sound('place');
    setChecks(k, false);
    setDraft({ digits: digits.map((x, j) => (j === k ? d : x)), clues: clues.map((c, j) => (j === k ? '' : c)) });
  };
  const send = () => {
    if (!ready) {
      setChecked([true, true, true]);
      boxes.current[errors.findIndex(e => e !== null)]?.focus();
      return;
    }
    void move({ type: 'sendClues', clues, code: digits });
  };
  const word = (d: number) => (hidden ? 'Hidden' : game.words[d - 1]!);

  return (
    <Shell {...play} table={team} title="Give a clue for each word" notice={paused ? null : wrongCode}
      action={<button className="go" disabled={busy || paused || !!wrongCode || clues.some(c => !c.trim())} onClick={send}>Send clues</button>}
      problem={problem && problem.field === null ? problem.message : null}>
      <div><div className="row"><h1>Give a clue for each word</h1><HideWords {...play} /></div>
        <p className="sub">One word each. Clear for your team, hard for {TEAM[rival(team)]}. They see your clues too, after both teams have sent them.</p></div>
      <section className="part">
        <Ticket className="words all-words">
          {game.words.map((_, k) => (
            <div key={k} className={digits.includes(k + 1) ? '' : 'out'}><Coin digit={k + 1} team={team} />
              <div><Fit>{word(k + 1)}</Fit>{!digits.includes(k + 1) && <small>Left out</small>}</div></div>
          ))}
        </Ticket>
        <p className="lab">Your clues must not fit a word you left out.{view.round < view.rounds && ` Your team’s next code must have ${list(leftOut.map(String))} in it.`}</p>
      </section>
      <div className="part">
        <p className="lab">These are your three numbers. Tap one to change it. You can use a number twice.</p>
        <Ticket>
          {digits.map((d, k) => {
            // A second word is pointed out at once. The rest can wait until the box is left.
            const error = (clues[k] && (checked[k] || /\s/u.test(clues[k].trim())) ? errors[k] : null) ?? (problem?.field === k ? problem.message : null);
            const past = cluesFor(game, team, d);
            const open = choosing === k && !paused;
            return (
              <div className="clue" key={k}>
                <button className="change" disabled={paused} aria-expanded={open} aria-label={`Number ${d}, ${word(d)}. Change it`} onClick={() => setChoosing(open ? null : k)}>
                  <Coin digit={d} team={team} /><small>{open ? 'Close' : 'Change'}</small></button>
                <div>
                  {open ? (
                    <div className="numbers" role="group" aria-label={`Number for clue ${k + 1}`}>
                      {[1, 2, 3, 4].map(x => (
                        <button key={x} aria-pressed={x === d} disabled={x !== d && digits.filter(y => y === x).length >= 2} onClick={() => choose(k, x)}><b>{x}</b><Fit>{word(x)}</Fit></button>
                      ))}
                    </div>
                  ) : <>
                    <label className="word" htmlFor={`clue-${k}`}>{hidden ? 'Hidden word' : word(d)}</label>
                    <input id={`clue-${k}`} ref={el => { boxes.current[k] = el; }} className="field" value={clues[k]} readOnly={paused} placeholder="One word"
                      autoComplete="off" autoCapitalize="none" enterKeyHint={k < 2 ? 'next' : 'done'} aria-invalid={error ? true : undefined} aria-describedby={`note-${k}`}
                      onChange={e => { setClue(k, e.target.value); setChecks(k, false); }}
                      onBlur={() => setChecks(k, true)}
                      onKeyDown={e => { if (e.key === 'Enter') { const next = boxes.current[k + 1]; if (next) next.focus(); else if (matchMedia('(pointer: fine)').matches && !busy && clues.every(c => c.trim())) send(); else e.currentTarget.blur(); } }} />
                    <p id={`note-${k}`} className={error ? 'lab wrong' : 'lab soft'}>{error ?? (past.length ? `Used before: ${past.map(p => p.clue).join(', ')}` : 'No clues yet for this word')}</p>
                  </>}
                </div>
              </div>
            );
          })}
        </Ticket>
      </div>
    </Shell>
  );
}
