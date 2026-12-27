// The opening for someone who is not signed in yet (LOOK-22). Drawn with the game's own coins, icon and type.
import { useEffect, useState } from 'react';
import { Coin } from './pieces.tsx';

const NAME = 'DECRYPTO';
const NAME_AT = 1500;
const LETTER = 110;
const END = 3700;
const KEYHOLE = 'M32 12a12.5 12.5 0 0 0-6 23.46L21.5 52h21L38 35.46A12.5 12.5 0 0 0 32 12z';

const SEEN = 'intro';
/** Once per visit, and never where someone has asked for less motion. */
export function introDue(): boolean {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    if (sessionStorage.getItem(SEEN)) return false;
    sessionStorage.setItem(SEEN, 'yes');
    return true;
  } catch { return false; }
}

export function Intro({ onDone }: { onDone: () => void }) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const beat = setInterval(() => setTime(performance.now() - start), 55);
    const end = setTimeout(onDone, END);
    addEventListener('keydown', onDone);
    return () => { clearInterval(beat); clearTimeout(end); removeEventListener('keydown', onDone); };
  }, []);
  // Each letter is a number from the code until its turn comes.
  const letters = [...NAME].map((letter, k) => {
    const known = time > NAME_AT + 350 + k * LETTER;
    return <span key={k} className={known ? 'known' : ''}>{known ? letter : 1 + ((Math.floor(time / 55) * 7 + k * 5) % 4)}</span>;
  });
  return (
    <button className="intro" onClick={onDone} aria-label="Decrypto. Skip the opening">
      <span className="intro-coins" aria-hidden="true">{[4, 1, 3].map(d => <Coin key={d} digit={d} big />)}</span>
      <span className="intro-mark" aria-hidden="true">
        <svg viewBox="0 0 32 64"><path fill="#F7A81B" d="M14 0h18v64H14A14 14 0 0 1 0 50V14A14 14 0 0 1 14 0z" /><path fill="#17152B" d="M32 12a12.5 12.5 0 0 0-6 23.46L21.5 52H32z" /></svg>
        <svg viewBox="32 0 32 64"><path fill="#2B3A9B" d="M32 0h18a14 14 0 0 1 14 14v36a14 14 0 0 1-14 14H32z" /><path fill="#fff" d="M32 12a12.5 12.5 0 0 1 6 23.46L42.5 52H32z" /></svg>
        <svg className="intro-door" viewBox="0 0 64 64"><path fill="#F7A81B" d={KEYHOLE} /></svg>
      </span>
      <span className="intro-name" aria-hidden="true">{time > NAME_AT && letters}</span>
    </button>
  );
}
