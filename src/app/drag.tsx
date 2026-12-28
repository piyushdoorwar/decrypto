import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Team } from '../rules.ts';
import { Coin } from './pieces.tsx';

/** Smaller movements than this are a tap. */
const SLOP = 8;
/** How far outside the ticket a drop still counts. */
const REACH = 32;

interface Hold { digit: number; from: number | null; pointer: number; startX: number; startY: number; moving: boolean }

/**
 * Dragging and tapping coins (UI-15, UI-15a). A tap counts when the finger lifts, because browsers can
 * leave out the click that should follow a quick drag. Keyboards and screen readers still use the click.
 */
export function useCoinDrag(onDrop: (digit: number, space: number, from: number | null) => void, team: Team, on: boolean) {
  const hold = useRef<Hold | null>(null);
  /** The click belonging to a touch already dealt with is ignored until then. */
  const ignoreUntil = useRef(0);
  const spaces = useRef<(HTMLElement | null)[]>([]);
  const [at, setAt] = useState<{ digit: number; from: number | null; x: number; y: number; over: number | null } | null>(null);

  const stop = () => { hold.current = null; setAt(null); };
  // If the game pauses mid-drag, let go.
  useEffect(() => { if (!on) stop(); }, [on]);

  // Without this, the browser reads a quick drag as a swipe, and then ignores the next tap anywhere on the page.
  useEffect(() => {
    const ours = (e: TouchEvent) => { if (hold.current && e.cancelable && (e.target as Element).closest('.coin')) e.preventDefault(); };
    const options = { passive: false } as const;
    document.addEventListener('touchstart', ours, options);
    document.addEventListener('touchmove', ours, options);
    return () => { document.removeEventListener('touchstart', ours); document.removeEventListener('touchmove', ours); };
  }, []);

  const spaceAt = (x: number, y: number): number | null => {
    const k = spaces.current.findIndex(el => {
      const r = el?.getBoundingClientRect();
      return r && x >= r.left && x < r.right && y >= r.top - REACH && y <= r.bottom + REACH;
    });
    return k < 0 ? null : k;
  };

  /** `from` is the space a coin is in, or null for one of the four to choose from. */
  const grip = (digit: number, onTap: () => void, from: number | null = null) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      ignoreUntil.current = 0;
      if (!on || !digit || !e.isPrimary || e.button !== 0) return;
      hold.current = { digit, from, pointer: e.pointerId, startX: e.clientX, startY: e.clientY, moving: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const h = hold.current;
      if (!h || h.pointer !== e.pointerId) return;
      if (!h.moving && Math.hypot(e.clientX - h.startX, e.clientY - h.startY) < SLOP) return;
      h.moving = true;
      setAt({ digit: h.digit, from: h.from, x: e.clientX, y: e.clientY, over: spaceAt(e.clientX, e.clientY) });
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const h = hold.current;
      if (!h || h.pointer !== e.pointerId) return;
      ignoreUntil.current = performance.now() + 700;
      const space = h.moving ? spaceAt(e.clientX, e.clientY) : null;
      stop();
      if (!h.moving) onTap();
      else if (space !== null) onDrop(h.digit, space, h.from);
    },
    // The browser took over, for example to scroll.
    onPointerCancel: stop,
    onClick: (e: MouseEvent<HTMLElement>) => {
      // Clicks from a keyboard or screen reader have a detail of 0, and always count.
      if (e.detail > 0 && performance.now() < ignoreUntil.current) ignoreUntil.current = 0;
      else onTap();
    },
  });

  const ghost: ReactNode = at && createPortal(
    // Sits a little above the finger, so it can be seen.
    <div className="ghost" aria-hidden="true" style={{ transform: `translate(${at.x}px, ${at.y - 20}px) translate(-50%, -50%)` }}>
      <Coin digit={at.digit} team={team} big />
    </div>,
    document.body, // outside the page, so nothing around it can move or clip it
  );
  return { ghost, over: at?.over ?? null, held: at && { digit: at.digit, from: at.from }, spaces, grip };
}
