// The final: each team names the other's four words (END-05 to END-08a).
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { WORD_POINTS } from '../rules.ts';
import { ClueGrid, useNotes } from './ClueSheet.tsx';
import { useMove } from './hooks.ts';
import { Coin, list, Mark, nameOf, Problem, rival, Ticket } from './pieces.tsx';
import { ReactionBar } from './Reactions.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { HostHelp, ScoreBar, Shell, Where } from './Shell.tsx';
import { play as sound } from './sound.ts';
import { Totals } from './story.tsx';
import { useTeams } from './teams.tsx';
import { WaitList } from './WaitList.tsx';
import { WordTicket } from './YourWords.tsx';

export function Final(play: PlayProps) {
  const { view, game, team } = play;
  if (view.phase === 'named') return <Named {...play} />;
  const mine = game.final!.turn === team;
  if (view.phase === 'marking') return mine ? <BeingChecked {...play} /> : <Check {...play} />;
  return mine ? <NameWords {...play} /> : <TheirTurn {...play} />;
}

const points = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;

/** Four boxes that the whole team fills in together (END-06). */
function NameWords(play: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, room, code } = play;
  const them = rival(team);
  const { draft, first } = game.final!;
  const [notes] = useNotes(code, game.words);
  // What this phone is typing wins over the shared text until the box is left.
  const [typing, setTyping] = useState<Record<number, string>>({});
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const { move, busy, problem } = useMove(room);
  const shown = draft!.words.map((w, k) => typing[k] ?? w);
  const share = (index: number, text: string) => { clearTimeout(timers.current[index]); return room.send({ type: 'draftWord', index, text }).catch(() => {}); };
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const write = (k: number, text: string) => {
    setTyping(now => ({ ...now, [k]: text }));
    clearTimeout(timers.current[k]);
    timers.current[k] = setTimeout(() => void share(k, text), 350);
  };
  const leave = async (k: number) => {
    if (typing[k] === undefined) return;
    await share(k, typing[k]);
    setTyping(({ [k]: _, ...rest }) => rest);
  };
  const spare = notes.map((n, k) => (n.trim() && !shown[k]!.trim() ? n : null));
  const mates = view.players.filter(p => p.team === team && p.connected && p.id !== view.you).map(p => p.name);
  const by = draft!.proposedBy;
  const { [team]: us, [them]: rivals } = view.score!;
  const title = `Name ${OWN[them]} four words`;
  const message = by === view.you ? `Waiting for ${list(mates).replace(' and ', ' or ')} to confirm.`
    : by ? `${nameOf(view, by)} suggests sending these.`
    : mates.length ? 'Your whole team can type here. Leave a box empty if you have no idea.' : 'Leave a box empty if you have no idea.';

  return (
    <Shell {...play} table={them} title={title} foot={<>
      <Problem>{problem?.message}</Problem>
      <p aria-live="polite">{message}</p>
      <button className={by && by !== view.you ? 'go nudge' : 'go'} disabled={busy || view.pausedAt !== null || by === view.you || shown.every(w => !w.trim())}
        onClick={() => { Object.values(timers.current).forEach(clearTimeout); setTyping({}); void move({ type: 'nameWords', words: shown }); }}>
        {by && by !== view.you ? 'Confirm and send' : by ? 'Suggested' : mates.length ? 'Suggest these' : 'Send our answers'}</button>
      <HostHelp {...play} />
    </>}>
      <div>
        <h1>{title}</h1>
        <p className="sub">{first === team
          ? `You go first. Each right word is ${points(WORD_POINTS)}, and all four win the game at once.`
          : `${TEAM[them]} ${rivals.points === 1 ? 'has 1 point' : `have ${points(rivals.points)}`} and you have ${us.points}. Each right word is ${points(WORD_POINTS)}.`}</p>
      </div>
      <Ticket>
        {shown.map((w, k) => (
          <div className="clue" key={k}>
            <Coin digit={k + 1} team={them} />
            <div>
              <label className="lab" htmlFor={`answer-${k}`}>Word {k + 1}</label>
              <input id={`answer-${k}`} className="field" value={w} maxLength={40} autoComplete="off" enterKeyHint={k < 3 ? 'next' : 'done'} onChange={e => write(k, e.target.value)} onBlur={() => void leave(k)}
                onKeyDown={e => { if (e.key === 'Enter') { const next = document.getElementById(`answer-${k + 1}`); if (next) next.focus(); else e.currentTarget.blur(); } }} />
            </div>
          </div>
        ))}
      </Ticket>
      {spare.some(Boolean) && <button className="second" onClick={() => spare.forEach((n, k) => { if (n) void share(k, n); })}>Fill in my notes</button>}
      <section className="part"><h2 className="small">Their clues for each number</h2><ClueGrid game={game} side={them} /></section>
    </Shell>
  );
}

