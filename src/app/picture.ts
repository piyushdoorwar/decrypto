// The picture of a finished game (END-11). Drawn on this phone from what is already on its screen.
import { COLOURS, INK, WHITE } from '../colours.ts';
import type { Team, View } from '../rules.ts';
import { ownerOf, winsText } from './teams.tsx';

const W = 1080;
const H = 1350;
const EDGE = 72;
const FONT = '"Anek Latin Variable", "Anek Devanagari Variable", system-ui, sans-serif';

export async function drawResult(view: View, words: Record<Team, readonly string[]>): Promise<File | null> {
  const { teams, score } = view;
  const winner = view.game!.result!.winner;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) return null;
  await Promise.all([400, 700].map(weight => document.fonts.load(`${weight} 40px ${FONT}`, 'Aa')));

  const text = (value: string, x: number, y: number, size: number, weight: number, colour: string, width = W - 2 * EDGE, align: CanvasTextAlign = 'left') => {
    c.fillStyle = colour;
    c.textAlign = align;
    let s = size;
    do { c.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (c.measureText(value).width > width && s > 16);
    c.fillText(value, x, y);
  };

  const table = winner ? COLOURS[teams[winner].colour] : { fill: '#EDEEF3', text: INK };
  c.fillStyle = table.fill;
  c.fillRect(0, 0, W, H);
  text('Decrypto', EDGE, 116, 44, 700, table.text);
  text(winner ? winsText(teams[winner].name) : view.game!.result!.reason === 'draw' ? "It's a draw" : 'Game ended', EDGE, 240, 116, 700, table.text);
  (['m', 'i'] as const).forEach((t, k) => {
    const { interceptions: a, misreads: b } = score![t];
    text(`${teams[t].name}: ${a} ${a === 1 ? 'interception' : 'interceptions'}, ${b} ${b === 1 ? 'misread' : 'misreads'}`, EDGE, 318 + k * 54, 40, 400, table.text);
  });

  (['m', 'i'] as const).forEach((t, k) => {
    const top = 450 + k * 420;
    text(`${ownerOf(teams[t].name)} words`, EDGE, top, 44, 700, table.text);
    c.fillStyle = WHITE;
    c.fillRect(EDGE, top + 28, W - 2 * EDGE, 300);
    c.strokeStyle = INK;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(W / 2, top + 28); c.lineTo(W / 2, top + 328);
    c.moveTo(EDGE, top + 178); c.lineTo(W - EDGE, top + 178);
    c.stroke();
    const coin = COLOURS[teams[t].colour];
    words[t].forEach((word, n) => {
      const x = EDGE + 70 + (n % 2) * (W / 2 - EDGE);
      const y = top + 103 + Math.floor(n / 2) * 150;
      c.fillStyle = coin.fill;
      c.beginPath(); c.arc(x, y, 44, 0, Math.PI * 2); c.fill();
      c.strokeStyle = coin.text;
      c.lineWidth = 3;
      c.beginPath(); c.arc(x, y, 37, 0, Math.PI * 2); c.stroke();
      text(String(n + 1), x, y + 17, 48, 700, coin.text, 60, 'center');
      text(word, x + 64, y + 17, 52, 700, INK, W / 2 - EDGE - 70 - 64 - 16);
    });
  });
  text(location.host, EDGE, H - 56, 40, 400, table.text);

  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/png'));
  return blob && new File([blob], 'decrypto-result.png', { type: 'image/png' });
}

/** The phone's share sheet, or a download where there is none. */
export async function shareResult(file: File, winner: string | null) {
  const words = winner ? `${winsText(winner)} at Decrypto` : 'Our game of Decrypto';
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: `${words}. ${location.origin}` });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return; // they changed their mind
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
