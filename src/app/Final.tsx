// The final: each team names the other's four words (END-05 to END-08a).
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { WORD_POINTS } from '../rules.ts';
import { ClueGrid, useNotes } from './ClueSheet.tsx';
import { useMove } from './hooks.ts';
import { Coin, list, Mark, nameOf, Problem, rival, Ticket } from './pieces.tsx';
import { ResultShell } from './Reveal.tsx';
import type { PlayProps, ResultPresentation } from './RoomScreen.tsx';
import { HostHelp, Shell } from './Shell.tsx';
import { play as sound } from './sound.ts';
import { Totals } from './story.tsx';
import { useTeams } from './teams.tsx';
import { WaitList } from './WaitList.tsx';
import { WordTicket } from './YourWords.tsx';

export function Final({ presentation, ...play }: PlayProps & { presentation: ResultPresentation }) {
  const { view, game, team } = play;
  if (view.phase === 'named') return <Named {...play} presentation={presentation} />;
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
  const [notes] = useNotes(code, game);
  // What this phone is typing wins over the shared text until the box is left.
  const [typing, setTyping] = useState<Record<number, string>>({});
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const { move, busy, problem } = useMove(room);
  const { move: edit, problem: editProblem } = useMove(room);
  const by = draft!.proposedBy;
  const paused = view.pausedAt !== null;
  const shown = draft!.words.map((w, k) => by ? w : typing[k] ?? w);
  const share = (index: number, text: string) => {
    clearTimeout(timers.current[index]);
    return edit({ type: 'draftWord', index, text });
  };
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const write = (k: number, text: string) => {
    setTyping(now => ({ ...now, [k]: text }));
    clearTimeout(timers.current[k]);
    timers.current[k] = setTimeout(() => void share(k, text), 350);
  };
  const leave = async (k: number) => {
    const text = typing[k];
    if (text === undefined || by) return;
    if (await share(k, text)) setTyping(now => {
      if (now[k] !== text) return now;
      const { [k]: _, ...rest } = now;
      return rest;
    });
  };
  const spare = notes.map((n, k) => (n.trim() && !shown[k]!.trim() ? n : null));
  const mates = view.players.filter(p => p.team === team && p.connected && p.id !== view.you).map(p => p.name);
  const { [team]: us, [them]: rivals } = view.score!;
  const title = `Name ${OWN[them]} four words`;
  const message = by === view.you && mates.length ? `Waiting for ${list(mates).replace(' and ', ' or ')} to confirm.`
    : by === view.you ? 'You are the only teammate connected. You can send the answers yourself.'
    : by ? `${nameOf(view, by)} suggests sending these.`
    : mates.length ? 'Your whole team can type here. A teammate must confirm. You can leave boxes empty.' : 'You can send the answers yourself. You can leave boxes empty.';

  return (
    <Shell {...play} table={them} title={title} action={
      <button key={by && by !== view.you ? 'confirm' : 'name'} className={by && by !== view.you ? 'go nudge' : 'go'} disabled={busy || paused || (by === view.you && !!mates.length) || (!by && shown.every(w => !w.trim()))}
        onClick={async () => {
          Object.values(timers.current).forEach(clearTimeout);
          if (await move({ type: 'nameWords', words: shown, previous: draft!.words, confirm: !!by })) setTyping({});
        }}>
        {by && by !== view.you ? 'Confirm and send' : by && mates.length ? 'Suggested' : mates.length ? 'Suggest these' : 'Send our answers'}</button>
    } foot={<>
      {by && <button className="link" disabled={busy || paused} onClick={async () => {
        if (await move({ type: 'reviseWords', words: draft!.words, proposedBy: by })) setTyping({});
      }}>Revise suggested answers</button>}
      <HostHelp {...play} />
    </>}>
      <div>
        <p className="task">Your team’s turn</p><h1>{title}</h1>
        <p className="sub">{first === team
          ? `You go first. Each right word is ${points(WORD_POINTS)}, and all four win the game at once.`
          : `${TEAM[them]} ${rivals.points === 1 ? 'has 1 point' : `have ${points(rivals.points)}`} and you have ${us.points}. Each right word is ${points(WORD_POINTS)}.`}</p>
      </div>
      <div className="part">
        <p aria-live="polite">{message}</p>
        <Problem>{problem?.message ?? editProblem?.message}</Problem>
      </div>
      <Ticket>
        {shown.map((w, k) => (
          <div className="clue" key={k}>
            <Coin digit={k + 1} team={them} />
            <div>
              <label className="lab" htmlFor={`answer-${k}`}>Word {k + 1}</label>
              <input id={`answer-${k}`} className="field" value={w} readOnly={paused || !!by} maxLength={40} autoComplete="off" enterKeyHint={k < 3 ? 'next' : 'done'} onChange={e => write(k, e.target.value)} onBlur={() => void leave(k)}
                onKeyDown={e => { if (e.key === 'Enter') { const next = document.getElementById(`answer-${k + 1}`); if (next) next.focus(); else e.currentTarget.blur(); } }} />
            </div>
          </div>
        ))}
      </Ticket>
      {!by && spare.some(Boolean) && <button className="second" disabled={paused || busy} onClick={() => spare.forEach((n, k) => { if (n) void share(k, n); })}>Fill in my notes</button>}
      <section className="part"><h2 className="small">Their clues for each number</h2><ClueGrid game={game} side={them} /></section>
    </Shell>
  );
}

