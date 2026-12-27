import type { Team } from '../rules.ts';
import { Mark, Symbol, Ticket } from './pieces.tsx';

export interface Wait { key: string; team: Team; who: string; done: boolean; doing: string; did: string; away?: boolean }

/** UI-25: what everyone is waiting for, and who has finished. */
export function WaitList({ items }: { items: readonly Wait[] }) {
  const left = items.filter(x => !x.done).length;
  return (
    <section className="part">
      <h2 className="small" role="status">{left ? `Waiting for ${left} of ${items.length}` : 'Everyone is done'}</h2>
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
