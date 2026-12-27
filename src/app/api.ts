import type { Peek } from '../rules.ts';
import type { Person } from '../session.ts';

/** Something went wrong that the player can act on. `message` is shown as it is. */
export class ApiError extends Error {
  /** The server's answer, or 0 if it never answered. */
  readonly status: number;
  constructor(message: string, status = 0) { super(message); this.status = status; }
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('You seem to be offline. Check your connection and try again.');
  }
  const data = await response.json().catch(() => null) as (T & { message?: string }) | null;
  if (!response.ok || data === null) throw new ApiError(data?.message ?? 'That did not work. Try again in a moment.', response.status);
  return data;
}

export const api = {
  me: () => call<{ you: Person | null }>('GET', '/api/me'),
  rename: (name: string) => call<{ you: Person }>('POST', '/api/name', { name }),
  createRoom: () => call<{ code: string }>('POST', '/api/rooms'),
  findRoom: (code: string) => call<{ code: string } & Peek>('GET', `/api/rooms/${encodeURIComponent(code)}`),
  signOut: () => call<{ you: null }>('POST', '/api/sign-out'),
};

/** Only the development server answers this (TECH-08). Kept apart so that the live build leaves it out. */
export const testSignIn = (name: string) => call<{ you: Person }>('POST', '/api/test-sign-in', { name });
