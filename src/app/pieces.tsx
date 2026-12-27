// The objects everything is made of (spec 10.1): coins for digits, tickets for printed things.
import type { ReactNode } from 'react';
import type { Team } from '../rules.ts';

/** A digit, always. Without a team it is white, for coloured tables. */
export function Coin({ digit, team, big = false }: { digit: number; team?: Team; big?: boolean }) {
  return <span className={['coin', team, big && 'big'].filter(Boolean).join(' ')}><span>{digit}</span></span>;
}

export function Ticket({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`ticket ${className}`}>{children}</div>;
}
