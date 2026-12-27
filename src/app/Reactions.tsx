import { REACTION_NAMES, REACTIONS } from '../reactions.ts';
import { nameOf } from './pieces.tsx';
import type { ScreenProps } from './RoomScreen.tsx';

/** UI-24: six buttons, each sending one reaction to everybody. */
export function ReactionBar({ room }: Pick<ScreenProps, 'room'>) {
  return (
    <div className="react" role="group" aria-label="React">
      {REACTIONS.map(emoji => (
        <button key={emoji} aria-label={REACTION_NAMES[emoji]} onClick={e => {
          e.stopPropagation();
          void room.react(emoji);
        }}>{emoji}</button>
      ))}
    </div>
  );
}

/** What people have just sent, floating up the screen. */
export function Floating({ room, view }: Pick<ScreenProps, 'room' | 'view'>) {
  return (
    <div className="floating" role="log" aria-label="Reactions">
      {room.reactions.map(({ key, from, emoji }) => (
        <p key={key} style={{ left: `${6 + (key * 29) % 64}%` }}>
          <span aria-hidden="true">{emoji}</span><b>{nameOf(view, from)}</b><span className="hush">{REACTION_NAMES[emoji]}</span>
        </p>
      ))}
    </div>
  );
}
