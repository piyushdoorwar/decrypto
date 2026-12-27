// Sign in with Google (AUTH-01, TECH-10). Google posts a signed ID token straight to this server.
// No client secret is involved, and only the account ID and first name are read.
import { fromBase64, openSealed, playerId, seal, toBase64, type Person } from './session.ts';

export interface GoogleSettings { clientId: string; certsUrl: string; sessionKey: string }

/** Kept in a cookie between leaving for Google and coming back. */
interface Trip { nonce: string; state: string; room: string | null }

const TRIP_SECONDS = 15 * 60; // long enough to type a password and a second factor
const SKEW = 60;
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

const random = () => toBase64(crypto.getRandomValues(new Uint8Array(24)));
const secure = (request: Request) => new URL(request.url).protocol === 'https:';
const tripName = (request: Request) => (secure(request) ? '__Host-trip' : 'trip');

/** Google's reply is a POST from another site, so unlike the session this cookie has to allow that. */
const tripCookie = (request: Request, value: string) =>
  `${tripName(request)}=${value}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${value ? TRIP_SECONDS : 0}`;

function readTrip(request: Request) {
  const name = `${tripName(request)}=`;
  return request.headers.get('Cookie')?.split(/;\s*/).find(c => c.startsWith(name))?.slice(name.length);
}

/** Sends the player to Google, remembering the room they were invited to (AUTH-03). */
export async function leaveForGoogle(request: Request, settings: GoogleSettings, room: string | null): Promise<Response> {
  const trip: Trip = { nonce: random(), state: random(), room };
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: settings.clientId,
    redirect_uri: `${new URL(request.url).origin}/auth/google`,
    response_type: 'id_token',
    response_mode: 'form_post',
    scope: 'openid profile', // AUTH-02: not the email address
    nonce: trip.nonce,
    state: trip.state,
    prompt: 'select_account',
  }).toString();
  return new Response(null, {
    status: 302,
    headers: { Location: url.href, 'Set-Cookie': tripCookie(request, await seal('trip', trip, settings.sessionKey, TRIP_SECONDS)) },
  });
}

export type Arrival =
  | { person: Person; room: string | null }
  /** `room` is still known in most cases, so the player can try again from the same place. */
  | { problem: 'cancelled' | 'expired' | 'failed'; room: string | null };

/** Google's reply. Accepted only in the browser that started, once, and with a genuine token for this game. */
export async function backFromGoogle(request: Request, settings: GoogleSettings): Promise<Arrival> {
  const trip = await openSealed<Trip>('trip', readTrip(request), settings.sessionKey);
  if (!trip) return { problem: 'expired', room: null };
  const { room } = trip;
  const form = await request.formData().catch(() => null);
  if (form?.get('state') !== trip.state) return { problem: 'expired', room };
  if (form.get('error')) return { problem: form.get('error') === 'access_denied' ? 'cancelled' : 'failed', room };
  const claims = await verify(form.get('id_token'), trip.nonce, settings);
  if (!claims) return { problem: 'failed', room };
  const name = typeof claims.given_name === 'string' && claims.given_name ? claims.given_name : claims.name;
  return {
    person: { id: await playerId(`google:${claims.sub}`, settings.sessionKey), name: typeof name === 'string' ? name : '' },
    room,
  };
}

export const endTrip = (request: Request) => tripCookie(request, '');

// ---------- the token ----------

interface Claims { sub: string; name?: unknown; given_name?: unknown }
type Key = JsonWebKey & { kid?: string };

const readJson = (part: string): Record<string, unknown> | null => {
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(fromBase64(part)));
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
};

export async function verify(token: unknown, nonce: string, settings: GoogleSettings): Promise<Claims | null> {
  if (typeof token !== 'string' || token.length > 8192) return null;
  const [head, body, mac, extra] = token.split('.');
  if (!head || !body || !mac || extra !== undefined) return null;
  const header = readJson(head);
  const claims = readJson(body);
  if (!header || !claims || header.alg !== 'RS256' || typeof header.kid !== 'string') return null;

  const key = await findKey(header.kid, settings.certsUrl);
  if (!key) return null;
  let signature: Uint8Array<ArrayBuffer>;
  try { signature = fromBase64(mac); } catch { return null; }
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, new TextEncoder().encode(`${head}.${body}`))) return null;

  const now = Date.now() / 1000;
  const good = ISSUERS.includes(claims.iss as string)
    && claims.aud === settings.clientId
    && typeof claims.exp === 'number' && claims.exp > now - SKEW
    && typeof claims.iat === 'number' && claims.iat < now + SKEW
    && claims.nonce === nonce
    && typeof claims.sub === 'string' && claims.sub.length > 0;
  return good ? claims as unknown as Claims : null;
}

/** Google's public keys, kept for as long as Google says. They are public, so sharing them between requests is safe. */
let keys: { list: Key[]; until: number; fetched: number } | null = null;

async function findKey(kid: string, url: string): Promise<CryptoKey | null> {
  const now = Date.now();
  const known = () => keys?.list.find(k => k.kid === kid);
  // An unknown key may be a new one, but forged tokens must not make us ask Google every time.
  if (!keys || now > keys.until || (!known() && now - keys.fetched > 60_000)) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Google's keys could not be read (${response.status}).`);
    const age = Number(/max-age=(\d+)/.exec(response.headers.get('Cache-Control') ?? '')?.[1] ?? 300);
    keys = { list: (await response.json<{ keys: Key[] }>()).keys, until: now + age * 1000, fetched: now };
  }
  const key = known();
  if (!key || key.kty !== 'RSA') return null;
  return crypto.subtle.importKey('jwk', { kty: 'RSA', n: key.n, e: key.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
}
