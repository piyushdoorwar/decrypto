// One person and three practice bots, for two rounds.
import { mustHave, Table } from './table.ts';

const t = await Table.set('with-bots', 8806, 'development');
try {
  await t.seat(['Piyush']);
  const p = t.host;
  for (const n of [2, 3, 4]) {
    await p.getByRole('button', { name: 'Add a practice bot' }).click();
    await p.getByText(['', '', 'Two players', 'Three players', 'Four players'][n]!).waitFor();
  }
  await t.shot(p, '1-lobby');
  await p.getByRole('button', { name: 'Start the game' }).click();
  await p.getByRole('button', { name: 'Ready', exact: true }).click();
  await p.getByRole('heading', { name: 'Give a clue for each word' }).waitFor({ timeout: 15_000 });
  await t.write(p);
  await p.getByText('Codes revealed', { exact: true }).waitFor({ timeout: 25_000 });
  await t.next();
  await p.getByRole('heading', { name: /^Which numbers did/ }).waitFor({ timeout: 15_000 });
  await t.shot(p, '2-bot-clues');
  for (const step of ['Which numbers', 'Crack']) {
    await p.getByRole('heading', { name: new RegExp(`^${step}`) }).waitFor({ timeout: 15_000 });
    const must = await mustHave(p);
    for (const d of [...must, ...[1, 2, 3, 4].filter(x => !must.includes(x))].slice(0, 3)) await p.locator('.pick button').nth(d - 1).click();
    await p.getByRole('button', { name: /^(Suggest this|Lock guess)$/ }).click();
  }
  await p.getByText('Codes revealed', { exact: true }).waitFor({ timeout: 25_000 });
  await p.getByRole('button', { name: 'Skip animation' }).click();
  await t.shot(p, '3-reveal');
  console.log('with bots: ok');
} finally { await t.clear(); }
