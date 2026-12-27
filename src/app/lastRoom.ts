// The last room this browser was in, so its player can go straight back (NET-07). Kept in this browser only.
interface Last { code: string; id: string; left: boolean }

const KEY = 'room';

/** The room, if this same player was the one in it. */
export function lastRoom(id: string): Last | null {
  try {
    const last = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Last | null;
    return last?.id === id ? last : null;
  } catch { return null; }
}

function keep(last: Last | null) {
  try { if (last) localStorage.setItem(KEY, JSON.stringify(last)); else localStorage.removeItem(KEY); } catch { /* storage may be off */ }
}

export const rememberRoom = (code: string, id: string) => keep({ code, id, left: false });
export const forgetRoom = () => keep(null);

/** Still offered on the home screen, but its link asks before joining again. */
export function stepOut(id: string) {
  const last = lastRoom(id);
  if (last) keep({ ...last, left: true });
}
