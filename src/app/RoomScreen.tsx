import { useEffect, useState } from 'react';
import type { Team, View } from '../rules.ts';
import { ClueSheet } from './ClueSheet.tsx';
import { GiveClues } from './GiveClues.tsx';
import { Guess } from './Guess.tsx';
import { useAwake, useKept, type Game } from './hooks.ts';
import { forgetRoom, rememberRoom } from './lastRoom.ts';
import { Lobby } from './Lobby.tsx';
import { Menu } from './Menu.tsx';
import { Final } from './Final.tsx';
import { Floating } from './Reactions.tsx';
import { Result } from './Result.tsx';
import { Reveal } from './Reveal.tsx';
import { useMoments } from './moments.ts';
import { useRoom, type Room } from './useRoom.ts';
import { Waiting } from './Waiting.tsx';
import { YourWords } from './YourWords.tsx';
import { Totals } from './story.tsx';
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
}
export type Tab = 'play' | 'clues' | 'help';

export function RoomScreen({ code, onSignedOut, onLeave }: { code: string; onSignedOut: () => void; onLeave: () => void }) {
  const room = useRoom(code, onSignedOut);
  const { view, link } = room;
  const you = view?.you;
  useEffect(() => { if (you) rememberRoom(code, you); }, [code, you]);
  const over = link.at === 'closed' && [1000, 4003, 4004].includes(link.code); // left, removed or ended
  useEffect(() => { if (over) forgetRoom(); }, [over]);
  useMoments(view);
  useAwake(view !== null && view.phase !== 'lobby' && view.phase !== 'over');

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
      {link.at === 'lost' && <p className="banner" role="status">Connection lost. Reconnecting.</p>}
      <TeamsIn teams={view.teams}>
        <Inside code={code} room={room} view={view} onLeave={onLeave} />
        <Floating room={room} view={view} />
      </TeamsIn>
    </>
  );
}

function Inside(props: ScreenProps) {
  const { view } = props;
  const [hidden, setHidden] = useKept('hide-words', false);
  const [tab, setTab] = useState<Tab>('play');
  const step = `${view.phase}-${view.round}-${view.game?.final?.turn ?? ''}`;
  useEffect(() => { setTab('play'); scrollTo(0, 0); }, [step]);

  if (view.phase === 'lobby') return <Lobby {...props} />;
  const team = view.players.find(p => p.id === view.you)?.team;
  if (!view.game || !team) return <Late {...props} />;

  const play: PlayProps = { ...props, game: view.game, team, hidden, setHidden, tab, setTab };
  if (view.phase === 'reveal') return <Reveal key={step} {...play} />;
  if (view.phase === 'over') return <Result {...play} />;
  if (tab === 'clues') return <ClueSheet {...play} />;
  if (tab === 'help') return <Menu {...play} />;
  const { live } = view.game;
  switch (view.phase) {
    case 'words': return <YourWords {...play} />;
    case 'clues': return live?.code && !live.cluesSent[team] ? <GiveClues key={step} {...play} /> : <Waiting {...play} />;
    case 'guess': return <Guess key={step} {...play} />;
    default: return <Final key={step} {...play} />;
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
