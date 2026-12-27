# Decrypto

A word and code guessing game for two teams, played on phones in the browser.

Being rebuilt from scratch. Start with the [game spec](spec/game-spec.md), which is the source of truth. The approved look is in [mockups/index.html](mockups/index.html).

## Commands

Needs Node 24.

```bash
npm install
npm test
npm run check
```

The rules are plain TypeScript in `src/rules.ts`, with no Cloudflare or browser code.

## Licence

MIT. The game is inspired by the board game Decrypto, designed by Thomas Dagenais-Lespérance and published by Le Scorpion Masqué. This project is not connected with them.
