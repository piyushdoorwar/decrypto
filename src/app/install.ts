// Installing the game as an app (APP-01, APP-02). There is no offline copy: every visit gets the current version (APP-03).
import { useSyncExternalStore } from 'react';

/** Chrome's own event. It can arrive before the home screen is shown, so it is kept here. */
interface InstallEvent extends Event { prompt(): Promise<unknown> }

let offer: InstallEvent | null = null;
const watchers = new Set<() => void>();
const set = (next: InstallEvent | null) => { offer = next; watchers.forEach(tell => tell()); };

addEventListener('beforeinstallprompt', event => { event.preventDefault(); set(event as InstallEvent); });
addEventListener('appinstalled', () => set(null));

const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** iPads call themselves Macs, but Macs have no touch screen. */
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** How this browser can install the game: by asking, by following steps, or not at all. */
export function useInstall(): { how: 'ask' | 'steps' | null; ask: () => void } {
  const ready = useSyncExternalStore(tell => { watchers.add(tell); return () => watchers.delete(tell); }, () => offer);
  return {
    how: installed ? null : ready ? 'ask' : apple ? 'steps' : null,
    ask: () => { set(null); void ready?.prompt(); }, // Chrome allows each offer to be used once
  };
}
