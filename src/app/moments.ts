// Turns changes in the game into sounds. One place, so that nothing plays twice.
import { useEffect, useRef } from 'react';
import type { View } from '../rules.ts';
import { buzz, play } from './sound.ts';

const settled = (g: { locked: boolean; missed: boolean } | null) => g === null || g.locked || g.missed;

/** Whether this player still has something to do in the current step. */
export function mustAct(view: View): boolean {
  const g = view.game;
  const me = view.players.find(p => p.id === view.you);
  if (!g || !me?.team) return false;
  const teammates = view.players.filter(p => p.team === me.team && p.connected && p.id !== view.you);
  const { live, final } = g;
  switch (view.phase) {
    case 'clues': return !!live?.code && !live.cluesSent[me.team];
    case 'guess': {
      if (!live) return false;
      const giver = live.givers[me.team] === view.you;
      const open = (guess: typeof live.decode, hasHelp: boolean) => !settled(guess) && (guess!.proposedBy !== view.you || !hasHelp);
      return (!giver && open(live.decode, teammates.some(p => p.id !== live.givers[me.team!]))) || open(live.intercept, teammates.length > 0);
    }
    case 'naming': return final?.turn === me.team && (final.draft?.proposedBy !== view.you || teammates.length === 0);
    case 'marking': return final?.turn !== me.team;
    default: return false;
  }
}

export function useMoments(view: View | null) {
  const last = useRef<View | null>(null);
  useEffect(() => {
    const was = last.current;
    last.current = view;
    if (!view || !was) return; // just arrived: nothing has happened yet

    if (view.phase !== was.phase || view.round !== was.round) {
      if (view.phase === 'over') {
        const team = view.players.find(p => p.id === view.you)?.team;
        const winner = view.game?.result?.winner;
        if (winner) play(winner === team ? 'win' : 'lose');
      } else if (view.phase === 'words' || mustAct(view)) {
        play('turn');
        buzz(60);
      }
      return; // the reveal makes its own sounds, in time with the coins
    }
    if (view.phase === 'lobby' && view.players.length > was.players.length) play('join');
    for (const kind of ['decode', 'intercept'] as const) {
      const now = view.game?.live?.[kind];
      const before = was.game?.live?.[kind];
      if (!now || !before) continue;
      if (now.locked && !before.locked) play('lock');
      else if (now.proposedBy && now.proposedBy !== before.proposedBy && now.proposedBy !== view.you) { play('ask'); buzz(40); }
    }
  }, [view]);
}
