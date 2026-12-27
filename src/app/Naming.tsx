import { useState } from 'react';
import { plain } from '../rules.ts';
import { ClueGrid, useNotes } from './ClueSheet.tsx';
import { useMove } from './hooks.ts';
import { Coin, Problem, rival, Ticket } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { HostHelp, Shell } from './Shell.tsx';
import { WaitList } from './WaitList.tsx';
import { useTeams } from './teams.tsx';

/** The tie-break: name the other team's words, then mark theirs (END-08). */
export function Naming(play: PlayProps) {
  return play.view.phase === 'naming' ? <NameWords {...play} /> : <MarkAnswers {...play} />;
}

function NameWords(play: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, room, code } = play;
  const them = rival(team);
  const [answers, setAnswers] = useNotes(code, game.words); // starts from this player's own notes
  const { move, busy, problem } = useMove(room);
  const sent = game.tieBreak!.answered[team];
  const title = sent ? 'Your answers are in' : `Name ${OWN[them]} four words`;
  return (
    <Shell {...play} table={them} title={title} foot={<>
      <Problem>{problem?.message}</Problem>
      {!sent && <>
        <p>One of you sends for the whole team, so agree first.</p>
        <button className="go" disabled={busy || view.pausedAt !== null || answers.every(a => !a.trim())} onClick={() => void move({ type: 'nameWords', words: answers })}>Send our answers</button>
      </>}
      <HostHelp {...play} />
    </>}>
      <div><h1>{title}</h1>{!sent && <p className="sub">The scores are level. Whoever names more words wins.</p>}</div>
      {sent ? (
        <Ticket className="words">{game.tieBreak!.yours!.map((w, k) => <div key={k}><Coin digit={k + 1} team={them} /><span className="word">{w || 'No answer'}</span></div>)}</Ticket>
      ) : (
        <Ticket>
          {answers.map((a, k) => (
            <div className="clue" key={k}>
              <Coin digit={k + 1} team={them} />
              <div>
                <label className="lab" htmlFor={`answer-${k}`}>Word {k + 1}</label>
                <input id={`answer-${k}`} className="field" value={a} maxLength={40} autoComplete="off" enterKeyHint="next" onChange={e => setAnswers(answers.map((x, j) => (j === k ? e.target.value : x)))} />
              </div>
            </div>
          ))}
        </Ticket>
      )}
      {sent && <WaitList items={(['m', 'i'] as const).map(t => ({ key: t, team: t, who: TEAM[t], done: game.tieBreak!.answered[t], doing: 'Naming words', did: 'Answers sent' }))} />}
      <section className="part"><h2 className="small">Their clues</h2><ClueGrid game={game} side={them} /></section>
    </Shell>
  );
}

function MarkAnswers(play: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, room } = play;
  const them = rival(team);
  const theirs = game.tieBreak!.theirs!;
  const marked = game.tieBreak!.marks[them];
  const [marks, setMarks] = useState(() => theirs.map((a, k) => plain(a) === plain(game.words[k]!)));
  const shown = marked ?? marks;
  const { move, busy, problem } = useMove(room);
  const title = `Mark ${OWN[them]} answers`;
  return (
    <Shell {...play} table={team} title={title} foot={<>
      <Problem>{problem?.message}</Problem>
      {!marked && <button className="go" disabled={busy || view.pausedAt !== null} onClick={() => void move({ type: 'mark', marks })}>Done marking</button>}
      <HostHelp {...play} />
    </>}>
      <div><h1>{title}</h1><p className="sub">Be fair: small spelling differences are fine.</p></div>
      <Ticket>
        {theirs.map((a, k) => (
          <div className="clue" key={k}>
            <Coin digit={k + 1} team={team} />
            <div>
              <p className="lab soft">Your word: {game.words[k]}</p>
              <p className="word">{a || 'No answer'}</p>
              {a && (
                <div className="seg two" role="group" aria-label={`Answer ${k + 1}`}>
                  {[true, false].map(v => <button key={String(v)} disabled={!!marked} aria-pressed={shown[k] === v} onClick={() => setMarks(marks.map((x, j) => (j === k ? v : x)))}>{v ? 'Right' : 'Wrong'}</button>)}
                </div>
              )}
            </div>
          </div>
        ))}
      </Ticket>
      {marked && <WaitList items={(['m', 'i'] as const).map(t => ({ key: t, team: t, who: TEAM[t], done: !!game.tieBreak!.marks[rival(t)], doing: 'Marking', did: 'Marked' }))} />}
    </Shell>
  );
}
