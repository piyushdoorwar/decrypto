// Four players stay level for eight rounds, then name each other's words.
import { Table, wrong } from './table.ts';

const t = await Table.set('tie-break', 8802);
try {
  await t.seat(['Ravi', 'Kabir', 'Asha', 'Sana']);
  await t.begin();
  for (let round = 1; round <= 8; round++) {
    const givers = await t.givers();
    const code = Object.fromEntries(givers.map(g => [g.team, g.code])) as Record<'m' | 'i', number[]>;
    await Promise.all(givers.map(g => t.write(g.page)));
    await t.host.getByText(/Which numbers|Crack|straight face/).first().waitFor();
    if (round === 8) {
      const page = t.pages[0]!;
      await page.getByRole('button', { name: 'Clues', exact: true }).click();
      await t.shot(page, '01-clues-round-8');
      await page.getByRole('button', { name: 'Play', exact: true }).click();
    }
    await t.guess((kind, side) => (kind === 'decode' ? code[side] : wrong(code[side])));
    await t.next(round === 8 ? 'Settle the tie' : 'Next round');
  }
  const [m, i] = [t.pages[0]!, t.pages[1]!];
  await m.locator('#answer-0').fill('Banana split');
  await i.locator('#answer-0').fill('Moon');
  await t.shot(m, '02-naming');
  for (const p of [m, i]) await p.getByRole('button', { name: 'Send our answers' }).click();
  await i.getByRole('button', { name: 'Right', exact: true }).click(); // Marigold's answer is accepted
  await t.shot(i, '03-marking');
  for (const p of [i, m]) await p.getByRole('button', { name: 'Done marking' }).click();
  await t.all(p => p.getByRole('heading', { name: 'Marigold wins' }).waitFor());
  await t.shot(m, '04-result');
  console.log('tie-break: ok');
} finally { await t.clear(); }
