// Signed cookies (AUTH-06, TECH-11): readable only by the server, with no database.

export interface Person {
  /** Made from the Google account ID, so the real one never reaches other players (TECH-16). */
  id: string;
  name: string;
}

export const SESSION_SECONDS = 7 * 24 * 60 * 60;

const encoder = new TextEncoder();
export const toBase64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
export const fromBase64 = (text: string) =>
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

/** What a sealed value is for. One kind is never accepted in place of the other. */
type Purpose = 'session' | 'trip';

export async function seal(purpose: Purpose, value: object, secret: string, seconds: number): Promise<string> {
  const body = toBase64(encoder.encode(JSON.stringify({ ...value, exp: Date.now() + seconds * 1000 })));
  const mac = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(`${purpose}:${body}`));
  return `${body}.${toBase64(new Uint8Array(mac))}`;
}

export async function openSealed<T extends object>(purpose: Purpose, token: string | undefined, secret: string): Promise<T | null> {
  const key = await hmacKey(secret);
  const [body, mac, extra] = (token ?? '').split('.');
  if (!body || !mac || extra !== undefined) return null;
  try {
    if (!await crypto.subtle.verify('HMAC', key, fromBase64(mac), encoder.encode(`${purpose}:${body}`))) return null;
    const { exp, ...value } = JSON.parse(new TextDecoder().decode(fromBase64(body)));
    return typeof exp === 'number' && exp > Date.now() ? value as T : null;
  } catch {
    return null; // not something we made
  }
}

const cookieName = (secure: boolean) => (secure ? '__Host-session' : 'session');

export async function readSession(request: Request, secret: string): Promise<Person | null> {
  const name = `${cookieName(new URL(request.url).protocol === 'https:')}=`;
  const token = request.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(name))?.slice(name.length);
  return openSealed<Person>('session', token, secret);
}

export async function sessionCookie(request: Request, person: Person | null, secret: string): Promise<string> {
  const secure = new URL(request.url).protocol === 'https:';
  const token = person ? await seal('session', person, secret, SESSION_SECONDS) : '';
  return `${cookieName(secure)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${person ? SESSION_SECONDS : 0}${secure ? '; Secure' : ''}`;
}
