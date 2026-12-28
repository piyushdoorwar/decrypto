// An invited player signs in with Google in a real browser. A stand-in plays Google's page, and posts back as Google does.
import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import { Table } from './table.ts';

const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const certs = createServer((_, res) => res.end(JSON.stringify({ keys: [{ ...pair.publicKey.export({ format: 'jwk' }), kid: 'test-1' }] }))).listen(8790);
const t = await Table.set('sign-in', 8805, 'test');
const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

try {
  const page = await t.player('Asha');
  let cancel = true;
  await page.context().route('https://accounts.google.com/**', route => {
    const q = new URL(route.request().url()).searchParams;
    const now = Math.floor(Date.now() / 1000);
    const text = `${part({ alg: 'RS256', kid: 'test-1' })}.${part({ iss: 'https://accounts.google.com', aud: q.get('client_id'), sub: '42', nonce: q.get('nonce'), given_name: 'Asha', iat: now, exp: now + 3600 })}`;
    const token = `${text}.${createSign('RSA-SHA256').update(text).sign(pair.privateKey, 'base64url')}`;
    const reply = cancel ? '<input name="error" value="access_denied">' : `<input name="id_token" value="${token}">`;
    return route.fulfill({ contentType: 'text/html', body: `<form method="post" action="${q.get('redirect_uri')}"><input name="state" value="${q.get('state')}">${reply}</form><script>document.forms[0].submit()</script>` });
  });

  // The stand-in cannot catch a redirect, so this follows it as a page would, with the server's own cookie.
  await page.context().route('**/auth/start**', async route => {
    const real = await route.fetch({ maxRedirects: 0 });
    const { location, 'set-cookie': cookie } = real.headers();
    await route.fulfill({ status: 200, contentType: 'text/html', headers: { 'Set-Cookie': cookie! }, body: `<script>location.replace(${JSON.stringify(location)})</script>` });
  });

  const asked: string[] = [];
  page.on('request', q => { if (q.url().includes('/api/')) asked.push(new URL(q.url()).pathname); });
  await page.goto(`${t.home}/r/ABC234`);
  await page.getByText('Sign in to see how many players are in the room.').waitFor();
  assert.deepEqual([...new Set(asked)], ['/api/me'], 'signed out, the page does not even ask about the room');
  await t.shot(page, '1-invited');
  await page.getByRole('link', { name: 'Sign in with Google' }).click();
  await page.getByText('You closed the Google page before signing in').waitFor();
  assert.equal(page.url(), `${t.home}/r/ABC234`, 'the address is tidy and keeps the room');
  await t.shot(page, '2-cancelled');
  cancel = false;
  await page.getByRole('link', { name: 'Sign in with Google' }).click();
  // AUTH-03: back at the same room. This one was made up, and the page says so at once (ROOM-14).
  await page.getByRole('heading', { name: "This room isn't there" }).waitFor();
  assert.equal(page.url(), `${t.home}/r/ABC234`);
  await page.reload();
  await page.getByRole('heading', { name: "This room isn't there" }).waitFor();
  await page.getByRole('button', { name: 'Go to the start page' }).click();
  assert.equal(await page.getByLabel('Your name in the game').inputValue(), 'Asha');

  const inApp = await t.browser.newContext({ viewport: { width: 360, height: 740 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0' });
  const inside = await inApp.newPage();
  await inside.goto(`${t.home}/r/ABC234`);
  await inside.getByRole('button', { name: 'Copy the link' }).waitFor();
  assert.equal(await inside.getByRole('link', { name: 'Sign in with Google' }).count(), 0);
  await inside.getByText(`${t.home}/r/ABC234`).waitFor();
  await t.shot(inside, '3-inside-an-app');

  // PUB-03, PUB-10: both pages read well signed out, with no script, and lead to each other and back.
  const plain = await t.browser.newContext({ viewport: { width: 360, height: 740 }, javaScriptEnabled: false });
  const reader = await plain.newPage();
  await reader.goto(`${t.home}/privacy`);
  await reader.getByRole('heading', { name: 'Privacy', level: 1 }).waitFor();
  await reader.getByRole('link', { name: 'Terms' }).click();
  await reader.getByRole('heading', { name: 'Terms', level: 1 }).waitFor();
  assert.equal(new URL(reader.url()).pathname, '/terms');
  const visitor = await t.player('Visitor');
  await visitor.goto(t.home);
  await visitor.waitForTimeout(800); // the screen has settled
  await t.shot(visitor, '4-welcome');
  const centred = async (name: string) => {
    const box = (await visitor.getByRole('button', { name, exact: true }).boundingBox())!;
    assert.ok(Math.abs(box.x + box.width / 2 - visitor.viewportSize()!.width / 2) < 1, `${name} is centred`);
  };
  await centred("Google won't let me sign in");
  for (const name of ['Privacy', 'Terms']) {
    await visitor.getByRole('link', { name, exact: true }).click();
    await visitor.getByRole('heading', { name, level: 1 }).waitFor();
    assert.match(await visitor.locator('body').evaluate(e => getComputedStyle(e).fontFamily), /Anek/, 'the page has its styles');
    await t.shot(visitor, `5-${name.toLowerCase()}`);
    await visitor.addStyleTag({ content: 'html{font-size:200%}' });
    await t.shot(visitor, `5-${name.toLowerCase()}-200`);
    await visitor.getByRole('link', { name: 'Back to the game' }).click();
    await visitor.getByRole('link', { name: 'Sign in with Google' }).waitFor();
  }

  // APP-01, APP-02: Chrome agrees that the game can be installed, and the offer appears only when it can be used.
  const chrome = await visitor.context().newCDPSession(visitor);
  const { errors, url } = await chrome.send('Page.getAppManifest');
  assert.deepEqual([errors, new URL(url).pathname], [[], '/manifest.webmanifest']);
  const { installabilityErrors } = await chrome.send('Page.getInstallabilityErrors');
  assert.deepEqual(installabilityErrors.filter(e => e.errorId !== 'in-incognito'), []); // test windows are always private ones
  await t.signIn(visitor, 'Visitor');
  const offer = visitor.getByRole('button', { name: 'Install the app' });
  await visitor.getByRole('button', { name: 'Create a room' }).waitFor();
  assert.equal(await offer.count(), 0);
  await visitor.evaluate(() => dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => { document.title = 'asked'; } })));
  await visitor.waitForTimeout(600);
  await t.shot(visitor, '6-install');
  // UI-01: on a computer the parts stay together. AUTH-08: the account button says who is signed in.
  await visitor.setViewportSize({ width: 1280, height: 900 });
  const join = (await visitor.getByRole('button', { name: 'Join', exact: true }).boundingBox())!;
  const create = (await visitor.getByRole('button', { name: 'Create a room' }).boundingBox())!;
  assert.ok(create.y - (join.y + join.height) < 80, 'no gap in the middle');
  assert.ok(Math.abs(join.x + join.width - create.x - create.width) < 1, 'the right edges line up');
  await t.shot(visitor, '6-computer');
  await visitor.setViewportSize({ width: 360, height: 740 });
  await visitor.getByRole('button', { name: 'Your account: Visitor' }).click();
  await visitor.getByRole('button', { name: 'Sign out' }).waitFor();
  await t.shot(visitor, '6-account');
  await centred('Close');
  await visitor.setViewportSize({ width: 1280, height: 900 });
  const panel = (await visitor.locator('dialog').boundingBox())!;
  assert.ok(Math.abs(panel.y + panel.height / 2 - 450) < 1, 'the panel is in the middle of a computer screen');
  if (t.shots) await visitor.screenshot({ path: `${t.shots}/6-account-computer.png` });
  await visitor.setViewportSize({ width: 360, height: 740 });
  await visitor.getByRole('button', { name: 'Close' }).click();
  await offer.click();
  assert.equal(await visitor.title(), 'asked');
  assert.equal(await offer.count(), 0);

  const iphone = await t.browser.newContext({ viewport: { width: 360, height: 740 }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' });
  const apple = await iphone.newPage();
  await apple.goto(t.home);
  await t.signIn(apple, 'Apple');
  await apple.getByRole('button', { name: 'Install the app' }).click();
  await apple.getByText('Add to Home Screen').waitFor();
  await t.shot(apple, '7-iphone-steps');

  // LOOK-22: the opening plays for a new visitor, once, and a tap skips it.
  const fresh = await t.browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true });
  const film = await fresh.newPage();
  await film.goto(`${t.home}/r/ABC234`);
  const opening = film.getByRole('button', { name: 'Decrypto. Skip the opening' });
  await opening.waitFor();
  if (t.shots) for (const [k, wait] of [500, 700, 650, 900, 450].entries()) { await film.waitForTimeout(wait); await film.screenshot({ path: `${t.shots}/8-opening-${k + 1}.png` }); }
  await opening.waitFor({ state: 'detached', timeout: 6000 });
  await film.getByRole('link', { name: 'Sign in with Google' }).waitFor();
  await film.reload();
  await film.getByRole('link', { name: 'Sign in with Google' }).waitFor();
  assert.equal(await opening.count(), 0, 'once per visit');
  await film.evaluate(() => sessionStorage.clear());
  await film.reload();
  await opening.tap();
  assert.equal(await opening.count(), 0, 'a tap skips it');
  await film.evaluate(() => sessionStorage.clear());
  await film.emulateMedia({ reducedMotion: 'reduce' });
  await film.reload();
  await film.getByRole('link', { name: 'Sign in with Google' }).waitFor();
  assert.equal(await opening.count(), 0, 'not where motion is reduced');
  console.log('sign-in: ok');
} finally { await t.clear(); certs.close(); }