/** The other team is naming this team's words. */
function TheirTurn(play: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { game, team } = play;
  const them = rival(team);
  const next = game.final!.first === them;
  const title = `${OWN[them]} turn to guess your words`;
  return (
    <Shell {...play} table={team} title={title} foot={<HostHelp {...play} />}>
      <div><h1>{title}</h1><p className="sub">{next ? "If they name all four, they win. If not, it's your turn, so study their clues now." : 'This is the last turn. Keep a straight face.'}</p></div>
      <WaitList items={[{ key: them, team: them, who: TEAM[them], done: false, doing: 'Naming your words', did: '' }]} />
      <WordTicket {...play} />
      {next && <section className="part"><h2 className="small">Their clues for each number</h2><ClueGrid game={game} side={them} /></section>}
    </Shell>
  );
}

/** END-07: the owners can accept more answers than the game did, never fewer. */
function Check(play: PlayProps) {
  const { OWN } = useTeams();
  const { view, game, team, room } = play;
  const them = rival(team);
  const { words, sure } = game.final![them]!;
  const [extra, setExtra] = useState([false, false, false, false]);
  const { move, busy, problem } = useMove(room);
  const title = `Check ${OWN[them]} answers`;
  return (
    <Shell {...play} table={team} title={title} foot={<>
      <Problem>{problem?.message}</Problem>
      <button className="go" disabled={busy || view.pausedAt !== null} onClick={() => void move({ type: 'mark', marks: extra })}>Done checking</button>
      <HostHelp {...play} />
    </>}>
      <div><h1>{title}</h1><p className="sub">The game has accepted the exact ones. Do any others mean the same as your word?</p></div>
      <Ticket>
        {words.map((a, k) => (
          <div className="clue" key={k}>
            <Coin digit={k + 1} team={team} />
            <div>
              <p className="lab soft">Your word: {game.words[k]}</p>
              <p className="word">{a || 'No answer'}</p>
              {sure[k] ? <p className="right verdict"><Mark right />Right</p> : a && (
                <div className="seg two" role="group" aria-label={`Answer ${k + 1}`}>
                  {[true, false].map(v => <button key={String(v)} aria-pressed={extra[k] === v} onClick={() => setExtra(extra.map((x, j) => (j === k ? v : x)))}>{v ? 'Accept' : 'Wrong'}</button>)}
                </div>
              )}
            </div>
          </div>
        ))}
      </Ticket>
    </Shell>
  );
}

function BeingChecked(play: PlayProps) {
  const { TEAM } = useTeams();
  const { game, team } = play;
  const them = rival(team);
  const { words, sure } = game.final![team]!;
  return (
    <Shell {...play} table={them} title="Your answers are in" foot={<HostHelp {...play} />}>
      <h1>Your answers are in</h1>
      <Ticket className="words">{words.map((w, k) => <div key={k}><Coin digit={k + 1} team={them} /><span className="word">{w || 'No answer'}</span>{sure[k] && <span className="right"><Mark right /><span className="hush">Right</span></span>}</div>)}</Ticket>
      <WaitList items={[{ key: them, team: them, who: TEAM[them], done: false, doing: 'Checking the rest', did: '' }]} />
    </Shell>
  );
}

const ROW = 0.7;

/** What one turn came to, a word at a time, before the game goes on (END-08). */
function Named({ view, game, room }: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { turn, first } = game.final!;
  const { words, marks } = game.final![turn]!;
  const right = marks!.filter(Boolean).length;
  const [done, setDone] = useState(false);
  const { move, busy, problem } = useMove(room);
  useEffect(() => {
    if (done) return;
    const timers = marks!.map((ok, k) => setTimeout(() => sound(ok ? 'decoded' : 'misread'), (0.4 + k * ROW) * 1000));
    timers.push(setTimeout(() => setDone(true), 4400));
    return () => timers.forEach(clearTimeout);
  }, [done]);
  const after = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties;
  const last = turn !== first;
  const sweep = !last && right === 4;
  const host = view.hostId === view.you;
  return (
    <div className={`screen ${done ? '' : 'play'}`} onClick={() => setDone(true)}>
      <ScoreBar view={view} hideScore={!done} right="The final" />
      <Where phase={view.phase} />
      <main className="still">
        <h1>{TEAM[turn]} guessed {OWN[rival(turn)]} words</h1>
        <Ticket className="waits">
          <ul>
            {words.map((w, k) => (
              <li key={k} className="late" style={after(0.4 + k * ROW)}>
                <Coin digit={k + 1} team={rival(turn)} />
                <span className="word">{w || 'No answer'}</span>
                <span className={marks![k] ? 'right' : 'wrong'}><Mark right={marks![k]!} />{marks![k] ? `Right, ${WORD_POINTS} points` : 'Wrong'}</span>
              </li>
            ))}
          </ul>
        </Ticket>
        <div className="part late" style={after(3.4)}>
          <p className="headline">{sweep ? `All four! ${TEAM[turn]} wins the game.` : `${right} of 4 right, for ${points(right * WORD_POINTS)}. ${last ? '' : `Now it's ${OWN[rival(turn)]} turn.`}`}</p>
          <Totals view={view} />
        </div>
      </main>
      <div className="foot stick late" style={after(3.7)}>
        <ReactionBar room={room} />
        <Problem>{problem?.message}</Problem>
        {host ? <button className="go" disabled={busy} onClick={() => void move({ type: 'next' })}>{last || sweep ? 'See the result' : 'Next turn'}</button>
          : <p>Waiting for {nameOf(view, view.hostId)} to go on.</p>}
      </div>
    </div>
  );
}
