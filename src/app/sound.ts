// Game sounds, made in the browser (LOOK-15). Nothing is downloaded or recorded.
import { useSyncExternalStore } from 'react';

type Shape = OscillatorType;
/** One note: when it starts, how long it lasts, its pitch, and the pitch it slides to. */
interface Note { at?: number; for: number; hz: number; to?: number; shape?: Shape; loud?: number }

const SOUNDS = {
  join: [{ for: .12, hz: 420, to: 640, loud: .5 }],
  turn: [{ for: .16, hz: 523, shape: 'triangle' }, { at: .13, for: .3, hz: 784, shape: 'triangle' }],
  place: [{ for: .09, hz: 1320, loud: .5 }, { at: .02, for: .16, hz: 2090, loud: .35 }],
  react: [{ for: .07, hz: 700, to: 1150, loud: .3 }],
  clear: [{ for: .1, hz: 900, to: 620, loud: .4 }],
  ask: [{ for: .1, hz: 587, shape: 'triangle' }, { at: .11, for: .18, hz: 698, shape: 'triangle' }],
  lock: [{ for: .06, hz: 240, to: 150, shape: 'square', loud: .35 }, { at: .05, for: .14, hz: 1047, loud: .4 }],
  refuse: [{ for: .18, hz: 160, to: 95, shape: 'triangle', loud: 1.1 }],
  tick: [{ for: .05, hz: 1000, to: 700, shape: 'square', loud: .22 }],
  timeUp: [{ for: .16, hz: 392, shape: 'square', loud: .3 }, { at: .18, for: .32, hz: 262, shape: 'square', loud: .3 }],
  turnCoin: [{ for: .06, hz: 1568, loud: .4 }, { at: .03, for: .14, hz: 2350, loud: .3 }],
  decoded: [{ for: .13, hz: 523, shape: 'triangle' }, { at: .1, for: .13, hz: 659, shape: 'triangle' }, { at: .2, for: .35, hz: 784, shape: 'triangle' }],
  misread: [{ for: .22, hz: 392, to: 370, shape: 'triangle' }, { at: .2, for: .45, hz: 311, to: 277, shape: 'triangle' }],
  intercepted: [{ for: .35, hz: 150, to: 48, loud: 1.6 }, { at: .05, for: .1, hz: 95, to: 60, shape: 'square', loud: .4 }, { at: .22, for: .4, hz: 932, to: 988, shape: 'triangle', loud: .8 }],
  win: [523, 659, 784, 1047, 784, 1047].map((hz, k) => ({ at: k * .13, for: k === 5 ? .7 : .16, hz, shape: 'triangle' as Shape })),
  lose: [{ for: .25, hz: 440, shape: 'triangle' }, { at: .22, for: .25, hz: 392, shape: 'triangle' }, { at: .44, for: .6, hz: 330, shape: 'triangle' }],
} satisfies Record<string, Note[]>;

export type Sound = keyof typeof SOUNDS;

let context: AudioContext | null = null;
let out: AudioNode | null = null;

/** Browsers allow sound only after a tap or key press, and phones may stop it again in the background. */
function wake() {
  if (!on) return;
  if (!context) {
    if (!('AudioContext' in window)) return;
    context = new AudioContext();
    const volume = context.createGain();
    volume.gain.value = .3;
    const limiter = context.createDynamicsCompressor(); // several sounds at once must not crackle
    volume.connect(limiter).connect(context.destination);
    out = volume;
  }
  if (context.state !== 'running') void context.resume().catch(() => {});
}
for (const event of ['pointerup', 'keydown']) addEventListener(event, wake, { capture: true, passive: true });

export function play(sound: Sound) {
  if (!on || !context || !out || context.state !== 'running' || document.visibilityState !== 'visible') return;
  const start = context.currentTime + .005;
  for (const note of SOUNDS[sound] as readonly Note[]) {
    const at = start + (note.at ?? 0);
    const end = at + note.for;
    const voice = context.createOscillator();
    const level = context.createGain();
    voice.type = note.shape ?? 'sine';
    voice.frequency.setValueAtTime(note.hz, at);
    if (note.to) voice.frequency.exponentialRampToValueAtTime(note.to, end);
    level.gain.setValueAtTime(.0001, at);
    level.gain.exponentialRampToValueAtTime(note.loud ?? .7, at + .008);
    level.gain.exponentialRampToValueAtTime(.0001, end);
    voice.connect(level).connect(out);
    voice.start(at);
    voice.stop(end + .02);
  }
}

export const buzz = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* not allowed yet */ } };

// ---------- the switch ----------

const KEY = 'sound';
let on = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
const watchers = new Set<() => void>();
const watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };

export function useSound(): [boolean, (on: boolean) => void] {
  const value = useSyncExternalStore(watch, () => on);
  return [value, next => {
    on = next;
    try { localStorage.setItem(KEY, next ? 'on' : 'off'); } catch { /* storage may be off */ }
    for (const f of watchers) f();
    if (next) { wake(); setTimeout(() => play('turn'), 60); }
  }];
}
