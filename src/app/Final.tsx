// The final: each team names the other's four words (END-05 to END-08a).
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { WORD_POINTS, writes } from '../rules.ts';
import { ClueGrid, useNotes } from './ClueSheet.tsx';
import { useMove, useNow, useSettled } from './hooks.ts';
import { Coin, Fit, list, Mark, nameOf, rival, Ticket } from './pieces.tsx';
import { ResultShell } from './Reveal.tsx';
import type { PlayProps, ResultPresentation } from './RoomScreen.tsx';
import { Shell } from './Shell.tsx';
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

/** END-05: who goes first, and why. */
function useWhy({ view, game, team }: PlayProps): string {
  const mine = game.final!.first === team;
  const { m, i } = view.score!;
  if (m.rounds === i.rounds) return `Points are equal, so the game picked ${mine ? 'your team' : 'them'} at random to go first.`;
  return mine ? 'Your team has more points, so you go first.' : 'They have more points, so they go first.';
}

/** Four boxes that the whole team fills in together, one writer to a box (END-06). */
function NameWords(play: PlayProps) {
  const { TEAM, OWN } = useTeams();
  const { view, game, team, room, code } = play;
  const them = rival(team);
  const { first } = game.final!;
  const draft = game.final!.draft!;
  const why = useWhy(play);
  const now = useNow(room.offset);
  const [notes] = useNotes(code, game);
  // What this phone is typing wins over the shared text until the box is left.
  const [typing, setTyping] = useState<Record<number, string>>({});
  const timers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const { move, busy, problem } = useMove(room);
  const { move: edit, problem: editProblem } = useMove(room);
  const by = draft.proposedBy;
  const paused = view.pausedAt !== null;
  const writer = (k: number) => view.players.find(p => p.id !== view.you && p.team === team && writes(draft, p, now) === k) ?? null;
  const writers = [0, 1, 2, 3].map(writer);
  const taken = useRef(writers);
  taken.current = writers;
  const shown = draft.words.map((w, k) => (by || writers[k] ? w : typing[k] ?? w));
  const forget = (k: number) => setTyping(({ [k]: _, ...rest }) => rest);
  const share = async (index: number, text: string) => {
    clearTimeout(timers.current[index]);
    const sent = await edit({ type: 'draftWord', index, text });
    if (!sent && taken.current[index]) forget(index); // a teammate has the box, so their word stands
    return sent;
  };
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);
  // When a teammate has taken the box this player was resting in, the player has to choose it again.
  useEffect(() => { writers.forEach((w, k) => { const box = document.getElementById(`answer-${k}`); if (w && document.activeElement === box) box!.blur(); }); });

  const enter = (k: number) => { if (!by && !paused && !writers[k]) void edit({ type: 'holdWord', index: k }); };
  const write = (k: number, text: string) => {
    setTyping(all => ({ ...all, [k]: text }));
    clearTimeout(timers.current[k]);
    timers.current[k] = setTimeout(() => void share(k, text), 350);
  };
  const leave = async (k: number) => {
    const text = typing[k];
    if (by || writers[k]) return;
    if (text !== undefined && await share(k, text)) setTyping(all => {
      if (all[k] !== text) return all;
      const { [k]: _, ...rest } = all;
      return rest;
    });
    // Unless they have already gone to another box, which says so itself.
    if (!/^answer-/.test(document.activeElement?.id ?? '')) void room.send({ type: 'holdWord', index: null }).catch(() => {});
  };
  const spare = notes.map((n, k) => (n.trim() && !shown[k]!.trim() && !writers[k] ? n : null));
  const mates = view.players.filter(p => p.team === team && p.connected && p.id !== view.you).map(p => p.name);
  const { [team]: us, [them]: rivals } = view.score!;
  const title = `Name ${OWN[them]} four words`;
  const partners = list(mates).replace(' and ', ' or ');
  const confirming = !!by && by !== view.you;
  const waiting = by === view.you && mates.length > 0;
  const settled = useSettled(confirming ? 'confirm' : 'own', !confirming);
  const writing = writers.filter(w => w !== null).map(w => w.name);
  const notice = waiting ? `You suggested these words. Waiting for ${partners} to confirm.`
    : confirming ? `${nameOf(view, by)} suggests these four answers. ${mates.length > 1 ? 'One of you must confirm.' : 'Waiting for you.'}`
      : writing.length ? `${list(writing)} ${writing.length === 1 ? 'is' : 'are'} writing.`
        : mates.length ? `You fill these in together. ${partners} will be asked to confirm.` : 'You can send the answers yourself.';
  const reopen = <button className="second" disabled={busy || paused} onClick={async () => {
    if (await move({ type: 'reviseWords', words: draft.words, proposedBy: by! })) setTyping({});
  }}>Change it</button>;
  const send = (label: string) => (
    <button key={label} className={confirming ? 'go nudge' : 'go'} disabled={busy || paused || !settled || (!by && (writing.length > 0 || shown.every(w => !w.trim())))}
      onClick={async () => {
        Object.values(timers.current).forEach(clearTimeout);
        if (await move({ type: 'nameWords', words: shown, previous: draft.words, confirm: !!by })) setTyping({});
      }}>{label}</button>
  );

  return (
    <Shell {...play} table={them} title={title} notice={paused ? null : notice} problem={problem?.message ?? editProblem?.message}
      action={waiting ? reopen : by ? <div className="pair">{reopen}{send(confirming ? 'Confirm and send' : 'Send our answers')}</div> : send(mates.length ? 'Suggest these' : 'Send our answers')}>
      <div>
        <h1>{title}</h1>
        <p className="sub">{first === team ? `${why} Then ${TEAM[them]} will guess your words.`
          : `This is the last turn. ${TEAM[them]} ${rivals.points === 1 ? 'has 1 point' : `have ${points(rivals.points)}`} and you have ${us.points}.`} Each right word is {points(WORD_POINTS)}. A small spelling mistake in a long word is fine. An empty box costs nothing.</p>
      </div>
      <Ticket>
        {shown.map((w, k) => (
          <div className="clue" key={k}>
            <Coin digit={k + 1} team={them} />
            <div>
              <label className="lab" htmlFor={`answer-${k}`}>Word {k + 1}</label>
              <span className="lab soft writer">{writers[k] ? <b>{writers[k].name} is writing here</b> : w && draft.by?.[k] ? `by ${draft.by[k] === view.you ? 'you' : nameOf(view, draft.by[k])}` : ''}</span>
              <input id={`answer-${k}`} className="field" value={w} readOnly={paused || !!by || !!writers[k]} maxLength={40} autoComplete="off" enterKeyHint={k < 3 ? 'next' : 'done'}
                onFocus={() => enter(k)} onChange={e => write(k, e.target.value)} onBlur={() => void leave(k)}
                onKeyDown={e => { if (e.key === 'Enter') { const next = document.getElementById(`answer-${k + 1}`); if (next) next.focus(); else e.currentTarget.blur(); } }} />
            </div>
          </div>
        ))}
      </Ticket>
      {!by && spare.some(Boolean) && <button className="second" disabled={paused || busy} onClick={() => spare.forEach((n, k) => { if (n) void edit({ type: 'draftWord', index: k, text: n, onlyIfEmpty: true }); })}>Copy my notes into the empty boxes</button>}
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
  const why = useWhy(play);
  const title = `${OWN[them]} turn to guess your words`;
  return (
    <Shell {...play} table={team} title={title}>
      <div><h1>{title}</h1><p className="sub">{next ? `${why} Your turn is next, so study their clues now.` : 'This is the last turn. Do not give hints.'}</p></div>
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
      problem={problem?.message}>
      <div><h1>{title}</h1><p className="sub">The game has accepted matches and close spellings. Do any others mean the same as your word?</p></div>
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
    <Shell {...play} table={them} title="Your answers are in">
      <h1>Your answers are in</h1>
      <Ticket className="words">{words.map((w, k) => <div key={k}><Coin digit={k + 1} team={them} /><Fit>{w || 'No answer'}</Fit>{sure[k] && <span className="right"><Mark right /><span className="hush">Right</span></span>}</div>)}</Ticket>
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
  return (
    <ResultShell {...play} title="Final word result" right="Words revealed" onSkipAnimation={done ? undefined : settle}
      next={last ? 'See the result' : 'Next turn'}>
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
          <p className="headline">{`${right === 4 ? 'All four' : `${right} of 4`} right, for ${points(right * WORD_POINTS)}.${last ? '' : ` Now it's ${OWN[rival(turn)]} turn.`}`}</p>
          <Totals view={view} />
        </div>
    </ResultShell>
  );
}