/** The other team is naming this team's words. */
function TheirTurn(play: PlayProps) {
  const { OWN } = useTeams();
  const { view, game, team } = play;
  const them = rival(team);
  const next = game.final!.first === them;
  const title = `${OWN[them]} turn to guess your words`;
  return (
    <Shell {...play} table={team} title={title} foot={<HostHelp {...play} />}>
      <div><h1>{title}</h1><p className="sub">{next ? "If they name all four, they win. If not, it's your turn, so study their clues now." : 'This is the last turn. Keep a straight face.'}</p></div>
      <WaitList label="Who can guess" items={view.players.filter(p => p.team === them).map(p => ({
        key: p.id, team: them, who: p.name, done: false, doing: 'Naming your words', did: '', away: !p.connected,
      }))} />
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
    <Shell {...play} table={team} title={title}
      action={<button className="go" disabled={busy || view.pausedAt !== null} onClick={() => void move({ type: 'mark', marks: extra })}>Done checking</button>}
      foot={<HostHelp {...play} />}>
      <div><p className="task">Your team’s turn</p><h1>{title}</h1><p className="sub">The game has accepted matches and close spellings. Do any others mean the same as your word?</p></div>
      <Problem>{problem?.message}</Problem>
      <Ticket>
        {words.map((a, k) => (
          <div className="clue" key={k}>
            <Coin digit={k + 1} team={team} />
            <div>
              <p className="lab soft">Your word: {game.words[k]}</p>
              <p className="word">{a || 'No answer'}</p>
              {sure[k] ? <p className="right verdict"><Mark right />Right</p> : a && (
                <div className="seg two" role="group" aria-label={`Answer ${k + 1}`}>
                  {[true, false].map(v => <button key={String(v)} disabled={view.pausedAt !== null} aria-pressed={extra[k] === v} onClick={() => setExtra(extra.map((x, j) => (j === k ? v : x)))}>{v ? 'Accept' : 'Wrong'}</button>)}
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
  const { view, game, team } = play;
  const them = rival(team);
  const { words, sure } = game.final![team]!;
  return (
    <Shell {...play} table={them} title="Your answers are in" foot={<HostHelp {...play} />}>
      <h1>Your answers are in</h1>
      <Ticket className="words">{words.map((w, k) => <div key={k}><Coin digit={k + 1} team={them} /><span className="word">{w || 'No answer'}</span>{sure[k] && <span className="right"><Mark right /><span className="hush">Right</span></span>}</div>)}</Ticket>
      <WaitList label="Who can check the answers" items={view.players.filter(p => p.team === them).map(p => ({
        key: p.id, team: them, who: p.name, done: false, doing: 'Checking answers', did: '', away: !p.connected,
      }))} />
    </Shell>
  );
}

const ROW = 0.7;

/** What one turn came to, a word at a time, before the game goes on (END-08). */
function Named({ presentation: { done, settle }, ...play }: PlayProps & { presentation: ResultPresentation }) {
  const { view, game } = play;
  const { TEAM, OWN } = useTeams();
  const { turn, first } = game.final!;
  const { words, marks } = game.final![turn]!;
  const right = marks!.filter(Boolean).length;
  useEffect(() => {
    if (done) return;
    const timers = marks!.map((ok, k) => setTimeout(() => sound(ok ? 'decoded' : 'misread'), (0.4 + k * ROW) * 1000));
    timers.push(setTimeout(settle, 4400));
    return () => timers.forEach(clearTimeout);
  }, [done, settle]);
  const after = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties;
  const last = turn !== first;
  const sweep = !last && right === 4;
  const score = { m: view.score!.m.points, i: view.score!.i.points };
  if (!done) score[turn] -= right * WORD_POINTS;
  return (
    <ResultShell {...play} title="Final word result" right="Words revealed" points={score} onSkipAnimation={done ? undefined : settle}
      next={last || sweep ? 'See the result' : 'Next turn'}>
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
    </ResultShell>
  );
}
