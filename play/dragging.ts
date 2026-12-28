// Dragging coins with a finger and with a mouse, mixed with tapping (UI-15, UI-15a).
import assert from 'node:assert/strict';
import { mustHave, Table } from './table.ts';

const t = await Table.set('dragging', 8807);
try {
  await t.seat(['Piyush']);
  const p = t.host;
  for (const n of ['Two', 'Three', 'Four']) {
    await p.getByRole('button', { name: 'Add a practice bot' }).click();
    await p.getByText(`${n} players`).waitFor();
  }
  await p.getByRole('button', { name: 'Start the game' }).click();
  await p.getByRole('button', { name: 'Ready', exact: true }).click();
  await p.locator('#clue-0').waitFor({ timeout: 15_000 });
  await t.write(p);
  await p.getByText('Codes revealed', { exact: true }).waitFor({ timeout: 25_000 });
  await t.next();
  await p.getByRole('heading', { name: /^Which numbers did/ }).waitFor({ timeout: 15_000 });

  const cdp = await p.context().newCDPSession(p);
  const middle = async (selector: string, k: number) => {
    const b = (await p.locator(selector).nth(k).boundingBox())!;
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const coin = (d: number) => middle('.pick .coin', d - 1);
  const space = (k: number) => middle('.slots .coin', k);
  type Point = { x: number; y: number };
  const finger = async (from: Point, to: Point, during?: () => Promise<void>) => {
    const touch = (type: string, at?: Point) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: at ? [at] : [] });
    await touch('touchStart', from);
    for (let s = 1; s <= 8; s++) await touch('touchMove', { x: from.x + (to.x - from.x) * s / 8, y: from.y + (to.y - from.y) * s / 8 });
    await during?.();
    await touch('touchEnd');
  };
  const mouse = async (from: Point, to: Point) => {
    await p.mouse.move(from.x, from.y);
    await p.mouse.down();
    await p.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
    await p.mouse.move(to.x, to.y, { steps: 4 });
    await p.mouse.up();
  };
  const shows = async (want: string, why: string) => {
    let seen = '';
    for (let k = 0; k < 40; k++) {
      seen = (await p.locator('.slots .coin').allInnerTexts()).map(x => x.trim() || '-').join('');
      if (seen === want) break;
      await p.waitForTimeout(50);
    }
    assert.equal(seen, want, why);
    assert.equal(await p.locator('.ghost').count(), 0, 'nothing is left floating');
  };

  const top = await p.evaluate(() => scrollY);
  await finger(await coin(2), await space(1), async () => {
    assert.equal(await p.locator('.ghost').count(), 1);
    assert.equal(await p.locator('.slots .over').count(), 1);
    await t.shot(p, 'dragging');
  });
  await shows('-2-', 'a finger drops a coin in the middle space');
  assert.equal(await p.evaluate(() => scrollY), top, 'the page did not scroll');
  await p.locator('.pick button').nth(3).tap();
  await shows('42-', 'a tap still fills the first empty space');
  await finger(await space(0), await space(2));
  await shows('-24', 'a coin moves to an empty space');
  await finger(await space(1), await space(2));
  await shows('-42', 'two coins swap');
  await finger(await coin(1), await space(1));
  await shows('-12', 'a new coin replaces the one there');
  await finger(await coin(3), { x: 180, y: 700 });
  await shows('-12', 'a coin dropped elsewhere goes back');
  await p.locator('.slots button').nth(2).tap();
  await shows('-1-', 'a tap still clears a space');
  await mouse(await coin(3), await space(0));
  await shows('31-', 'a mouse can drag too');
  await mouse(await coin(4), await space(2));
  await shows('314', 'the guess is complete');
  await mouse(await coin(2), await space(0));
  await shows('214', 'a full guess can still be changed by dragging');
  await finger(await space(0), { x: 180, y: 640 });
  await shows('214', 'letting go elsewhere does not clear it');
  if ((await mustHave(p)).includes(3)) { // 2 1 4 could not be the code then, and is refused
    assert.ok(await p.getByRole('button', { name: 'Lock guess' }).isDisabled());
    await p.locator('.slots button').first().tap();
    await p.locator('.pick button').nth(2).tap();
    await shows('314', 'the number the code must have');
  }
  await p.getByRole('button', { name: 'Lock guess' }).tap();
  await p.getByRole('heading', { name: /^Crack/ }).waitFor();
  await finger(await coin(4), await space(0));
  await shows('4--', 'dragging works when intercepting');
  await p.locator('.pick button').nth(0).focus();
  await p.keyboard.press('Enter');
  await shows('41-', 'a keyboard can choose a coin');
  await p.locator('.slots button').nth(0).focus();
  await p.keyboard.press('Space');
  await shows('-1-', 'and clear one, once only');
  console.log('dragging: ok');
} finally { await t.clear(); }
