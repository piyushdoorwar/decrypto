import { useCallback, useEffect, useRef, useState } from 'react';
import type { Team, View } from '../rules.ts';
import { ClueSheet } from './ClueSheet.tsx';
import { GiveClues } from './GiveClues.tsx';
import { Guess } from './Guess.tsx';
import { useAwake, useKept, type Game } from './hooks.ts';
import { forgetRoom, rememberRoom } from './lastRoom.ts';
import { HowToPlay } from './HowToPlay.tsx';
import { Lobby } from './Lobby.tsx';
import { Menu } from './Menu.tsx';
import { Final } from './Final.tsx';
import { Ask, Sheet } from './pieces.tsx';
import { Result } from './Result.tsx';
import { Reveal } from './Reveal.tsx';
import { useMoments } from './moments.ts';
import { useRoom, type Room } from './useRoom.ts';
import { Waiting } from './Waiting.tsx';
import { YourWords } from './YourWords.tsx';
import { scoreBefore, Totals } from './story.tsx';
import { TeamsIn } from './teams.tsx';

export interface ScreenProps { code: string; room: Room; view: View; onLeave: () => void }

/** What every screen during a game receives. */
export interface PlayProps extends ScreenProps {
  game: Game;
  team: Team;
  hidden: boolean;
  setHidden: (hidden: boolean) => void;
  tab: Tab;
  setTab: (tab: Tab) => void;
  /** Set while a result has not been watched yet, so that the top bar does not give it away. */
  points?: Record<Team, number>;
}
export type Tab = 'play' | 'clues' | 'help';
export interface ResultPresentation { done: boolean; settle: () => void }

export function RoomScreen({ code, onSignedOut, onLeave, guardBack }: {
  code: string; onSignedOut: () => void; onLeave: () => void;
  guardBack: (guard: (() => void) | null) => void;
}) {
  const room = useRoom(code, onSignedOut);
  const { view, link } = room;
  const [leaving, setLeaving] = useState(false);
  const pressed = useRef<Node | null>(null);
  const you = view?.you;
  useEffect(() => { if (you) rememberRoom(code, you); }, [code, you]);
  const over = link.at === 'closed' && [1000, 4003, 4004].includes(link.code); // left, removed or ended
  useEffect(() => { if (over) forgetRoom(); }, [over]);
  useMoments(view);
  const playing = !!view?.game && view.phase !== 'over' && link.at !== 'closed';
  useAwake(playing);
  useEffect(() => {
    if (!playing) { setLeaving(false); return; }
    // A same-document Back works even when the game was the first page opened.
    const key = `/r/${code}`;
    const keepRoom = () => history.pushState({ gameBack: code }, '', key);
    if (history.state?.gameBack !== code) keepRoom();
    guardBack(() => { keepRoom(); setLeaving(true); });
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
    addEventListener('beforeunload', warn);
    return () => { guardBack(null); removeEventListener('beforeunload', warn); };
  }, [playing, code, guardBack]);

  if (link.at === 'closed') {
    const moved = link.code === 4000;
    const flood = link.code === 4008;
    return (
      <div className="screen">
        <main><h1>{moved ? 'Playing on another device' : flood ? 'Disconnected for a moment' : link.code === 1000 ? 'You left the room' : "You can't stay in this room"}</h1><p role="alert">{link.reason}</p></main>
        <div className="foot">
          {(moved || flood) && <button className="go" onClick={room.reopen}>{moved ? 'Play here instead' : 'Go back in'}</button>}
          <button className={moved || flood ? 'link' : 'go'} onClick={onLeave}>Go to the start page</button>
        </div>
      </div>
    );
  }
  if (!view) {
    return <div className="screen" aria-busy="true"><main><p>Joining room {code}</p></main><div className="foot"><button className="link" onClick={onLeave}>Cancel</button></div></div>;
  }
  return (
    <>
      <TeamsIn teams={view.teams}>
        <div className="room-view" onPointerDownCapture={event => { pressed.current = event.target as Node; }} onClickCapture={event => {
          // An update may have replaced the screen since the finger went down.
          if (event.detail && pressed.current && !pressed.current.isConnected) { event.preventDefault(); event.stopPropagation(); }
          pressed.current = null;
        }}>
          {link.at === 'lost' && <p className="connection banner" role="status">Connection lost. Reconnecting.</p>}
          <Inside code={code} room={room} view={view} onLeave={onLeave} />
        </div>
        {leaving && <Ask title="Leave the game?" text="Your seat stays open, so you can come back with the same link." yes="Leave" onClose={() => setLeaving(false)}
          onYes={() => void room.send({ type: 'leave' }).catch(() => {}).then(onLeave)} />}
      </TeamsIn>
    </>
  );
}

