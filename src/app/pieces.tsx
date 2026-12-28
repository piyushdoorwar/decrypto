// The objects everything is made of (spec 10.1): coins for digits, tickets for printed things.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Team, View } from '../rules.ts';
import { useSound } from './sound.ts';

export const rival = (team: Team): Team => (team === 'm' ? 'i' : 'm');

/** A digit, always. Without a team it is white, for coloured tables. An empty space has no digit. */
export function Coin({ digit, team, big = false }: { digit: number; team?: Team; big?: boolean }) {
  return (
    <span className={['coin', digit ? team : 'none', big && 'big'].filter(Boolean).join(' ')}>
      {digit > 0 && <span>{digit}</span>}
    </span>
  );
}

/** A word or clue that gets smaller, rather than breaking, where space is short (UI-35). */
export function Fit({ children }: { children: string }) {
  return <span className="word fit" style={{ '--n': Math.max(5, ...children.split(/[\s-]/).map(part => [...part].length)) } as CSSProperties}>{children}</span>;
}

export function Ticket({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`ticket ${className}`}>{children}</div>;
}

const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

export function Symbol({ team }: { team: Team }) {
  return (
    <svg className="sym" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {team === 'm'
        ? <><circle cx="12" cy="12" r="5" />{RAYS.map(a => <path key={a} d="M12 1.5 14 6.5h-4z" transform={`rotate(${a} 12 12)`} />)}</>
        : <path d="M15.5 2.5a10 10 0 1 0 6 13.2A8.3 8.3 0 0 1 15.5 2.5z" />}
    </svg>
  );
}

/** Not a photo (AUTH-05), and not round like a coin (LOOK-03). */
export function PersonMark() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="7.5" r="4.5" /><path d="M3 21c0-5 4-7 9-7s9 2 9 7z" />
    </svg>
  );
}

/** A tick or a cross, always next to a word. */
export function Mark({ right }: { right: boolean }) {
  return <svg className="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden="true"><path d={right ? 'M3 13l6 6L21 5' : 'M5 5l14 14M19 5L5 19'} /></svg>;
}

export type Player = View['players'][number];
export const nameOf = (view: View, id: string | null | undefined) =>
  id === view.you ? 'You' : view.players.find(p => p.id === id)?.name ?? 'A player who left';

/** A code or guess in a sentence, kept on one line. */
export const spaced = (digits: readonly number[]) => digits.join('\u00a0');

export function list(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function SoundSwitch() {
  const [on, setOn] = useSound();
  return (
    <div className="row setting">
      <span id="sound">Sound on this device</span>
      <button className="switch" role="switch" aria-checked={on} aria-labelledby="sound" onClick={() => setOn(!on)}><span>{on ? 'On' : 'Off'}</span><i /></button>
    </div>
  );
}

export function Problem({ children }: { children?: string | null | undefined }) {
  return children ? <p className="problem" role="alert">{children}</p> : null;
}

/** A question that needs a deliberate answer. */
export function Ask({ title, text, yes, onYes, onClose }: { title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p>{text}</p>
      <button className="go" onClick={() => { onYes(); onClose(); }}>{yes}</button>
      <button className="link" onClick={onClose}>Cancel</button>
    </Sheet>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    // Browsers go to the first button, which in a long text is at the end (UI-34).
    d.querySelector<HTMLElement>('#sheet-title')!.focus({ preventScroll: true });
    d.scrollTop = 0;
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="sheet-title" onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet"><h2 id="sheet-title" tabIndex={-1}>{title}</h2>{children}</div>
    </dialog>
  );
}

/** PUB-07, PUB-10: on the screens people see before a game. */
export function SiteLinks() {
  return (
    <nav className="links" aria-label="About this site">
      <a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:decrypto@piyushdoorwar.com">Report a problem</a>
    </nav>
  );
}
