import { ClueGrid } from './ClueSheet.tsx';
import { nameOf, rival } from './pieces.tsx';
import type { PlayProps } from './RoomScreen.tsx';
import { HostHelp, Shell } from './Shell.tsx';
import { WaitList } from './WaitList.tsx';
import { HideWords, WordTicket } from './YourWords.tsx';
import { useTeams } from './teams.tsx';

/** Clues are being written. Something to study meanwhile. */
export function Waiting(play: PlayProps) {
  const { TEAM } = useTeams();
  const { view, game, team } = play;
  const live = game.live!;
  const sent = live.givers[team] === view.you;
  const title = sent ? 'Your clues are in' : `${nameOf(view, live.givers[team])} ${live.cluesSent[team] ? 'has sent your clues' : 'is writing your clues'}`;
  const them = rival(team);
  return (
    <Shell {...play} table={team} title={title} foot={<HostHelp {...play} />}>
      <div className="row"><h1>{title}</h1><HideWords {...play} /></div>
      <WordTicket {...play} />
      <WaitList items={(['m', 'i'] as const).map(t => ({
        key: t, team: t, who: nameOf(view, live.givers[t]), done: live.cluesSent[t], doing: 'Writing clues', did: 'Clues sent',
        away: !view.players.some(p => p.id === live.givers[t] && p.connected),
      }))} />
      {game.past.length > 0 && <section className="part"><h2 className="small">What {TEAM[them]} gave away</h2><ClueGrid {...play} side={them} /></section>}
    </Shell>
  );
}
