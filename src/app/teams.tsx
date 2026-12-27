// What the two teams are called and coloured in this room (TEAM-01). Outside a room, Marigold and Indigo.
import { createContext, useContext, useMemo, type CSSProperties, type ReactNode } from 'react';
import { COLOURS, INK, WHITE } from '../colours.ts';
import type { Team, View } from '../rules.ts';

type Teams = View['teams'];
const Context = createContext<Teams>({ m: { name: 'Marigold', colour: 'marigold' }, i: { name: 'Indigo', colour: 'indigo' } });

const plural = (name: string) => /s$/i.test(name);
export const ownerOf = (name: string) => (plural(name) ? `${name}'` : `${name}'s`);
export const winsText = (name: string) => `${name} ${plural(name) ? 'win' : 'wins'}`;

/** The teams' names, and the same as owners: "Marigold's", "Tigers'". */
export function useTeams(): { TEAM: Record<Team, string>; OWN: Record<Team, string> } {
  const { m, i } = useContext(Context);
  return useMemo(() => ({ TEAM: { m: m.name, i: i.name }, OWN: { m: ownerOf(m.name), i: ownerOf(i.name) } }), [m.name, i.name]);
}

/** Gives everything inside the room's team names, and its colours as CSS variables (LOOK-21). */
export function TeamsIn({ teams, children }: { teams: Teams; children: ReactNode }) {
  const style: Record<string, string> = { display: 'contents' };
  for (const t of ['m', 'i'] as const) {
    const { fill, text } = COLOURS[teams[t].colour];
    style[`--${t}`] = fill;
    style[`--on-${t}`] = text;
    style[`--off-${t}`] = text === INK ? WHITE : INK;
  }
  return <Context value={teams}><div style={style as CSSProperties}>{children}</div></Context>;
}
