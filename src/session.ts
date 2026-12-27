// The sign-in cookie (AUTH-06, TECH-11): signed, readable only by the server, no database.

export interface Person {
  /** Made from the Google account ID, so the real one never reaches other players. */
  id: string;
  name: string;
  photo: string | null;
}

export const SESSION_SECONDS = 7 * 24 * 60 * 60;

const encoder = new TextEncoder();
const toBase64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));

const hmacKey = (secret: string) => {
  if (secret.length < 32) throw new Error('SESSION_KEY must have at least 32 characters.');
  return crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
};

/** Turns an account ID into the ID used in rooms. The same account always gets the same one. */
export async function playerId(account: string, secret: string): Promise<string> {
  const mac = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(`player:${account}`));
  return toBase64(new Uint8Array(mac)).slice(0, 22);
}

export async function seal(person: Person, secret: string, now: number): Promise<string> {
  const body = toBase64(encoder.encode(JSON.stringify({ ...person, exp: now + SESSION_SECONDS * 1000 })));
  const mac = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(`session:${body}`));
  return `${body}.${toBase64(new Uint8Array(mac))}`;
}

export async function open(token: string | undefined, secret: string, now: number): Promise<Person | null> {
  const [body, mac, extra] = (token ?? '').split('.');
  if (!body || !mac || extra !== undefined) return null;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), fromBase64(mac), encoder.encode(`session:${body}`));
    if (!ok) return null;
    const { id, name, photo, exp } = JSON.parse(new TextDecoder().decode(fromBase64(body)));
    return typeof exp === 'number' && exp > now ? { id, name, photo } : null;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('SESSION_KEY')) throw error;
    return null; // not something we made
  }
}

const cookieName = (secure: boolean) => (secure ? '__Host-session' : 'session');

export function readCookie(request: Request): string | undefined {
  const name = cookieName(new URL(request.url).protocol === 'https:');
  return request.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(`${name}=`))?.slice(name.length + 1);
}

export function writeCookie(request: Request, token: string | null): string {
  const secure = new URL(request.url).protocol === 'https:';
  return `${cookieName(secure)}=${token ?? ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_SECONDS : 0}${secure ? '; Secure' : ''}`;
}
