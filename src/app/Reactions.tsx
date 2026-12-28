import { REACTION_NAMES, REACTIONS } from '../reactions.ts';
import { nameOf } from './pieces.tsx';
import type { ScreenProps } from './RoomScreen.tsx';

/** UI-24: six buttons, each sending one reaction to everybody. */
export function ReactionBar({ room }: Pick<ScreenProps, 'room'>) {
  return (
    <div className="part">
      <p className="lab">Everyone playing can see your reaction.</p>
      <div className="react" role="group" aria-label="React">
        {REACTIONS.map(emoji => (
          <button key={emoji} aria-label={REACTION_NAMES[emoji]} onClick={() => void room.react(emoji)}>{emoji}</button>
        ))}
      </div>
    </div>
  );
}

export function ReactionLog({ room, view }: Pick<ScreenProps, 'room' | 'view'>) {
  const latest = room.reactions.at(-1);
  return (
    <div className="reaction-log lab" role="log" aria-label="Reactions">
      {latest && <p key={latest.key}><span aria-hidden="true">{latest.emoji} </span>{nameOf(view, latest.from)}<span className="hush"> {REACTION_NAMES[latest.emoji]}</span></p>}
    </div>
  );
}
