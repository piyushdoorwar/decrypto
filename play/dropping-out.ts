// Reloads, lost connections, a second device, a late arrival, a removed player and a locked-out one.
import assert from 'node:assert/strict';
import { Table } from './table.ts';

const t = await Table.set('dropping-out', 8803);
try {
  await t.seat(['Ravi', 'Kabir', 'Asha', 'Sana', 'Meera', 'Dev']);
  await t.host.getByRole('button', { name: 'Team options for Dev' }).click();
  await t.shot(t.host, '01-seat');
  await t.host.getByRole('button', { name: 'Remove from the room' }).click();
  const dev = t.pages.pop()!;
  await dev.getByText('The host removed you from this room.').waitFor();
  await t.shot(dev, '02-removed');

  await t.begin();
  const [giver] = await t.givers();
  const page = giver!.page;
  await page.locator('#clue-0').fill('half-typed');
  await page.reload();
  assert.equal(await page.locator('#clue-0').inputValue(), 'half-typed', 'typing survives a reload');
  assert.deepEqual((await page.locator('.clue .coin').allInnerTexts()).map(Number), giver!.code);

  // Another player's move must not disturb typing.
  await page.locator('#clue-1').pressSequentially('stil', { delay: 5 });
  const other = t.pages.find(p => p !== page)!;
  await other.reload();
  await other.getByRole('button', { name: 'Play', exact: true }).waitFor();
  await page.keyboard.type('l-here');
  assert.equal(await page.locator('#clue-1').inputValue(), 'still-here');

  // Offline, then back.
  await page.context().setOffline(true);
  await page.evaluate(() => dispatchEvent(new Event('online')));
  await page.getByText('Connection lost. Reconnecting.').waitFor({ timeout: 12_000 });
  await t.shot(page, '03-offline');
  await page.context().setOffline(false);
  await page.getByText('Connection lost. Reconnecting.').waitFor({ state: 'hidden', timeout: 12_000 });

  // The same person on a second device.
  const twin = await t.player('twin');
  await twin.goto(`${t.home}/r/${t.code}`);
  await t.signIn(twin, t.names[t.pages.indexOf(page)]!);
  await twin.getByRole('button', { name: 'Take your seat' }).click();
  await twin.getByRole('button', { name: 'Send clues' }).waitFor();
  await page.getByRole('heading', { name: 'Playing on another device' }).waitFor();
  await t.shot(page, '04-moved');
  await page.getByRole('button', { name: 'Play here instead' }).click();
  await page.getByRole('button', { name: 'Send clues' }).waitFor();
  await twin.getByRole('heading', { name: 'Playing on another device' }).waitFor();

  const late = await t.player('Late');
  await late.goto(`${t.home}/r/${t.code.toLowerCase()}`);
  await t.signIn(late, 'Late');
  // ROOM-14: a head count, and only the host's name.
  await late.getByText("This is Ravi's room. Five people are in the room. A game is on, so you join the next one.").waitFor();
  assert.equal(await late.locator('.seats .taken').count(), 5);
  for (const name of t.names.slice(1, 5)) assert.ok(!(await late.locator('body').innerText()).includes(name), `${name} is not shown`);
  await late.waitForTimeout(900);
  await t.shot(late, '05-invited');
  await late.getByRole('button', { name: 'Join the room' }).click();
  await late.getByRole('heading', { name: 'A game is on' }).waitFor();
  await t.shot(late, '06-late');

  await late.goto(`${t.home}/r/ZZZZZZ`);
  await late.getByText('There is no room with that code').waitFor();
  await late.getByRole('button', { name: 'Go to the start page' }).click();
  await late.getByRole('button', { name: 'Create a room' }).waitFor();
  await t.shot(late, '07-home');

  // Leaving keeps the seat, and the host can end the game.
  const leaver = t.pages.find(p => p !== page && p !== t.host)!;
  await leaver.goBack();
  await leaver.getByRole('heading', { name: 'Leave the game?' }).waitFor();
  await leaver.getByRole('button', { name: 'Cancel' }).click();
  await leaver.getByRole('button', { name: 'Help', exact: true }).click();
  await leaver.getByRole('button', { name: 'Room controls' }).click();
  await leaver.getByRole('button', { name: 'Leave the game' }).click();
  await leaver.getByRole('button', { name: 'Leave', exact: true }).click();
  await leaver.getByRole('button', { name: 'Create a room' }).waitFor();
  await leaver.goBack();
  await leaver.getByRole('heading', { name: 'Return to your game' }).waitFor();
  await leaver.getByRole('button', { name: 'Take your seat' }).click();
  await leaver.getByRole('button', { name: 'Play', exact: true }).waitFor();

  // NET-07: a new tab offers the room again, and the room's own link goes straight in.
  const again = await leaver.context().newPage();
  await again.goto(t.home);
  await again.waitForTimeout(600);
  await t.shot(again, '08-way-back');
  await again.getByRole('button', { name: `Go back to room ${t.code}` }).click();
  await again.getByRole('button', { name: 'Play', exact: true }).waitFor();
  await again.goto(`${t.home}/r/${t.code}`);
  await again.getByRole('button', { name: 'Play', exact: true }).waitFor();
  // It is not offered to someone who was removed, or once the room is gone.
  await dev.getByRole('button', { name: 'Go to the start page' }).click();
  await dev.getByRole('button', { name: 'Create a room' }).waitFor();
  assert.equal(await dev.evaluate(() => localStorage.getItem('room')), null);
  await again.evaluate(() => localStorage.setItem('room', JSON.stringify({ ...JSON.parse(localStorage.getItem('room')!), code: 'ZZZZZZ' })));
  await again.goto(t.home);
  await again.waitForFunction(() => localStorage.getItem('room') === null);
  assert.equal(await again.getByRole('button', { name: /^Go back/ }).count(), 0);
  await again.goto(`${t.home}/r/${t.code}`); // this tab had joined, so it goes straight in
  await again.getByRole('button', { name: 'Play', exact: true }).waitFor();
  t.pages[t.pages.indexOf(leaver)] = again; // the first tab has given up its seat

  await t.host.getByRole('button', { name: 'Help', exact: true }).click();
  await t.host.getByRole('button', { name: 'Room controls' }).click();
  await t.host.getByRole('button', { name: 'End the game for everyone' }).click();
  await t.shot(t.host, '08-end-question');
  await t.host.getByRole('button', { name: 'End the game', exact: true }).click();
  await t.all(p => p.getByRole('heading', { name: 'Game ended' }).waitFor());
  console.log('dropping out: ok');
} finally { await t.clear(); }
