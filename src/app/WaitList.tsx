import type { Team } from '../rules.ts';
import { Mark, Symbol, Ticket } from './pieces.tsx';

export interface Wait { key: string; team: Team; who: string; done: boolean; doing: string; did: string; away?: boolean }

/** UI-25: what everyone is waiting for, and who has finished. */
export function WaitList({ items, label }: { items: readonly Wait[]; label?: string }) {
  const left = items.filter(x => !x.done).length;
  return (
    <section className="part">
      <h2 className="small" role="status">{label ?? (!left ? 'Everyone is done' : items.length === 1 ? 'Waiting' : `${items.length - left} of ${items.length} done`)}</h2>
      <Ticket className="waits">
        <ul>
          {items.map(({ key, team, who, done, doing, did, away }) => (
            <li key={key} className={done ? 'done' : ''}>
              <Symbol team={team} />
              <span className="word">{who}</span>
              {done ? <span className="right"><Mark right />{did}</span>
                : away ? <span>Away</span>
                : <span>{doing}<span className="dots" aria-hidden="true"><i /><i /><i /></span></span>}
            </li>
          ))}
        </ul>
      </Ticket>
    </section>
  );
}