/** The rules sheet lives here, so that it stays open when the game starts (UI-34). */
function Inside(props: ScreenProps) {
  const [rules, setRules] = useState(false);
  const started = props.view.phase !== 'lobby';
  const close = () => setRules(false);
  return <>
    <Screens {...props} onRules={() => setRules(true)} />
    {rules && <Sheet title="How to play" onClose={close}>
      {started && <p className="banner" role="status">The game has started. You can finish reading first.</p>}
      <HowToPlay /><button className="go" onClick={close}>{started ? 'Go to the game' : 'Back to the lobby'}</button>
    </Sheet>}
  </>;
}

function Screens({ onRules, ...props }: ScreenProps & { onRules: () => void }) {
  const { view } = props;
  const [hidden, setHidden] = useKept('hide-words', false);
  const [tab, setTab] = useState<Tab>('play');
  const [presentedResult, setPresentedResult] = useState<string | null>(null);
  const step = `${view.phase}-${view.round}-${view.game?.final?.turn ?? ''}`;
  const reading = view.game?.reading;
  const resultId = reading ? `${props.code}:${view.you}:${view.game?.startedAt}:${step}` : null;
  const settle = useCallback(() => setPresentedResult(resultId), [resultId]);
  // UI-21: a new result brings everyone back to Play. Done while drawing, so no other tab shows it first.
  const arrived = resultId ?? (view.phase === 'over' ? `${view.game?.startedAt}:${step}` : null);
  const [broughtFor, setBroughtFor] = useState<string | null>(null);
  if (arrived && arrived !== broughtFor) { setBroughtFor(arrived); setTab('play'); }
  useEffect(() => {
    if (view.phase === 'lobby') { setTab('play'); setPresentedResult(null); scrollTo(0, 0); }
  }, [view.phase]);

  if (view.phase === 'lobby') return <Lobby {...props} onRules={onRules} />;
  const team = view.players.find(p => p.id === view.you)?.team;
  if (!view.game || !team) return <Late {...props} />;

  const seen = !!resultId && (presentedResult === resultId || !!reading?.read.includes(view.you));
  const play: PlayProps = { ...props, game: view.game, team, hidden, setHidden, tab, points: resultId && !seen ? scoreBefore(view) : undefined, setTab: next => {
    if (resultId && tab === 'play' && next !== 'play') settle();
    setTab(next);
  } };
  if (view.phase === 'over' && tab === 'play') return <Result {...play} />;
  if (tab === 'clues') return <ClueSheet {...play} />;
  if (tab === 'help') return <Menu {...play} />;
  const presentation = { done: seen, settle };
  const { live } = view.game;
  switch (view.phase) {
    case 'words': return <YourWords {...play} />;
    case 'clues': return live?.code && !live.cluesSent[team] ? <GiveClues key={step} {...play} /> : <Waiting {...play} />;
    case 'guess': return <Guess key={step} {...play} />;
    case 'reveal': return <Reveal key={step} {...play} presentation={presentation} />;
    default: return <Final key={step} {...play} presentation={presentation} />;
  }
}

/** ROOM-09: arrived during a game. */
function Late({ view, onLeave }: ScreenProps) {
  return (
    <div className="screen">
      <main>
        <h1>A game is on</h1>
        <p>You'll join the next one. Stay on this page.</p>
        {view.score && (
          <Totals view={view} />
        )}
      </main>
      <div className="foot"><button className="link" onClick={() => { forgetRoom(); onLeave(); }}>Leave the room</button></div>
    </div>
  );
}
