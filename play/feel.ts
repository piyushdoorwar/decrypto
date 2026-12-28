// The urgent timer, sounds and motion (LOOK-13 to LOOK-15, LOOK-19). The first round's deadline is brought forward instead of waiting.
import assert from 'node:assert/strict';
import { Table } from './table.ts';

const t = await Table.set('feel', 8809);
try {
  await t.seat(['Piyush']);
  const p = t.host;
  // Count every note the page plays, and note its pitch.
  await p.addInitScript(() => {
    const w = window as never as { notes: number[] };
    w.notes = [];
    const real = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (at) { w.notes.push(Math.round(this.frequency.value)); real.call(this, at); };
  });
  await p.routeWebSocket(/\/live$/, phone => {
    const room = phone.connectToServer();
    room.onMessage(raw => {
      const message = raw === 'pong' ? null : JSON.parse(String(raw));
      if (message?.type !== 'view' || message.view.round !== 1 || !message.view.endsAt) return phone.send(raw);
      message.view.endsAt -= 43_000; // 17 seconds of the minute are left
      phone.send(JSON.stringify(message));
    });
  });
  await p.reload();
  await p.getByRole('heading', { name: t.code }).waitFor();
  const notes = async (work: () => Promise<unknown>, wait = 250) => {
    await p.evaluate(() => { (window as never as { notes: number[] }).notes.length = 0; });
    await work();
    await p.waitForTimeout(wait);
    return p.evaluate(() => (window as never as { notes: number[] }).notes.length);
  };

  const addBot = () => p.getByRole('button', { name: 'Add a practice bot' }).tap();
  await addBot();
  assert.ok(await notes(addBot, 700) > 0, 'a player joining is heard');
  const sound = p.getByRole('switch', { name: 'Sound on this device' });
  await sound.tap();
  assert.equal(await sound.getAttribute('aria-checked'), 'false');
  assert.equal(await notes(addBot, 700), 0, 'nothing is heard when sound is off');
  await p.reload();
  assert.equal(await sound.getAttribute('aria-checked'), 'false', 'the phone remembers');
  await sound.tap();

  await p.getByRole('button', { name: '1', exact: true }).tap();
  await p.getByRole('button', { name: 'Start the game' }).tap();
  await p.getByRole('button', { name: 'Ready', exact: true }).tap();
  await p.locator('#clue-0').waitFor({ timeout: 15_000 });
  const time = p.locator('.time');
  await p.locator('.time.soon').waitFor();
  const top = () => p.locator('main').evaluate(e => e.getBoundingClientRect().top + scrollY);
  const before = await top();
  await t.shot(p, '1-soon');
  await p.locator('.time.now').waitFor({ timeout: 12_000 });
  assert.ok(await notes(async () => {}, 2200) >= 2, 'the last seconds tick');
  await t.shot(p, '2-last-seconds');
  assert.equal(await top(), before, 'the page does not jump when the time turns red');
  const red = await time.evaluate(e => getComputedStyle(e).backgroundColor);
  assert.equal(red, 'rgb(179, 38, 30)');
  await p.locator('#clue-0').fill('typing'); // the shake must not disturb this
  await p.waitForTimeout(1200);
  assert.equal(await p.locator('#clue-0').inputValue(), 'typing');
  assert.equal(await p.evaluate(() => document.activeElement?.id), 'clue-0');
  await p.getByText("Time's up").first().waitFor({ timeout: 12_000 });
  await t.shot(p, '3-time-up');

  assert.ok(await notes(async () => {
    await t.write(p);
    await p.getByText('Codes revealed', { exact: true }).waitFor({ timeout: 25_000 });
  }, 3000) >= 6, 'coins are heard turning over');
  await p.locator('.screen:not(.play)').waitFor({ timeout: 8000 });

  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.getByRole('button', { name: 'Next round' }).tap();
  await p.getByRole('heading', { name: /^Which numbers did/ }).waitFor({ timeout: 15_000 });
  assert.match((await time.getAttribute('class'))!, /^time\s*$/, 'calm while there is time');
  assert.ok(await notes(() => p.locator('.pick button').first().tap()) >= 2, 'a coin clinks');
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0, 'reduced motion means none');
  console.log('feel: ok');
} finally { await t.clear(); }
